/** Pictures of the running game: node tools/shots.mjs <folder> name=x,y,z,tx,ty,tz@hour ... Needs `npm run dev` and Chrome (or CHROME_PATH). */
import { openGame } from './browser.mjs';
const [out, ...views] = process.argv.slice(2);
const { page, close } = await openGame();
try {
  await page.addStyleTag({ content: '#start{display:none!important}' });
  for (const v of views) {
    const [name, rest] = v.split('='), [at, hour = '16'] = rest.split('@');
    await page.evaluate((a, h) => { sim.setHour(h); sim.look(a); }, at.split(',').map(Number), +hour);
    await new Promise((r) => setTimeout(r, 1800));
    await page.screenshot({ path: `${out}/${name}.jpg`, type: 'jpeg', quality: 85 });
  }
  console.log(await page.evaluate(async () => { const r = sim.renderer.webglRenderer; let n = 0; const t = performance.now(); await new Promise((ok) => { const f = () => { n++; performance.now() - t > 2000 ? ok() : requestAnimationFrame(f); }; f(); }); r.info.autoReset = false; r.info.reset(); await new Promise((k) => requestAnimationFrame(() => requestAnimationFrame(k))); const i = { fps: n / 2, calls: r.info.render.calls, triangles: r.info.render.triangles, gpu: (() => { const g = r.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'); return e && g.getParameter(e.UNMASKED_RENDERER_WEBGL); })() }; r.info.autoReset = true; return JSON.stringify(i); }));
} finally { await close(); }
