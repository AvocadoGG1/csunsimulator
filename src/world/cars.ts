/** Parked cars in the lots and traffic on the streets round campus. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { loadVehicleTextures } from '../engine/vehicleMaterials';
import { campus, groundAt, hash } from './campus';
import { Shape } from './mesh';
import { solids } from './solids';

const PAINTS = [0xe9e9e7, 0xe9e9e7, 0xb9bcc0, 0x8d9094, 0x1d1e20, 0x1d1e20, 0x3a3d42, 0x7a1b1f, 0x1f3354, 0x2d4a6e, 0x5b6470, 0xa9a08e, 0x31463a];

/** Lofts a body through cross-sections: along, half width at the bottom and top, bottom and top height. */
function loft(sections: number[][]): THREE.BufferGeometry {
  const p: number[] = [], ring = ([z, w0, w1, y0, y1]: number[]): number[][] => [[-w0 * 0.94, y0, z], [-w0, y0 + (y1 - y0) * 0.35, z], [-w1, y1 - 0.02, z], [-w1 * 0.86, y1, z], [w1 * 0.86, y1, z], [w1, y1 - 0.02, z], [w0, y0 + (y1 - y0) * 0.35, z], [w0 * 0.94, y0, z]];
  for (let i = 0; i < sections.length - 1; i++) { const a = ring(sections[i]), b = ring(sections[i + 1]); for (let k = 0; k < 8; k++) { const n = (k + 1) % 8; p.push(...a[k], ...b[n], ...a[n], ...a[k], ...b[k], ...b[n]); } }
  for (const [s, flip] of [[sections[0], false], [sections.at(-1)!, true]] as const) { const r = ring(s); for (let k = 1; k < 7; k++) p.push(...r[0], ...(flip ? r[k + 1] : r[k]), ...(flip ? r[k] : r[k + 1])); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.computeVertexNormals();
  return g;
}
interface Model { paint: THREE.BufferGeometry; rest: THREE.BufferGeometry; glass: THREE.BufferGeometry }
/** Tail to nose along +z. */
function model(kind: 'sedan' | 'suv'): Model {
  const suv = kind === 'suv', roof = suv ? 1.68 : 1.42, belt = suv ? 1.02 : 0.9;
  const paint = mergeGeometries([
    loft([[-2.28, 0.74, 0.7, 0.42, belt - 0.12], [-2.12, 0.88, 0.82, 0.26, belt], [-1.2, 0.91, 0.85, 0.2, belt + 0.02], [0.75, 0.91, 0.85, 0.2, belt], [1.6, 0.9, 0.8, 0.22, belt - 0.12], [2.15, 0.84, 0.7, 0.28, belt - 0.24], [2.3, 0.7, 0.6, 0.4, belt - 0.34]]),
    loft(suv ? [[-1.85, 0.66, 0.62, roof - 0.05, roof - 0.01], [-1.2, 0.68, 0.64, roof - 0.05, roof + 0.02], [0.05, 0.67, 0.63, roof - 0.05, roof]] : [[-0.95, 0.6, 0.56, roof - 0.05, roof - 0.01], [-0.4, 0.63, 0.6, roof - 0.05, roof + 0.02], [0.2, 0.62, 0.58, roof - 0.05, roof]]),
  ]);
  const glass = loft(suv ? [[-2.08, 0.8, 0.78, belt - 0.03, belt], [-1.85, 0.8, 0.66, belt - 0.03, roof - 0.04], [0.1, 0.8, 0.66, belt - 0.03, roof - 0.04], [0.98, 0.78, 0.74, belt - 0.05, belt - 0.01]]
    : [[-1.75, 0.78, 0.76, belt - 0.03, belt], [-0.95, 0.79, 0.6, belt - 0.03, roof - 0.04], [0.22, 0.79, 0.61, belt - 0.03, roof - 0.04], [1.15, 0.77, 0.73, belt - 0.05, belt - 0.01]]);
  const s = new Shape();
  for (const x of [-0.8, 0.8]) for (const z of [-1.42, 1.4]) {
    const R = suv ? 0.36 : 0.325;
    for (let k = 0; k < 14; k++) {
      const a = k / 14 * Math.PI * 2, b = (k + 1) / 14 * Math.PI * 2, o = Math.sign(x) * 0.12, P = (t: number, r: number, X: number): THREE.Vector3Tuple => [X, R + Math.cos(t) * r, z + Math.sin(t) * r];
      s.paint(0x141516).quad(P(a, R, x - 0.12), P(b, R, x - 0.12), P(b, R, x + 0.12), P(a, R, x + 0.12)).quad(P(a, R * 0.66, x + o), P(b, R * 0.66, x + o), P(b, R, x + o), P(a, R, x + o));
      s.paint(k % 2 ? 0xa9adb2 : 0x5e6266).quad(P(a, 0, x + o * 0.86), P(b, 0, x + o * 0.86), P(b, R * 0.68, x + o * 0.98), P(a, R * 0.68, x + o * 0.98));
    }
  }
  s.paint(0x17181a).box(0, 0.2, 0, 1.6, 0.25, 4.1).box(0, 0.42, 2.255, 0.8, 0.12, 0.08).box(0, 0.3, 0, 1.78, 0.1, 2.0);
  s.paint(0xf4f1e2); for (const x of [-0.6, 0.6]) s.box(x, belt - 0.36, 2.17, 0.34, 0.13, 0.16);
  s.paint(0xa01418); for (const x of [-0.66, 0.66]) s.box(x, belt - 0.24, -2.2, 0.3, 0.15, 0.1);
  s.paint(0xe6e4dc).box(0, 0.55, -2.285, 0.5, 0.14, 0.03);
  s.paint(0x1c1e20); for (const x of [-0.95, 0.95]) s.box(x, belt, 0.72, 0.2, 0.13, 0.12);
  const rest = s.geometry();
  return { paint, rest, glass };
}

let kit: { models: Model[]; paint: THREE.Material; glass: THREE.Material; rest: THREE.Material } | null = null;
function carKit(): NonNullable<typeof kit> {
  const envMap = loadVehicleTextures().envMap;
  return kit ??= {
    models: [model('sedan'), model('suv')],
    paint: new THREE.MeshStandardMaterial({ roughness: 0.3, metalness: 0.25, envMap, envMapIntensity: 0.6, side: THREE.DoubleSide }),
    glass: new THREE.MeshStandardMaterial({ color: 0x10161b, roughness: 0.06, metalness: 0.3, envMap, envMapIntensity: 0.9, side: THREE.DoubleSide }),
    rest: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide }),
  };
}
function fleet(which: number, count: number): THREE.InstancedMesh[] {
  const { models, paint, glass, rest } = carKit(), m = models[which];
  return [[m.paint, paint], [m.glass, glass], [m.rest, rest]].map(([g, mat], i) => { const mesh = new THREE.InstancedMesh(g as THREE.BufferGeometry, mat as THREE.Material, count); mesh.castShadow = i === 0; mesh.receiveShadow = true; return mesh; });
}

