/** The art of the campus, modelled after photographs: the Earthquake Garden, the "csun" letters, the matador, the Prator fountain and others. */
import * as THREE from 'three';
import { bakeFigure } from '../people/figures';
import { groundAt, hash } from './campus';
import { matte, Shape } from './mesh';
import { signBoard } from './signs';
import { solids } from './solids';

type P3 = THREE.Vector3Tuple;
const bothSides = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide });
const steel = new THREE.MeshStandardMaterial({ color: 0xd3d7da, roughness: 0.25, metalness: 0.85 });
/** Where the letters stand, and which way they are read. */
export const LETTERS = { x: 522, z: 405, yaw: 2.356 };
/** Local axes at a spot: u to the reader's right, v towards the reader. */
const frame = (x: number, z: number, yaw: number) => (u: number, v: number): [number, number] => [x + u * Math.cos(yaw) + v * Math.sin(yaw), z - u * Math.sin(yaw) + v * Math.cos(yaw)];

/** A bent pipe with flat ends. */
function pipe(s: Shape, path: P3[], r: number, sides = 14, steps = path.length * 6): void {
  const curve = new THREE.CatmullRomCurve3(path.map((p) => new THREE.Vector3(...p)));
  s.put(new THREE.TubeGeometry(curve, steps, r, sides));
  for (const t of [0, 1]) {
    const at = curve.getPoint(t), way = curve.getTangent(t).multiplyScalar(t ? 1 : -1);
    s.put(new THREE.CircleGeometry(r, sides), new THREE.Matrix4().compose(at, new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), way), new THREE.Vector3(1, 1, 1)));
  }
}
/** A part of a flat ring laid on the ground, standing `h` proud of it. */
function band(s: Shape, cx: number, cz: number, r0: number, r1: number, h: number, a0 = 0, a1 = Math.PI * 2): void {
  const n = Math.max(6, Math.ceil((a1 - a0) * r1 / 0.45)), at = (a: number, r: number, up: number): P3 => { const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r; return [x, groundAt(x, z) + up, z]; };
  for (let i = 0; i < n; i++) {
    const a = a0 + (a1 - a0) * i / n, b = a0 + (a1 - a0) * (i + 1) / n;
    s.quad(at(b, r0, h), at(b, r1, h), at(a, r1, h), at(a, r0, h)).quad(at(b, r1, -0.1), at(a, r1, -0.1), at(a, r1, h), at(b, r1, h));
    if (r0 > 0) s.quad(at(a, r0, -0.1), at(b, r0, -0.1), at(b, r0, h), at(a, r0, h));
  }
  for (const [a, flip] of [[a0, true], [a1, false]] as const) {
    const [p, q] = flip ? [r1, r0] : [r0, r1];
    if (r0 > 0 && a1 - a0 < 6.2) s.quad(at(a, q, -0.1), at(a, p, -0.1), at(a, p, h), at(a, q, h));
  }
}
/** A lump of rock or broken concrete. */
function rock(s: Shape, x: number, y: number, z: number, w: number, h: number, d: number, yaw: number, seed: number): void {
  const g = new THREE.IcosahedronGeometry(1, 2), p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const a = p.getX(i), b = p.getY(i), c = p.getZ(i), k = 0.78 + 0.3 * hash(Math.round(a * 5) + seed, Math.round(b * 5), Math.round(c * 5));
    p.setXYZ(i, a * k * w, b * k * h, c * k * d);
  }
  g.computeVertexNormals();
  s.put(g, new THREE.Matrix4().makeRotationY(yaw).setPosition(x, y, z));
}
/** Tufts of long leaves. */
function lilies(s: Shape, spots: [number, number, number][], tall: number): void {
  for (const [x, y, z] of spots) for (let k = 0; k < 9; k++) {
    const a = hash(x, z, k) * 6.283, l = tall * (0.6 + 0.5 * hash(z, x, k)), c = Math.cos(a), q = Math.sin(a), w = 0.022, out = l * (0.45 + 0.35 * hash(x + z, k));
    s.paint([0x4d6a2e, 0x5c7a38, 0x3f5a28, 0x6b8742][Math.floor(hash(x, z, k + 40) * 4)]);
    const m: P3 = [x + c * out * 0.45, y + l * 0.72, z + q * out * 0.45], e: P3 = [x + c * out, y + l * 0.6, z + q * out];
    s.quad([x - q * w, y, z + c * w], [x + q * w, y, z - c * w], [m[0] + q * w, m[1], m[2] - c * w], [m[0] - q * w, m[1], m[2] + c * w]);
    s.quad([m[0] - q * w, m[1], m[2] + c * w], [m[0] + q * w, m[1], m[2] - c * w], e, e);
  }
}

