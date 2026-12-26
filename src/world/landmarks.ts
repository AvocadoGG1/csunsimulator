/** Hand-made details: the matador, the campus entrance, fountains, the planetarium dome, lamps, benches and fences. */
import * as THREE from 'three';
import { bakeFigure } from '../people/figures';
import { campus, groundAt, inRing, lawnAt } from './campus';
import { matte, Shape, Tiled } from './mesh';
import { PLACES } from './places';
import { signBoard } from './signs';
import { solids } from './solids';

const place = (id: string) => PLACES.find((p) => p.id === id)!;

function matador(): THREE.Group {
  const { x, z } = place('statue'), y = groundAt(x, z), group = new THREE.Group(), s = new Shape();
  s.paint(0xb8ab93).box(x, y - 0.3, z, 3.4, 0.55, 3.4).paint(0x8f2a2c).box(x, y + 0.25, z, 2.2, 1.15, 2.2).paint(0xcabd9f).box(x, y + 1.4, z, 2.4, 0.14, 2.4);
  group.add(s.mesh(matte));
  solids.box(x - 1.7, z - 1.7, x + 1.7, z + 1.7, y - 1, y + 1.54);
  const bronze = new THREE.MeshStandardMaterial({ color: 0x6a4a2c, roughness: 0.42, metalness: 0.75, side: THREE.DoubleSide, emissive: 0x2a1a0c, emissiveIntensity: 0.5 });
  const { geometry } = bakeFigure({ template: 'white_m1', bag: null, cap: null }, { cell: 0.016, head: 0.011, pose: (p) => { p.pose = 'point'; } });
  const body = new THREE.Mesh(geometry, bronze), k = 1.5;
  body.scale.setScalar(k); body.position.set(x, y + 1.54, z); body.rotation.y = 0.5; body.castShadow = true;
  group.add(body);
  // The cape sweeps from the raised hand to the ground.
  const p: number[] = [], index: number[] = [], U = 16, V = 10;
  for (let j = 0; j <= V; j++) for (let i = 0; i <= U; i++) {
    const u = i / U, v = j / V, flare = 1 + v * 0.9, fold = Math.sin(u * 15 + v * 2) * 0.055 * (0.3 + v);
    p.push(-0.42 - u * 0.95 * flare + 0.12, 1.34 - v * 1.26 + 0.1 * Math.sin(u * 3), 0.55 + fold - u * 0.55 * v);
    if (i < U && j < V) { const n = j * (U + 1) + i; index.push(n, n + U + 1, n + 1, n + 1, n + U + 1, n + U + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(index); g.computeVertexNormals();
  const cape = new THREE.Mesh(g, bronze); cape.castShadow = true; body.add(cape);
  // The flat hat of a bullfighter.
  const hat = new Shape().post(0, 1.8, 0.035, 0.115, 0.09, 14).post(-0.12, 1.8, 0.035, 0.045, 0.06, 10).post(0.12, 1.8, 0.035, 0.045, 0.06, 10);
  body.add(new THREE.Mesh(hat.geometry(), bronze));
  group.add(signBoard('MATADORS', { x, y: y + 0.85, z: z + 1.11, yaw: 0, height: 0.26, ink: '#f0e6d2' }));
  return group;
}

/** The brick pier with the name of the university, as at the Nordhoff entrance. */
function entrance(x: number, z: number, yaw: number): THREE.Group {
  const g = new THREE.Group(), s = new Shape(), y = groundAt(x, z) - 0.2, c = Math.cos(yaw), q = Math.sin(yaw), on = (u: number, v: number): [number, number] => [x + u * c + v * q, z - u * q + v * c];
  s.paint(0xa9714d).box(x, y, z, 4.4, 4.6, 1.7, yaw).paint(0xdac9a9).box(x, y + 4.6, z, 4.8, 0.22, 2.1, yaw);
  for (let k = 0; k < 11; k++) s.paint(0x91603f).box(x, y + 0.35 + k * 0.38, z, 4.42, 0.03, 1.72, yaw);
  for (const h of [2, 2.65]) { const [X, Z] = on(0.5, 0); s.paint(0xdac9a9).box(X, y + h, Z, 3.6, 0.16, 1.95, yaw); }
  g.add(s.mesh(matte));
  solids.turned(x, z, yaw, 2.2, 0.85, y, y + 4.6);
  const [ax, az] = on(0, 0.88);
  g.add(signBoard('California State University', { x: ax, y: y + 4.05, z: az, yaw, height: 0.19, ink: '#3a2a1f' }), signBoard('NORTHRIDGE', { x: ax, y: y + 3.6, z: az, yaw, height: 0.4, ink: '#3a2a1f' }));
  return g;
}

export const lampUniform = { value: 0 };
/** Lamps along the walks, with a pool of light on the ground after dark. */
function lamps(tiled: Tiled, bulbs: THREE.Vector3[]): void {
  const spots: [number, number][] = [], blocked = (x: number, z: number): boolean => campus.buildings.some((b) => b.kind !== 'canopy' && inRing(x, z, b.tiers[0].rings[0])) || campus.roads.some((r) => { for (let i = 0; i < r.p.length - 2; i += 2) { const ex = r.p[i + 2] - r.p[i], ez = r.p[i + 3] - r.p[i + 1], t = Math.max(0, Math.min(1, ((x - r.p[i]) * ex + (z - r.p[i + 1]) * ez) / (ex * ex + ez * ez || 1))); if (Math.hypot(x - r.p[i] - ex * t, z - r.p[i + 1] - ez * t) < r.w / 2 + 0.3) return true; } return false; });
  for (const w of campus.walks) {
    if (w.kind) continue;
    let left = 9, side = 1;
    for (let i = 2; i < w.p.length; i += 2) {
      const ax = w.p[i - 2], az = w.p[i - 1], dx = w.p[i] - ax, dz = w.p[i + 1] - az, l = Math.hypot(dx, dz);
      for (; left < l; left += 27) {
        side = -side;
        const o = side * (w.w / 2 + 0.7), x = ax + dx / l * left - dz / l * o, z = az + dz / l * left + dx / l * o;
        if (x < -400 || x > 640 || z < -1400 || z > 480 || Math.abs(x) < 64 && z > -52 && z < 0 || spots.some(([X, Z]) => Math.hypot(X - x, Z - z) < 19) || blocked(x, z)) continue;
        spots.push([x, z]);
      }
      left -= l;
    }
  }
  for (const [x, z] of spots) {
    const y = groundAt(x, z), s = tiled.at(x, z);
    s.paint(0x2b2d2e).post(x, y - 0.1, z, 0.055, 3.9, 8, 0.085).post(x, y, z, 0.13, 0.35, 8).post(x, y + 4.32, z, 0.05, 0.16, 8, 0.25);
    bulbs.push(new THREE.Vector3(x, y + 4.05, z));
    solids.post(x, z, 0.1, y + 4.3);
  }
}
function glow(bulbs: THREE.Vector3[]): THREE.Group {
  const group = new THREE.Group(), m = new THREE.Matrix4();
  const globes = new THREE.InstancedMesh(new THREE.SphereGeometry(0.2, 12, 9), new THREE.ShaderMaterial({
    uniforms: { uGlow: lampUniform }, vertexShader: 'void main() { gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform float uGlow; void main() { gl_FragColor = vec4(mix(vec3(0.62, 0.61, 0.57), vec3(3.2, 2.35, 1.4), uGlow), 1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
  }), bulbs.length);
  const disc = new THREE.PlaneGeometry(17, 17).rotateX(-Math.PI / 2);
  const pools = new THREE.InstancedMesh(disc, new THREE.ShaderMaterial({
    uniforms: { uGlow: lampUniform }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8,
    vertexShader: 'varying vec2 vAt; void main() { vAt = position.xz / 8.5; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform float uGlow; varying vec2 vAt; void main() { float d = length(vAt), l = pow(max(0.0, 1.0 - d), 2.0); gl_FragColor = vec4(vec3(1.0, 0.72, 0.42) * l * 0.34 * uGlow, 1.0); }',
  }), bulbs.length);
  const n = new THREE.Vector3(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
  bulbs.forEach((b, i) => {
    globes.setMatrixAt(i, m.makeTranslation(b.x, b.y, b.z));
    n.set(groundAt(b.x - 4, b.z) - groundAt(b.x + 4, b.z), 8, groundAt(b.x, b.z - 4) - groundAt(b.x, b.z + 4)).normalize();
    pools.setMatrixAt(i, m.compose(new THREE.Vector3(b.x, groundAt(b.x, b.z) + 0.07, b.z), q.setFromUnitVectors(up, n), one));
  });
  globes.computeBoundingSphere(); pools.computeBoundingSphere();
  pools.name = 'lamp pools';
  group.add(globes, pools);
  return group;
}

export function buildLandmarks(): THREE.Group {
  const group = new THREE.Group(), tiled = new Tiled(), bulbs: THREE.Vector3[] = [];
  group.name = 'landmarks';
  group.add(matador(), entrance(182, 416, 0.35), entrance(-218, 420, 0));
  group.add(signBoard('THE SORAYA', { x: 53.2, y: groundAt(48, 380) + 10.4, z: 384, yaw: -Math.PI / 2, height: 1.5, ink: '#f4f3ee', glow: true }));

  // Fountain of Ralph Prator: a tiered bowl with falling water.
  const f = place('fountain'), y = groundAt(f.x, f.z), s = tiled.at(f.x, f.z);
  s.paint(0xc9bda6).post(f.x, y - 0.2, f.z, 0.42, 1.7, 14, 0.6).post(f.x, y + 1.35, f.z, 1.7, 0.2, 20, 0.7).post(f.x, y + 1.5, f.z, 0.22, 0.95, 12).post(f.x, y + 2.35, f.z, 0.85, 0.14, 16, 0.3);
  s.paint(0xa9c6cc).post(f.x, y + 1.56, f.z, 1.55, 0.02, 20).post(f.x, y + 2.48, f.z, 0.74, 0.02, 16);
  for (let k = 0; k < 26; k++) { const a = k / 26 * 6.283; s.paint(k % 2 ? 0xd4e4e6 : 0xbfd6da).box(f.x + Math.cos(a) * 1.72, y + 0.2, f.z + Math.sin(a) * 1.72, 0.05, 1.3, 0.16, -a); }

  // Planetarium dome.
  const d = place('planetarium'), dome = new THREE.Mesh(new THREE.SphereGeometry(6.2, 36, 14, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xd9d8d2, roughness: 0.45, metalness: 0.2 }));
  const under = campus.buildings.find((b) => b.name?.includes('Planetarium'));
  dome.position.set(d.x, under ? under.tiers.at(-1)!.y - 0.6 : groundAt(d.x, d.z) + 4, d.z); dome.castShadow = dome.receiveShadow = true;
  group.add(dome);

  lamps(tiled, bulbs);
  group.add(glow(bulbs));

  for (const [kind, x, z] of campus.props) {
    const Y = groundAt(x, z), t = tiled.at(x, z), yaw = Math.round(((x * 7 + z * 13) % 4)) * Math.PI / 2;
    if (kind === 'bench') { t.paint(0x6d4a30).box(x, Y + 0.42, z, 1.7, 0.06, 0.46, yaw).box(x - Math.sin(yaw) * 0.24, Y + 0.55, z - Math.cos(yaw) * 0.24, 1.7, 0.36, 0.05, yaw).paint(0x303334).box(x + Math.cos(yaw) * 0.7, Y, z - Math.sin(yaw) * 0.7, 0.07, 0.42, 0.42, yaw).box(x - Math.cos(yaw) * 0.7, Y, z + Math.sin(yaw) * 0.7, 0.07, 0.42, 0.42, yaw); solids.turned(x, z, yaw, 0.85, 0.24, Y, Y + 0.48); }
    if (kind === 'bin') { t.paint(0x8f2326).post(x, Y, z, 0.29, 0.92, 12).paint(0x26282a).post(x, Y + 0.92, z, 0.18, 0.14, 12, 0.31); solids.post(x, z, 0.3, Y + 1); }
    if (kind === 'rack') { for (let k = -2; k <= 2; k++) { const X = x + k * 0.75; t.paint(0x8f959a).box(X, Y, z - 0.35, 0.05, 0.85, 0.05).box(X, Y, z + 0.35, 0.05, 0.85, 0.05).box(X, Y + 0.83, z, 0.05, 0.05, 0.75); } solids.box(x - 1.55, z - 0.4, x + 1.55, z + 0.4, Y, Y + 0.9); }
    if (kind === 'stop') { t.paint(0x5b6064).post(x, Y, z, 0.035, 2.7).paint(0xc8102e).box(x, Y + 2.15, z, 0.5, 0.5, 0.04).paint(0xf1f1ee).box(x, Y + 2.3, z, 0.36, 0.1, 0.05); solids.post(x, z, 0.06, Y + 2.7); }
  }
  // The rails of the library stair are built with the library.
  const onStair = (x: number, z: number): boolean => Math.abs(x) < 24 && z > -20 && z < 0;
  for (const b of campus.barriers) for (let i = 2; i < b.p.length; i += 2) {
    const [ax, az, bx, bz] = [b.p[i - 2], b.p[i - 1], b.p[i], b.p[i + 1]], l = Math.hypot(bx - ax, bz - az), yaw = -Math.atan2(bz - az, bx - ax), h = b.kind === 'fence' ? 1.9 : b.kind === 'hedge' ? 1.3 : 1.5, parts = Math.max(1, Math.ceil(l / 8));
    if (onStair((ax + bx) / 2, (az + bz) / 2)) continue;
    for (let k = 0; k < parts; k++) {
      const x = ax + (bx - ax) * (k + 0.5) / parts, z = az + (bz - az) * (k + 0.5) / parts, Y = groundAt(x, z), w = l / parts, t = tiled.at(x, z);
      if (b.kind === 'fence') {
        t.paint(0x3b3f41).box(x, Y + h - 0.06, z, w, 0.05, 0.04, yaw).box(x, Y + 0.12, z, w, 0.05, 0.04, yaw);
        const n = Math.max(1, Math.round(w / 0.55)); for (let j = 0; j < n; j++) { const e = ((j + 0.5) / n - 0.5) * w; t.box(x + e * Math.cos(yaw), Y - 0.1, z - e * Math.sin(yaw), 0.022, h, 0.022, yaw); }
      } else t.paint(b.kind === 'hedge' ? 0x3d5a2c : 0xc5b79c).box(x, Y - 0.5, z, w + 0.1, h + 0.5, b.kind === 'hedge' ? 0.9 : 0.22, yaw);
      solids.turned(x, z, yaw, w / 2, b.kind === 'hedge' ? 0.45 : 0.12, Y - 0.5, Y + h);
    }
  }
  // A few picnic umbrellas on the lawn side of the union.
  for (let k = 0; k < 9; k++) { const x = 250 + (k % 3) * 6, z = -34 + Math.floor(k / 3) * 6; if (lawnAt(x, z) > 0.5 || solids.push({ x, z }, groundAt(x, z), 1.4)) continue; const Y = groundAt(x, z), t = tiled.at(x, z); t.paint(0x9a9c9c).post(x, Y, z, 0.03, 2.4).post(x, Y + 0.7, z, 0.62, 0.05, 14).paint(0xc8102e).post(x, Y + 2.05, z, 0.05, 0.5, 8, 1.45); solids.post(x, z, 0.62, Y + 0.8); }
  group.add(tiled.build(matte));
  return group;
}