export function buildParkedCars(): THREE.Group {
  const group = new THREE.Group(), tiles = new Map<string, number[][]>(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), one = new THREE.Vector3(1, 1, 1), at = new THREE.Vector3(), c = new THREE.Color();
  group.name = 'parked cars';
  for (const car of campus.cars) {
    if (car[3] === 0) continue;
    const [x, z] = car, key = `${Math.floor(x / 110)},${Math.floor(z / 110)},${hash(x, z) < 0.5 ? 0 : 1}`;
    const list = tiles.get(key); if (list) list.push(car); else tiles.set(key, [car]);
    const y = groundAt(x, z);
    solids.turned(x, z, car[2], 0.9, 2.25, y - 0.5, y + 1.4);
  }
  for (const [key, cars] of tiles) {
    const meshes = fleet(+key.split(',')[2], cars.length);
    cars.forEach(([x, z, yaw], i) => {
      const fx = Math.sin(yaw), fz = Math.cos(yaw), pitch = -Math.atan2(groundAt(x + fx * 1.4, z + fz * 1.4) - groundAt(x - fx * 1.4, z - fz * 1.4), 2.8);
      const o = (hash(z, x) - 0.5) * 0.5;
      m.compose(at.set(x + fx * o, groundAt(x, z), z + fz * o), q.setFromEuler(e.set(pitch, yaw, 0)), one);
      for (const mesh of meshes) mesh.setMatrixAt(i, m);
      meshes[0].setColorAt(i, c.setHex(PAINTS[Math.floor(hash(x, z, 3) * PAINTS.length)]));
    });
    for (const mesh of meshes) { mesh.computeBoundingSphere(); mesh.matrixAutoUpdate = false; group.add(mesh); }
  }
  return group;
}