/** The Lauretta Wasserstein Sculpture Garden: rings like those of a tremor, and pieces of the parking structure that fell in 1994. */
function earthquakeGarden(): THREE.Group {
  const group = new THREE.Group(), s = new Shape(), leaf = new Shape(), cx = 127.7, cz = 292.4, CLAY = 0x9c5a47, GREY = 0xa9a59c;
  // The floor in the middle, with a ring and a dot, then rings that drift apart as they grow.
  s.paint(0xb3afa7); band(s, cx, cz, 0, 0.95, 0.07); band(s, cx, cz, 1.25, 2.3, 0.07);
  s.paint(CLAY); band(s, cx, cz, 0.95, 1.25, 0.075); band(s, cx, cz, 2.3, 2.62, 0.08);
  s.paint(0x57524b); band(s, cx, cz, 0, 0.08, 0.085);
  s.paint(0xc9b48f);
  for (let k = 0; k < 14; k++) { const a = cx + 2.6 + k * 0.42, b = a + 0.42, w = (x: number): number => 0.95 + (x - cx) * 0.03, p = (x: number, side: number): P3 => { const z = cz - 0.2 + side * w(x); return [x, groundAt(x, z) + 0.035, z]; }; s.quad(p(a, 1), p(b, 1), p(b, -1), p(a, -1)); }
  s.paint(CLAY);
  band(s, cx + 0.3, cz + 0.1, 3.75, 4.1, 0.06); band(s, cx + 0.2, cz - 0.1, 5.1, 5.45, 0.06, -0.5, 4.1);
  band(s, cx + 0.5, cz - 0.6, 6.4, 6.75, 0.06, -1.1, 2.0); band(s, cx - 0.3, cz - 0.4, 6.7, 7.05, 0.09, 2.62, 4.5);
  band(s, cx + 0.8, cz - 1.2, 8.1, 8.45, 0.06, -1.0, 0.75);

  // "Column Under Pressure": a crushed column that rears up over a boulder, its hoops of steel laid bare.
  const base = groundAt(118.2, 288.7), way = new THREE.Vector3(0.86, 0, -0.51), side = new THREE.Vector3(0.51, 0, 0.86);
  const spine = new THREE.CatmullRomCurve3([[0, -0.05], [0.75, 0.42], [1.5, 1.15], [2.05, 2.05], [2.4, 3.0]].map(([a, y]) => new THREE.Vector3(118.2 + way.x * a, base + y, 288.7 + way.z * a)));
  const N = 30, W = 0.44, D = 0.31, rows: P3[][] = [], hoops: P3[][] = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N, o = spine.getPoint(t), up = spine.getTangent(t).cross(side).normalize(), ring: P3[] = [], hoop: P3[] = [], M = 16;
    for (let k = 0; k < M; k++) {
      const a = (k + 0.5) / M * 6.283, sq = 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))), u = Math.cos(a) * Math.min(sq, 1.25), v = Math.sin(a) * Math.min(sq, 1.25);
      const rough = 1 + (hash(i * 3.1, k * 1.7) - 0.5) * 0.17, put = (e: number): P3 => { const q = o.clone().addScaledVector(side, u * W * e).addScaledVector(up, v * D * e); return [q.x, q.y, q.z]; };
      ring.push(put(rough)); hoop.push(put(1.055));
    }
    rows.push(ring); hoops.push(hoop);
  }
  for (let i = 0; i < N; i++) for (let k = 0; k < 16; k++) {
    const j = (k + 1) % 16, crack = hash(i, k, 5);
    s.paint(crack < 0.07 ? 0x8f8572 : crack < 0.4 ? 0xb5ab98 : 0xc6bda9).quad(rows[i][k], rows[i][j], rows[i + 1][j], rows[i + 1][k]);
  }
  const top = spine.getPoint(1);
  s.paint(0x8f8777); for (let k = 0; k < 16; k++) s.quad(rows[N][k], rows[N][(k + 1) % 16], [top.x, top.y + 0.08, top.z], [top.x, top.y + 0.08, top.z]);
  s.paint(0x5c3626);
  for (let i = 1; i < N; i++) s.put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hoops[i].map((p) => new THREE.Vector3(...p)), true), 26, 0.011, 5));
  for (let k = 0; k < 11; k++) {
    const a = k / 11 * 6.283, x = top.x + side.x * Math.cos(a) * 0.38 + way.x * Math.sin(a) * 0.24, z = top.z + side.z * Math.cos(a) * 0.38 + way.z * Math.sin(a) * 0.24, to = 0.25 + hash(k, 3) * 0.3;
    pipe(s, [[x, top.y - 0.25, z], [x + (x - top.x) * 0.35, top.y + 0.24, z + (z - top.z) * 0.35], [top.x + (x - top.x) * 0.6, top.y + 0.3 + to, top.z + (z - top.z) * 0.6], [top.x - (x - top.x) * 0.5, top.y + 0.34 + to * 0.8, top.z - (z - top.z) * 0.5]], 0.021, 5, 12);
  }
  s.paint(0x6a625c); rock(s, 119.75, base + 0.15, 287.85, 1.15, 0.85, 0.8, 0.5, 3); rock(s, 120.75, base + 0.02, 287.6, 0.7, 0.5, 0.5, 0.1, 9);
  solids.turned(119.5, 287.9, 0.53, 1.5, 0.5, base - 1, base + 1.6);

  // "Post-Tension": the stump that carries the plaque.
  const px = 122.4, pz = 296.4, py = groundAt(px, pz);
  s.paint(0xb0a897); s.box(px, py - 0.2, pz, 0.95, 1.2, 0.5, 0.06).paint(0x9d9482); rock(s, px, py + 1, pz, 0.46, 0.16, 0.24, 0, 21); s.paint(0x877e6d); for (let k = 0; k < 7; k++) s.box(px - 0.4 + hash(k, 1) * 0.8, py + 0.05 + hash(k, 2) * 0.8, pz + 0.24, 0.012 + hash(k, 3) * 0.02, 0.1 + hash(k, 4) * 0.22, 0.03, 0.06);
  s.paint(0x5c3626); for (let k = 0; k < 7; k++) { const x = px - 0.36 + k * 0.12, l = 0.4 + hash(k, 8) * 0.5, b = hash(k, 11) - 0.5; pipe(s, [[x, py + 0.7, pz], [x + b * 0.2, py + 1.25 + l * 0.5, pz + b * 0.2], [x + b * 0.7, py + 1.2 + l, pz + b * 0.6], [x + b * 1.3, py + 1.0 + l, pz + b * 0.8]], 0.017, 5, 12); }
  s.paint(0x9b9a98).box(px, py + 0.2, pz + 0.3, 0.44, 0.52, 0.03, 0.06).paint(0x7d4432).box(px, py + 0.225, pz + 0.31, 0.4, 0.47, 0.03, 0.06);
  solids.box(px - 0.55, pz - 0.35, px + 0.55, pz + 0.35, py - 1, py + 1.4);

  // The two "Rubble Benches", one with a bite out of its middle.
  for (const [x, z, yaw, bite] of [[132.4, 295.9, 0.75, true], [126.2, 297.3, -0.12, false]] as const) {
    const y = groundAt(x, z), on = frame(x, z, yaw), n = 14, L = 2.3, hgt = (u: number): number => 0.62 + 0.03 * hash(u * 9, x) - (bite ? 0.2 * Math.exp(-(((u + 0.05) / 0.22) ** 2)) : 0);
    const at = (u: number, v: number, h: number): P3 => { const [X, Z] = on(u, v); return [X, y + h, Z]; };
    for (let k = 0; k < n; k++) {
      const a = (k / n - 0.5) * L, b = ((k + 1) / n - 0.5) * L, broken = bite && Math.abs((a + b) / 2) < 0.35;
      s.paint(broken ? 0x8b8378 : 0xd0ccc2).quad(at(a, 0.3, hgt(a)), at(b, 0.3, hgt(b)), at(b, -0.3, hgt(b)), at(a, -0.3, hgt(a)));
      s.paint(hash(k, x) < 0.25 ? 0x938b7e : GREY).quad(at(a, 0.31, -0.2), at(b, 0.31, -0.2), at(b, 0.3, hgt(b)), at(a, 0.3, hgt(a))).quad(at(b, -0.31, -0.2), at(a, -0.31, -0.2), at(a, -0.3, hgt(a)), at(b, -0.3, hgt(b)));
    }
    for (const e of [-1, 1]) s.quad(at(e * L / 2, e * 0.3, -0.2), at(e * L / 2, -e * 0.3, -0.2), at(e * L / 2, -e * 0.3, hgt(e * L / 2)), at(e * L / 2, e * 0.3, hgt(e * L / 2)));
    const [X, Z] = on(0.75, 0.32); s.paint(0x6d3a2c).box(X, y + 0.3, Z, 0.34, 0.14, 0.03, yaw);
    solids.turned(x, z, yaw, L / 2, 0.3, y - 0.5, y + 0.55);
  }
  // The dense cypress beside the column: thousands of short sprays on a tall egg.
  const tx = 121.6, tz = 290.4, ty = groundAt(tx, tz);
  const girth = (h: number): number => 2.0 * Math.min(1, (h + 0.06) * 6) ** 0.6 * (1 - h) ** 0.72, TALL = 5.6;
  leaf.paint(0x263d1e); for (let k = 0; k < 12; k++) leaf.post(tx, ty + k / 12 * TALL, tz, girth((k + 1) / 12) * 0.86, TALL / 12, 14, girth(k / 12) * 0.86);
  for (let k = 0; k < 6500; k++) {
    const h = 1 - Math.sqrt(1 - (k + 0.5) / 6500), a = hash(k, 77) * 6.283, r = girth(h), x = tx + Math.cos(a) * r, z = tz + Math.sin(a) * r, y = ty + 0.05 + h * TALL, w = 0.035 + hash(k, 1) * 0.04, l = 0.25 + hash(k, 2) * 0.25, c = -Math.sin(a) * w, q = Math.cos(a) * w, o = 0.1 + hash(k, 3) * 0.12;
    leaf.paint([0x4a7032, 0x5a8238, 0x68923f, 0x3d5e2a][k % 4]).quad([x - c, y - 0.05, z - q], [x + c, y - 0.05, z + q], [x + Math.cos(a) * o + c * 0.3, y + l, z + Math.sin(a) * o + q * 0.3], [x + Math.cos(a) * o - c * 0.3, y + l, z + Math.sin(a) * o - q * 0.3]);
  }
  solids.post(tx, tz, 1.6, ty + 5);
  group.add(s.mesh(matte), leaf.mesh(bothSides));
  return group;
}

