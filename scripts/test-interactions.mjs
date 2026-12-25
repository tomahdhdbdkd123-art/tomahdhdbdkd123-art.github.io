import { chromium } from 'playwright-core';
import path from 'node:path';
const exe = 'C:/Users/wu153/AppData/Local/ms-playwright/chromium-1223/chrome-win64/chrome.exe';
const base = 'http://127.0.0.1:4173/';
const browser = await chromium.launch({ executablePath: exe, headless: true, args: ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--use-gl=angle', '--mute-audio', '--autoplay-policy=no-user-gesture-required'] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
await ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
const page = await ctx.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
const results = {};
const q = '?debug=lit&to=' + encodeURIComponent('小明') + '&from=' + encodeURIComponent('小红');
await page.goto(base + q, { waitUntil: 'load', timeout: 60000 });
await page.waitForFunction(() => document.querySelector('#loader')?.classList.contains('is-hidden'), null, { timeout: 90000 }).catch(() => errs.push('loader timeout'));
await page.waitForFunction(() => document.querySelector('#after')?.classList.contains('is-visible'), null, { timeout: 30000 });
await page.waitForTimeout(1500);

results.copy = await page.evaluate(() => ({
  to: document.querySelector('#greet-to').textContent,
  from: document.querySelector('#greet-from').textContent,
  title: document.title,
  toHidden: document.querySelector('#greet-to').hidden,
  fromHidden: document.querySelector('#greet-from').hidden,
}));

// share
await page.click('#btn-share');
await page.waitForTimeout(600);
results.share = await page.evaluate(async () => ({
  toast: document.querySelector('#toast').textContent,
  toastVisible: document.querySelector('#toast').classList.contains('is-visible'),
  clip: await navigator.clipboard.readText().catch((e) => 'ERR ' + e.message),
  hasShare: typeof navigator.share === 'function',
}));

// sound toggle
await page.click('#btn-sound');
await page.waitForTimeout(200);
results.mute1 = await page.evaluate(() => ({ pressed: document.querySelector('#btn-sound').getAttribute('aria-pressed'), label: document.querySelector('#btn-sound').getAttribute('aria-label'), on: document.querySelector('#icon-sound-on').style.display, off: document.querySelector('#icon-sound-off').style.display, muted: window.__xmas.audio.isMuted }));
await page.click('#btn-sound');
await page.waitForTimeout(200);
results.mute2 = await page.evaluate(() => ({ pressed: document.querySelector('#btn-sound').getAttribute('aria-pressed'), muted: window.__xmas.audio.isMuted }));

// star click
const starPos = await page.evaluate(() => {
  const x = window.__xmas; const v = x.interior.camera.position.clone(); v.set(0, 0, 0);
  x.interior.tree.starGroup.getWorldPosition(v); v.project(x.interior.camera);
  return { x: (v.x * 0.5 + 0.5) * innerWidth, y: (-v.y * 0.5 + 0.5) * innerHeight };
});
await page.mouse.click(starPos.x, starPos.y);
await page.waitForTimeout(300);
results.star = await page.evaluate(() => ({ boost: window.__xmas.interior.tree.state.boost, starPos: null }));
results.star.pos = starPos;

// drag orbit
const yaw0 = await page.evaluate(() => window.__xmas.interior.rig.targetYaw);
await page.mouse.move(800, 450); await page.mouse.down(); await page.mouse.move(680, 460, { steps: 8 }); await page.mouse.up();
await page.waitForTimeout(300);
results.drag = await page.evaluate((y0) => ({ yaw0: y0, yaw1: window.__xmas.interior.rig.targetYaw }), yaw0);

// live audio start + stats
results.audio = await page.evaluate(async () => {
  const a = window.__xmas.audio; a.onFirstGesture(); a.startMusic(); a.chime();
  await new Promise((r) => setTimeout(r, 900));
  return { music: a.isMusicOn, muted: a.isMuted, ctx: a.ensure()?.state };
});

// render info
results.render = await page.evaluate(() => {
  const r = window.__xmas.renderer.info;
  return { calls: r.render.calls, triangles: r.render.triangles, geometries: r.memory.geometries, textures: r.memory.textures, programs: r.programs?.length };
});

// responsive sizes
await page.setViewportSize({ width: 844, height: 390 });
await page.waitForTimeout(1800);
await page.screenshot({ path: 'C:/Users/wu153/Desktop/ai/christmas-2026/shots/landscape-lit.png' });
results.landscape = await page.evaluate(() => ({ w: innerWidth, h: innerHeight, canvasW: document.querySelector('#scene').width, canvasH: document.querySelector('#scene').height, overflow: document.documentElement.scrollWidth > innerWidth }));

// XSS / escaping check
const page2 = await ctx.newPage();
page2.on('pageerror', (e) => errs.push('p2 pageerror: ' + e.message));
await page2.goto(base + '?debug=interior&to=' + encodeURIComponent('<img src=x onerror=alert(1)>小明') + '&from=' + encodeURIComponent('<b>坏</b>'), { waitUntil: 'load', timeout: 60000 });
await page2.waitForFunction(() => !!window.__xmas, null, { timeout: 60000 });
await page2.waitForTimeout(800);
results.xss = await page2.evaluate(() => ({
  to: document.querySelector('#greet-to').textContent,
  from: document.querySelector('#greet-from').textContent,
  injected: document.querySelectorAll('#greet-to img, #greet-from b').length,
  sub: document.querySelector('#intro-sub')?.textContent,
}));
await page2.close();

console.log(JSON.stringify(results, null, 2));
console.log('ERRORS', errs);
await browser.close();
