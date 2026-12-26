/** Collects triangles with colours, and lays flat shapes over the ground. */
import * as THREE from 'three';
import { groundAt, type Ring } from './campus';

export class Shape {
  readonly position: number[] = [];
  readonly normal: number[] = [];
  readonly color: number[] = [];
  readonly index: number[] = [];
  private readonly c = new THREE.Color();
  paint(hex: number): this { this.c.setHex(hex); return this; }
  vertex(x: number, y: number, z: number, nx: number, ny: number, nz: number): number {
    this.position.push(x, y, z); this.normal.push(nx, ny, nz); this.color.push(this.c.r, this.c.g, this.c.b);
    return this.position.length / 3 - 1;
  }
  quad(a: THREE.Vector3Tuple, b: THREE.Vector3Tuple, c: THREE.Vector3Tuple, d: THREE.Vector3Tuple): this {
    // Across the diagonals, so a quad pinched to a triangle still has a normal: a zero one turns the pixel into NaN.
    const ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2], vx = d[0] - b[0], vy = d[1] - b[1], vz = d[2] - b[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const i = this.vertex(...a, nx, ny, nz); this.vertex(...b, nx, ny, nz); this.vertex(...c, nx, ny, nz); this.vertex(...d, nx, ny, nz);
    this.index.push(i, i + 1, i + 2, i, i + 2, i + 3);
    return this;
  }
  /** Box from its middle, base height, size and turn about the vertical. */
  box(x: number, y: number, z: number, w: number, h: number, d: number, yaw = 0): this {
    const c = Math.cos(yaw), s = Math.sin(yaw), p = (a: number, b: number, e: number): THREE.Vector3Tuple => [x + a * w / 2 * c + e * d / 2 * s, y + b * h, z - a * w / 2 * s + e * d / 2 * c];
    this.quad(p(-1, 0, 1), p(1, 0, 1), p(1, 1, 1), p(-1, 1, 1)).quad(p(1, 0, -1), p(-1, 0, -1), p(-1, 1, -1), p(1, 1, -1));
    this.quad(p(1, 0, 1), p(1, 0, -1), p(1, 1, -1), p(1, 1, 1)).quad(p(-1, 0, -1), p(-1, 0, 1), p(-1, 1, 1), p(-1, 1, -1));
    return this.quad(p(-1, 1, 1), p(1, 1, 1), p(1, 1, -1), p(-1, 1, -1)).quad(p(-1, 0, -1), p(1, 0, -1), p(1, 0, 1), p(-1, 0, 1));
  }
  /** Upright round post, wider at the foot if asked. */
  post(x: number, y: number, z: number, r: number, h: number, sides = 8, foot = r): this {
    const at = (k: number, R: number, Y: number): THREE.Vector3Tuple => [x + Math.cos(k / sides * Math.PI * 2) * R, Y, z + Math.sin(k / sides * Math.PI * 2) * R];
    for (let k = 0; k < sides; k++) this.quad(at(k + 1, foot, y), at(k, foot, y), at(k, r, y + h), at(k + 1, r, y + h)).quad(at(k + 1, r, y + h), at(k, r, y + h), [x, y + h, z], [x, y + h, z]);
    return this;
  }
  /** Any three.js geometry, moved into place. */
  put(g: THREE.BufferGeometry, m = new THREE.Matrix4()): this {
    const p = g.getAttribute('position'), n = g.getAttribute('normal'), from = this.position.length / 3, v = new THREE.Vector3(), w = new THREE.Vector3(), turn = new THREE.Matrix3().getNormalMatrix(m);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(m); w.fromBufferAttribute(n, i).applyMatrix3(turn);
      if (w.lengthSq() < 1e-9) w.set(0, 1, 0);
      w.normalize(); this.vertex(v.x, v.y, v.z, w.x, w.y, w.z);
    }
    const index = g.getIndex();
    for (let i = 0; i < (index ? index.count : p.count); i++) this.index.push(from + (index ? index.getX(i) : i));
    g.dispose();
    return this;
  }
  /** Flat polygon at a height, facing up or down. */
  slab(rings: Ring[], y: number, up = true): this {
    const [outer, ...holes] = rings.map((r) => { const o: THREE.Vector2[] = []; for (let i = 0; i < r.length; i += 2) o.push(new THREE.Vector2(r[i], r[i + 1])); return o; });
    const from = this.position.length / 3;
    const faces = THREE.ShapeUtils.triangulateShape(outer, holes), all = [outer, ...holes].flat();
    for (const p of all) this.vertex(p.x, y, p.y, 0, up ? 1 : -1, 0);
    for (const [a, b, c] of faces) {
      const turn = (all[b].x - all[a].x) * (all[c].y - all[a].y) - (all[b].y - all[a].y) * (all[c].x - all[a].x);
      if (turn < 0 === up) this.index.push(from + a, from + b, from + c); else this.index.push(from + a, from + c, from + b);
    }
    return this;
  }
  /** Upright walls round a ring, facing out. */
  walls(ring: Ring, y0: number, y1: number): this {
    let s = 0;
    for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) s += ring[j] * ring[i + 1] - ring[i] * ring[j + 1];
    for (let i = 0; i < ring.length; i += 2) {
      const j = (i + 2) % ring.length, [a, b] = s > 0 ? [j, i] : [i, j];
      this.quad([ring[a], y0, ring[a + 1]], [ring[b], y0, ring[b + 1]], [ring[b], y1, ring[b + 1]], [ring[a], y1, ring[a + 1]]);
    }
    return this;
  }
  prism(rings: Ring[], y0: number, y1: number): this { for (const r of rings) this.walls(r, y0, y1); return this.slab(rings, y1).slab(rings, y0, false); }
  /** Polygon that follows the ground, cut fine enough to lie on it. */
  drape(rings: Ring[], lift: number, fine = 5): this {
    const flat = new Shape().slab(rings, 0), tri: number[][] = [];
    for (let i = 0; i < flat.index.length; i += 3) tri.push([0, 1, 2].flatMap((k) => [flat.position[flat.index[i + k] * 3], flat.position[flat.index[i + k] * 3 + 2]]));
    while (tri.length) {
      const t = tri.pop()!;
      let long = 0, most = fine;
      for (let k = 0; k < 3; k++) { const l = Math.hypot(t[(k * 2 + 2) % 6] - t[k * 2], t[(k * 2 + 3) % 6] - t[k * 2 + 1]); if (l > most) { most = l; long = k + 1; } }
      if (long) {
        const a = (long - 1) * 2, b = (a + 2) % 6, c = (a + 4) % 6, mx = (t[a] + t[b]) / 2, mz = (t[a + 1] + t[b + 1]) / 2;
        tri.push([t[a], t[a + 1], mx, mz, t[c], t[c + 1]], [mx, mz, t[b], t[b + 1], t[c], t[c + 1]]);
        continue;
      }
      const i = this.position.length / 3;
      for (let k = 0; k < 6; k += 2) this.vertex(t[k], groundAt(t[k], t[k + 1]) + lift, t[k + 1], 0, 1, 0);
      this.index.push(i, i + 1, i + 2);
    }
    return this;
  }
  /** A line painted on the ground. */
  stripe(ax: number, az: number, bx: number, bz: number, w: number, lift: number): this {
    const l = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(l / 3.5)), nx = -(bz - az) / l * w / 2, nz = (bx - ax) / l * w / 2;
    let last = -1;
    for (let i = 0; i <= n; i++) {
      const x = ax + (bx - ax) * i / n, z = az + (bz - az) * i / n, v = this.vertex(x + nx, groundAt(x + nx, z + nz) + lift, z + nz, 0, 1, 0);
      this.vertex(x - nx, groundAt(x - nx, z - nz) + lift, z - nz, 0, 1, 0);
      if (i) this.index.push(last, v + 1, last + 1, last, v, v + 1);
      last = v;
    }
    return this;
  }
  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.normal, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.color, 3));
    g.setIndex(this.index);
    return g;
  }
  mesh(material: THREE.Material, shadow = true): THREE.Mesh {
    const m = new THREE.Mesh(this.geometry(), material);
    m.castShadow = shadow; m.receiveShadow = true; m.matrixAutoUpdate = false;
    return m;
  }
}
/** Shapes sorted into square tiles, so what is out of sight is not drawn. */
export class Tiled {
  private readonly tiles = new Map<string, Shape>();
  constructor(private readonly size = 220) {}
  at(x: number, z: number): Shape {
    const k = Math.floor(x / this.size) + ',' + Math.floor(z / this.size);
    let s = this.tiles.get(k);
    if (!s) this.tiles.set(k, s = new Shape());
    return s;
  }
  build(material: THREE.Material, shadow = true): THREE.Group {
    const g = new THREE.Group();
    for (const s of this.tiles.values()) if (s.index.length) g.add(s.mesh(material, shadow));
    return g;
  }
}
/** Painted, unpolished things of every colour. */
export const matte = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0 });
/** For paint on the ground, which must win over the ground beneath it. */
export const decal = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, side: THREE.DoubleSide });
