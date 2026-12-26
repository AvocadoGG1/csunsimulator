/** Joins pictures into one sheet: node tools/sheet.mjs <folder> <out.jpg> name name ... */
import sharp from 'sharp';
const [dir, out, ...names] = process.argv.slice(2), W = 800, H = 450;
await sharp({ create: { width: W * 2, height: H * Math.ceil(names.length / 2), channels: 3, background: '#000' } })
  .composite(await Promise.all(names.map(async (n, i) => ({ input: await sharp(`${dir}/${n}.jpg`).resize(W, H).toBuffer(), left: (i % 2) * W, top: Math.floor(i / 2) * H })))).jpeg({ quality: 85 }).toFile(out);
