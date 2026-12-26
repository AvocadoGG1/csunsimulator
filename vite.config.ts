import fs from 'node:fs';
import { defineConfig } from 'vite';

const files = ['/data/campus.json', '/data/ground.bin', '/textures/cover.webp', '/people/people.bin.gz', '/people/people.json', '/textures/ground/surface.webp', '/textures/ground/chroma.webp',
  '/textures/plants/leaves.webp', '/textures/plants/leaves_surface.webp', '/textures/plants/bark.webp', '/textures/plants/bark_surface.webp'];
const assets = Object.fromEntries(files.map((f) => { const bytes = fs.statSync('public' + f).size; return [f, { bytes, size: bytes }]; }));

export default defineConfig({
  define: { __CAMPUS_ASSETS__: JSON.stringify(assets) },
  build: { target: 'es2022', chunkSizeWarningLimit: 1500 },
});
