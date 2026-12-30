/** Every surveyed tree at its measured height and spread, the fruit of the orange grove, and shrubs along the walls. */
import * as THREE from 'three';
import { createArchetypes, type ArchetypeId } from '../vegetation/archetypes';
import { createPlantTextures, mulberry32, preloadPlantTextures } from '../vegetation/atlas';
import { PlantStand, VegetationField } from '../vegetation/field';
import { ATEC, campus, CLEARINGS, groundAt, lawnAt, ringArea } from './campus';
import { solids } from './solids';

export const loadTrees = preloadPlantTextures;
const LOOK: Record<string, { shapes: ArchetypeId[]; colours: number[]; spread: number }> = {
  broad: { shapes: ['broadSpreading', 'broadUpright'], colours: [0x6f8a45, 0x5d7c3e, 0x7b9150, 0x688348], spread: 1.05 },
  gum: { shapes: ['gumTall', 'gumForked', 'gumLemon', 'broadUpright'], colours: [0x7f9160, 0x74875a, 0x869768], spread: 1.05 },
  pine: { shapes: ['pineBroad', 'pineLeaning', 'broadUpright'], colours: [0x55703f, 0x5f7748, 0x4d683c], spread: 1 },
  fan: { shapes: ['fanPalm'], colours: [0x7c9150, 0x86975a], spread: 1.25 },
  date: { shapes: ['datePalm'], colours: [0x71884c, 0x7b8f55], spread: 1.15 },
  jacaranda: { shapes: ['broadSpreading'], colours: [0x9b85c9, 0x8d78bf], spread: 1.15 },
  orange: { shapes: ['broadSpreading'], colours: [0x4c7434, 0x568039, 0x456c30], spread: 1.1 },
};

export function buildTrees(): THREE.Group {
  const group = new THREE.Group(), field = new VegetationField(createPlantTextures(), 90), shapes = createArchetypes(), stands = new Map<ArchetypeId, PlantStand>();
  const random = mulberry32(1958), colour = new THREE.Color(), fruit: number[] = [];
  const stand = (id: ArchetypeId): PlantStand => { let s = stands.get(id); if (!s) stands.set(id, s = new PlantStand()); return s; };
  group.name = 'trees';
  const { trees, treeKinds } = campus;
  for (let i = 0; i < trees.length; i += 5) {
    const [x, z, h, r, k] = trees.slice(i, i + 5), kind = treeKinds[k], look = LOOK[kind], id = look.shapes[Math.floor(random() * look.shapes.length)], shape = shapes[id];
    // No tree stands on the terrace or stair of the library.
    if (Math.abs(x) < 63 && z > -52 && z < -5 && !(Math.abs(x) > 18 && z > -14)) continue;
    if (CLEARINGS.some(([X, Z, R]) => Math.hypot(X - x, Z - z) < R + 0.6)) continue;
    const y = groundAt(x, z), palm = kind === 'fan' || kind === 'date';
    colour.setHex(look.colours[Math.floor(random() * look.colours.length)]).offsetHSL((random() - 0.5) * 0.02, 0, (random() - 0.5) * 0.05);
    // A palm keeps its build: the head may only be a little wider or narrower than its height suggests.
    const lean = h / shape.height, spread = palm ? Math.max(0.8 * lean, Math.min(1.5 * lean, Math.max(1.7, r) * look.spread / shape.crown)) * shape.crown : Math.min(r * look.spread, h * 0.75);
    stand(id).add(x, y - 0.05, z, random() * 6.28, spread / shape.crown, h / shape.height, colour);
    solids.post(x, z, Math.min(0.55, 0.12 + h * 0.016), y + (h > 3.5 ? h : h * 0.8));
    if (kind === 'orange') for (let n = 0; n < 20; n++) {
      const a = random() * 6.28, up = 0.38 + random() * 0.45, out = spread * (0.62 + random() * 0.3) * Math.sin(Math.PI * Math.min(0.92, up + 0.08));
      fruit.push(x + Math.cos(a) * out, y + h * up, z + Math.sin(a) * out);
    }
  }
  // Shrubs keep the walls of campus buildings company wherever the cover map shows planting.
  for (const b of campus.buildings) {
    if (b.kind === 'canopy' || (b.kind === 'house' && random() < 0.35) || b.name === 'University Library' || b.name === ATEC.name) continue;
    const ring = b.tiers[0].rings[0], s = Math.sign(ringArea(ring));
    for (let i = 0; i < ring.length; i += 2) {
      const j = (i + 2) % ring.length, dx = ring[j] - ring[i], dz = ring[j + 1] - ring[i + 1], l = Math.hypot(dx, dz), step = b.kind === 'house' ? 2.6 : 1.7;
      for (let d = 1; d < l - 0.8; d += step * (0.7 + random() * 0.8)) {
        const o = 1 + random() * 0.8, x = ring[i] + dx / l * d + dz / l * s * o, z = ring[i + 1] + dz / l * d - dx / l * s * o;
        if (lawnAt(x + dz / l * s * 1.4, z - dx / l * s * 1.4) < 0.7 || random() < 0.25) continue;
        const id = (['shrub', 'evergreen', 'bloom', 'agave', 'strap', 'sage', 'paleBloom'] as const)[Math.floor(random() * 7)], k = 0.7 + random() * 0.55;
        stand(id).add(x, groundAt(x, z) - 0.03, z, random() * 6.28, k, k, colour.setHex([0x6b8a48, 0x5a7a40, 0x7c9458, 0x88976a][Math.floor(random() * 4)]));
      }
    }
  }
  for (const [id, s] of stands) {
    const small = shapes[id].height < 3;
    field.addLayer(shapes[id], s, { maxDistance: small ? 190 : Infinity, shadowDistance: small ? 60 : 260, tileMeters: small ? 128 : 200 });
  }
  group.add(field);

  const ball = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.068, 0), new THREE.MeshStandardMaterial({ color: 0xf08a1c, roughness: 0.55 }), fruit.length / 3), m = new THREE.Matrix4();
  for (let i = 0; i < fruit.length; i += 3) ball.setMatrixAt(i / 3, m.makeTranslation(fruit[i], fruit[i + 1], fruit[i + 2]));
  ball.computeBoundingSphere();
  group.add(ball);
  return group;
}