/** John Banks's "csun" of 1973, by name the noodles: white pipes in a bed of day lilies. */
function letters(): THREE.Group {
  const group = new THREE.Group(), s = new Shape(), leaf = new Shape(), { x, z, yaw } = LETTERS, on = frame(x, z, yaw), y = groundAt(x, z), K = 1.18, R = 0.215 * K;
  const path = (points: P3[]): P3[] => points.map(([u, h, v]) => { const [X, Z] = on(u * K, v * K); return [X, y + 0.35 + h * K, Z]; });
  const draw = (points: P3[], r = R): void => pipe(s, path(points), r, 18, points.length * 8);
  s.paint(0xdedbd2);
  // c, twice, one behind the other and meeting at the tips.
  for (const back of [0, 1]) draw(Array.from({ length: 9 }, (_, k): P3 => { const a = 0.75 + k / 8 * 4.75, part = Math.sin(k / 8 * Math.PI); return [-3.25 + Math.cos(a) * 0.98 + back * 0.3 * part, 1.28 + Math.sin(a) * 1.12, 0.3 - back * 0.62 * part]; }));
  // s, with a doubled head.
  draw([[-0.45, 2.02, 0.12], [-0.85, 2.36, 0.12], [-1.4, 2.2, 0.1], [-1.55, 1.68, 0.05], [-1.1, 1.22, 0], [-0.62, 0.82, 0], [-0.55, 0.3, 0], [-1, 0.04, 0], [-1.6, 0.06, 0]]);
  draw([[-0.12, 1.98, -0.3], [-0.55, 2.24, -0.32], [-1.05, 2.06, -0.24], [-1.38, 1.62, -0.05]], R * 0.96);
  // u, two uprights that only meet underground.
  draw([[0.42, 2.2, -0.12], [0.44, 1.95, 0.1], [0.46, 1.1, 0.12], [0.52, 0.2, 0.08], [0.8, -0.1, 0]]); draw([[1.62, 2.22, -0.2], [1.6, 1.95, 0.02], [1.58, 1.1, 0.06], [1.52, 0.2, 0.04], [1.2, -0.1, 0]]);
  // n, whose stem curls over at the top.
  draw([[2.28, 1.92, 0.42], [2.36, 2.3, 0.32], [2.64, 2.3, 0.08], [2.7, 1.8, 0], [2.68, 0.9, 0], [2.68, -0.2, 0]]); draw([[2.62, 1.95, -0.02], [2.95, 2.34, -0.05], [3.5, 2.34, -0.05], [3.98, 1.95, -0.05], [4.08, 1.2, -0.05], [4.08, -0.2, -0.05]]);
  // The low white wall, and its bed.
  const rim: [number, number][] = [[-6.7, -2.3], [-6.7, 2.3], [6.8, 2.3], [6.8, -2.4]], ring = rim.flatMap(([u, v]) => on(u, v));
  s.paint(0xe4e1d8);
  rim.forEach(([u, v], i) => { const [q, w] = rim[(i + 1) % rim.length], [ax, az] = on(u, v), [bx, bz] = on(q, w), l = Math.hypot(bx - ax, bz - az), t = -Math.atan2(bz - az, bx - ax); s.box((ax + bx) / 2, y - 0.8, (az + bz) / 2, l + 0.24, 1.28, 0.26, t); });
  s.paint(0x4a3b2b).slab([ring], y + 0.34);
  solids.add([ring], y - 1, y + 0.45);
  const spots: [number, number, number][] = [], lawn: P3[] = [];
  for (let k = 0; k < 520; k++) { const u = -6.4 + hash(k, 1) * 12.8, v = -2 + hash(k, 2) * 4.1, [X, Z] = on(u, v); (k % 9 ? spots : lawn).push([X, y + 0.33, Z]); }
  lilies(leaf, spots, 0.72);
  for (const [X, Y, Z] of lawn) { leaf.paint(0xe0a92e); for (let k = 0; k < 5; k++) { const a = k * 1.257, c = Math.cos(a) * 0.09, q = Math.sin(a) * 0.09; leaf.quad([X, Y + 0.72, Z], [X + c - q * 0.4, Y + 0.8, Z + q + c * 0.4], [X + c * 1.3, Y + 0.84, Z + q * 1.3], [X + c + q * 0.4, Y + 0.8, Z + q - c * 0.4]); } }
  for (const u of [-3.2, -1, 0.5, 1.6, 2.7, 4.1]) { const [X, Z] = on(u * K, 0); solids.post(X, Z, u < -2 ? 0.9 : u < 0 ? 0.6 : 0.25, y + 2.6); }
  group.add(s.mesh(matte), leaf.mesh(bothSides));
  return group;
}

