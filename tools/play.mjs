/** Plays the game with real key presses and checks what happens: node tools/play.mjs [folder for pictures]. */
import { openGame } from './browser.mjs';
const out = process.argv[2];
// The window takes its final size while the campus is still loading, as when a phone is turned.
const { page, close } = await openGame({ width: 600, height: 720 }, '', async (page) => { await page.waitForSelector('#start'); await page.setViewport({ width: 1280, height: 720 }); });
let bad = 0;
const check = (name, ok, detail = '') => { console.log(ok ? 'ok  ' : 'FAIL', name, detail); if (!ok) bad++; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const state = () => page.evaluate(() => { const p = sim.player; return { x: p.position.x, y: p.position.y, z: p.position.z, mode: p.mode, grounded: p.grounded, shown: p.group.visible }; });
// The game caps the length of a step, so slow frames cover less ground. Keys are held for the time the game has played, not the time on the clock.
const played = (ms) => page.evaluate(async (ms) => { let last = await new Promise(requestAnimationFrame); const until = last + 60000; while (ms > 0 && last < until) { const t = await new Promise(requestAnimationFrame); ms -= Math.min(50, t - last); last = t; } }, ms);
const hold = async (keys, ms) => { for (const k of keys) await page.keyboard.down(k); await played(ms); for (const k of [...keys].reverse()) await page.keyboard.up(k); };
const snap = (n) => out ? page.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 85 }) : null;
const go = (x, z, yaw = 0) => page.evaluate((x, z, yaw) => { sim.player.teleport(x, z); sim.follow.yaw = yaw; sim.follow.pitch = 0.12; sim.follow.snap(); }, x, z, yaw);
try {
  const shape = await page.evaluate(() => [sim.follow.camera.aspect, innerWidth / innerHeight]); check('a window resized while loading is not stretched', Math.abs(shape[0] - shape[1]) < 0.01, shape.map((v) => v.toFixed(2)).join(' for '));
  await snap('p_start');
  await page.evaluate(() => [...document.querySelectorAll('#start button')].at(0).click());
  await wait(1500); await snap('p_play');
  // The game caps the length of a step, so a stuttering start would shorten every walk below. Wait for a steady second first.
  await page.evaluate(async () => { const until = performance.now() + 20000; for (;;) { const t = performance.now(); for (let i = 0; i < 30; i++) await new Promise(requestAnimationFrame); if (performance.now() - t < 1000 || t > until) return; } });
  check('the body holds together', await page.evaluate(() => sim.player.person.body.data.every(Number.isFinite)));
  await go(3, 6); let a = await state(); await hold(['KeyW'], 1500); let b = await state();
  check('W walks north', a.z - b.z > 3 && a.z - b.z < 8, `${(a.z - b.z).toFixed(1)} m`);
  await hold(['KeyW', 'ShiftLeft'], 5500); b = await state(); await snap('p_deck');
  check('climbs the library stair', b.y > 5 && b.y < 5.6 && b.z < -17, `y ${b.y.toFixed(2)} z ${b.z.toFixed(1)}`);
  await hold(['KeyW', 'ShiftLeft'], 2500); b = await state(); check('library glass stops you', b.z > -45.2 && b.z < -44, `z ${b.z.toFixed(1)}`);
  a = await state(); await page.keyboard.down('Space'); await wait(200); await page.keyboard.up('Space'); b = await state(); check('Space jumps', b.y > a.y + 0.4, (b.y - a.y).toFixed(2)); await wait(700); check('lands again', (await state()).grounded);
  await go(0, 62); await page.keyboard.press('Digit2'); a = await state(); await hold(['KeyD', 'ShiftLeft'], 1800); b = await state(); await snap('p_board'); check('skateboard', b.mode === 'skateboard' && Math.hypot(b.x - a.x, b.z - a.z) > 10, Math.hypot(b.x - a.x, b.z - a.z).toFixed(1) + ' m');
  await page.keyboard.press('Digit3'); await hold(['KeyW'], 1200); await snap('p_scooter'); check('scooter', (await state()).mode === 'scooter');
  await go(0, 40); await page.keyboard.press('Digit4'); await hold(['Space', 'KeyW'], 2600); b = await state(); await snap('p_jet'); check('jetpack climbs', b.y > 18, b.y.toFixed(1)); await hold(['KeyC'], 5000); check('C sinks to the ground or a roof', (await state()).grounded);
  await page.keyboard.press('Digit1'); await go(0, 40);
  await page.keyboard.press('KeyM'); await wait(500); await snap('p_map');
  const map = await page.evaluate(() => { const c = [...document.querySelectorAll('canvas')].find((c) => { const r = c.getBoundingClientRect(); return r.width > 300 && r.width < innerWidth && getComputedStyle(c).visibility !== 'hidden'; }); const r = c?.getBoundingClientRect(); return r && [r.left + r.width * 0.55, r.top + r.height * 0.5]; });
  a = await state(); if (map) await page.mouse.click(...map); await wait(700); b = await state(); check('map click travels', Math.hypot(a.x - b.x, a.z - b.z) > 5, `${b.x.toFixed(0)},${b.z.toFixed(0)}`);
  if (await page.evaluate(() => !!sim.ui.open)) await page.keyboard.press('Escape');
  await page.keyboard.press('KeyH'); await wait(400); await snap('p_help');
  const crowd = {}; for (const q of ['light', 'full', 'balanced']) { await page.click(`#help [data-q=${q}]`); await wait(400); crowd[q] = await page.evaluate(() => sim.crowd.walkers.length); }
  check('Graphics changes the crowd at once', crowd.light === 90 && crowd.full === 320 && crowd.balanced === 240, JSON.stringify(crowd));
  await page.keyboard.press('KeyH');
  await go(0, 20); await wait(2500);
  await page.evaluate(() => { const c = sim.crowd, p = sim.player.position, w = c.walkers.filter((w) => w.edge >= 0).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0]; w.still = true; sim.player.teleport(w.x + 1.2, w.z + 1.2); sim.follow.snap(); });
  await wait(700); await page.keyboard.press('KeyE'); await wait(900); await snap('p_talk');
  check('E talks', await page.evaluate(() => sim.crowd.walkers.some((w) => w.talking > 0)));
  await page.evaluate(() => { const p = [137.5, -36]; sim.player.teleport(...p); sim.follow.snap(); }); await wait(1200); await snap('p_stamp');
  const stamps = await page.evaluate(() => localStorage.getItem('csun_passport')); check('passport stamps the statue and library', /statue/.test(stamps) && /library/.test(stamps), stamps);
  // In and out of the water, first with the keys and then over every side of every pool.
  const pool = await page.evaluate(async () => {
    const { campus, groundAt, inRings } = await import('/src/world/campus.ts'), { solids } = await import('/src/world/solids.ts'), r = campus.areas.find((a) => a.name === 'Matador Pool').rings;
    for (let i = 0; i < r[0].length; i += 2) {
      const j = (i + 2) % r[0].length, l = Math.hypot(r[0][j] - r[0][i], r[0][j + 1] - r[0][i + 1]), mx = (r[0][i] + r[0][j]) / 2, mz = (r[0][i + 1] + r[0][j + 1]) / 2; let nx = (r[0][j + 1] - r[0][i + 1]) / l, nz = (r[0][i] - r[0][j]) / l; if (inRings(mx + nx * 0.2, mz + nz * 0.2, r)) { nx = -nx; nz = -nz; }
      const x = mx + nx * 2, z = mz + nz * 2; if (l < 5 || solids.push({ x, z }, groundAt(x, z), 0.5)) continue;
      sim.player.ride('foot'); sim.player.teleport(x, z, groundAt(x, z)); sim.follow.yaw = Math.atan2(nx, nz); sim.follow.pitch = 0.25; sim.follow.snap(); return { sheet: solids.water(mx - nx, mz - nz)?.sheet };
    }
  });
  await wait(300); await hold(['KeyW'], 1200); a = await state(); check('the edge of a pool stops a walker', a.grounded && a.y > pool.sheet - 0.2, `${(a.y - pool.sheet).toFixed(2)} m from the surface`);
  await page.keyboard.down('KeyS'); await wait(350); await page.keyboard.up('KeyS'); await page.keyboard.down('KeyW'); await wait(150); await page.keyboard.down('Space'); await wait(900); await page.keyboard.up('Space'); await page.keyboard.up('KeyW'); await wait(700); a = await state(); await snap('p_swim');
  check('a jump over the edge ends in the water, afloat', a.shown && a.y < pool.sheet - 1.2 && a.y > pool.sheet - 1.5 && await page.evaluate(() => sim.player.swimming), `feet ${(a.y - pool.sheet).toFixed(2)} m from the surface`);
  await hold(['Space'], 400); b = await state(); check('Space does not jump out of deep water', b.y < pool.sheet - 1.2, (b.y - pool.sheet).toFixed(2));
  await hold(['KeyW', 'ShiftLeft'], 400); a = await state(); await wait(300); await page.keyboard.down('KeyW'); await page.waitForFunction((y) => sim.player.position.y > y, { timeout: 40000 }, pool.sheet - 0.2).catch(() => {}); await wait(600); await page.keyboard.up('KeyW'); b = await state(); await snap('p_out');
  check('swims across and climbs out', b.grounded && b.y > pool.sheet - 0.2 && !(await page.evaluate(() => sim.player.swimming)), `${(b.y - pool.sheet).toFixed(2)} m from the surface, ${Math.hypot(a.x - b.x, a.z - b.z).toFixed(1)} m on`);
  for (const line of await page.evaluate(async () => { const { poolChecks, tryPools } = await import('/tools/pools.mjs'), { campus, groundAt, inRings, world } = await import('/src/world/campus.ts'), { solids } = await import('/src/world/solids.ts'); return poolChecks(tryPools({ player: sim.player, campus, groundAt, inRings, world, solids })); })) check(...line);
  // Two tabs share one passport, and two places side by side both show their card.
  await page.evaluate(() => { localStorage.setItem('csun_passport', JSON.stringify([...JSON.parse(localStorage.getItem('csun_passport')), 'housing'])); window.cards = []; new MutationObserver(() => { const b = document.querySelector('#stamp b').textContent; if (cards.at(-1)?.[0] !== b) cards.push([b, performance.now()]); }).observe(document.querySelector('#stamp'), { childList: true }); });
  await page.evaluate(async () => sim.ui.go((await import('/src/world/places.ts')).PLACES.find((p) => p.id === 'quake'))); await page.waitForFunction(() => cards.at(-1)?.[0] === 'Epicenter (not)', { timeout: 30000 }).catch(() => {});
  const kept = await page.evaluate(() => localStorage.getItem('csun_passport')); check('a stamp from another tab is kept', /housing/.test(kept) && /quake/.test(kept) && /epicenter/.test(kept), kept);
  const cards = await page.evaluate(() => cards), card = cards.findIndex(([name]) => name === 'Earthquake Garden'), read = card < 0 || !cards[card + 1] ? 0 : cards[card + 1][1] - cards[card][1]; check('the card of the Earthquake Garden stays long enough to read', read > 3000, `${read.toFixed(0)} ms`);
  const fps = await page.evaluate(async () => { let n = 0; const t = performance.now(); while (performance.now() - t < 2000) { await new Promise(requestAnimationFrame); n++; } return n / 2; }); console.log('fps', fps);
} finally { await close(); }
console.log(bad ? `${bad} checks failed` : 'all checks passed'); process.exitCode = bad ? 1 : 0;
