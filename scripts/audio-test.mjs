import { chromium } from 'playwright-core';
const exe = 'C:/Users/wu153/AppData/Local/ms-playwright/chromium-1223/chrome-win64/chrome.exe';
const browser = await chromium.launch({ executablePath: exe, headless: true, args: ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--mute-audio', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
await page.goto('http://127.0.0.1:4173/?debug=interior', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__xmas, null, { timeout: 60000 });
for (const bars of [4, 8, 16, 42]) {
  const t0 = Date.now();
  const res = await page.evaluate((b) => window.__xmas.audio.renderOfflineTest(b), bars);
  console.log('bars', bars, 'in', ((Date.now() - t0) / 1000).toFixed(1) + 's', JSON.stringify(res));
}
console.log('errors:', errs);
await browser.close();
