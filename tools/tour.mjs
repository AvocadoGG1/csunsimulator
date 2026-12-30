/** A picture from each place in the passport, as the player sees it on arrival: node tools/tour.mjs <folder> [phone]. */
import { openGame } from './browser.mjs';
const [out, mode] = process.argv.slice(2), phone = mode === 'phone';
const { page, close } = await openGame(phone ? { width: 844, height: 390, isMobile: true, hasTouch: true, isLandscape: true } : { width: 960, height: 540 });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
try {
  if (phone) await page.screenshot({ path: `${out}/m0.jpg`, type: 'jpeg' });
  await page.evaluate(() => document.querySelector('#start button').click()); await wait(1200);
  if (phone) {
    await page.screenshot({ path: `${out}/m1.jpg`, type: 'jpeg' });
    await page.tap('#touch [data-k=KeyH]'); await wait(400); await page.screenshot({ path: `${out}/m2.jpg`, type: 'jpeg' });
    const help = await page.evaluate(() => sim.ui.open === 'help' && document.querySelector('#help [data-q=full]').getBoundingClientRect().height > 0);
    console.log(help ? 'Help opens' : 'Help does not open'); process.exitCode = help ? 0 : 1;
  }
  else {
    const places = await page.evaluate(async () => (await import('/src/world/places.ts')).PLACES);
    for (const p of places) {
      await page.evaluate((p) => sim.ui.go(p), p);
      await wait(900); await page.screenshot({ path: `${out}/t_${p.id}.jpg`, type: 'jpeg', quality: 85 });
    }
    const got = JSON.parse(await page.evaluate(() => localStorage.getItem('csun_passport'))), missed = places.filter((p) => !got.includes(p.id)).map((p) => p.id);
    console.log(missed.length ? `not stamped on arrival: ${missed}` : `all ${places.length} places stamped on arrival`); process.exitCode = missed.length ? 1 : 0;
  }
} finally { await close(); }
