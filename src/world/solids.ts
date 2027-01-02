/** What stops and carries people: walls with a foot and a top, posts, and slopes to walk up. */
import { groundAt, inRings, ringBounds, type Ring, world } from './campus';

interface Solid { rings: Ring[]; y0: number; y1: number; box: [number, number, number, number]; /** Height of a slope at a point. */ slope?: (x: number, z: number) => number; mark: number; /** The edge of water: it keeps walkers out, and carries nobody. */ shore?: boolean }
/** Water to drop into: its surface, and how low feet go in it. */
export interface Water { rings: Ring[]; sheet: number; bed: number }
interface Post { x: number; z: number; r: number; y1: number }

/** Nobody gets nearer to the edge of the world than this. */
export const BORDER = 12;
/** Height a body needs. */
export const HEAD = 1.75;
const CELL = 12, STEP_UP = 0.55;
/** A flight of steps is climbed even when a slow frame takes a whole metre of it at once. */
const FLIGHT_UP = 1;
/** Someone put down on the map can walk at least this far, in cells of half a metre. */
const FAR = 60, STRIDE = 0.5;
const key = (i: number, j: number): number => (i + 4096) * 8192 + j + 4096;

class Solids {
  private readonly walls = new Map<number, Solid[]>();
  private readonly posts = new Map<number, Post[]>();
  private readonly waters = new Map<number, Water[]>();
  private mark = 0;
  /** Cells of closed courtyards found so far. */
  private readonly shut = new Set<number>();

  private each(box: [number, number, number, number], visit: (k: number) => void): void {
    for (let i = Math.floor(box[0] / CELL); i <= Math.floor(box[2] / CELL); i++) for (let j = Math.floor(box[1] / CELL); j <= Math.floor(box[3] / CELL); j++) visit(key(i, j));
  }
  add(rings: Ring[], y0: number, y1: number, slope?: Solid['slope'], shore = false): void {
    const solid: Solid = { rings, y0, y1, box: ringBounds(rings[0]), slope, mark: 0, shore };
    this.each(solid.box, (k) => { const list = this.walls.get(k); if (list) list.push(solid); else this.walls.set(k, [solid]); });
  }
  box(x0: number, z0: number, x1: number, z1: number, y0: number, y1: number): void { this.add([[x0, z0, x1, z0, x1, z1, x0, z1]], y0, y1); }
  /** A box turned by `yaw` about its middle. */
  turned(x: number, z: number, yaw: number, halfX: number, halfZ: number, y0: number, y1: number): void {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    this.add([[[-1, -1], [1, -1], [1, 1], [-1, 1]].flatMap(([a, b]) => [x + a * halfX * c + b * halfZ * s, z - a * halfX * s + b * halfZ * c])], y0, y1);
  }
  post(x: number, z: number, r: number, y1: number): void {
    const k = key(Math.floor(x / CELL), Math.floor(z / CELL)), list = this.posts.get(k), post = { x, z, r, y1 };
    if (list) list.push(post); else this.posts.set(k, [post]);
  }

  /** Water with its surface at `sheet`, `deep` metres deep for feet. Walkers stop at its edge, which is `y1` high for them. */
  pool(rings: Ring[], y0: number, y1: number, sheet: number, deep: number): void {
    this.add(rings, y0, y1, undefined, true);
    const water = { rings, sheet, bed: sheet - deep };
    this.each(ringBounds(rings[0]), (k) => { const list = this.waters.get(k); if (list) list.push(water); else this.waters.set(k, [water]); });
  }
  /** The water at a point, if any. */
  water(x: number, z: number): Water | undefined { return this.waters.get(key(Math.floor(x / CELL), Math.floor(z / CELL)))?.find((w) => inRings(x, z, w.rings)); }

