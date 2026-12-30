/** Hand-made outdoor landmarks after photographs: Duck Pond & Orange Grove observatories, Botanic Garden & glass greenhouses, and Matador Track & Field. */
import * as THREE from 'three';
import { loadVehicleTextures } from '../engine/vehicleMaterials';
import { campus, groundAt, hash, ringBounds } from './campus';
import { decal, matte, Shape } from './mesh';
import { signBoard } from './signs';
import { solids } from './solids';

type P3 = THREE.Vector3Tuple;
const bothSides = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide });
const satin = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.35, side: THREE.DoubleSide });

interface Duck { group: THREE.Group; cx: number; cz: number; rx: number; rz: number; speed: number; phase: number; y: number }
export const ducks: Duck[] = [];
/** Boulders along the shore of the pond and in its water: x, z, three half sizes and turn. */
export const ROCKS: [number, number, number, number, number, number][] = [
  [303.5, 314.8, 0.95, 0.58, 0.72, 0.4], [309.2, 311.5, 0.7, 0.4, 0.55, 1.2], [297.8, 317.4, 0.65, 0.35, 0.5, 2.1],
  [293.5, 323.5, 0.85, 0.5, 0.65, 0.8], [315.4, 306.5, 0.78, 0.45, 0.6, 1.7], [317.5, 318.6, 0.9, 0.52, 0.7, 0.3],
  [306.8, 325.0, 0.8, 0.46, 0.62, 2.5], [297.0, 326.8, 0.7, 0.42, 0.58, 1.1], [290.5, 328.8, 0.82, 0.48, 0.64, 0.6],
  [301.2, 310.8, 0.62, 0.36, 0.48, 1.9], [312.5, 304.2, 0.75, 0.42, 0.6, 0.2], [315.6, 323.8, 0.68, 0.38, 0.52, 2.8],
];

/** A deformed boulder or pond rock. */
function boulder(s: Shape, x: number, y: number, z: number, rx: number, ry: number, rz: number, yaw: number, seed: number): void {
  const g = new THREE.IcosahedronGeometry(1, 2), p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const a = p.getX(i), b = p.getY(i), c = p.getZ(i), k = 0.8 + 0.28 * hash(Math.round(a * 4) + seed, Math.round(b * 4), Math.round(c * 4));
    p.setXYZ(i, a * k * rx, b * k * ry, c * k * rz);
  }
  g.computeVertexNormals();
  s.put(g, new THREE.Matrix4().makeRotationY(yaw).setPosition(x, y, z));
}

/** Lush arching strap-leaf clump (reeds, irises, ferns, agaves). */
function clump(s: Shape, x: number, y: number, z: number, count: number, tall: number, spread: number, shades: number[], seed: number): void {
  for (let k = 0; k < count; k++) {
    const a = hash(x, z, k + seed) * 6.283, l = tall * (0.62 + 0.52 * hash(z, x, k + seed)), out = spread * (0.45 + 0.55 * hash(x + z, k + seed));
    const c = Math.cos(a), q = Math.sin(a), w = 0.032 + tall * 0.015;
    s.paint(shades[k % shades.length]);
    const m: P3 = [x + c * out * 0.5, y + l * 0.78, z + q * out * 0.5], e: P3 = [x + c * out, y + l * 0.55, z + q * out];
    s.quad([x - q * w, y, z + c * w], [x + q * w, y, z - c * w], [m[0] + q * w, m[1], m[2] - c * w], [m[0] - q * w, m[1], m[2] + c * w]);
    s.quad([m[0] - q * w, m[1], m[2] + c * w], [m[0] + q * w, m[1], m[2] - c * w], e, e);
  }
}

