/** Hand-made parts that give well-known buildings their look, placed on the surveyed walls after photographs. */
import * as THREE from 'three';
import { campus, groundAt, ringArea, type Building } from './campus';
import { matte, Shape } from './mesh';
import { signBoard } from './signs';
import { solids } from './solids';

const building = (name: RegExp): Building => campus.buildings.find((b) => b.name && name.test(b.name))!;
const satin = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.35, side: THREE.DoubleSide });

/** The spot on a building's walls nearest to a point, facing out, at a height that wall reaches. */
function wallAt(b: Building, x: number, z: number, y: number): { x: number; z: number; yaw: number } {
  let best = 1e9, out = { x, z, yaw: 0 };
  for (const t of b.tiers) {
    if (t.y < y || (t.from ?? -99) > y) continue;
    const r = t.rings[0], s = Math.sign(ringArea(r));
    for (let i = 0; i < r.length; i += 2) {
      const j = (i + 2) % r.length, dx = r[j] - r[i], dz = r[j + 1] - r[i + 1], l = Math.hypot(dx, dz);
      if (l < 3) continue;
      const k = Math.max(0, Math.min(1, ((x - r[i]) * dx + (z - r[i + 1]) * dz) / (l * l))), px = r[i] + dx * k, pz = r[i + 1] + dz * k, d = Math.hypot(px - x, pz - z), nx = dz / l * s, nz = -dx / l * s;
      if (d < best && (x - px) * nx + (z - pz) * nz >= -0.01) { best = d; out = { x: px + nx * 0.12, z: pz + nz * 0.12, yaw: Math.atan2(nx, nz) }; }
    }
  }
  return out;
}

