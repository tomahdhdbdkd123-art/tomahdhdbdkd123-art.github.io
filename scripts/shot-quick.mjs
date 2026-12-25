import { chromium } from 'playwright-core';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, 'shots');
const exe = process.env.CHROME_PATH || 'C:/Users/wu153/AppData/Local/ms-playwright/chromium-1223/chrome-win64/chrome.exe';
const base = process.argv[2] || 'http://127.0.0.1:4173/';
const modes = (process.argv[3] || 'interior,lit').split(',');
const mobile = process.argv[4] === 'mobile';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ executablePath: exe, headless: true, args: ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--use-gl=angle', '--disable-gpu-sandbox', '--mute-audio'] });
const vp = mobile ? { width: 390, height: 844, dpr: 2 } : { width: 1440, height: 900, dpr: 1 };
const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: vp.dpr, isMobile: mobile, hasTouch: mobile });
for (const mode of modes) {
  const page = await ctx.newPage();
  const errs = [];
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`${base}?debug=${mode}`, { waitUntil: 'load', timeout: 60000 });
  await page.waitForFunction(() => document.querySelector('#loader')?.classList.contains('is-hidden'), null, { timeout: 90000 }).catch(() => errs.push('loader timeout'));
  await sleep(3200);
  const name = `${mobile ? 'm' : 'd'}-quick-${mode}.png`;
  await page.screenshot({ path: path.join(outDir, name) });
  console.log('shot', name, errs.length ? 'ERRORS: ' + errs.join(' | ') : 'ok');
  await page.close();
}
await browser.close();
