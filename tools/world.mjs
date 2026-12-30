/** Builds the campus in Node, without a browser or a graphics card, so that tools/check.mjs can walk through it. */
import fs from 'node:fs';
import sharp from 'sharp';
import { createServer } from 'vite';

/** Stands in for a canvas, whose drawings nobody sees here. Only the pixels of the cover map are read. */
function canvas() {
  let image;
  const self = { width: 1, height: 1, style: {}, addEventListener() {} };
  const context = { canvas: self, drawImage(i) { image = i; }, measureText: () => ({ width: 10 }), getImageData: (_x, _y, width, height) => ({ width, height, data: image?.width === width && image.height === height ? new Uint8ClampedArray(image.data) : new Uint8ClampedArray(width * height * 4) }) };
  const gradient = { addColorStop() {} };
  self.getContext = () => new Proxy(context, { get: (c, k) => (k in c ? c[k] : () => gradient) });
  return self;
}
Object.assign(globalThis, {
  document: { createElement: canvas, createElementNS: canvas }, window: globalThis, localStorage: { getItem: () => null, setItem() {} },
  fetch: async (url) => new Response(fs.readFileSync(`public${url}`)),
  createImageBitmap: async (blob) => { const { data, info } = await sharp(Buffer.from(await blob.arrayBuffer())).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); return { width: info.width, height: info.height, data, close() {} }; },
});

export async function buildWorld() {
  const server = await createServer({
    configFile: false, logLevel: 'error', appType: 'custom', server: { middlewareMode: true, hmr: false, ws: false, watch: null }, optimizeDeps: { noDiscovery: true },
    // The pictures of skin and clothes are large, and only a graphics card wants them.
    plugins: [{ name: 'no-pictures', enforce: 'pre', transform: (code, id) => (id.endsWith('people/assets.ts') ? code.replace(', loadLayers(manifest)', ', null') : undefined) }],
  });
  const load = (path) => server.ssrLoadModule(`/src/${path}.ts`);
  const campus = await load('world/campus');
  await Promise.all([campus.loadCampus(), load('people/assets').then((m) => m.preloadPeople())]);
  // In the order of main.ts.
  for (const [file, build] of [['buildings', 'buildBuildings'], ['library', 'buildLibrary'], ['surfaces', 'buildSurfaces'], ['trees', 'buildTrees'], ['cars', 'buildParkedCars'], ['landmarks', 'buildLandmarks']]) (await load(`world/${file}`))[build]();
  return { load, campus, solids: (await load('world/solids')).solids, close: () => server.close() };
}