  /** The highest thing under a point that feet at `y` can stand on. In water that is its bed. */
  floor(x: number, z: number, y: number): number {
    let best = this.water(x, z)?.bed ?? groundAt(x, z);
    for (const s of this.walls.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) ?? []) {
      if (s.shore || x < s.box[0] || x > s.box[2] || z < s.box[1] || z > s.box[3]) continue;
      const top = s.slope ? s.slope(x, z) : s.y1;
      if (top > best && top <= y + (s.slope ? FLIGHT_UP : STEP_UP) && inRings(x, z, s.rings)) best = top;
    }
    return best;
  }
  /** Where someone arriving from nowhere stands: on the ground, or on the steps that cover it. */
  stand(x: number, z: number): number {
    let best = groundAt(x, z);
    for (const s of this.walls.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) ?? []) if (s.slope && inRings(x, z, s.rings)) best = Math.max(best, s.slope(x, z));
    return best;
  }
  /** The lowest underside over a point, for feet at `y`. */
  ceiling(x: number, z: number, y: number): number {
    let best = Infinity;
    for (const s of this.walls.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) ?? []) if (!s.slope && s.y0 > y + STEP_UP && s.y0 < best && inRings(x, z, s.rings)) best = s.y0;
    return best;
  }
  /** Height left over the head at a point, below zero where a body does not fit. */
  headroom(x: number, z: number, y: number): number { return this.ceiling(x, z, y) - HEAD - Math.max(y, this.floor(x, z, y)); }

  /** Moves a body of radius `r` out of whatever it has walked into. */
  push(at: { x: number; z: number }, y: number, r: number): boolean {
    let hit = false;
    for (let pass = 0; pass < 3; pass++) {
      let moved = false;
      this.mark++;
      const i0 = Math.floor((at.x - r) / CELL), i1 = Math.floor((at.x + r) / CELL), j0 = Math.floor((at.z - r) / CELL), j1 = Math.floor((at.z + r) / CELL);
      for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) for (const s of this.walls.get(key(i, j)) ?? []) {
        if (s.mark === this.mark) continue;
        s.mark = this.mark;
        if ((s.slope ? s.slope(at.x, at.z) - FLIGHT_UP : s.y1 - STEP_UP) <= y || s.y0 >= y + HEAD || at.x < s.box[0] - r || at.x > s.box[2] + r || at.z < s.box[1] - r || at.z > s.box[3] + r) continue;
        const within = inRings(at.x, at.z, s.rings);
        // What hangs overhead stops a head, not a walk: see `ceiling`. Whoever is in the water may swim to its edge.
        if (within && (s.shore || s.y0 > y + STEP_UP)) continue;
        let best = within ? 1e9 : r, nx = 0, nz = 0;
        for (const ring of s.rings) for (let a = 0, b = ring.length - 2; a < ring.length; b = a, a += 2) {
          const ex = ring[a] - ring[b], ez = ring[a + 1] - ring[b + 1], l = ex * ex + ez * ez || 1;
          const t = Math.max(0, Math.min(1, ((at.x - ring[b]) * ex + (at.z - ring[b + 1]) * ez) / l));
          const dx = at.x - ring[b] - ex * t, dz = at.z - ring[b + 1] - ez * t, d = Math.hypot(dx, dz);
          if (d < best) { best = d; if (d > 1e-5) { nx = dx / d; nz = dz / d; } else { const q = Math.sqrt(l); nx = ez / q; nz = -ex / q; } }
        }
        if (within ? best < 1e9 : best < r) {
          const by = within ? -(best + r) : r - best;
          at.x += nx * by; at.z += nz * by; moved = hit = true;
        }
      }
      for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) for (const p of this.posts.get(key(i, j)) ?? []) {
        const dx = at.x - p.x, dz = at.z - p.z, d = Math.hypot(dx, dz), gap = p.r + r;
        if (d < gap && p.y1 > y + STEP_UP) { const k = d > 1e-4 ? (gap - d) / d : 0; at.x += dx * k; at.z += dz * k; moved = hit = true; }
      }
      if (!moved) break;
    }
    return hit;
  }

  private reachable(x: number, z: number): boolean { return x >= world.x0 + BORDER && x <= world.x1 - BORDER && z >= world.z0 + BORDER && z <= world.z1 - BORDER; }
  /** Whether a body can be at a point, walking or at the top of a jump. */
  private free(x: number, z: number): boolean {
    if (!this.reachable(x, z)) return false;
    const y = this.stand(x, z);
    return this.headroom(x, z, y) >= 0 && (!this.push({ x, z }, y, 0.3) || !this.push({ x, z }, y + 1, 0.3));
  }
  /** Whether there is a way out of a spot on foot, rather than the walls of a courtyard all round. */
  private leads(x: number, z: number): boolean {
    const i0 = Math.round(x / STRIDE), j0 = Math.round(z / STRIDE), seen = new Set([key(i0, j0)]), inside = [key(i0, j0)], next = [i0, j0];
    if (this.shut.has(key(i0, j0))) return false;
    while (next.length) {
      const j = next.pop()!, i = next.pop()!;
      if (Math.hypot(i - i0, j - j0) > FAR) return true;
      for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) {
        const k = key(a, b);
        if (!seen.has(k)) { seen.add(k); if (this.free(a * STRIDE, b * STRIDE)) { next.push(a, b); inside.push(k); } }
      }
    }
    for (const k of inside) this.shut.add(k);
    return false;
  }

  /** The nearest spot with elbow room and a way out, so nobody arrives inside a wall or a closed courtyard. */
  open(x: number, z: number, room = 1.1): { x: number; z: number } {
    // The largest buildings need a search of 60 m.
    for (let k = 0; k < 2500; k++) {
      const a = k * 2.4, d = Math.sqrt(k) * 1.5, at = { x: x + Math.cos(a) * d, z: z + Math.sin(a) * d };
      if (this.reachable(at.x, at.z) && !this.water(at.x, at.z) && !this.push({ ...at }, this.stand(at.x, at.z), room) && this.headroom(at.x, at.z, this.stand(at.x, at.z)) >= 0 && this.leads(at.x, at.z)) return at;
    }
    return { x, z };
  }

  /** How far a camera can back off from a point along a unit direction before a wall. */
  clear(x: number, y: number, z: number, dx: number, dy: number, dz: number, far: number): number {
    for (let d = 0.6; d < far; d += 0.3) {
      const X = x + dx * d, Y = y + dy * d, Z = z + dz * d;
      if (Y < (this.water(X, Z)?.sheet ?? groundAt(X, Z)) + 0.15) return Math.max(0.5, d - 0.3);
      for (const s of this.walls.get(key(Math.floor(X / CELL), Math.floor(Z / CELL))) ?? []) {
        if (s.shore || X < s.box[0] || X > s.box[2] || Z < s.box[1] || Z > s.box[3]) continue;
        if (Y > s.y0 - 0.2 && Y < (s.slope ? s.slope(X, Z) : s.y1) + 0.2 && s.y1 - s.y0 > 1.2 && inRings(X, Z, s.rings)) return Math.max(0.5, d - 0.45);
      }
    }
    return far;
  }
}

export const solids = new Solids();