/** Jon Hair's bronze of 2011: a matador at rest on a tall black wedge, the cape trailing from both hands. */
function matador(): THREE.Group {
  const x = 139.8, z = -41.2, y = groundAt(x, z), group = new THREE.Group(), s = new Shape(), H = 2.05, LIFT = 0.12;
  s.paint(0xcdbfa4).drape([[x - 6.4, z - 5.6, x + 5.4, z - 5.6, x + 5.4, z + 5.6, x - 6.4, z + 5.6]], 0.05, 1.5).paint(0xc0b196).box(x, y - 0.6, z, 4.6, 0.6 + LIFT, 4.6);
  s.paint(0x8c6250); s.drape([[x - 1.1, z + 5.6, x + 1.1, z + 5.6, x + 1.1, z + 11, x - 1.1, z + 11]], 0.05, 1.2);
  const W = 1.6, T = 0.88, D = 1.05, E = 0.62, p = (a: number, up: number, c: number): P3 => up ? [x + a * T, y + LIFT + H, z + c * E] : [x + a * W, y + LIFT, z + c * D];
  const black = new Shape().paint(0x282b30);
  black.quad(p(-1, 0, 1), p(1, 0, 1), p(1, 1, 1), p(-1, 1, 1)).quad(p(1, 0, -1), p(-1, 0, -1), p(-1, 1, -1), p(1, 1, -1)).quad(p(1, 0, 1), p(1, 0, -1), p(1, 1, -1), p(1, 1, 1)).quad(p(-1, 0, -1), p(-1, 0, 1), p(-1, 1, 1), p(-1, 1, -1)).quad(p(-1, 1, 1), p(1, 1, 1), p(1, 1, -1), p(-1, 1, -1));
  group.add(black.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.24, metalness: 0.18 })));
  s.paint(0x3c4043).put(new THREE.BoxGeometry(0.05, 0.95, 0.62), new THREE.Matrix4().makeRotationZ(Math.atan2(W - T, H)).setPosition(x + (W + T) / 2 + 0.01, y + LIFT + H / 2, z));
  // The cream slab behind, with the plaque, and the low wall.
  s.paint(0xd9cfb9).box(x + 1.5, y, z - 1.35, 0.9, 2.1, 0.35).paint(0x5b4330).box(x + 1.72, y + 1.1, z - 1.15, 0.3, 0.72, 0.05);
  solids.box(x - 1.45, z - 0.95, x + 1.45, z + 0.95, y - 1, y + H); solids.box(x + 1.05, z - 1.55, x + 1.95, z - 1.15, y - 1, y + 2.1);
  // Students leave red roses here for luck.
  for (let k = 0; k < 9; k++) { const X = x - 1.3 + hash(k, 4) * 2.6, Z = z + 1.2 + hash(k, 6) * 0.4, a = hash(k, 7) * 3; s.paint(0x3d5a2c).box(X, y + LIFT, Z, 0.42, 0.012, 0.012, a).paint(0xb01224).box(X + Math.cos(a) * 0.22, y + LIFT, Z - Math.sin(a) * 0.22, 0.075, 0.06, 0.075, a); }
  group.add(s.mesh(matte));
  const bronze = new THREE.MeshStandardMaterial({ color: 0x7a5b42, roughness: 0.36, metalness: 0.68, side: THREE.DoubleSide, emissive: 0x2c1c0f, emissiveIntensity: 0.55 });
  const { geometry } = bakeFigure({ template: 'east_m3', bag: null, cap: null }, { cell: 0.016, head: 0.011, pose: (q) => { q.pose = 'cape'; } });
  const body = new THREE.Mesh(geometry, bronze);
  body.scale.setScalar(1.32); body.position.set(x + 0.36, y + LIFT + H, z); body.rotation.y = 1.2; body.castShadow = true;
  group.add(body);
  // The cape hangs behind him from both hands and trails along the plinth.
  const at = geometry.getAttribute('position'), limb = geometry.getAttribute('aLimb'), right = new THREE.Vector3(9, 9, 9), left = new THREE.Vector3(9, 9, 9), crown = new THREE.Vector3(0, -9, 0), one = new THREE.Vector3();
  for (let i = 0; i < at.count; i++) { one.fromBufferAttribute(at, i); if (one.y > crown.y) crown.copy(one); if (limb.getX(i) === 8 && one.y < right.y) right.copy(one); if (limb.getX(i) === 7 && one.y < left.y) left.copy(one); }
  const v: number[] = [], index: number[] = [], U = 26, V = 18;
  for (let j = 0; j <= V; j++) for (let i = 0; i <= U; i++) {
    const a = i / U, b = j / V, e = a * 2 - 1, fold = Math.sin(a * 24 + b * 2) * 0.03 * (0.3 + b), droop = Math.sin(a * Math.PI) * 0.16 * (1 - b);
    v.push((right.x + (left.x - right.x) * a) * (1 + b * 0.25) + e * b * 0.08, ((right.y + left.y) / 2 + 0.09) * (1 - b) ** 1.35 * (1 - droop) + 0.015 + Math.max(0, fold) * b, Math.min(right.z, left.z) - 0.05 - droop * 0.6 - b * 0.98 + fold * (1 - b));
    if (i < U && j < V) { const n = j * (U + 1) + i; index.push(n, n + U + 1, n + 1, n + 1, n + U + 1, n + U + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(index); g.computeVertexNormals();
  const cape = new THREE.Mesh(g, bronze); cape.castShadow = true; body.add(cape);
  // The montera, with a black bulge over each ear.
  const hat = new Shape().post(crown.x, crown.y - 0.075, crown.z, 0.1, 0.13, 18, 0.118).put(new THREE.SphereGeometry(0.05, 14, 10), new THREE.Matrix4().makeTranslation(crown.x - 0.125, crown.y - 0.01, crown.z)).put(new THREE.SphereGeometry(0.05, 14, 10), new THREE.Matrix4().makeTranslation(crown.x + 0.125, crown.y - 0.01, crown.z));
  body.add(new THREE.Mesh(hat.geometry(), bronze));
  return group;
}

/** The Ralph Prator fountain: a wet brown drum, a cream ring, and a curved crown with the name of the university. */
function fountain(): THREE.Group {
  const group = new THREE.Group(), s = new Shape(), x = -201.5, z = -45.3, y = groundAt(x, z), wet = new Shape();
  s.paint(0xc7b592); band(s, x, z, 4.75, 5.3, 0.06);
  s.paint(0x8a7650).post(x, y - 0.3, z, 4.0, 1.05, 48, 4.65).paint(0xe3dac6).post(x, y + 0.6, z, 3.35, 0.42, 48);
  for (let k = 0; k < 90; k++) { const a = k / 90 * 6.283, w = 0.05 + hash(k, 2) * 0.12, R = 4.68, r = 4.03, c = (q: number, e: number): P3 => [x + Math.cos(a + q * w / R) * e, 0, z + Math.sin(a + q * w / R) * e]; const [A, B, C, D] = [c(1, R), c(-1, R), c(-1, r), c(1, r)]; A[1] = B[1] = y - 0.28; C[1] = D[1] = y + 0.76; s.paint([0x9c8659, 0x7f6c47, 0x8f7a50][k % 3]).quad(A, B, C, D); }
  wet.paint(0x7d9a92).post(x, y + 1.02, z, 3.1, 0.02, 40).post(x, y + 0.755, z, 3.98, 0.02, 48);
  // The crown stands on the far side for whoever comes up from the south-west.
  const face = 2.36, half = 1.15, R = 3.2, n = 30, edge = (k: number, r: number): [number, number] => { const a = face - half + k / n * half * 2; return [x + Math.sin(a) * r, z + Math.cos(a) * r]; }, tall = (k: number): number => 0.05 + 0.92 * Math.cos((k / n * 2 - 1) * Math.PI / 2) ** 0.7;
  s.paint(0xe8e0cd);
  for (let k = 0; k < n; k++) {
    const [ax, az] = edge(k, R), [bx, bz] = edge(k + 1, R), [cx, cz] = edge(k, R + 0.24), [dx, dz] = edge(k + 1, R + 0.24), p = tall(k) || 0.05, q = tall(k + 1) || 0.05, Y = y + 1;
    s.quad([bx, Y, bz], [ax, Y, az], [ax, Y + p, az], [bx, Y + q, bz]).quad([cx, Y, cz], [dx, Y, dz], [dx, Y + q, dz], [cx, Y + p, cz]).quad([ax, Y + p, az], [cx, Y + p, cz], [dx, Y + q, dz], [bx, Y + q, bz]);
  }
  const back = face + Math.PI, on = (up: number, text: string, height: number): void => { group.add(signBoard(text, { x: x + Math.sin(face) * (R - 0.03), y: y + up, z: z + Math.cos(face) * (R - 0.03), yaw: back, height, ink: '#6d5b45', bend: -(R - 0.03) })); };
  on(1.68, 'CALIFORNIA STATE UNIVERSITY', 0.15); on(1.4, 'NORTHRIDGE', 0.15);
  // Low jets.
  for (let k = 0; k < 14; k++) { const a = k / 14 * 6.283; wet.paint(0xe6efee).post(x + Math.cos(a) * 1.1, y + 1.03, z + Math.sin(a) * 1.1, 0.012, 0.35 + 0.2 * hash(k, 1), 5, 0.04); }
  group.add(s.mesh(matte), wet.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.12, metalness: 0.1 })));
  // Water runs thinly over the stone, which carries whoever climbs up.
  for (const [r, top] of [[4.6, 0.75], [3.35, 1.02]]) solids.add([Array.from({ length: 28 }, (_, k) => [x + Math.cos(k / 28 * 6.283) * r, z + Math.sin(k / 28 * 6.283) * r]).flat()], y - 1, y + top);
  return group;
}

