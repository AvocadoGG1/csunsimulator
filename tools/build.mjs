/** Turns the map, the laser survey and the aerial picture into the files the game loads. Run after fetch.mjs and lidar.mjs. */
import fs from 'node:fs';
import sharp from 'sharp';
import { toWorld, WORLD } from './geo.mjs';
import { area, bearing, bounds, inRing, inside, open, outline, patches, rings, shift, simplify } from './shapes.mjs';

const NX = WORLD.x1 - WORLD.x0, NZ = WORLD.z1 - WORLD.z0;
const floats = (n) => { const b = fs.readFileSync(`data/cache/${n}.bin`); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
const ground = floats('ground'), top = floats('top'), leafy = fs.readFileSync('data/cache/leafy.bin');
const osm = JSON.parse(fs.readFileSync('data/raw/osm_csun.json')).elements;
const cell = (x, z) => Math.min(NZ - 1, Math.max(0, Math.floor(z - WORLD.z0))) * NX + Math.min(NX - 1, Math.max(0, Math.floor(x - WORLD.x0)));
const BASE = ground[cell(0, 0)];
const inWorld = (x, z, m = 0) => x > WORLD.x0 + m && x < WORLD.x1 - m && z > WORLD.z0 + m && z < WORLD.z1 - m;
/** Campus proper, where trees, cars and walks matter most. */
const onCampus = (x, z) => x > -390 && x < 620 && z > -1380 && z < 470;
const d1 = (v) => Math.round(v * 10) / 10;
const flat = (r) => r.flatMap(([x, z]) => [d1(x), d1(z)]);
let state = 9; const random = () => { state = (state + 0x6d2b79f5) | 0; let t = Math.imul(state ^ (state >>> 15), 1 | state); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// ---------------------------------------------------------------- aerial picture on the 1 m grid
const raster = async (n) => (await sharp(`data/cache/naip_${n}.png`).resize(NX, NZ, { fit: 'fill', kernel: 'cubic' }).removeAlpha().raw().toBuffer());
const [rgb, nir] = await Promise.all([raster('rgb'), raster('nir')]);
const green = new Float32Array(NX * NZ);
for (let i = 0; i < green.length; i++) { const n = nir[i * 3], r = nir[i * 3 + 1]; green[i] = (n - r) / Math.max(1, n + r); }

// ---------------------------------------------------------------- map
const line = (g) => g.filter(Boolean).map((p) => toWorld(p.lon, p.lat));
const polys = (e) => {
  if (e.type === 'way') return e.geometry?.length > 3 ? [[open(line(e.geometry))]] : [];
  const of = (role) => rings((e.members ?? []).filter((m) => m.type === 'way' && m.geometry && (role === 'inner' ? m.role === 'inner' : m.role !== 'inner' && m.role !== 'part')).map((m) => line(m.geometry)));
  const holes = of('inner'), outer = of('outer');
  // The library is mapped with its only wall marked as a hole.
  return outer.length === 0 ? holes.map((h) => [h]) : outer.map((o) => [o, ...holes.filter((h) => inRing(h[0][0], h[0][1], o))]);
};
const centre = (r) => { const b = bounds(r); return [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]; };
const seen = new Set(), items = osm.filter((e) => { const k = e.type + e.id; if (seen.has(k)) return false; seen.add(k); return true; });

// ---------------------------------------------------------------- buildings
const footprint = new Uint8Array(NX * NZ);
const cover = (poly, visit) => { const [a, b, c, d] = bounds(poly[0]); for (let z = Math.floor(b); z <= d; z++) for (let x = Math.floor(a); x <= c; x++) if (inWorld(x + 0.5, z + 0.5) && inside(x + 0.5, z + 0.5, poly)) visit(cell(x + 0.5, z + 0.5)); };
const pick = (a, q) => a[Math.min(a.length - 1, Math.floor(a.length * q))];

function tiers(poly, floor, least) {
  // Heights in a frame turned to the walls, where each cell is a square metre.
  const turn = bearing(poly[0]), c = Math.cos(turn), s = Math.sin(turn), to = ([x, z]) => [x * c + z * s, -x * s + z * c], back = ([u, v]) => [u * c - v * s, u * s + v * c];
  const [u0, v0, u1, v1] = bounds(poly[0].map(to)), w = Math.ceil(u1 - u0), h = Math.ceil(v1 - v0);
  const raw = new Float32Array(w * h), mask = new Uint8Array(w * h);
  for (let v = 0; v < h; v++) for (let u = 0; u < w; u++) {
    const [x, z] = back([u0 + u + 0.5, v0 + v + 0.5]);
    if (!inWorld(x, z) || !inside(x, z, poly)) continue;
    const i = cell(x, z);
    mask[v * w + u] = 1;
    raw[v * w + u] = top[i];
  }
  const high = new Float32Array(w * h);
  for (let v = 0; v < h; v++) for (let u = 0; u < w; u++) if (mask[v * w + u]) {
    const n = [];
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const U = u + i, V = v + j; if (U >= 0 && V >= 0 && U < w && V < h && mask[V * w + U]) n.push(raw[V * w + U]); }
    high[v * w + u] = pick(n.sort((a, b) => a - b), 0.5);
  }
  const level = (cells) => {
    // The lowest roof that takes a fair share of the region.
    const bins = new Map();
    for (const i of cells) { const k = Math.round(high[i] * 2); bins.set(k, (bins.get(k) ?? 0) + 1); }
    const share = Math.max(12, cells.length * 0.09);
    for (const k of [...bins.keys()].sort((a, b) => a - b)) {
      if (k / 2 < floor + 2.2) continue;
      const n = (bins.get(k - 1) ?? 0) + bins.get(k) + (bins.get(k + 1) ?? 0) + (bins.get(k + 2) ?? 0);
      if (n >= share) { const near = [...cells].map((i) => high[i]).filter((y) => y > k / 2 - 0.8 && y < k / 2 + 1.3).sort((a, b) => a - b); return pick(near, 0.5); }
    }
    return null;
  };
  const cells = []; mask.forEach((m, i) => { if (m) cells.push(i); });
  const first = cells.length ? level(cells) : null;
  if (first === null) return null;
  const out = [{ y: first, rings: poly }];
  const climb = (region, y, depth) => {
    let above = new Uint8Array(w * h), n = 0;
    for (const i of region) if (high[i] > y + 1.7) { above[i] = 1; n++; }
    if (n < least || depth > 5) return;
    above = shift(shift(above, w, h, false), w, h, true);
    for (const p of patches(above, w, h, least)) {
      const roof = level(p.cells);
      if (roof === null || roof < y + 1.2) continue;
      const r = outline(p.mask, w, h, 1.7).filter((ring) => Math.abs(area(ring)) > least * 0.6).sort((a, b) => Math.abs(area(b)) - Math.abs(area(a)));
      if (!r.length) continue;
      out.push({ y: roof, from: y, rings: r.map((ring) => ring.map(([u, v]) => back([u0 + u, v0 + v]))) });
      climb(p.cells, roof, depth + 1);
    }
  };
  climb(cells, first, 0);
  return out;
}

const buildings = [], HOUSE = /^(house|detached|garage|garages|shed|terrace|bungalow|hut)$/;
for (const e of items) {
  const t = e.tags ?? {};
  if (!(t.building || t.parking === 'multi-storey') || t.building === 'no' || t.building === 'construction' && !t.name) continue;
  for (const poly of polys(e)) {
    const [cx, cz] = centre(poly[0]), size = Math.abs(area(poly[0]));
    if (!inWorld(cx, cz, 6) || size < 9) continue;
    if (buildings.some((b) => Math.abs(b.cx - cx) < 1.5 && Math.abs(b.cz - cz) < 1.5 && Math.abs(b.size - size) < size * 0.15)) continue;
    const at = [], hs = [];
    cover(poly, (i) => { footprint[i] = 1; hs.push(top[i] - ground[i]); });
    for (const [x, z] of poly[0]) at.push(ground[cell(x, z)]);
    at.sort((a, b) => a - b); hs.sort((a, b) => a - b);
    if (!hs.length) continue;
    const floor = pick(at, 0.5), canopy = /^(roof|carport)$/.test(t.building) || t.amenity === 'shelter';
    const garage = t.parking === 'multi-storey' || /parking structure/i.test(t.name ?? '') || t.building === 'parking';
    const house = HOUSE.test(t.building) || (!t.name && size < 260 && !onCampus(cx, cz));
    const b = { cx, cz, size, name: t.name, foot: at[0] - BASE, floor: floor - BASE, kind: canopy ? 'canopy' : garage ? 'garage' : house ? 'house' : 'block' };
    b.use = t.building === 'yes' ? t.amenity ?? t.shop ?? t.leisure ?? '' : t.building ?? '';
    if (house) {
      const eaves = Math.max(2.5, pick(hs, 0.25)), ridge = Math.max(eaves + 0.6, pick(hs, 0.93));
      b.tiers = [{ y: floor + eaves - BASE, rings: poly }];
      b.ridge = ridge - eaves;
    } else {
      const found = tiers(poly, floor, onCampus(cx, cz) ? 26 : 60);
      if (found && pick(hs, 0.5) > 2) b.tiers = found.map(({ y, from, rings: r }) => ({ y: y - BASE, from: from === undefined ? undefined : from - BASE, rings: r }));
      // Finished after the survey was flown.
      else b.tiers = [{ y: floor - BASE + (parseFloat(t.height) || (parseFloat(t['building:levels']) || 1) * 4.2), rings: poly }];
      if (canopy) b.tiers.length = 1;
    }
    buildings.push(b);
  }
}
// A building drawn inside another (such as a shop in the student union) is already part of its height.
const solo = buildings.filter((b) => !(b.kind === 'block' && buildings.some((o) => o !== b && o.kind === 'block' && o.size > b.size * 1.5 && inside(b.cx, b.cz, o.tiers[0].rings) && b.tiers[0].rings[0].filter(([x, z]) => inside(x, z, o.tiers[0].rings)).length > b.tiers[0].rings[0].length * 0.7)));
console.log('buildings', solo.length, 'tiers', solo.reduce((s, b) => s + b.tiers.length, 0), 'inner dropped', buildings.length - solo.length);

// ---------------------------------------------------------------- roads and walks
const LANE = 3.4, roads = [], walks = [];
// Mappers here wrote the widths of walks in feet: "20" is the 6 m walk of the aerial picture.
const widthOf = (t) => { const w = parseFloat(t.width); return !w ? 0 : /m/.test(t.width) || w < 5 ? w : Math.max(1.5, w * 0.3048); };
const clip = (points) => { const out = []; let run = []; for (const p of points) { if (inWorld(p[0], p[1], 1)) run.push(p); else { if (run.length > 1) out.push(run); run = []; } } if (run.length > 1) out.push(run); return out; };
for (const e of items) {
  const t = e.tags ?? {}, h = t.highway;
  if (e.type !== 'way' || !h || !e.geometry || t.tunnel === 'yes' || t.indoor === 'yes' || (t.layer && +t.layer < 0)) continue;
  const g = line(e.geometry);
  if (t.area === 'yes') continue;
  if (/^(footway|path|cycleway|pedestrian|steps|corridor)$/.test(h)) {
    const cross = t.footway === 'crossing' || t.cycleway === 'crossing' || t.path === 'crossing';
    const w = widthOf(t) || (h === 'pedestrian' ? 6 : cross ? 3.2 : t.footway === 'sidewalk' ? 2.2 : h === 'cycleway' ? 3.4 : 3);
    for (const p of clip(g)) walks.push({ w, p, kind: cross ? 'cross' : h === 'steps' ? 'steps' : /dirt|gravel|unpaved|ground/.test(t.surface ?? '') ? 'dirt' : 'walk' });
  } else if (/^(primary|secondary|tertiary|residential|unclassified|service|living_street)(_link)?$/.test(h)) {
    const one = t.oneway === 'yes', lanes = parseFloat(t.lanes);
    const main = /primary|secondary/.test(h);
    const w = widthOf(t) || (h === 'service' ? (t.service === 'driveway' ? 4 : t.service === 'parking_aisle' ? 6.4 : 6.2) : main ? (lanes || (one ? 3 : 5)) * LANE + (one ? 1.5 : 3) : Math.max(one ? 7 : 10, (lanes || 2) * LANE + 3));
    for (const p of clip(g)) roads.push({ w, p, kind: h === 'service' ? (t.service ?? 'service') : main ? 'main' : 'street', one, lanes: lanes || (main ? (one ? 3 : 4) : 2), name: t.name });
  }
}
// ---------------------------------------------------------------- ground areas
const areas = [];
const kindOf = (t) => t.leisure === 'pitch' ? 'pitch' : t.leisure === 'track' ? 'track' : t.leisure === 'swimming_pool' ? 'pool' : t.natural === 'water' && t.water !== 'stream' || t.amenity === 'fountain' ? 'water'
  : t.amenity === 'parking' && !t.building && !/multi|underground/.test(t.parking ?? '') ? 'parking' : t.landuse === 'orchard' || t.landuse === 'plant_nursery' ? 'soil' : t.landuse === 'grass' || t.leisure === 'park' || t.leisure === 'garden' ? 'grass'
  : t.highway && t.area === 'yes' ? 'plaza' : t.natural === 'sand' ? 'soil' : null;
for (const e of items) {
  const t = e.tags ?? {}, kind = kindOf(t);
  if (!kind || e.type === 'node') continue;
  for (const poly of polys(e)) { const [x, z] = centre(poly[0]); if (inWorld(x, z, 2)) areas.push({ kind, sport: t.sport, name: t.name, rings: poly, size: Math.abs(area(poly[0])), surface: t.surface }); }
}
console.log('roads', roads.length, 'walks', walks.length, 'areas', areas.length);

// ---------------------------------------------------------------- ground cover: red lawn, green paving, blue soil, black asphalt
const S = 2, W = NX * S, H = NZ * S, base = Buffer.alloc(NX * NZ * 3), tally = [0, 0, 0, 0], sort = new Uint8Array(NX * NZ);
for (let i = 0; i < NX * NZ; i++) {
  const r = rgb[i * 3], g = rgb[i * 3 + 1], b = rgb[i * 3 + 2], lum = (r + g + b) / 3, tall = top[i] - ground[i];
  let k;
  if (!footprint[i] && (tall > 1.4 || lum < 66)) k = 4; // under a tree or in deep shade: settled below
  else if (green[i] > 0.09 && !(r - b > 26 && r > g)) k = 0;
  else if (r - b > 26) k = 2;
  else k = lum > 138 ? 1 : 3;
  sort[i] = k;
}
// The ground under a tree is taken from the open ground round it, ring by ring.
for (let pass = 0, left = 1; left && pass < 40; pass++) {
  const was = sort.slice(); left = 0;
  for (let z = 1; z < NZ - 1; z++) for (let x = 1; x < NX - 1; x++) {
    const i = z * NX + x; if (was[i] !== 4) continue;
    const n = [0, 0, 0, 0];
    for (const o of [-1, 1, -NX, NX, -NX - 1, -NX + 1, NX - 1, NX + 1]) if (was[i + o] < 4) n[was[i + o]] += was[i + o] === 3 ? 0.6 : 1;
    const most = Math.max(...n);
    if (most > 0) sort[i] = n.indexOf(most); else left++;
  }
}
for (let i = 0; i < NX * NZ; i++) { const k = sort[i] === 4 ? 0 : sort[i]; tally[k]++; if (k < 3) base[i * 3 + k] = 255; }
console.log('cover lawn/paving/soil/asphalt', tally);
const path = (r) => r.map((ring) => 'M' + ring.map(([x, z]) => `${((x - WORLD.x0) * S).toFixed(1)} ${((z - WORLD.z0) * S).toFixed(1)}`).join('L') + 'Z').join('');
const thread = (p) => 'M' + p.map(([x, z]) => `${((x - WORLD.x0) * S).toFixed(1)} ${((z - WORLD.z0) * S).toFixed(1)}`).join('L');
const LAWN = '#f00', PAVE = '#0f0', SOIL = '#00f', ROAD = '#000', svg = [];
const fillArea = (kinds, colour, test = () => true) => { for (const a of areas) if (kinds.includes(a.kind) && test(a)) svg.push(`<path fill-rule="evenodd" fill="${colour}" d="${path(a.rings)}"/>`); };
const stroke = (list, colour, extra = 0) => { for (const r of list) svg.push(`<path fill="none" stroke="${colour}" stroke-width="${((r.w + extra) * S).toFixed(1)}" stroke-linecap="${r.kind === 'cross' || r.kind === 'steps' ? 'butt' : 'round'}" stroke-linejoin="round" d="${thread(r.p)}"/>`); };
fillArea(['grass'], LAWN, (a) => a.size < 60000);
fillArea(['soil'], SOIL);
fillArea(['parking'], ROAD);
stroke(roads.filter((r) => /main|street/.test(r.kind)), PAVE, 0.5);
fillArea(['plaza'], PAVE);
// The rounded landing at the foot of the library stair.
svg.push(`<ellipse fill="${PAVE}" cx="${-WORLD.x0 * S}" cy="${(-7 - WORLD.z0) * S}" rx="${21 * S}" ry="${11 * S}"/>`);
for (const b of solo) if (b.kind !== 'canopy') svg.push(`<path fill="${PAVE}" stroke="${PAVE}" stroke-width="${b.kind === 'house' ? 1 : 3}" d="${path([b.tiers[0].rings[0]])}"/>`);
stroke(walks.filter((w) => w.kind === 'dirt'), SOIL);
stroke(walks.filter((w) => w.kind === 'walk' || w.kind === 'steps'), PAVE);
stroke(roads, ROAD);
fillArea(['pitch'], LAWN, (a) => !/tennis|basketball|volleyball/.test(a.sport ?? ''));
fillArea(['pitch'], PAVE, (a) => /tennis|basketball|volleyball/.test(a.sport ?? ''));
fillArea(['pool'], PAVE);
const overlay = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${svg.join('')}</svg>`);
const soft = await sharp(base, { raw: { width: NX, height: NZ, channels: 3 } }).median(5).resize(W, H, { kernel: 'cubic' }).blur(0.9).png().toBuffer();
fs.mkdirSync('public/textures', { recursive: true });
const painted = await sharp(soft).composite([{ input: overlay }]).removeAlpha().png().toBuffer();
await sharp(painted).webp({ quality: 88, smartSubsample: true, effort: 5 }).toFile('public/textures/cover.webp');
const final = await sharp(painted).resize(NX, NZ, { kernel: 'nearest' }).raw().toBuffer();

// ---------------------------------------------------------------- trees
const chm = new Float32Array(NX * NZ);
for (let z = 1; z < NZ - 1; z++) for (let x = 1; x < NX - 1; x++) {
  const i = z * NX + x;
  if (footprint[i]) continue;
  let s = 0, w = 0;
  for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) { const n = i + j * NX + k; if (footprint[n]) continue; const q = j || k ? 1 : 3; s += q * Math.max(0, top[n] - ground[n]); w += q; }
  chm[i] = s / w;
}
const named = items.filter((e) => e.type === 'node' && e.tags?.natural === 'tree').map((e) => { const [x, z] = toWorld(e.lon, e.lat), t = e.tags, s = `${t.species ?? ''} ${t.genus ?? ''} ${t['species:en'] ?? ''} ${t.leaf_type ?? ''}`; return { x, z, s: /citrus/i.test(s) ? 'orange' : /phoenix/i.test(s) ? 'date' : /washing|palm/i.test(s) ? 'fan' : /jacaranda/i.test(s) ? 'jacaranda' : /pinus|cupress|needle/i.test(s) ? 'pine' : '' }; }).filter((t) => inWorld(t.x, t.z, 3));
const trees = [], taken = new Map(), slot = (x, z) => Math.floor(x / 4) + ',' + Math.floor(z / 4);
const crowded = (x, z, r) => { for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (const t of taken.get(slot(x + i * 4, z + j * 4)) ?? []) if (Math.hypot(t.x - x, t.z - z) < r) return true; return false; };
const plant = (t) => { trees.push(t); const k = slot(t.x, t.z); if (!taken.has(k)) taken.set(k, []); taken.get(k).push(t); };
for (const t of named) if (t.s === 'orange') plant({ x: t.x, z: t.z, h: Math.min(5, Math.max(2.6, chm[cell(t.x, t.z)] || 3.2)), r: 1.7 + random() * 0.5, s: 'orange' });
const peaks = [];
for (let z = 3; z < NZ - 3; z++) for (let x = 3; x < NX - 3; x++) {
  const i = z * NX + x, h = chm[i];
  if (h < 2.4 || (green[i] < 0.03 && leafy[i] < 110) || h > 45) continue;
  const reach = Math.min(4, Math.max(1, Math.round(0.7 + h * 0.16)));
  let peak = true;
  for (let j = -reach; j <= reach && peak; j++) for (let k = -reach; k <= reach; k++) { const X = x + k, Z = z + j; if (X < 0 || Z < 0 || X >= NX || Z >= NZ) continue; const o = chm[Z * NX + X]; if (o > h || (o === h && (j < 0 || (j === 0 && k < 0)))) { peak = false; break; } }
  if (peak) peaks.push({ i, x: x + 0.5 + WORLD.x0, z: z + 0.5 + WORLD.z0, h });
}
peaks.sort((a, b) => b.h - a.h);
for (const p of peaks) {
  let r = 0, leaves = 0, n = 0;
  for (let a = 0; a < 12; a++) {
    const c = Math.cos(a * Math.PI / 6), s = Math.sin(a * Math.PI / 6);
    let last = p.h, d = 0.5;
    for (; d < 9; d += 0.5) { const o = chm[cell(p.x + c * d, p.z + s * d)]; if (o < p.h * 0.42 || o > last + 0.9) break; last = o; }
    r += Math.min(d, 8) / 12;
    leaves += green[cell(p.x + c, p.z + s)]; n++;
  }
  if (leaves / n < 0.02) continue;
  r = Math.max(0.9, r);
  if (crowded(p.x, p.z, Math.max(1.6, r * 0.75))) continue;
  if (!onCampus(p.x, p.z) && p.h < 3.4) continue;
  // Never in the middle of a road, where only the crown of a neighbour reaches.
  const c = final.subarray(p.i * 3, p.i * 3 + 3);
  let near = null, best = 4.5;
  for (const t of named) { const d = Math.hypot(t.x - p.x, t.z - p.z); if (d < best) { best = d; near = t; } }
  if (c[0] + c[1] + c[2] < 90 && !near && p.h > 6 && roads.some((q) => /main|street/.test(q.kind) && q.p.some((v, j) => j && Math.hypot((v[0] + q.p[j - 1][0]) / 2 - p.x, (v[1] + q.p[j - 1][1]) / 2 - p.z) < q.w * 0.3))) continue;
  let s = near?.s || '';
  if (s === 'orange') s = '';
  if (!s) s = p.h > 9 && r < 2.3 && r / p.h < 0.17 ? 'fan' : p.h > 9 && r / p.h < 0.24 ? 'pine' : p.h > 13 ? 'gum' : 'broad';
  plant({ x: p.x, z: p.z, h: p.h, r, s });
}
for (const t of named) if (t.s !== 'orange' && !crowded(t.x, t.z, 4) && !footprint[cell(t.x, t.z)]) plant({ x: t.x, z: t.z, h: t.s === 'date' ? 9 : 4.5, r: t.s === 'date' ? 3 : 2, s: t.s || 'broad' });
const KINDS = ['broad', 'gum', 'pine', 'fan', 'date', 'jacaranda', 'orange'], counts = {};
for (const t of trees) counts[t.s] = (counts[t.s] ?? 0) + 1;
console.log('trees', trees.length, counts);

// ---------------------------------------------------------------- parked cars beside the aisles of open lots
const lots = areas.filter((a) => a.kind === 'parking').map((a) => ({ ...a, b: bounds(a.rings[0]) })), cars = [];
const lane = new Uint8Array(NX * NZ);
for (const r of roads) for (let i = 1; i < r.p.length; i++) { const [a, b] = [r.p[i - 1], r.p[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let d = 0; d <= l; d += 0.7) for (let o = -r.w / 2 + 0.4; o <= r.w / 2 - 0.4; o += 0.7) { const x = a[0] + (b[0] - a[0]) * d / l - (b[1] - a[1]) / l * o, z = a[1] + (b[1] - a[1]) * d / l + (b[0] - a[0]) / l * o; if (l > 0 && inWorld(x, z)) lane[cell(x, z)] = 1; } }
const parked = new Uint8Array(NX * NZ);
for (const r of roads) if (r.kind === 'parking_aisle' || r.kind === 'service') for (let i = 1; i < r.p.length; i++) {
  const [a, b] = [r.p[i - 1], r.p[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l;
  for (let d = 2.6; d < l - 2.4; d += 2.65) for (const side of [-1, 1]) {
    const x = a[0] + ux * d - uz * side * 5.9, z = a[1] + uz * d + ux * side * 5.9;
    if (!inWorld(x, z, 4) || !lots.some((q) => x > q.b[0] && x < q.b[2] && z > q.b[1] && z < q.b[3] && inside(x, z, q.rings))) continue;
    let clear = true;
    const spots = [];
    for (const f of [-1.9, -0.9, 0, 0.9, 1.9]) for (const o of [-0.8, 0.8]) { const c = cell(x - uz * side * f + ux * o, z + ux * side * f + uz * o); spots.push(c); if (lane[c] || footprint[c] || parked[c] || (final[c * 3] > 120 && green[c] > 0.12 && chm[c] < 1)) clear = false; }
    if (!clear || crowded(x, z, 1.7)) continue;
    for (const c of spots) parked[c] = 1;
    if (random() < 0.62) cars.push([d1(x), d1(z), Math.round(Math.atan2(-uz * side, ux * side) * 100 + (random() < 0.3 ? 314 : 0)) / 100]);
    else cars.push([d1(x), d1(z), Math.round(Math.atan2(-uz * side, ux * side) * 100) / 100, 0]);
  }
}
console.log('stalls', cars.length);

// ---------------------------------------------------------------- street furniture
const props = [];
for (const e of items) {
  const t = e.tags ?? {};
  if (e.type !== 'node') continue;
  const [x, z] = toWorld(e.lon, e.lat), kind = { bench: 'bench', waste_basket: 'bin', bicycle_parking: 'rack' }[t.amenity] ?? (t.highway === 'bus_stop' ? 'stop' : null);
  if (kind && inWorld(x, z, 3) && !footprint[cell(x, z)]) props.push([kind, d1(x), d1(z)]);
}
const lines = (re) => items.filter((e) => e.type === 'way' && re.test(e.tags?.barrier ?? '') && e.geometry).flatMap((e) => clip(line(e.geometry)).map((p) => ({ kind: e.tags.barrier, p: flat(simplify(p, 0.3)) })));

// ---------------------------------------------------------------- write
const STEP = 4, GX = NX / STEP + 1, GZ = NZ / STEP + 1, heights = new Uint16Array(GX * GZ);
for (let j = 0; j < GZ; j++) for (let i = 0; i < GX; i++) {
  let s = 0, n = 0;
  for (let b = -2; b < 2; b++) for (let a = -2; a < 2; a++) { const x = i * STEP + a, z = j * STEP + b; if (x >= 0 && z >= 0 && x < NX && z < NZ) { s += ground[z * NX + x]; n++; } }
  heights[j * GX + i] = Math.round((s / n - BASE + 100) * 100);
}
fs.mkdirSync('public/data', { recursive: true });
fs.writeFileSync('public/data/ground.bin', Buffer.from(heights.buffer));
const out = {
  world: { ...WORLD, step: STEP, nx: GX, nz: GZ, asl: d1(BASE) },
  buildings: solo.map((b) => ({ name: b.name, kind: b.kind, use: b.use || undefined, foot: d1(b.foot), floor: d1(b.floor), ridge: b.ridge && d1(b.ridge), tiers: b.tiers.map((t) => ({ y: d1(t.y), from: t.from === undefined ? undefined : d1(t.from), rings: t.rings.map(flat) })) })),
  roads: roads.map((r) => ({ w: d1(r.w), kind: r.kind, one: r.one || undefined, lanes: r.lanes, name: r.name, p: flat(r.p) })),
  walks: walks.map((r) => ({ w: r.w, kind: r.kind === 'walk' ? undefined : r.kind, p: flat(r.p) })),
  areas: areas.filter((a) => a.kind !== 'soil').map((a) => ({ kind: a.kind, sport: a.sport, name: a.name, rings: a.rings.map(flat) })),
  treeKinds: KINDS, trees: trees.flatMap((t) => [d1(t.x), d1(t.z), d1(t.h), d1(t.r), KINDS.indexOf(t.s)]),
  cars, props, barriers: lines(/^(fence|wall|hedge)$/),
};
fs.writeFileSync('public/data/campus.json', JSON.stringify(out));
console.log('campus.json', (fs.statSync('public/data/campus.json').size / 1e6).toFixed(2), 'MB, cover', (fs.statSync('public/textures/cover.webp').size / 1e6).toFixed(2), 'MB');
