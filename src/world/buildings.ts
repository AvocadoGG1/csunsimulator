/** Every building of the survey: walls to their measured roofs, tier on tier. The library is built by hand in library.ts. */
import * as THREE from 'three';
import { ATEC, campus, hash, inRing, ringArea, ringBounds, type Building, type Ring } from './campus';
import { createFacadeMaterial, type Style, Walls } from './facade';
import { matte, Shape } from './mesh';
import { solids } from './solids';

interface Look {
  style: Style; colour: number; upper?: Style; upperColour?: number;
  /** A ground floor of its own: height, style and colour. */
  base?: [number, Style, number];
  /** Walls shorter than this many metres have no windows. */
  ends?: number;
  /** A different style for some walls, from the middle of the wall and the way it faces. */
  wall?: (x: number, z: number, nx: number, nz: number) => Style | undefined;
  /** Style and colour of tiers whose roof is above a height. */
  crown?: [number, Style, number];
}
/** The looks of buildings we know, most of them after photographs. Everything else is dressed by its kind. */
const LOOKS: [RegExp, Look][] = [
  [/Soraya/, { style: 'lobby', colour: 0xd9d6cd, upper: 'ribslots', upperColour: 0x4a525c, crown: [13, 'blank', 0xdedbd2], wall: (x) => x > 90 ? 'slots' : undefined }],
  [/^Sierra Tower/, { style: 'pairs', colour: 0xe6ddca, ends: 13.5 }],
  [/^Sierra (Hall|Center)/, { style: 'pairs', colour: 0xe0d6c1, ends: 6 }],
  [/Jerome Richfield/, { style: 'pairs', colour: 0xe0d6c1, ends: 6 }],
  [/Bayramian/, { style: 'lobby', colour: 0xdfd6c4, upper: 'arches', upperColour: 0xece6d8, ends: 28 }],
  [/Chaparral/, { style: 'curtain', colour: 0xc9c4b8, upper: 'ribbon', upperColour: 0xb8b2a4 }],
  [/Manzanita/, { style: 'punched', colour: 0xd3bf97, upper: 'lobby', upperColour: 0xd8cbaa, ends: 24 }],
  [/(Citrus|Eucalyptus|Magnolia|Live Oak) Hall/, { style: 'ribbon', colour: 0xd6c9ae }],
  [/Jacaranda/, { style: 'posts', colour: 0xe9e5da, base: [3.6, 'curtain', 0x8d8478] }],
  [/Bookstein/, { style: 'ribbon', colour: 0xb9694a, crown: [22, 'blank', 0x7fa596] }],
  [/Education Building/, { style: 'pairs', colour: 0xdcd0b8, upper: 'punched', upperColour: 0xe3d8c2 }],
  [/Education/, { style: 'punched', colour: 0xb9694a }],
  [/Sequoia|Santa Susana|Nordhoff Hall|Cypress/, { style: 'fins', colour: 0xd2c4a8 }],
  [/Valera|Goodman/, { style: 'curtain', colour: 0xcac0ad, upper: 'ribbon' }],
  [/Student Recreation/, { style: 'ribs', colour: 0x6d747b, upperColour: 0x8d949a, base: [3.4, 'lobby', 0x3a3f44] }],
  [/^Sol Center/, { style: 'blank', colour: 0xe5e4df, base: [3.6, 'lobby', 0x7c8286], upper: 'lobby', upperColour: 0xd8dad8 }],
  [/^University Student Union/, { style: 'shop', colour: 0xa39d92, upper: 'ribs', upperColour: 0x7f878d }],
  [/Student Union|Grand Salon|Plaza del Sol|NEST|Addition/, { style: 'shop', colour: 0xd0b48c }],
  [/Redwood|Matador Hall/, { style: 'tall', colour: 0xd0c6b4 }],
  [/Extended/, { style: 'curtain', colour: 0xcfcac0, upper: 'louvres', upperColour: 0xb9c6d0 }],
  [/Campus Store/, { style: 'shop', colour: 0xe9e6dd, wall: (_x, z, _nx, nz) => nz > 0.7 && z > 260 ? 'blank' : undefined }],
  [/Observatory|Planetarium|Auditorium|Central Plant|Substation|Cooling/, { style: 'blank', colour: 0xd2ccbe }],
  [/Autodesk|Technology/, { style: 'curtain', colour: 0xd5d4cf }],
];
const STUCCO = [0xd9ccb4, 0xe2dbcc, 0xcdbb9f, 0xc9c0b2, 0xd8c4a8, 0xbfb29d, 0xe6e0d3, 0xc7ac8c];
const TILES = [0x6f5a4a, 0x7c5140, 0x5c5752, 0x685d52, 0x86614b, 0x4f4d4b];