export function buildArchitecture(): THREE.Group {
  const group = new THREE.Group(), s = new Shape(), metal = new Shape();
  group.name = 'architecture';
  const letters = (text: string, b: Building, x: number, z: number, y: number, height: number, ink: string, glow = false): void => { group.add(signBoard(text, { ...wallAt(b, x, z, y), y, height, ink, glow })); };

  // The Soraya: a louvred canopy on tall white fins, open to the pool, with the glass lobby behind.
  {
    const y0 = groundAt(56, 380), top = 12.3, X0 = 53.6, X1 = 86, Z0 = 352.6, Z1 = 412.6;
    metal.paint(0xe4e6e5);
    const blade = (x: number, z: number, yaw: number): void => { const y = groundAt(x, z) - 0.2; metal.box(x, y, z, 0.16, top - y, 0.75, yaw); solids.turned(x, z, yaw, 0.12, 0.4, y, top); };
    for (let z = Z0 + 1; z < Z1; z += 2.3) blade(X0 + 0.5, z, Math.PI / 2 + 0.35);
    for (let x = X0 + 2.6; x < X1; x += 2.3) blade(x, Z1 - 0.5, 0.35);
    const slats = (x0: number, z0: number, x1: number, z1: number): void => {
      for (const y of [top, top + 0.62]) { metal.box((x0 + x1) / 2, y, z0, x1 - x0, 0.14, 0.22).box((x0 + x1) / 2, y, z1, x1 - x0, 0.14, 0.22).box(x0, y, (z0 + z1) / 2, 0.22, 0.14, z1 - z0).box(x1, y, (z0 + z1) / 2, 0.22, 0.14, z1 - z0); }
      for (let z = z0 + 0.6; z < z1; z += 0.6) metal.box((x0 + x1) / 2, top + 0.1, z, x1 - x0, 0.3, 0.05);
      for (let x = x0 + 3; x < x1; x += 3) metal.box(x, top + 0.02, (z0 + z1) / 2, 0.1, 0.5, z1 - z0);
      solids.box(x0, z0, x1, z1, top, top + 0.7);
    };
    slats(X0 - 2.6, Z0 - 1, 69, Z1 + 2.2); slats(69, 405, X1, Z1 + 2.2);
    const soraya = building(/Soraya/);
    group.add(signBoard('THE SORAYA', { x: 62, y: top + 0.42, z: Z1 + 2.36, yaw: 0, height: 0.75, ink: '#3b4148' }));
    letters('VALLEY PERFORMING ARTS CENTER', soraya, 168, 372, y0 + 6.4, 0.5, '#5b5e60');
  }

  // Manzanita Hall: a white roof that sweeps up over the glass front, on slanting pairs of columns.
  {
    const x0 = -110, x1 = -15, line = (t: number): [number, number] => [198 - t * 19.5, 11.2 + 0.4 * t + 4.6 * t ** 2.6], n = 16;
    for (let k = 0; k < n; k++) {
      const [za, ya] = line(k / n), [zb, yb] = line((k + 1) / n);
      metal.paint(0xeeeeea).quad([x0, ya + 0.3, za], [x1, ya + 0.3, za], [x1, yb + 0.3, zb], [x0, yb + 0.3, zb]).paint(0xe6ddcf).quad([x0, yb - 0.12, zb], [x1, yb - 0.12, zb], [x1, ya - 0.12, za], [x0, ya - 0.12, za]);
      metal.paint(0xdedfdc).quad([x1, ya - 0.12, za], [x1, yb - 0.12, zb], [x1, yb + 0.3, zb], [x1, ya + 0.3, za]).quad([x0, yb - 0.12, zb], [x0, ya - 0.12, za], [x0, ya + 0.3, za], [x0, yb + 0.3, zb]);
    }
    const [ze, ye] = line(1); metal.quad([x0, ye - 0.12, ze], [x0, ye + 0.3, ze], [x1, ye + 0.3, ze], [x1, ye - 0.12, ze]);
    solids.box(x0, ze, x1, 192, 11.9, 12.4);
    for (let x = -104; x <= -18; x += 5.7) {
      const z = 181.6, y = groundAt(x, z), open = x > -30, foot = open ? 3.6 : 1.1, [, roof] = line((198 - z) / 19.5);
      s.paint(0xc9b48f).box(x, y - 0.4, z, 1.0, foot + 0.4, 1.0); solids.box(x - 0.5, z - 0.5, x + 0.5, z + 0.5, y - 1, y + foot);
      metal.paint(0xdfe1e0);
      for (const e of [-1, 1]) {
        const a = new THREE.Vector3(x + e * 0.2, y + foot, z), b = new THREE.Vector3(x + e * 1.35, roof, z - 0.5), way = b.clone().sub(a), l = way.length();
        metal.put(new THREE.CylinderGeometry(0.13, 0.16, l, 10), new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.normalize()), new THREE.Vector3(1, 1, 1)));
      }
    }
    letters('MANZANITA HALL', building(/Manzanita/), -100, 180, 5, 0.6, '#4a4036');
  }

  // Student Recreation Center: the slanted glass box on the roof, the leaning grey prow, the lettering.
  {
    const src = building(/Student Recreation/), y = 16.4;
    const box = (x0: number, z0: number, x1: number, z1: number, a: number, b: number, lean: [number, number], hex: number): void => {
      const p = (x: number, z: number, up: number): THREE.Vector3Tuple => [x + (up ? lean[0] : 0), up ? b : a, z + (up ? lean[1] : 0)];
      metal.paint(hex).quad(p(x0, z1, 0), p(x1, z1, 0), p(x1, z1, 1), p(x0, z1, 1)).quad(p(x1, z0, 0), p(x0, z0, 0), p(x0, z0, 1), p(x1, z0, 1)).quad(p(x1, z1, 0), p(x1, z0, 0), p(x1, z0, 1), p(x1, z1, 1)).quad(p(x0, z0, 0), p(x0, z1, 0), p(x0, z1, 1), p(x0, z0, 1)).quad(p(x0, z1, 1), p(x1, z1, 1), p(x1, z0, 1), p(x0, z0, 1)).quad(p(x0, z0, 0), p(x1, z0, 0), p(x1, z1, 0), p(x0, z1, 0));
    };
    const glass = new Shape(), pane = (points: THREE.Vector3Tuple[]): void => { glass.paint(0x31505c).quad(points[0], points[1], points[2], points[3]); };
    // The glass box at the north end.
    box(406, -122, 425, -108, y, y + 5, [0, -1.4], 0xb9bfc4);
    pane([[424.4, y + 0.7, -122.25], [413, y + 0.7, -122.25], [413, y + 4.5, -123.32], [424.4, y + 4.5, -123.32]]); pane([[425.05, y + 0.7, -110], [425.05, y + 0.7, -121.6], [425.05, y + 4.5, -122.6], [425.05, y + 4.5, -111]]);
    metal.paint(0x8d959b); for (let k = 1; k < 8; k++) metal.box(413 + k * 1.43, y + 0.6, -122.85, 0.07, 4.1, 0.95); for (const h of [1.9, 3.2]) metal.box(418.7, y + h, -122.35 - h * 0.28, 11.4, 0.07, 0.1);
    // The prow at the south-west corner leans out over the walk.
    box(381.6, -2, 392, 19.6, 4.6, 17.6, [-2.6, 2.2], 0xaeb5ba);
    pane([[383, 7, 20.35], [390, 7, 20.35], [388.1, 15.8, 21.75], [381.1, 15.8, 21.75]]);
    pane([[380.6, 7.2, 3], [380.6, 7.2, 15], [379.2, 15.2, 16.4], [379.2, 15.2, 4.4]]);
    s.paint(0x9c1f2a).box(386.5, groundAt(386, 12), 9, 5.4, 4.6 - groundAt(386, 12), 18);
    solids.box(381.6, -2, 392, 19.6, 4.6, 17.6); solids.box(383.8, 0, 389.2, 18, groundAt(386, 12) - 1, 4.6);
    group.add(glass.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.12, metalness: 0.5, side: THREE.DoubleSide })));
    letters('STUDENT RECREATION CENTER', src, 412, -128, 14.6, 0.95, '#e9ebec');
    // The banner on the east side.
    const on = wallAt(src, 432, -90, 9), nx = Math.sin(on.yaw), nz = Math.cos(on.yaw), at = (u: number): [number, number] => [on.x + u * nz + nx * 0.05, on.z - u * nx + nz * 0.05];
    { const [X, Z] = at(0); s.paint(0xcfe5e6).box(X, 5.2, Z, 21, 9.4, 0.12, on.yaw).paint(0xb3202c).box(X + nx * 0.03, 12.9, Z + nz * 0.03, 21, 1.7, 0.12, on.yaw).paint(0x22262a).box(X + nx * 0.03, 5.2, Z + nz * 0.03, 21, 1.1, 0.12, on.yaw); }
    const put = (text: string, h: number, size: number, ink: string): void => { const [X, Z] = at(-3); group.add(signBoard(text, { x: X + nx * 0.12, y: h, z: Z + nz * 0.12, yaw: on.yaw, height: size, ink })); };
    put('WELCOME TO YOUR', 11.7, 0.55, '#4d5a60'); put('UNIVERSITY', 10.4, 1.15, '#b3202c'); put('STUDENT UNION', 8.8, 1.15, '#b3202c'); put('WHERE MATADORS BELONG', 7.2, 0.5, '#4d5a60');
  }

  // Sierra Tower: the clock on the blank north end, and slots in the slab.
  {
    const x = -79.6, y = 27.2, tower = building(/^Sierra Tower/), at = wallAt(tower, x, 40, 20), Z = at.z - 0.02;
    s.paint(0x3a3a38);
    for (let k = 0; k < 12; k++) { const a = k / 12 * 6.283, l = k % 3 ? 0.32 : 0.55; s.put(new THREE.BoxGeometry(0.1, l, 0.08), new THREE.Matrix4().makeRotationZ(a).premultiply(new THREE.Matrix4().makeTranslation(x + -Math.sin(a) * 1.35, y + Math.cos(a) * 1.35, Z))); }
    for (const [a, l, w] of [[1.95, 0.8, 0.13], [-0.9, 1.15, 0.09]]) s.put(new THREE.BoxGeometry(w, l, 0.08), new THREE.Matrix4().makeRotationZ(a).premultiply(new THREE.Matrix4().makeTranslation(x - Math.sin(a) * l / 2, y + Math.cos(a) * l / 2, Z - 0.04)));
    for (let k = 0; k < 8; k++) s.paint(0x2c3338).box(-85, 1.6 + k * 3.55, Z + 0.02, 1.5, 1.9, 0.08);
  }

  // Extended University Commons.
  letters('EXTENDED UNIVERSITY COMMONS', building(/Extended University/), -300, -80, 5.9, 0.75, '#f0f0ec');
  letters('BAYRAMIAN HALL', building(/Bayramian/), -120, -40, 6.0, 0.6, '#4a463e');
  letters('Students Today-Matadors Forever.', building(/^University Student Union/), 256, -36, 5.1, 0.42, '#33373a');
  // The tall banner on the glass corner of the Sol Center.
  {
    const sol = building(/^Sol Center/);
    for (const [x, z, w] of [[203, -34, 14]] as const) {
      const a = wallAt(sol, x, z, 11), nx = Math.sin(a.yaw), nz = Math.cos(a.yaw);
      s.paint(0x8fd0d2).box(a.x, 5.6, a.z, w, 8.2, 0.1, a.yaw).paint(0xb3202c).box(a.x + nx * 0.02, 12.2, a.z + nz * 0.02, w, 2, 0.1, a.yaw).paint(0x202326).box(a.x + nx * 0.02, 4.9, a.z + nz * 0.02, w, 1.3, 0.1, a.yaw);
      const put = (text: string, y: number, h: number, ink: string): void => { group.add(signBoard(text, { x: a.x + nx * 0.12, y, z: a.z + nz * 0.12, yaw: a.yaw, height: h, ink })); };
      put('WELCOME TO YOUR', 11.3, 0.4, '#3f4a50'); put('UNIVERSITY', 10.2, 0.85, '#b3202c'); put('STUDENT UNION', 9, 0.75, '#b3202c'); put('WHERE MATADORS BELONG', 7.9, 0.35, '#3f4a50'); put('CSUN', 5.5, 0.7, '#ffffff');
    }
  }

  // The round stair of the B3 parking structure: white hoops on eight columns that flare to a flat cap.
  {
    const x = -235.4, z = 79.6, y = groundAt(-229, 79) - 0.3, top = 18.6, R = 5.7;
    metal.paint(0xdcdfe0);
    const hoop = (h: number, r: number, tube: number): void => { metal.put(new THREE.TorusGeometry(r, tube, 6, 48), new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(x, h, z)); };
    for (let h = y + 3.2; h < top - 2.6; h += 0.62) if (Math.floor((h - y) / 0.62) % 5 !== 4) hoop(h, R, 0.06);
    for (let k = 0; k < 8; k++) {
      const a = k / 8 * 6.283 + 0.3, on = (r: number, h: number): THREE.Vector3 => new THREE.Vector3(x + Math.cos(a) * r, h, z + Math.sin(a) * r);
      metal.put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([on(R + 0.1, y), on(R + 0.1, top - 6), on(R + 0.2, top - 2.6), on(R + 1.3, top)]), 20, 0.2, 8));
      solids.post(x + Math.cos(a) * R, z + Math.sin(a) * R, 0.25, top);
    }
    metal.post(x, top, z, R + 1.6, 0.45, 40, R + 1.35).post(x, top - 0.02, z, R + 1.35, 0.03, 40);
    metal.put(new THREE.CircleGeometry(R + 1.35, 40), new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(x, top - 0.03, z));
    // The stair winding up inside.
    s.paint(0xb9b5ac).post(x, y, z, 0.35, top - y, 10); for (let k = 0; k < 88; k++) { const a = k * 0.26; s.box(x + Math.cos(a) * 2.4, y + k * 0.2, z + Math.sin(a) * 2.4, 4, 0.12, 0.95, -a); }
  }
  group.add(s.mesh(matte), metal.mesh(satin));
  return group;
}