/** Blades of grass that follow the player over the lawns. */
export class Grass {
  readonly mesh: THREE.InstancedMesh;
  private x = 1e9; private z = 1e9; private share = 0;
  constructor(private readonly count = 26000, private readonly reach = 26) {
    const p: number[] = [], n: number[] = [], c: number[] = [], random = mulberry32(7);
    for (let i = 0; i < 9; i++) {
      const a = random() * 6.28, d = random() * 0.13, w = 0.006 + random() * 0.005, h = 0.035 + random() * 0.05, l = (random() - 0.5) * 0.07, x = Math.cos(a * 3) * d, z = Math.sin(a * 3) * d, cx = Math.cos(a) * w, cz = Math.sin(a) * w;
      p.push(x - cx, 0, z - cz, x + cx, 0, z + cz, x + l, h, z + l * 0.6);
      for (let k = 0; k < 3; k++) { n.push(0, 1, 0); const v = k === 2 ? 1.2 : 0.62; c.push(v, v, v); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide });
    // Both sides of a blade take the light of the lawn, or half of them would be black.
    material.onBeforeCompile = (shader) => { shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', '')); };
    this.mesh = new THREE.InstancedMesh(g, material, count);
    this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; this.mesh.userData.moves = true;
  }
  update(x: number, z: number, share: number): void {
    if (share === this.share && Math.hypot(x - this.x, z - this.z) < 3.5) return;
    this.x = x; this.z = z; this.share = share;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), at = new THREE.Vector3(), s = new THREE.Vector3(), colour = new THREE.Color();
    // Tufts belong to places, so they stay put while the player walks.
    const cell = this.reach * 2 / Math.sqrt(this.count * share), i0 = Math.ceil((x - this.reach) / cell), j0 = Math.ceil((z - this.reach) / cell), n = Math.floor(this.reach * 2 / cell);
    let k = 0;
    for (let i = i0; i < i0 + n; i++) for (let j = j0; j < j0 + n && k < this.count; j++) {
      const a = Math.sin(i * 127.1 + j * 311.7) * 43758.5453, r = a - Math.floor(a), b = Math.sin(i * 269.5 + j * 183.3) * 43758.5453, t = b - Math.floor(b), X = (i + r) * cell, Z = (j + t) * cell, d = Math.hypot(X - x, Z - z);
      if (d > this.reach || lawnAt(X, Z) < 0.75) continue;
      const size = (0.75 + r * 0.7) * Math.min(1, (this.reach - d) / 7);
      this.mesh.setMatrixAt(k, m.compose(at.set(X, groundAt(X, Z), Z), q.setFromAxisAngle(up, t * 6.28), s.setScalar(size)));
      this.mesh.setColorAt(k++, colour.setRGB(0.135 + r * 0.05, 0.19 + t * 0.055, 0.05 + r * 0.02));
    }
    this.mesh.count = k; this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}
