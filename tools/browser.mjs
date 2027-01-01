/** Opens the running game in a headless Chrome for the other tools. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import puppeteer from 'puppeteer-core';
/** `loading` runs as soon as the page is there, while the campus is still being built. */
export async function openGame(viewport = { width: 1280, height: 720 }, query = '', loading = async () => {}) {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'csun-shots-'));
  // Extensions stay on: site blockers close a browser that runs without them.
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, ignoreDefaultArgs: ['--disable-extensions'], userDataDir: profile, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu', '--mute-audio'], defaultViewport: viewport });
  const close = async () => { await browser.close(); fs.rmSync(profile, { recursive: true, force: true, maxRetries: 8, retryDelay: 250 }); };
  try {
    await new Promise((r) => setTimeout(r, 800));
    const page = (await browser.pages())[0] ?? await browser.newPage(), start = Date.now(), seen = new Set();
    const note = (t) => { if (!seen.has(t)) { seen.add(t); console.log(t.slice(0, 700)); } };
    page.on('console', (m) => { if (/error|warn/.test(m.type()) && !/X4000/.test(m.text())) note(`${m.type()}: ${m.text()}`); });
    page.on('pageerror', (e) => note(`page error: ${e.stack ?? e.message}`));
    page.on('requestfailed', (r) => note(`failed: ${r.url()}`));
    await page.goto((process.env.URL ?? 'http://localhost:5173/') + query);
    await loading(page);
    await page.waitForFunction('window.sim', { timeout: 60000 });
    console.log('loaded in', Date.now() - start, 'ms');
    return { page, close };
  } catch (e) { await close(); throw e; }
}