/** Height of the tallest car. */
const ROOF = 1.7;
interface Link { p: number[]; at: number[]; length: number; one: boolean; lanes: number; w: number; next: number[]; back: number[]; speed: number }
interface Car { link: number; way: 1 | -1; s: number; v: number; lane: number; pace: number; x: number; z: number; yaw: number; wait: number }
/** Cars that follow the streets, keep their distance and stop for people. */
export class Traffic {
  readonly group = new THREE.Group();
  readonly cars: Car[] = [];
  private readonly links: Link[] = [];
  private readonly meshes: THREE.InstancedMesh[][];
  constructor(count = 90) {
    const ends = new Map<string, number[]>(), id = (x: number, z: number): string => `${Math.round(x)},${Math.round(z)}`;
    for (const r of campus.roads) if (r.kind === 'main' || (r.kind === 'street' && r.name)) {
      const at = [0]; for (let i = 2; i < r.p.length; i += 2) at.push(at.at(-1)! + Math.hypot(r.p[i] - r.p[i - 2], r.p[i + 1] - r.p[i - 1]));
      const n = this.links.length;
      this.links.push({ p: r.p, at, length: at.at(-1)!, one: !!r.one, lanes: Math.max(1, Math.round(r.lanes)), w: r.w, next: [], back: [], speed: r.kind === 'main' ? 14 : 8 });
      for (const k of [id(r.p[0], r.p[1]), id(r.p.at(-2)!, r.p.at(-1)!)]) { const l = ends.get(k); if (l) l.push(n); else ends.set(k, [n]); }
    }
    this.links.forEach((l, n) => { l.next = (ends.get(id(l.p.at(-2)!, l.p.at(-1)!)) ?? []).filter((o) => o !== n); l.back = (ends.get(id(l.p[0], l.p[1])) ?? []).filter((o) => o !== n); });
    this.meshes = [0, 1].map((k) => fleet(k, Math.ceil(count / 2)));
    for (const mesh of this.meshes.flat()) { mesh.frustumCulled = false; mesh.userData.moves = true; this.group.add(mesh); }
    const c = new THREE.Color();
    for (let i = 0; i < count; i++) { this.cars.push(this.start(i)); this.meshes[i % 2][0].setColorAt(i >> 1, c.setHex(PAINTS[Math.floor(Math.random() * PAINTS.length)])); }
  }
  private start(seed: number): Car {
    let link = 0;
    for (let t = 0; t < 40; t++) { link = Math.floor(hash(seed, t, Math.random()) * this.links.length); if (this.links[link].length > 25 && Math.random() < (this.links[link].speed > 10 ? 1 : 0.25)) break; }
    const l = this.links[link];
    return { link, way: l.one || Math.random() < 0.5 ? 1 : -1, s: Math.random() * l.length, v: l.speed * 0.7, lane: Math.random(), pace: 0.85 + Math.random() * 0.3, x: 0, z: 0, yaw: 0, wait: 0 };
  }
  private locate(car: Car, s: number): [number, number, number] {
    const l = this.links[car.link], d = Math.max(0, Math.min(l.length, car.way > 0 ? s : l.length - s));
    let i = 1; while (i < l.at.length - 1 && l.at[i] < d) i++;
    const t = (d - l.at[i - 1]) / (l.at[i] - l.at[i - 1] || 1), ax = l.p[i * 2 - 2], az = l.p[i * 2 - 1], ex = l.p[i * 2] - ax, ez = l.p[i * 2 + 1] - az, n = Math.hypot(ex, ez) || 1;
    const each = l.w / (l.lanes + 0.6), across = l.one ? (Math.floor(car.lane * l.lanes) - (l.lanes - 1) / 2) * each : (Math.floor(car.lane * Math.max(1, l.lanes / 2)) + 0.55) * each;
    const ux = ex / n * car.way, uz = ez / n * car.way;
    return [ax + ex * t - uz * across, az + ez * t + ux * across, Math.atan2(ux, uz)];
  }
  update(dt: number, player: THREE.Vector3): void {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), one = new THREE.Vector3(1, 1, 1), at = new THREE.Vector3();
    this.cars.forEach((car, n) => {
      const l = this.links[car.link], fx = Math.sin(car.yaw), fz = Math.cos(car.yaw);
      let want = l.speed * car.pace;
      const ahead = (x: number, z: number, keep: number, wide: number): void => { const dx = x - car.x, dz = z - car.z, f = dx * fx + dz * fz, o = Math.abs(dx * fz - dz * fx); if (f > 0 && f < keep + car.v * 1.6 && o < wide) want = Math.min(want, Math.max(0, (f - keep) * 0.9)); };
      if (Math.abs(player.y - groundAt(car.x, car.z)) < 3) ahead(player.x, player.z, 5, 1.9);
      for (const o of this.cars) if (o !== car && Math.abs(o.x - car.x) < 40 && Math.abs(o.z - car.z) < 40 && Math.cos(o.yaw - car.yaw) > 0.5) ahead(o.x, o.z, 7.5, 1.6);
      car.v += Math.max(-7 * dt, Math.min(2.6 * dt, want - car.v));
      car.wait = car.v < 0.3 ? car.wait + dt : 0;
      car.s += car.v * dt;
      if (car.s > l.length) {
        const ways = (car.way > 0 ? l.next : l.back).filter((k) => { const o = this.links[k], [x, z] = car.way > 0 ? [l.p.at(-2)!, l.p.at(-1)!] : [l.p[0], l.p[1]]; return !o.one || Math.hypot(o.p[0] - x, o.p[1] - z) < 2; });
        const straight = ways.map((k) => { const o = this.links[k], [x, z] = car.way > 0 ? [l.p.at(-2)!, l.p.at(-1)!] : [l.p[0], l.p[1]], f = Math.hypot(o.p[0] - x, o.p[1] - z) < 2; const dx = f ? o.p[2] - o.p[0] : o.p.at(-4)! - o.p.at(-2)!, dz = f ? o.p[3] - o.p[1] : o.p.at(-3)! - o.p.at(-1)!, h = Math.hypot(dx, dz) || 1; return { k, way: (f ? 1 : -1) as 1 | -1, turn: (dx * fx + dz * fz) / h }; }).filter((o) => o.turn > -0.3).sort((a, b) => b.turn - a.turn);
        const pick = straight.length > 1 && Math.random() < 0.2 ? straight[1] : straight[0];
        if (pick) { car.s -= l.length; car.link = pick.k; car.way = pick.way; } else Object.assign(car, this.start(n + Math.random() * 99), { s: 0 });
      }
      const [x, z, yaw] = this.locate(car, car.s), k = Math.min(1, dt * 7), jump = Math.hypot(x - car.x, z - car.z) > 14;
      car.x = jump ? x : car.x + (x - car.x) * Math.min(1, k * 2.2); car.z = jump ? z : car.z + (z - car.z) * Math.min(1, k * 2.2);
      car.yaw = jump ? yaw : car.yaw + Math.atan2(Math.sin(yaw - car.yaw), Math.cos(yaw - car.yaw)) * k;
      m.compose(at.set(car.x, groundAt(car.x, car.z), car.z), q.setFromEuler(e.set(0, car.yaw, 0)), one);
      for (const mesh of this.meshes[n % 2]) mesh.setMatrixAt(n >> 1, m);
    });
    for (const mesh of this.meshes.flat()) mesh.instanceMatrix.needsUpdate = true;
  }
  /** Pushes a walker with feet at `y` out of a moving car. Whoever flies over its roof is left alone. */
  bump(at: { x: number; z: number }, y: number): void {
    for (const c of this.cars) {
      const dx = at.x - c.x, dz = at.z - c.z, s = Math.sin(c.yaw), k = Math.cos(c.yaw), f = dx * s + dz * k, o = dx * k - dz * s;
      if (Math.abs(f) < 2.6 && Math.abs(o) < 1.25 && y < groundAt(c.x, c.z) + ROOF) { const by = (1.25 - Math.abs(o)) * (o < 0 ? -1 : 1); at.x += k * by; at.z -= s * by; }
    }
  }
}