/** White ribbed hemispherical observatory domes in the Orange Grove, after photographs. */
function buildObservatories(): THREE.Group {
  const group = new THREE.Group(), s = new Shape(), dome = new Shape();
  for (const name of ['Solar Observatory', 'Stellar Observatory']) {
    const b = campus.buildings.find((x) => x.name === name);
    if (!b) continue;
    const [x0, z0, x1, z1] = ringBounds(b.tiers[0].rings[0]), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const R = Math.max(2.6, Math.min(x1 - x0, z1 - z0) / 2 + 0.15), y = groundAt(cx, cz), drumH = name.includes('Solar') ? 3.5 : 2.7;
    // Cylindrical warm tan concrete drum + cornice ring + entry door.
    s.paint(0xcbbca7).post(cx, y - 0.5, cz, R, drumH + 0.5, 28);
    s.paint(0xdcd6cb).post(cx, y + drumH - 0.12, cz, R + 0.16, 0.28, 28);
    s.paint(0x524c44).box(cx, y, cz - R - 0.02, 1.15, 2.15, 0.14);
    s.paint(0xd8d2c6).box(cx, y + 2.15, cz - R - 0.05, 1.45, 0.16, 0.25);
    // Bright white hemispherical dome with structural meridian ribs and sliding shutter arch.
    const dy = y + drumH + 0.14;
    dome.paint(0xf2f3f0).put(new THREE.SphereGeometry(R + 0.04, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.Matrix4().makeTranslation(cx, dy, cz));
    // Meridian panel seam ribs.
    dome.paint(0xd9dcde);
    for (let k = 0; k < 12; k++) {
      const a = k / 12 * Math.PI * 2;
      dome.put(new THREE.TorusGeometry(R + 0.06, 0.032, 5, 18, Math.PI / 2), new THREE.Matrix4().makeRotationY(a).premultiply(new THREE.Matrix4().makeTranslation(cx, dy, cz)));
    }
    // Dual raised shutter arch tracks running over the dome crown.
    const yaw = name.includes('Solar') ? 0.55 : -0.4;
    for (const off of [-0.46, 0.46]) {
      const m = new THREE.Matrix4().makeRotationY(yaw).multiply(new THREE.Matrix4().makeTranslation(0, 0, off));
      dome.paint(0xe5e7e6).put(new THREE.TorusGeometry(R + 0.1, 0.085, 6, 26, Math.PI), m.premultiply(new THREE.Matrix4().makeTranslation(cx, dy, cz)));
    }
    solids.add([Array.from({ length: 20 }, (_, k) => [cx + Math.cos(k / 20 * 6.283) * (R + 0.1), cz + Math.sin(k / 20 * 6.283) * (R + 0.1)]).flat()], y - 1, dy + R);
  }
  group.add(s.mesh(matte), dome.mesh(satin));
  return group;
}

/** Duck Pond & Orange Grove details after photographs: stacked-stone waterfall urn, boulders, lush iris/reed clumps, swimming ducks, basking turtles, and grove walk walls. */
function buildDuckPond(): THREE.Group {
  ducks.length = 0;
  const group = new THREE.Group(), s = new Shape(), leaf = new Shape(), white = new Shape();
  const pond = campus.areas.find((a) => a.name === 'Duck Pond');
  let waterY = groundAt(305, 318);
  if (pond) {
    const r = pond.rings[0];
    let top = -1e9;
    for (let i = 0; i < r.length; i += 2) top = Math.max(top, groundAt(r[i], r[i + 1]));
    waterY = top + 0.05;
  }

  // Stacked dark-stone waterfall/bubbler urn on the west edge (as seen in CSUN Duck Pond photos).
  {
    const ux = 294.2, uz = 319.8, y = waterY - 0.1;
    for (let k = 0; k < 9; k++) {
      const t = k / 8, rad = 0.52 + Math.sin(t * Math.PI) * 0.34 - t * 0.14;
      s.paint(k % 2 ? 0x2a2d2e : 0x383c3d).post(ux, y + k * 0.14, uz, rad, 0.15, 14, rad * 1.04);
    }
    // Frothy white water bubbling out of the top and cascading down the front.
    white.paint(0xeef5f4).post(ux, y + 1.24, uz, 0.24, 0.18, 10, 0.38);
    for (let k = 0; k < 6; k++) {
      const a = -0.7 + k * 0.28;
      white.paint(0xdce9e8).box(ux + Math.cos(a) * 0.68, y + 0.05, uz + Math.sin(a) * 0.68, 0.12, 1.15, 0.08, -a);
    }
    white.paint(0xdbe8e6).post(ux + 0.45, waterY + 0.02, uz + 0.1, 0.72, 0.02, 14);
    solids.post(ux, uz, 0.9, y + 1.4);
  }

  ROCKS.forEach(([x, z, rx, ry, rz, yaw], i) => {
    s.paint([0x9a958d, 0x87837b, 0xa8a399, 0x76726b][i % 4]);
    boulder(s, x, waterY + ry * 0.08, z, rx, ry, rz, yaw, i * 11 + 3);
  });

  // Basking turtles perched on shoreline boulders.
  for (const [tx, tz, yaw] of [[303.5, 314.8, 0.8], [309.2, 311.5, -0.5], [297.8, 317.4, 1.6], [301.2, 310.8, 2.2]] as const) {
    const ty = waterY + 0.38;
    s.paint(0x3a4a2b).put(new THREE.SphereGeometry(0.16, 10, 8), new THREE.Matrix4().makeScale(1.15, 0.55, 0.9).premultiply(new THREE.Matrix4().makeRotationY(yaw)).premultiply(new THREE.Matrix4().makeTranslation(tx, ty, tz)));
    s.paint(0x4b5c36).box(tx + Math.cos(yaw) * 0.2, ty - 0.02, tz - Math.sin(yaw) * 0.2, 0.1, 0.07, 0.07, yaw);
  }

  // Lush giant green iris/reed clumps along the pond banks (iconic feature in Duck Pond photo).
  const reeds: [number, number, number, number][] = [
    [296.5, 316.5, 2.1, 1.4], [294.0, 317.5, 1.9, 1.3], [292.2, 320.2, 2.2, 1.5], [295.0, 322.2, 1.7, 1.1],
    [298.8, 312.5, 1.95, 1.3], [301.2, 310.6, 1.65, 1.1], [314.5, 304.2, 1.85, 1.2], [318.6, 308.0, 2.0, 1.4],
    [319.4, 314.5, 1.8, 1.2], [316.5, 323.0, 1.9, 1.3], [311.0, 325.0, 1.75, 1.2], [305.0, 327.0, 2.0, 1.4],
    [296.0, 329.5, 1.85, 1.3], [287.0, 327.0, 1.9, 1.3], [289.5, 322.8, 1.6, 1.1],
  ];
  const reedShades = [0x4c7a26, 0x5d8d2f, 0x3b661f, 0x6c9c38, 0x457022];
  reeds.forEach(([x, z, h, r], i) => clump(leaf, x, waterY - 0.08, z, 46, h * 1.12, r * 1.35, reedShades, i * 17));

  // Swimming white & mallard ducks gliding across the pond, clear of its banks and boulders (tools/check.mjs).
  const duckSpecs: [number, number, number, number, number, number, boolean][] = [
    [305.25, 315, 3.2, 2.1, 0.24, 0.0, true],
    [302.5, 318.2, 2.6, 1.8, -0.20, 1.4, true],
    [312.5, 313.3, 2.8, 2.2, 0.18, 2.7, true],
    [311.5, 318.5, 2.4, 1.9, -0.22, 4.1, false],
    [299.75, 322.5, 2.1, 1.5, 0.26, 5.2, false],
    [308.5, 311.25, 2.5, 1.6, -0.19, 0.9, true],
  ];
  for (const [cx, cz, rx, rz, speed, phase, isWhite] of duckSpecs) {
    const dg = new THREE.Group(), ds = new Shape();
    ds.paint(isWhite ? 0xf4f4f0 : 0x6f5a46).put(new THREE.SphereGeometry(0.18, 10, 8), new THREE.Matrix4().makeScale(1.0, 0.72, 1.45).premultiply(new THREE.Matrix4().makeTranslation(0, 0.1, 0)));
    ds.paint(isWhite ? 0xf6f6f2 : 0x1e5c3a).post(0, 0.18, 0.2, 0.055, 0.16, 8, 0.075).put(new THREE.SphereGeometry(0.078, 10, 8), new THREE.Matrix4().makeTranslation(0, 0.36, 0.22));
    ds.paint(0xe88a1e).box(0, 0.33, 0.31, 0.055, 0.032, 0.1);
    ds.paint(isWhite ? 0xeaeae5 : 0x5c4a38).box(0, 0.14, -0.24, 0.1, 0.06, 0.14);
    dg.add(ds.mesh(matte));
    dg.position.set(cx + Math.cos(phase) * rx, waterY + 0.02, cz + Math.sin(phase) * rz);
    group.add(dg);
    ducks.push({ group: dg, cx, cz, rx, rz, speed, phase, y: waterY + 0.02 });
  }

  // Park benches & decomposed-granite viewing area on the north pond edge.
  for (const [bx, bz, yaw] of [[304, 299.4, 0], [312, 299.0, -0.12], [295.5, 303.5, 0.65]] as const) {
    const y = groundAt(bx, bz);
    s.paint(0x744d30).box(bx, y + 0.42, bz, 1.85, 0.06, 0.48, yaw).box(bx - Math.sin(yaw) * 0.25, y + 0.56, bz - Math.cos(yaw) * 0.25, 1.85, 0.38, 0.05, yaw);
    s.paint(0x2d3032).box(bx + Math.cos(yaw) * 0.74, y, bz - Math.sin(yaw) * 0.74, 0.08, 0.44, 0.44, yaw).box(bx - Math.cos(yaw) * 0.74, y, bz + Math.sin(yaw) * 0.74, 0.08, 0.44, 0.44, yaw);
    solids.turned(bx, bz, yaw, 0.92, 0.26, y, y + 0.5);
  }

  // Low split-face block retaining walls along the Orange Grove concrete walkway (as in orange_grove.png).
  for (const [x0, x1] of [[196, 256], [263, 306]] as const) {
    for (const side of [-1, 1]) {
      const z = 297.25 + side * 2.15, n = Math.ceil((x1 - x0) / 5);
      for (let k = 0; k < n; k++) {
        const ax = x0 + (x1 - x0) * k / n, bx = x0 + (x1 - x0) * (k + 1) / n, mx = (ax + bx) / 2, y = groundAt(mx, z);
        s.paint(0xc4b9a7).box(mx, y - 0.3, z, bx - ax - 0.02, 0.72, 0.28).paint(0xd6cdbe).box(mx, y + 0.41, z, bx - ax, 0.06, 0.34);
        solids.box(ax, z - 0.16, bx, z + 0.16, y - 0.5, y + 0.47);
      }
    }
  }

  group.add(s.mesh(matte), leaf.mesh(bothSides), white.mesh(satin));
  return group;
}

/** Glass-and-aluminum gable greenhouses and the lush Botanic Garden path & beds, after photographs. */
function buildBotanicGarden(): THREE.Group {
  const group = new THREE.Group(), s = new Shape(), frame = new Shape(), glass = new Shape(), shade = new Shape(), foliage = new Shape();

  // Build one pitched gable glasshouse bay aligned with x/z.
  const glasshouse = (x0: number, z0: number, x1: number, z1: number, y0: number, ridgeAlongX: boolean, shaded: boolean): void => {
    const wallH = 2.65, ridgeH = 4.35, kneeH = 0.82, w = x1 - x0, d = z1 - z0, mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
    // Low concrete knee wall around the base.
    s.paint(0xcbc4b6).box(mx, y0 - 0.5, z0 + 0.08, w, kneeH + 0.5, 0.16).box(mx, y0 - 0.5, z1 - 0.08, w, kneeH + 0.5, 0.16)
      .box(x0 + 0.08, y0 - 0.5, mz, 0.16, kneeH + 0.5, d).box(x1 - 0.08, y0 - 0.5, mz, 0.16, kneeH + 0.5, d);
    // Interior concrete floor & raised planting tables packed with potted greenery visible through the glass.
    s.paint(0xb0aca4).slab([[x0 + 0.16, z0 + 0.16, x1 - 0.16, z0 + 0.16, x1 - 0.16, z1 - 0.16, x0 + 0.16, z1 - 0.16]], y0 + 0.05);
    const tables = ridgeAlongX ? Math.max(2, Math.floor(d / 2.8)) : Math.max(2, Math.floor(w / 2.8));
    for (let k = 0; k < tables; k++) {
      const t = (k + 0.5) / tables;
      const tx = ridgeAlongX ? mx : x0 + 0.8 + t * (w - 1.6), tz = ridgeAlongX ? z0 + 0.8 + t * (d - 1.6) : mz;
      const tw = ridgeAlongX ? w - 1.8 : 1.35, td = ridgeAlongX ? 1.35 : d - 1.8;
      s.paint(0x8e9396).box(tx, y0 + 0.75, tz, tw, 0.08, td);
      // Green plant masses on the benches.
      const count = Math.max(4, Math.floor((ridgeAlongX ? tw : td) / 0.8));
      for (let j = 0; j < count; j++) {
        const u = (j + 0.5) / count - 0.5;
        const px = tx + (ridgeAlongX ? u * (tw - 0.5) : (hash(j, k) - 0.5) * 0.4);
        const pz = tz + (ridgeAlongX ? (hash(k, j) - 0.5) * 0.4 : u * (td - 0.5));
        foliage.paint([0x3b6e26, 0x4f8431, 0x62963b, 0x2f5a1e][j % 4]).put(new THREE.DodecahedronGeometry(0.32 + hash(j, k, 2) * 0.18, 0), new THREE.Matrix4().makeTranslation(px, y0 + 1.15 + hash(j, k, 5) * 0.25, pz));
      }
    }

    // Translucent glass side walls.
    glass.paint(0xa6c4cc)
      .quad([x0, y0 + kneeH, z1], [x1, y0 + kneeH, z1], [x1, y0 + wallH, z1], [x0, y0 + wallH, z1])
      .quad([x1, y0 + kneeH, z0], [x0, y0 + kneeH, z0], [x0, y0 + wallH, z0], [x1, y0 + wallH, z0])
      .quad([x1, y0 + kneeH, z1], [x1, y0 + kneeH, z0], [x1, y0 + wallH, z0], [x1, y0 + wallH, z1])
      .quad([x0, y0 + kneeH, z0], [x0, y0 + kneeH, z1], [x0, y0 + wallH, z1], [x0, y0 + wallH, z0]);

    // Pitched gable glass roof + gable end triangles + aluminum mullions/rafters.
    frame.paint(0xbfc4c7);
    if (ridgeAlongX) {
      glass.quad([x0, y0 + wallH, z1], [x1, y0 + wallH, z1], [x1, y0 + ridgeH, mz], [x0, y0 + ridgeH, mz])
        .quad([x1, y0 + wallH, z0], [x0, y0 + wallH, z0], [x0, y0 + ridgeH, mz], [x1, y0 + ridgeH, mz])
        .quad([x0, y0 + wallH, z0], [x0, y0 + wallH, z1], [x0, y0 + ridgeH, mz], [x0, y0 + ridgeH, mz])
        .quad([x1, y0 + wallH, z1], [x1, y0 + wallH, z0], [x1, y0 + ridgeH, mz], [x1, y0 + ridgeH, mz]);
      // Ridge beam & eaves beams.
      frame.box(mx, y0 + ridgeH - 0.06, mz, w + 0.1, 0.12, 0.12);
      for (const z of [z0, z1]) frame.box(mx, y0 + wallH - 0.05, z, w + 0.1, 0.1, 0.1);
      // Aluminum wall mullions & roof rafters every 1.4m.
      const n = Math.max(3, Math.round(w / 1.4));
      for (let k = 0; k <= n; k++) {
        const x = x0 + w * k / n;
        for (const z of [z0, z1]) frame.box(x, y0 + kneeH, z, 0.07, wallH - kneeH, 0.09);
        const slopeL = Math.hypot(d / 2, ridgeH - wallH), ang = Math.atan2(ridgeH - wallH, d / 2);
        for (const e of [-1, 1]) {
          frame.put(new THREE.BoxGeometry(0.07, 0.09, slopeL), new THREE.Matrix4().makeRotationX(e * ang).premultiply(new THREE.Matrix4().makeTranslation(x, y0 + (wallH + ridgeH) / 2, mz + e * d / 4)));
        }
      }
      if (shaded) {
        // Dark shade-cloth draped over the roof & upper walls (matching greenhouse_yard.png).
        shade.paint(0x24282a)
          .quad([x0 + 0.2, y0 + wallH + 0.06, z1 + 0.05], [x1 - 0.2, y0 + wallH + 0.06, z1 + 0.05], [x1 - 0.2, y0 + ridgeH + 0.06, mz], [x0 + 0.2, y0 + ridgeH + 0.06, mz])
          .quad([x1 - 0.2, y0 + wallH + 0.06, z0 - 0.05], [x0 + 0.2, y0 + wallH + 0.06, z0 - 0.05], [x0 + 0.2, y0 + ridgeH + 0.06, mz], [x1 - 0.2, y0 + ridgeH + 0.06, mz]);
      }
    } else {
      glass.quad([x0, y0 + wallH, z0], [x0, y0 + wallH, z1], [mx, y0 + ridgeH, z1], [mx, y0 + ridgeH, z0])
        .quad([x1, y0 + wallH, z1], [x1, y0 + wallH, z0], [mx, y0 + ridgeH, z0], [mx, y0 + ridgeH, z1])
        .quad([x0, y0 + wallH, z1], [x1, y0 + wallH, z1], [mx, y0 + ridgeH, z1], [mx, y0 + ridgeH, z1])
        .quad([x1, y0 + wallH, z0], [x0, y0 + wallH, z0], [mx, y0 + ridgeH, z0], [mx, y0 + ridgeH, z0]);
      frame.box(mx, y0 + ridgeH - 0.06, mz, 0.12, 0.12, d + 0.1);
      for (const x of [x0, x1]) frame.box(x, y0 + wallH - 0.05, mz, 0.1, 0.1, d + 0.1);
      const n = Math.max(3, Math.round(d / 1.4));
      for (let k = 0; k <= n; k++) {
        const z = z0 + d * k / n;
        for (const x of [x0, x1]) frame.box(x, y0 + kneeH, z, 0.09, wallH - kneeH, 0.07);
        const slopeL = Math.hypot(w / 2, ridgeH - wallH), ang = Math.atan2(ridgeH - wallH, w / 2);
        for (const e of [-1, 1]) {
          frame.put(new THREE.BoxGeometry(slopeL, 0.09, 0.07), new THREE.Matrix4().makeRotationZ(-e * ang).premultiply(new THREE.Matrix4().makeTranslation(mx + e * w / 4, y0 + (wallH + ridgeH) / 2, z)));
        }
      }
      if (shaded) {
        shade.paint(0x24282a)
          .quad([x0 - 0.05, y0 + wallH + 0.06, z0 + 0.2], [x0 - 0.05, y0 + wallH + 0.06, z1 - 0.2], [mx, y0 + ridgeH + 0.06, z1 - 0.2], [mx, y0 + ridgeH + 0.06, z0 + 0.2])
          .quad([x1 + 0.05, y0 + wallH + 0.06, z1 - 0.2], [x1 + 0.05, y0 + wallH + 0.06, z0 + 0.2], [mx, y0 + ridgeH + 0.06, z0 + 0.2], [mx, y0 + ridgeH + 0.06, z1 - 0.2]);
      }
    }
    solids.box(x0, z0, x1, z1, y0 - 1, y0 + wallH);
  };

  // The surveyed CSUN greenhouse complex (5 gable bays matching campus.json footprints).
  glasshouse(253.9, 78.1, 271.5, 85.7, groundAt(262, 82), true, false);
  glasshouse(253.9, 85.8, 271.5, 93.4, groundAt(262, 89), true, true);
  glasshouse(276.5, 77.7, 282.8, 96.5, groundAt(279, 87), false, false);
  glasshouse(297.6, 87.8, 316.0, 93.8, groundAt(306, 90), true, false);
  glasshouse(297.6, 93.9, 316.0, 99.9, groundAt(306, 96), true, true);

  // Winding concrete Botanic Garden path (after botanic_garden.png).
  const pathPts: [number, number][] = [
    [224, 92], [231, 89.5], [237.5, 86], [242.5, 81.5], [245.5, 75.5], [248.5, 70], [252.5, 65], [258, 62],
  ];
  const pathMesh = new Shape().paint(0xd7d2c6);
  for (let i = 0; i < pathPts.length - 1; i++) {
    pathMesh.stripe(pathPts[i][0], pathPts[i][1], pathPts[i + 1][0], pathPts[i + 1][1], 1.75, 0.045);
  }
  // Branch path east toward the greenhouses & desert bed.
  pathMesh.stripe(242.5, 81.5, 251.5, 85.5, 1.5, 0.045);

  // Lush garden plantings along both sides of the winding path: ferns, palms, bright yellow blooms, desert cacti/agaves.
  const gardenShades = [0x3d6e29, 0x4f8334, 0x2f5a20, 0x61923d, 0x45742c];
  for (let i = 0; i < pathPts.length - 1; i++) {
    const [ax, az] = pathPts[i], [bx, bz] = pathPts[i + 1], l = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / l, nz = (bx - ax) / l;
    for (let k = 0; k < 3; k++) {
      const t = (k + 0.5) / 3;
      for (const side of [-1, 1]) {
        const d = 1.45 + hash(i, k, side + 4) * 2.2, x = ax + (bx - ax) * t + nx * side * d, z = az + (bz - az) * t + nz * side * d, y = groundAt(x, z);
        if (x > 252.6 && z > 77) continue;
        clump(foliage, x, y, z, 18, 0.85 + hash(x, z, 1) * 0.9, 0.7 + hash(x, z, 2) * 0.6, gardenShades, i * 31 + k * 7);
        // Bright yellow flower clusters (like the yellow blooms in botanic_garden.png).
        if (hash(x, z, 9) > 0.42) {
          for (let f = 0; f < 5; f++) {
            const fx = x + (hash(x, f, 1) - 0.5) * 0.8, fz = z + (hash(z, f, 2) - 0.5) * 0.8;
            foliage.paint(f % 2 ? 0xf2c929 : 0xe8a81c).put(new THREE.IcosahedronGeometry(0.11, 0), new THREE.Matrix4().makeTranslation(fx, y + 0.55 + hash(f, x) * 0.35, fz));
          }
        }
      }
    }
  }
  // Desert succulent / cactus / agave rock bed on the sunny south side of the garden (x: 236..251, z: 89..98).
  const desert = [235, 90, 251, 90, 251, 98.5, 235, 98.5];
  pathMesh.paint(0xc4ab89).drape([desert], 0.035, 2);
  for (let k = 0; k < 14; k++) {
    const x = 236.5 + hash(k, 1) * 13.5, z = 91.2 + hash(k, 2) * 6.4, y = groundAt(x, z);
    if (k < 6) {
      s.paint(0x9e9280); boulder(s, x, y + 0.16, z, 0.55 + hash(k, 3) * 0.4, 0.32 + hash(k, 4) * 0.22, 0.48 + hash(k, 5) * 0.35, k, k * 7);
    } else if (k < 10) {
      // Blue-green agave rosettes.
      clump(foliage, x, y, z, 16, 0.72, 0.75, [0x5d8476, 0x6f9686, 0x4c7164], k * 19);
    } else {
      // Columnar cactus clusters.
      const h = 1.2 + hash(k, 6) * 1.1;
      s.paint(0x4a7540).post(x, y, z, 0.12, h, 10, 0.14).post(x + 0.24, y + h * 0.45, z, 0.09, h * 0.45, 8).box(x + 0.12, y + h * 0.45, z, 0.24, 0.12, 0.12);
    }
  }

  // Timber entry arch & "CSUN BOTANIC GARDEN" sign at the west garden entrance.
  {
    const ex = 228.5, ez = 90.2, y = groundAt(ex, ez), yaw = 1.18, c = Math.cos(yaw), q = Math.sin(yaw);
    for (const side of [-1.75, 1.75]) {
      const px = ex + side * c, pz = ez - side * q;
      s.paint(0x5d412a).box(px, y - 0.2, pz, 0.18, 3.1, 0.18, yaw);
      solids.post(px, pz, 0.14, y + 3);
    }
    s.paint(0x6b4b32).box(ex, y + 2.85, ez, 4.0, 0.2, 0.24, yaw).box(ex, y + 3.05, ez, 4.25, 0.12, 0.45, yaw);
    s.paint(0x294228).box(ex, y + 2.52, ez, 3.3, 0.44, 0.14, yaw);
    group.add(signBoard('CSUN BOTANIC GARDEN', { x: ex + q * 0.1, y: y + 2.74, z: ez + c * 0.1, yaw, height: 0.165, ink: '#f2efe6' }));
    group.add(signBoard('CSUN BOTANIC GARDEN', { x: ex - q * 0.1, y: y + 2.74, z: ez - c * 0.1, yaw: yaw + Math.PI, height: 0.165, ink: '#f2efe6' }));
  }

  // Shaded garden bench overlooking the path & greenhouses.
  {
    const bx = 240.2, bz = 85.4, y = groundAt(bx, bz), yaw = 0.65;
    s.paint(0x6e4a2e).box(bx, y + 0.42, bz, 1.75, 0.06, 0.46, yaw).box(bx - Math.sin(yaw) * 0.24, y + 0.56, bz - Math.cos(yaw) * 0.24, 1.75, 0.36, 0.05, yaw);
    s.paint(0x2e3133).box(bx + Math.cos(yaw) * 0.7, y, bz - Math.sin(yaw) * 0.7, 0.07, 0.42, 0.42, yaw).box(bx - Math.cos(yaw) * 0.7, y, bz + Math.sin(yaw) * 0.7, 0.07, 0.42, 0.42, yaw);
    solids.turned(bx, bz, yaw, 0.88, 0.24, y, y + 0.5);
  }

  const glassMat = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.42,
    envMap: loadVehicleTextures().envMap, envMapIntensity: 1.1, side: THREE.DoubleSide, depthWrite: false,
  });
  const shadeMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, transparent: true, opacity: 0.72, side: THREE.DoubleSide });
  group.add(s.mesh(matte), frame.mesh(satin), foliage.mesh(bothSides), pathMesh.mesh(decal, false), glass.mesh(glassMat, false), shade.mesh(shadeMat, false));
  return group;
}

