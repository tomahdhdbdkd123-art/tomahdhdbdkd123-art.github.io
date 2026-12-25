import { chromium } from 'playwright-core';
const exe = 'C:/Users/wu153/AppData/Local/ms-playwright/chromium-1223/chrome-win64/chrome.exe';
const base = 'http://127.0.0.1:4173/';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ executablePath: exe, headless: true, args: ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--mute-audio', '--autoplay-policy=no-user-gesture-required'] });
const cases = [
  { name: 'se-intro', w: 375, h: 667, dpr: 2, mobile: true, q: '' },
  { name: 'se-lit', w: 375, h: 667, dpr: 2, mobile: true, q: '?debug=lit' },
  { name: 'se-gate2', w: 375, h: 667, dpr: 2, mobile: true, q: '?debug=interior' },
  { name: 'ipad-lit', w: 768, h: 1024, dpr: 1, mobile: true, q: '?debug=lit' },
  { name: 'ipad-intro', w: 768, h: 1024, dpr: 1, mobile: true, q: '' },
  { name: 'land-intro', w: 844, h: 390, dpr: 2, mobile: true, q: '' },
];
for (const c of cases) {
  const ctx = await browser.newContext({ viewport: { width: c.w, height: c.h }, deviceScaleFactor: c.dpr, isMobile: c.mobile, hasTouch: c.mobile });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(base + c.q, { waitUntil: 'load', timeout: 60000 });
  await page.waitForFunction(() => document.querySelector('#loader')?.classList.contains('is-hidden'), null, { timeout: 90000 }).catch(() => errs.push('loader timeout'));
  await sleep(2600);
  await page.screenshot({ path: `shots/vp-${c.name}.png` });
  const dims = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: innerWidth, sh: document.documentElement.scrollHeight, ih: innerHeight }));
  console.log(c.name, JSON.stringify(dims), errs.length ? errs : 'ok');
  await ctx.close();
}
await browser.close();
