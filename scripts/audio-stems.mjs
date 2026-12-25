import { chromium } from 'playwright-core';
const exe = 'C:/Users/wu153/AppData/Local/ms-playwright/chromium-1223/chrome-win64/chrome.exe';
const browser = await chromium.launch({ executablePath: exe, headless: true, args: ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--mute-audio', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 400, height: 300 } });
await page.goto('http://127.0.0.1:4173/?debug=lit', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__xmas, null, { timeout: 60000 });
const stems = {
  full: null,
  drums: ['kick','snare','hat','openhat','crash','sleigh'],
  bass: ['bass'],
  pad: ['pad'],
  ep: ['ep'],
  lead: ['lead'],
  bells: ['bell'],
};
for (const [name, types] of Object.entries(stems)) {
  const res = await page.evaluate(([t]) => window.__xmas.audio.renderOfflineTest(10, 44100, t), [types]);
  console.log(name.padEnd(6), JSON.stringify(res));
}
await browser.close();
