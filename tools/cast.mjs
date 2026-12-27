/**
 * Picks the people who appear in the game out of public/people/people.* and packs them into public/people/cast.*, which is
 * all the game downloads. They are put in an order that packs better (src/engine/packFormat.ts), and only the pictures of
 * skin and clothes that somebody here wears are listed, so that the others take no room on the graphics card.
 * Run it again after giving someone new a part: node tools/cast.mjs
 */
import fs from 'node:fs';
import zlib from 'node:zlib';

/** Everyone the crowd is drawn from. The player (hisp_m3) and the Matador statue (east_m3) are among them. */
const CAST = ['white_m1', 'white_m3', 'white_f2', 'east_m1', 'east_m3', 'east_f2', 'south_m1', 'south_m3', 'south_f2', 'hisp_m1', 'hisp_m3', 'hisp_f2', 'black_m1', 'black_m3'];
const FOLDER = 'public/people/';
const manifest = JSON.parse(fs.readFileSync(`${FOLDER}people.json`, 'utf8')), bin = zlib.gunzipSync(fs.readFileSync(`${FOLDER}people.bin.gz`));

/** Differences from the number `lag` places before, with the low bytes first and the high bytes after them. */
function reorder(bytes, width, lag) {
  const n = bytes.length / width, out = Buffer.alloc(bytes.length), at = (i) => (width === 2 ? bytes.readUInt16LE(i * 2) : bytes[i]);
  for (let i = 0; i < n; i++) {
    const d = i >= lag && lag > 0 ? at(i) - at(i - lag) : at(i);
    for (let k = 0; k < width; k++) out[k * n + i] = (d >> (8 * k)) & 255;
  }
  return out;
}

/** The pictures these people use, by their place in people.json. Swimmers also wear `small` and `shorts` (src/people/beachwear.ts). */
const worn = new Set(['small', 'shorts'].map((name) => manifest.layers.indexOf(name)));
for (const id of CAST) {
  const record = manifest.people.find((p) => p.id === id);
  if (!record) throw new Error(`Nobody is called ${id}.`);
  for (const layer of bin.subarray(record.layer, record.layer + record.vertices)) worn.add(layer);
  for (const name of Object.values(record.layers)) worn.add(manifest.layers.indexOf(name));
}
if (worn.has(-1)) throw new Error('Someone wears a picture that people.json does not list.');
const pictures = [...worn].sort((a, b) => a - b);

const head = [], data = [];
let size = 0;
const add = (from, length, width, lag) => {
  // Every array starts on an even byte, as the reader needs.
  const pad = length % 2, bytes = Buffer.concat([bin.subarray(from, from + length), Buffer.alloc(pad)]);
  head.push([bytes.length, width, lag]);
  data.push(width ? reorder(bytes, width, lag) : bytes);
  const at = size;
  size += bytes.length;
  return at;
};
for (const id of CAST) {
  const { layer, vertices } = manifest.people.find((p) => p.id === id);
  for (let i = layer; i < layer + vertices; i++) bin[i] = pictures.indexOf(bin[i]);
}
const people = CAST.map((id) => {
  const record = manifest.people.find((p) => p.id === id);
  const n = record.vertices, total = record.levels.reduce((a, b) => a + b, 0);
  return {
    ...record,
    position: add(record.position, n * 6, 2, 3), normal: add(record.normal, n * 3, 1, 3), uv: add(record.uv, n * 4, 2, 2),
    joint: add(record.joint, n * 4, 0, 0), weight: add(record.weight, n * 4, 0, 0), layer: add(record.layer, n, 0, 0), part: add(record.part, n, 0, 0),
    index: add(record.index, total * 2, 2, 1),
  };
});
const top = Buffer.alloc(8 + head.length * 12);
top.write('UCPK', 0, 'latin1');
top.writeUInt32LE(head.length, 4);
head.flat().forEach((v, i) => top.writeUInt32LE(v, 8 + i * 4));
fs.writeFileSync(`${FOLDER}cast.bin.gz`, zlib.gzipSync(Buffer.concat([top, ...data]), { level: 9 }));
fs.writeFileSync(`${FOLDER}cast.json`, JSON.stringify({ ...manifest, layers: pictures.map((i) => manifest.layers[i]), means: pictures.map((i) => manifest.means[i]), pictures, people }));
console.log(`${people.length} people, ${pictures.length} pictures, ${(fs.statSync(`${FOLDER}cast.bin.gz`).size / 1e6).toFixed(2)} MB`);