function lookOf(b: Building, seed: number, size: number): Look {
  if (b.name) for (const [re, look] of LOOKS) if (re.test(b.name)) return look;
  const wall = STUCCO[Math.floor(seed * STUCCO.length)], tall = b.tiers[0].y - b.floor;
  if (b.kind === 'garage') return { style: 'deck', colour: b.name?.startsWith('B3') ? 0xa5674a : 0xc9c5bb };
  if (b.kind === 'house') return { style: 'house', colour: wall };
  if (/apart|resid|dorm|terrace/.test(b.use ?? '')) return { style: 'flats', colour: wall };
  if (/retail|commercial|food|restaurant|cafe|bank|shop|supermarket/.test(b.use ?? '')) return { style: 'shop', colour: wall };
  if (/univers|school|college/.test(b.use ?? '')) return { style: tall > 9 ? 'fins' : 'punched', colour: [0xd3c8b2, 0xcfc0a4, 0xd9d0bd][Math.floor(seed * 3)] };
  return { style: size > 900 ? 'shop' : tall > 7 ? 'flats' : 'house', colour: wall };
}

/** Moves every wall of a ring inwards. Returns null when the shape would fold over itself. */
function inset(ring: Ring, by: number): Ring | null {
  const n = ring.length / 2, s = Math.sign(ringArea(ring)), out: Ring = [];
  for (let i = 0; i < n; i++) {
    const p = (k: number): [number, number] => [ring[((k + n) % n) * 2], ring[((k + n) % n) * 2 + 1]];
    const [ax, az] = p(i - 1), [bx, bz] = p(i), [cx, cz] = p(i + 1), l = Math.hypot(bx - ax, bz - az) || 1, m = Math.hypot(cx - bx, cz - bz) || 1;
    const n1x = -(bz - az) / l * s, n1z = (bx - ax) / l * s, n2x = -(cz - bz) / m * s, n2z = (cx - bx) / m * s, k = 1 + n1x * n2x + n1z * n2z;
    if (k < 0.3) return null;
    out.push(bx + (n1x + n2x) / k * by, bz + (n1z + n2z) / k * by);
  }
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, ex = ring[j * 2] - ring[i * 2], ez = ring[j * 2 + 1] - ring[i * 2 + 1];
    if ((out[j * 2] - out[i * 2]) * ex + (out[j * 2 + 1] - out[i * 2 + 1]) * ez < 0.02) return null;
    if (!inRing(out[i * 2], out[i * 2 + 1], ring)) return null;
  }
  return out;
}

/** The part of a ring east of a line. */
function eastOf(ring: Ring, x: number): Ring {
  const out: Ring = [];
  for (let i = 0; i < ring.length; i += 2) {
    const j = (i + 2) % ring.length, [ax, az, bx, bz] = [ring[i], ring[i + 1], ring[j], ring[j + 1]];
    if (ax >= x) out.push(ax, az);
    if (ax >= x !== bx >= x) out.push(x, az + (bz - az) * (x - ax) / (bx - ax));
  }
  return out;
}