/** Matador Track & Field Complex: 8-lane white oval markings, start/finish lines, bleachers, timing booth, scoreboard, and stadium floodlights. */
function buildTrackComplex(): THREE.Group {
  const group = new THREE.Group(), paint = new Shape(), s = new Shape(), metal = new Shape();
  const track = campus.areas.find((a) => a.name === 'Matador Track & Field Complex');
  if (!track) return group;
  const [ox0, oz0, ox1, oz1] = ringBounds(track.rings[0]), [ix0, iz0, ix1, iz1] = ringBounds(track.rings[1]);
  const cx = (ox0 + ox1) / 2, cz = (oz0 + oz1) / 2, rIn = (ix1 - ix0) / 2, trackW = (ox1 - ox0) / 2 - rIn, halfS = (iz1 - iz0) / 2 - rIn;

  // Point along an oval lane at radius r.
  const oval = (r: number): [number, number][] => {
    const pts: [number, number][] = [], N = 28;
    // South arc (0 to PI)
    for (let k = 0; k <= N; k++) { const a = k / N * Math.PI; pts.push([cx + Math.cos(a) * r, cz + halfS + Math.sin(a) * r]); }
    // North arc (PI to 2*PI)
    for (let k = 0; k <= N; k++) { const a = Math.PI + k / N * Math.PI; pts.push([cx + Math.cos(a) * r, cz - halfS + Math.sin(a) * r]); }
    return pts;
  };

  // 9 crisp white lane lines defining the 8 running lanes.
  paint.paint(0xf0efe9);
  for (let lane = 0; lane <= 8; lane++) {
    const r = rIn + 0.15 + lane / 8 * (trackW - 0.3), pts = oval(r), w = lane === 0 || lane === 8 ? 0.12 : 0.065;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      paint.stripe(a[0], a[1], b[0], b[1], w, 0.065);
    }
  }
  // Main finish line on the west straightaway + 100m start line.
  paint.stripe(cx - rIn - 0.1, cz + halfS - 2, cx - rIn - trackW + 0.1, cz + halfS - 2, 0.18, 0.072);
  paint.stripe(cx - rIn - 0.1, cz - halfS + 2, cx - rIn - trackW + 0.1, cz - halfS + 2, 0.14, 0.072);
  // Staggered lane start ticks on the south curve.
  for (let lane = 1; lane < 8; lane++) {
    const r0 = rIn + 0.15 + lane / 8 * (trackW - 0.3), r1 = rIn + 0.15 + (lane + 1) / 8 * (trackW - 0.3);
    const a = 0.08 + lane * 0.095;
    paint.stripe(cx - Math.cos(a) * r0, cz + halfS + Math.sin(a) * r0, cx - Math.cos(a) * r1, cz + halfS + Math.sin(a) * r1, 0.1, 0.072);
  }
  // Long jump / triple jump runway & sand pit inside the east edge of the infield.
  paint.paint(0x9c4433).stripe(cx + rIn - 5, cz - 35, cx + rIn - 5, cz + 15, 1.35, 0.055);
  paint.paint(0xdac59b).drape([[cx + rIn - 6.6, cz + 15, cx + rIn - 3.4, cz + 15, cx + rIn - 3.4, cz + 24.5, cx + rIn - 6.6, cz + 24.5]], 0.06, 2);

  // Low aluminum spectator bleachers + timing/press booth along the west embankment.
  {
    const bx = ox0 - 4.2, bz = cz, len = 34;
    for (let row = 0; row < 5; row++) {
      const rx = bx - row * 0.85, y = groundAt(rx, bz) + 0.45 + row * 0.48;
      metal.paint(0xc7ccd0).box(rx, y, bz, 0.42, 0.07, len).paint(0x9ca2a8).box(rx + 0.28, y - 0.28, bz, 0.34, 0.05, len);
      for (let k = -4; k <= 4; k++) metal.paint(0x6c7278).box(rx, groundAt(rx, bz + k * 4) - 0.3, bz + k * 4, 0.1, y - groundAt(rx, bz + k * 4) + 0.3, 0.1);
    }
    solids.box(bx - 4.2, bz - len / 2, bx + 0.5, bz + len / 2, groundAt(bx, bz) - 1, groundAt(bx, bz) + 3.2);
    // Compact press / timing booth behind the bleachers.
    const px = bx - 6.4, py = groundAt(px, bz);
    s.paint(0xd8d2c6).box(px, py - 0.5, bz, 3.6, 3.4, 9.2).paint(0x283640).box(px + 1.82, py + 1.35, bz, 0.08, 1.25, 7.2);
    s.paint(0x9e1b26).box(px, py + 2.85, bz, 3.9, 0.35, 9.6);
    solids.box(px - 2, bz - 4.8, px + 2, bz + 4.8, py - 1, py + 3.4);
  }

  // North-end CSUN Matadors scoreboard.
  {
    const sx = cx, sz = oz0 - 5.5, y = groundAt(sx, sz);
    metal.paint(0x3a3e42).post(sx - 4.2, y - 0.4, sz, 0.2, 6.2, 10).post(sx + 4.2, y - 0.4, sz, 0.2, 6.2, 10);
    s.paint(0x1b1e22).box(sx, y + 3.4, sz, 11.4, 3.8, 0.45);
    s.paint(0xb81d2c).box(sx, y + 6.3, sz, 11.6, 1.05, 0.52);
    // Digital LED readout boxes on the board face.
    s.paint(0x252a30).box(sx - 3.2, y + 4.1, sz + 0.25, 3.2, 1.8, 0.05).box(sx + 3.2, y + 4.1, sz + 0.25, 3.2, 1.8, 0.05).box(sx, y + 4.4, sz + 0.25, 2.2, 1.4, 0.05);
    group.add(signBoard('CSUN MATADORS', { x: sx, y: y + 6.82, z: sz + 0.3, yaw: 0, height: 0.52, ink: '#ffffff', glow: true }));
    group.add(signBoard('MATADOR TRACK & FIELD', { x: sx, y: y + 5.75, z: sz + 0.3, yaw: 0, height: 0.34, ink: '#f2e8cf' }));
    solids.post(sx - 4.2, sz, 0.25, y + 6.2);
    solids.post(sx + 4.2, sz, 0.25, y + 6.2);
    solids.box(sx - 5.8, sz - 0.35, sx + 5.8, sz + 0.35, y + 3.4, y + 7.4);
  }

  // Four tall stadium floodlight towers around the track bowl.
  for (const [lx, lz, yaw] of [
    [ox0 - 8, cz - 58, 1.05], [ox0 - 8, cz + 58, 2.05],
    [ox1 + 8, cz - 58, -1.05], [ox1 + 8, cz + 58, -2.05],
  ] as const) {
    const y = groundAt(lx, lz);
    metal.paint(0x888f96).post(lx, y - 0.4, lz, 0.22, 22.5, 10, 0.42);
    // Floodlight head crossbar + lamp rows.
    metal.paint(0xcfd4d8).box(lx, y + 21.6, lz, 4.8, 0.28, 0.28, yaw).box(lx, y + 22.5, lz, 4.8, 0.28, 0.28, yaw);
    for (let k = -3; k <= 3; k++) {
      const c = Math.cos(yaw), q = Math.sin(yaw);
      s.paint(0xeff2f4).box(lx + k * 0.68 * c, y + 21.85, lz - k * 0.68 * q, 0.42, 0.46, 0.32, yaw);
    }
    solids.post(lx, lz, 0.45, y + 22);
  }

  group.add(paint.mesh(decal, false), s.mesh(matte), metal.mesh(satin));
  return group;
}

export function buildGrounds(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'grounds';
  group.add(buildObservatories(), buildDuckPond(), buildBotanicGarden(), buildTrackComplex());
  return group;
}

export function updateGrounds(time: number): void {
  for (const d of ducks) {
    const a = d.phase + time * d.speed;
    const x = d.cx + Math.cos(a) * d.rx, z = d.cz + Math.sin(a) * d.rz;
    const vx = -Math.sin(a) * d.rx * d.speed, vz = Math.cos(a) * d.rz * d.speed;
    d.group.position.set(x, d.y + Math.sin(time * 2.6 + d.phase) * 0.018, z);
    d.group.rotation.y = Math.atan2(vx, vz);
  }
}