const blades: { mesh: THREE.Object3D; swing: number; pace: number; lean: number }[] = [];
/** George Rickey's "Two Up, Two Down" over the pool of the Soraya. Its blades sway in the wind. */
function rickey(): THREE.Group {
  const group = new THREE.Group(), x = 59, z = 396, y = groundAt(x, z), s = new Shape();
  s.paint(0x8b8f90).post(x, y - 0.4, z, 0.16, 1.7, 4, 0.55).post(x, y + 1.2, z, 0.06, 2.1, 10, 0.1);
  group.add(s.mesh(matte));
  for (let k = 0; k < 4; k++) {
    const pivot = new THREE.Group(), up = k < 2, blade = new THREE.Mesh(new THREE.ConeGeometry(0.085, 4.4, 4).translate(0, 2.2, 0), steel);
    if (!up) blade.rotation.x = Math.PI;
    const heel = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.35, 10), steel);
    pivot.position.set(x - 0.45 + k * 0.3, y + (up ? 3.35 : 5.4), z); blade.castShadow = true; pivot.add(blade, heel); group.add(pivot);
    blades.push({ mesh: pivot, swing: up ? 0.2 : 0.16, pace: 0.43 + k * 0.09, lean: (k % 2 ? 1 : -1) * 0.08 });
    if (!up) { const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.2, 8), steel); bar.position.set(x - 0.45 + k * 0.3, y + 4.35, z - 0.12); group.add(bar); }
  }
  solids.post(x, z, 0.6, y + 6);
  return group;
}