export function buildBuildings(): THREE.Group {
  const group = new THREE.Group(), material = createFacadeMaterial(), TILE = 200;
  const tiles = new Map<string, { walls: Walls; roofs: Shape }>();
  group.name = 'buildings';
  // The survey sees the Soraya's canopy and the cap of the B3 stair as solid. Both are open below and built in architecture.ts.
  const soraya = campus.buildings.find((b) => b.name?.includes('Soraya')), b3 = campus.buildings.find((b) => b.name?.startsWith('B3'));
  if (soraya) for (const t of soraya.tiers) t.rings = t.rings.map((r) => eastOf(r, 69));
  if (b3) b3.tiers = b3.tiers.filter((t) => !(t.y > 18.9 && t.rings[0][0] < -230 && ringBounds(t.rings[0])[3] < 90));
  if (b3) for (const t of b3.tiers) t.rings = t.rings.map((r) => r.filter((_, i) => { const k = i - i % 2; return !(r[k] > -241 && r[k + 1] < 84.4); }));
  for (const b of campus.buildings) {
    const base = b.tiers[0].rings[0], [x0, z0, x1, z1] = ringBounds(base), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    if (b.name === 'University Library' || b.name === ATEC.name || (b.kind === 'canopy' && Math.hypot(cx, cz + 64) < 12)) continue;
    const seed = hash(cx, cz), size = Math.abs(ringArea(base)), key = Math.floor(cx / TILE) + ',' + Math.floor(cz / TILE);
    let tile = tiles.get(key);
    if (!tile) tiles.set(key, tile = { walls: new Walls(), roofs: new Shape() });
    const { walls, roofs } = tile;
    if (b.kind === 'canopy') {
      const y = Math.max(b.tiers[0].y, b.floor + 2.4), solar = size > 150 && x1 - x0 > 25 !== z1 - z0 > 25;
      roofs.paint(solar ? 0x1c2a44 : 0xc9c4ba).slab(b.tiers[0].rings, y).paint(0xb9b6ae).slab(b.tiers[0].rings, y - 0.3, false);
      for (const r of b.tiers[0].rings) roofs.walls(r, y - 0.3, y);
      solids.add(b.tiers[0].rings, y - 0.3, y);
      const long = x1 - x0 > z1 - z0, run = long ? x1 - x0 : z1 - z0, n = Math.max(2, Math.ceil(run / 9));
      for (let i = 0; i < n; i++) for (const side of (long ? z1 - z0 : x1 - x0) > 5 ? [0.18, 0.82] : [0.5]) {
        const t = (i + 0.5) / n, x = long ? x0 + run * t : x0 + (x1 - x0) * side, z = long ? z0 + (z1 - z0) * side : z0 + run * t;
        if (!inRing(x, z, base)) continue;
        roofs.paint(0x9a9c9e).box(x, b.foot, z, 0.24, y - 0.3 - b.foot, 0.24);
        solids.post(x, z, 0.17, y);
      }
      continue;
    }
    const look = lookOf(b, seed, size), parapet = b.kind === 'house' ? 0 : b.kind === 'garage' ? 1.05 : size > 200 ? 0.55 : 0.25;
    b.tiers.forEach((t, k) => {
      const upper = k > 0, from = upper ? t.from! - 0.6 : b.foot - 1.2, zero = upper ? t.from! : b.floor, top = t.y + parapet;
      const area = Math.abs(ringArea(t.rings[0]));
      // Little boxes on a roof are plant rooms, without windows.
      const style: Style = upper ? (area < 140 && !b.name?.includes('Tower') || t.y - zero < 3 ? 'blank' : look.upper ?? look.style) : look.style;
      const colour = upper ? look.upperColour ?? look.colour : look.colour;
      const crown = upper && look.crown && t.y > look.crown[0] ? look.crown : null;
      t.rings.forEach((r, hole) => {
        const out = ringArea(r) > 0 !== hole > 0;
        for (let i = 0; i < r.length; i += 2) {
          const j = (i + 2) % r.length, [p, q] = out ? [j, i] : [i, j];
          const wx = r[q] - r[p], wz = r[q + 1] - r[p + 1], wl = Math.hypot(wx, wz) || 1, other = k < 2 && look.wall?.((r[p] + r[q]) / 2, (r[p + 1] + r[q + 1]) / 2, -wz / wl, wx / wl);
          const own: Style = other && !(upper && other === 'slots') ? other : look.ends && Math.hypot(r[q] - r[p], r[q + 1] - r[p + 1]) < look.ends ? 'blank' : style, tint = crown ? crown[2] : colour;
          const lift = !upper && look.base && t.y - zero > look.base[0] + 2 ? zero + look.base[0] : null;
          if (lift === null) walls.add(r[p], r[p + 1], r[q], r[q + 1], from, top, zero, crown ? crown[1] : own, tint, seed + k * 0.137, t.y - zero);
          else {
            walls.add(r[p], r[p + 1], r[q], r[q + 1], from, lift, zero, look.base![1], look.base![2], seed, look.base![0]);
            walls.add(r[p], r[p + 1], r[q], r[q + 1], lift, top, lift, own, tint, seed + k * 0.137, t.y - lift);
          }
        }
      });
      if (b.kind === 'house') {
        const ridge = Math.min(b.ridge ?? 1.2, 3.4), tile = TILES[Math.floor(hash(cz, cx) * TILES.length)], r = t.rings[0], eaves = inset(r, -0.45) ?? r;
        let by = Math.min(x1 - x0, z1 - z0) * 0.42, small: Ring | null = null;
        for (; by > 0.7 && !(small = inset(r, by)); by *= 0.72);
        roofs.paint(tile);
        if (small) {
          const y = t.y + Math.min(ridge, by * 0.5), s = ringArea(r) > 0;
          for (let i = 0; i < r.length; i += 2) {
            const j = (i + 2) % r.length, [p, q] = s ? [j, i] : [i, j];
            roofs.quad([eaves[p], t.y - 0.1, eaves[p + 1]], [eaves[q], t.y - 0.1, eaves[q + 1]], [small[q], y, small[q + 1]], [small[p], y, small[p + 1]]);
          }
          roofs.slab([small], y).paint(0xd8d2c6).slab([eaves], t.y - 0.1, false);
        } else roofs.prism([eaves], t.y - 0.1, t.y + 0.25);
      } else {
        const shade = b.kind === 'garage' ? 0x8f8d88 : [0xb9b5ac, 0xc6c3bb, 0xa7a39a, 0xd2d0ca][Math.floor(hash(cx, cz, k) * 4)];
        roofs.paint(shade).slab(t.rings, t.y);
        // Coping that closes the parapet.
        for (const r of t.rings) for (let i = 0; i < r.length; i += 2) {
          const j = (i + 2) % r.length, dx = r[j] - r[i], dz = r[j + 1] - r[i + 1], l = Math.hypot(dx, dz);
          if (l > 0.6) roofs.paint(colour).box((r[i] + r[j]) / 2, top - 0.05, (r[i + 1] + r[j + 1]) / 2, l + 0.3, 0.14, 0.34, -Math.atan2(dz, dx));
        }
      }
      solids.add(t.rings, upper ? t.from! : b.foot - 2, t.y);
      if (parapet > 0.5) for (const r of t.rings) for (let i = 0; i < r.length; i += 2) {
        const j = (i + 2) % r.length, l = Math.hypot(r[j] - r[i], r[j + 1] - r[i + 1]);
        if (l > 1 && b.kind === 'garage') solids.turned((r[i] + r[j]) / 2, (r[i + 1] + r[j + 1]) / 2, -Math.atan2(r[j + 1] - r[i + 1], r[j] - r[i]), l / 2, 0.12, t.y, top);
      }
    });
  }
  for (const { walls, roofs } of tiles.values()) {
    const w = walls.mesh(material);
    if (w) group.add(w);
    if (roofs.index.length) group.add(roofs.mesh(matte));
  }
  return group;
}
