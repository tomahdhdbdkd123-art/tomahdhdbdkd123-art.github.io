import { chromium } from 'playwright-core';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const baseUrl = process.argv[2] || 'http://127.0.0.1:4173/';
const only = process.argv[3] || 'all';
const outDir = path.join(root, 'shots');
const exe = process.env.CHROME_PATH || 'C:/Users/wu153/AppData/Local/ms-playwright/chromium-1223/chrome-win64/chrome.exe';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function runViewport(browser, { name, width, height, dpr = 1, mobile = false, query = '' }) {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: dpr, isMobile: mobile, hasTouch: mobile });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push('console: ' + msg.text()); });
  page.on('pageerror', (err) => errors.push('pageerror: ' + err.message));
  await page.goto(baseUrl + query, { waitUntil: 'load', timeout: 60000 });
  await page.waitForFunction(() => document.querySelector('#loader')?.classList.contains('is-hidden'), null, { timeout: 90000 }).catch(() => errors.push('loader never hid'));
  await sleep(1800);
  const snap = async (label) => {
    await page.screenshot({ path: path.join(outDir, `${name}-${label}.png`), type: 'png' });
    console.log('shot', `${name}-${label}`);
  };
  const waitState = async (fn, arg, timeout = 120000, label = '') => {
    try { await page.waitForFunction(fn, arg, { timeout, polling: 100 }); }
    catch (e) { errors.push(`wait ${label || fn}: ${e.message.split('\n')[0]}`); }
  };

  await snap('1-intro');

  if (only === 'intro') { await ctx.close(); return errors; }

  // --- enter the cabin ---
  await page.click('#btn-enter', { force: true }).catch((e) => errors.push('click enter: ' + e.message));
  await waitState(() => window.__xmas?.exterior?.state.enterT > 0.48, null, 90000, 'enterT 0.48');
  await snap('2-entering');
  await waitState(() => window.__xmas?.stage !== 'exterior', null, 90000, 'switch interior');
  await snap('3-flash');
  await waitState(() => document.querySelector('#gate2')?.classList.contains('is-visible'), null, 120000, 'gate2 visible');
  await sleep(900);
  await snap('4-gate2');

  if (only === 'gate2') {
    const info = await page.evaluate(() => ({ stage: window.__xmas?.stage, mode: window.__xmas?.interior?.state }));
    await ctx.close(); return errors;
  }

  // --- light the tree ---
  await page.click('#btn-light', { force: true }).catch((e) => errors.push('click light: ' + e.message));
  await waitState(() => window.__xmas?.interior?.state.lit > 0.62, null, 90000, 'lit 0.62');
  await snap('5-lighting');
  await waitState(() => document.querySelector('#after')?.classList.contains('is-visible'), null, 120000, 'after visible');
  await snap('6-star');
  await sleep(2600);
  await snap('7-after');

  if (!mobile) {
    await page.mouse.move(width * 0.62, height * 0.5);
    await page.mouse.down();
    await page.mouse.move(width * 0.62 - 150, height * 0.5 + 16, { steps: 10 });
    await page.mouse.up();
    await sleep(1600);
    await snap('8-dragged');
  }

  const audioInfo = await page.evaluate(async () => {
    if (!window.__xmas) return null;
    return { stage: window.__xmas.stage, muted: window.__xmas.audio.isMuted, music: window.__xmas.audio.isMusicOn, lit: window.__xmas.interior.state.lit };
  }).catch((e) => ({ error: e.message }));
  console.log(name, 'state', JSON.stringify(audioInfo));
  await ctx.close();
  return errors;
}

async function main() {
  await fs.mkdir(outDir, { recursive: true });
  const browser = await chromium.launch({
    executablePath: exe,
    headless: true,
    args: ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--use-gl=angle', '--disable-gpu-sandbox', '--autoplay-policy=no-user-gesture-required', '--mute-audio'],
  });
  let allErrors = [];
  if (only === 'all' || only === 'desktop' || only === 'intro' || only === 'gate2') {
    allErrors = allErrors.concat(await runViewport(browser, { name: 'desktop', width: 1440, height: 900, dpr: 1 }));
  }
  if (only === 'all' || only === 'mobile') {
    allErrors = allErrors.concat(await runViewport(browser, { name: 'mobile', width: 390, height: 844, dpr: 2, mobile: true }));
  }
  if (only === 'params') {
    allErrors = allErrors.concat(await runViewport(browser, { name: 'params', width: 1280, height: 800, dpr: 1, query: '?to=%E5%B0%8F%E6%98%8E&from=%E5%B0%8F%E7%BA%A2' }));
  }
  await browser.close();
  if (allErrors.length) { console.log('ERRORS:\n' + allErrors.join('\n')); process.exitCode = 2; }
  else console.log('no page errors');
}
main().catch((e) => { console.error(e); process.exit(1); });
