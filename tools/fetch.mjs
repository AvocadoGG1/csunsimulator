/** Downloads the map (OpenStreetMap) and the 2022 aerial picture (USDA NAIP) of the campus. */
import fs from 'node:fs';
import sharp from 'sharp';
import { get, pool, toGeo, WORLD } from './geo.mjs';

fs.mkdirSync('data/cache', { recursive: true });
const [w, n] = toGeo(WORLD.x0, WORLD.z0), [e, s] = toGeo(WORLD.x1, WORLD.z1);

async function osm() {
  const b = `${s},${w},${n},${e}`;
  const parts = ['wr[building]', 'way["building:part"]', 'way[highway]', 'way[landuse]', 'wr[leisure]', 'wr[natural]', 'node[natural=tree]', 'wr[amenity]', 'node[tourism]', 'way[barrier]', 'node[amenity]', 'node[highway=bus_stop]']
    .map((p) => p.startsWith('wr') ? `way${p.slice(2)}(${b});relation${p.slice(2)}(${b});` : `${p}(${b});`).join('');
  const url = `https://overpass-api.de/api/interpreter?data=${encodeURIComponent(`[out:json][timeout:60];(${parts});out geom;`)}`;
  fs.writeFileSync('data/raw/osm_csun.json', await get(url));
  console.log('osm done');
}

/** The server draws at most 2048 pixels a side, so the picture comes in tiles of 0.6 m pixels. */
const PX = 0.6, TILE = 1000, W = Math.floor((WORLD.x1 - WORLD.x0) / PX), H = Math.floor((WORLD.z1 - WORLD.z0) / PX);
async function naip(name, bands) {
  const tiles = [];
  for (let y = 0; y < H; y += TILE) for (let x = 0; x < W; x += TILE) tiles.push({ x, y, w: Math.min(TILE, W - x), h: Math.min(TILE, H - y) });
  const layers = [];
  await pool(tiles, 8, async ({ x, y, w: tw, h: th }) => {
    const [west, north] = toGeo(WORLD.x0 + x * PX, WORLD.z0 + y * PX), [east, south] = toGeo(WORLD.x0 + (x + tw) * PX, WORLD.z0 + (y + th) * PX);
    // The campus straddles two pictures. Pixels outside a picture come back transparent.
    for (const [item, n0, s0] of [['ca_m_3411852_ne_11_060_20220504', 34.252644, 34.184883], ['ca_m_3411844_se_11_060_20220504', 34.315134, 34.247373]]) {
      if (north < s0 || south > n0) continue;
      const input = await get(`https://planetarycomputer.microsoft.com/api/data/v1/item/bbox/${west},${south},${east},${north}/${tw}x${th}.png?collection=naip&item=${item}&assets=image&asset_bidx=${encodeURIComponent(`image|${bands}`)}`);
      layers.push({ input, left: x, top: y });
    }
  });
  await sharp({ create: { width: W, height: H, channels: 3, background: '#000' } }).composite(layers).png().toFile(`data/cache/naip_${name}.png`);
  console.log(name, W, H);
}
await Promise.all([osm(), naip('rgb', '1,2,3'), naip('nir', '4,1,2')]);
