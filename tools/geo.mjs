/** Shared by every tool, and mirrored by src/world/projection.ts. Metres east (+x) and south (+z) of the University Library lawn. */
export const ORIGIN = { lat: 34.2395, lon: -118.52933 };
export const M_LAT = 110926.7, M_LON = 92124;
/** World window in metres: the campus with the streets round it. */
export const WORLD = { x0: -840, x1: 800, z0: -2040, z1: 700 };
export const toWorld = (lon, lat) => [(lon - ORIGIN.lon) * M_LON, (ORIGIN.lat - lat) * M_LAT];
export const toGeo = (x, z) => [ORIGIN.lon + x / M_LON, ORIGIN.lat - z / M_LAT];
/** Runs `job` over `items`, `width` at a time. */
export async function pool(items, width, job) {
  let next = 0;
  await Promise.all(Array.from({ length: width }, async () => { while (next < items.length) { const i = next++; await job(items[i], i); } }));
}
export async function get(url, tries = 5) {
  for (let t = 1; ; t++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(90000), headers: { 'User-Agent': 'campus-sim-build/0.1' } });
      if (!r.ok) throw new Error(`${r.status} ${url}`);
      return Buffer.from(await r.arrayBuffer());
    } catch (e) { if (t >= tries) throw e; await new Promise((k) => setTimeout(k, 600 * 2 ** t)); }
  }
}