/** Soraya Sarah Nazarian's "Unbound": six blocks of marble, one on the other, over a round bed of white gravel. */
function unbound(): THREE.Group {
  const group = new THREE.Group(), s = new Shape(), x = -63, z = -210, y = groundAt(x, z);
  s.paint(0xa8a59e); band(s, x, z, 2.35, 2.65, 0.55); s.paint(0xeeeeec); band(s, x, z, 0, 2.35, 0.42);
  for (let k = 0; k < 260; k++) { const a = hash(k, 1) * 6.283, r = Math.sqrt(hash(k, 2)) * 2.25; s.paint(k % 3 ? 0xf4f4f2 : 0xcfd1d2).box(x + Math.cos(a) * r, y + 0.4, z + Math.sin(a) * r, 0.16, 0.08, 0.09, k); }
  const yaw = 0.5, on = frame(x, z, yaw);
  s.paint(0xb2b0aa).box(x, y + 0.35, z, 2.9, 0.5, 0.95, yaw).paint(0xe9edf0).box(x, y + 0.85, z, 0.72, 1.15, 0.6, yaw).paint(0xc2935a).box(x, y + 2, z, 0.78, 0.68, 0.62, yaw + 0.25);
  s.paint(0x2a2725).put(new THREE.CylinderGeometry(0.42, 0.42, 0.62, 24), new THREE.Matrix4().makeRotationY(yaw).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2)).setPosition(x, y + 3.08, z));
  s.paint(0xcfc9bc).put(new THREE.BoxGeometry(2.1, 0.34, 0.42, 6, 1, 1), new THREE.Matrix4().makeRotationY(yaw).multiply(new THREE.Matrix4().makeRotationZ(0.3)).setPosition(on(0.3, 0)[0], y + 3.75, on(0.3, 0)[1]));
  const [bx, bz] = on(-0.42, 0);
  s.paint(0xe6e4dd).box(bx, y + 3.7, bz, 0.3, 0.35, 0.3, yaw).paint(0xf3f2ee); for (const e of [-1, 1]) { const [X, Z] = on(-0.42 + e * 0.19, 0); s.box(X, y + 4.02, Z, 0.38, 0.6, 0.4, yaw + e * 0.18); }
  group.add(s.mesh(matte)); solids.post(x, z, 2.65, y + 1);
  return group;
}

export function buildSculptures(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'sculptures';
  group.add(earthquakeGarden(), letters(), matador(), fountain(), rickey(), unbound());
  return group;
}
export function updateSculptures(time: number): void {
  for (const b of blades) b.mesh.rotation.z = b.lean + Math.sin(time * b.pace) * b.swing + Math.sin(time * b.pace * 2.3 + 1) * b.swing * 0.3;
}
