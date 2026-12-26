/**
 * Reads the 2023 USGS 3DEP laser survey of Los Angeles over the campus and writes two 1 m grids (Float32, metres above sea level):
 * bare ground and the highest thing in each cell. Points stream from the public Entwine tiles.
 */
import fs from 'node:fs';
import { createLazPerf } from 'laz-perf';
import { get, pool, toGeo, toWorld, WORLD } from './geo.mjs';

const ROOT = 'https://s3-us-west-2.amazonaws.com/usgs-lidar-public/CA_LosAngeles_1_B23/';
/** Metres between points at the deepest level read. */
const SPACING = 0.75;
fs.mkdirSync('data/cache/laz', { recursive: true });
const cached = async (name) => {
  const file = 'data/cache/laz/' + name.replaceAll('/', '_');
  if (!fs.existsSync(file)) fs.writeFileSync(file, await get(ROOT + name));
  return fs.readFileSync(file);
};
const R = 6378137, merc = (lon, lat) => [lon * Math.PI / 180 * R, Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360)) * R];
const [ax, ay] = merc(...toGeo(WORLD.x0, WORLD.z1)), [bx, by] = merc(...toGeo(WORLD.x1, WORLD.z0));

const ept = JSON.parse(await cached('ept.json'));
const [x0, y0, , x1] = ept.bounds, size = x1 - x0;
const depth = Math.ceil(Math.log2(size / ept.span / SPACING));
console.log('points', ept.points, 'span', ept.span, 'depth', depth, 'srs', ept.srs.horizontal, ept.srs.vertical);
const hits = (d, x, y) => { const s = size / 2 ** d; return x0 + x * s < bx && x0 + (x + 1) * s > ax && y0 + y * s < by && y0 + (y + 1) * s > ay; };
const nodes = [], pages = ['0-0-0-0'], seen = new Set(pages);
while (pages.length) {
  const batch = pages.splice(0);
  await pool(batch, 12, async (key) => {
    const page = JSON.parse(await cached(`ept-hierarchy/${key}.json`));
    for (const [k, count] of Object.entries(page)) {
      const [d, x, y] = k.split('-').map(Number);
      if (d > depth || !hits(d, x, y)) continue;
      if (count === -1) { if (!seen.has(k)) { seen.add(k); pages.push(k); } } else if (count > 0) nodes.push(k);
    }
  });
}
const keys = [...new Set(nodes)];
console.log('tiles', keys.length);

const NX = WORLD.x1 - WORLD.x0, NZ = WORLD.z1 - WORLD.z0;
const sum = new Float64Array(NX * NZ), hitsG = new Uint16Array(NX * NZ), top = new Float32Array(NX * NZ).fill(-1e9), roof = new Uint8Array(NX * NZ), several = new Uint8Array(NX * NZ), all = new Uint8Array(NX * NZ);
const lp = await createLazPerf(), classes = {};
let read = 0;
await pool(keys, 24, async (key) => {
  const file = await cached(`ept-data/${key}.laz`);
  const scale = [131, 139, 147].map((o) => file.readDoubleLE(o)), offset = [155, 163, 171].map((o) => file.readDoubleLE(o));
  const zip = new lp.LASZip(), fp = lp._malloc(file.length);
  lp.HEAPU8.set(file, fp);
  zip.open(fp, file.length);
  const count = zip.getCount(), length = zip.getPointLength(), format = zip.getPointFormat(), pp = lp._malloc(length);
  for (let i = 0; i < count; i++) {
    zip.getPoint(pp);
    const view = new DataView(lp.HEAPU8.buffer, pp, length);
    const X = view.getInt32(0, true) * scale[0] + offset[0], Y = view.getInt32(4, true) * scale[1] + offset[1], Z = view.getInt32(8, true) * scale[2] + offset[2];
    const c = format >= 6 ? view.getUint8(16) : view.getUint8(15) & 31;
    const back = view.getUint8(14), returns = format >= 6 ? back >> 4 : (back >> 3) & 7;
    if (X < ax || X > bx || Y < ay || Y > by) continue;
    classes[c] = (classes[c] ?? 0) + 1;
    if (c === 7 || c === 18) continue;
    const [wx, wz] = toWorld(X / R * 180 / Math.PI, (2 * Math.atan(Math.exp(Y / R)) - Math.PI / 2) * 180 / Math.PI);
    const gx = Math.floor(wx - WORLD.x0), gz = Math.floor(wz - WORLD.z0);
    if (gx < 0 || gz < 0 || gx >= NX || gz >= NZ) continue;
    const at = gz * NX + gx;
    read++;
    if (c === 2) { sum[at] += Z; hitsG[at]++; }
    if (c === 6 && roof[at] < 255) roof[at]++;
    if (all[at] < 255) all[at]++;
    if (returns > 1 && several[at] < 255) several[at]++;
    if (Z > top[at]) top[at] = Z;
  }
  lp._free(pp); lp._free(fp); zip.delete();
});
console.log('points kept', read, 'classes', classes);

// Ground under roofs is unknown. A pyramid of ever coarser averages fills it from round about.
const fill = (value, known) => {
  const levels = [{ v: value, k: known, w: NX, h: NZ }];
  while (Math.min(levels.at(-1).w, levels.at(-1).h) > 4) {
    const a = levels.at(-1), w = Math.ceil(a.w / 2), h = Math.ceil(a.h / 2), v = new Float32Array(w * h), k = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let s = 0, n = 0;
      for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const xx = 2 * x + i, yy = 2 * y + j; if (xx < a.w && yy < a.h && a.k[yy * a.w + xx]) { s += a.v[yy * a.w + xx]; n++; } }
      if (n) { v[y * w + x] = s / n; k[y * w + x] = 1; }
    }
    levels.push({ v, k, w, h });
  }
  for (let l = levels.length - 2; l >= 0; l--) {
    const a = levels[l], b = levels[l + 1];
    for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) if (!a.k[y * a.w + x]) {
      const fx = Math.min(Math.max((x - 0.5) / 2, 0), b.w - 1.001), fy = Math.min(Math.max((y - 0.5) / 2, 0), b.h - 1.001), i = Math.floor(fx), j = Math.floor(fy), u = fx - i, t = fy - j;
      const at = (p, q) => b.v[q * b.w + p];
      a.v[y * a.w + x] = (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - t) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * t;
      a.k[y * a.w + x] = 1;
    }
  }
};
const ground = new Float32Array(NX * NZ), known = new Uint8Array(NX * NZ);
for (let i = 0; i < ground.length; i++) if (hitsG[i]) { ground[i] = sum[i] / hitsG[i]; known[i] = 1; }
fill(ground, known);
for (let i = 0; i < top.length; i++) if (top[i] < -1e8) top[i] = ground[i];
const save = (name, a) => fs.writeFileSync(`data/cache/${name}.bin`, Buffer.from(a.buffer));
save('ground', ground); save('top', top); save('roof', roof);
save('leafy', Uint8Array.from(several, (s, i) => all[i] ? Math.round(255 * s / all[i]) : 0));
const near = (x, z) => ground[Math.floor(z - WORLD.z0) * NX + Math.floor(x - WORLD.x0)].toFixed(1);
console.log('library lawn', near(0, 0), 'north', near(0, -1900), 'south', near(0, 600));
