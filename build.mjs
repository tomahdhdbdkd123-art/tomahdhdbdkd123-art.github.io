import { build } from 'esbuild';
import subsetFont from 'subset-font';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const p = (...parts) => path.join(root, ...parts);
const b64 = (buf) => Buffer.from(buf).toString('base64');

async function main() {
  const html = await fs.readFile(p('src/index.html'), 'utf8');
  const css = await fs.readFile(p('src/style.css'), 'utf8');
  const mainJs = await fs.readFile(p('src/main.js'), 'utf8');
  const exteriorJs = await fs.readFile(p('src/exterior.js'), 'utf8');

  // Characters that may appear in the UI (static copy + the dynamically updated intro line)
  const sources = [html, mainJs, exteriorJs].join('\n');
  const cjkSet = new Set();
  for (const ch of sources) if (/[\u2E80-\u9FFF\uF900-\uFAFF\uFF00-\uFFEF\u2000-\u206F\u00B7]/.test(ch)) cjkSet.add(ch);
  // always include the blessing characters + common punctuation so every variant is covered
  for (const ch of '圣诞快乐新年平安喜乐愿所有的想念都能在这个冬夜抵达雪下得很大屋里有棵树在等你推门进去炉火刚刚好要不要亲手点亮它《》会轻轻响起给：，。！？·—…“”‘’（）0123456789') cjkSet.add(ch);
  for (let c = 32; c < 127; c++) cjkSet.add(String.fromCharCode(c));
  const cjkText = [...cjkSet].join('');

  const notoLight = await fs.readFile(p('assets/fonts/NotoSerifSC-Light.otf'));
  const notoReg = await fs.readFile(p('assets/fonts/NotoSerifSC-Regular.otf'));
  const subsetLight = await subsetFont(notoLight, cjkText, { targetFormat: 'woff2' });
  const subsetReg = await subsetFont(notoReg, cjkText, { targetFormat: 'woff2' });

  const latin = [
    ['cormorant-garamond-latin-300-normal.woff2', 300, 'normal'],
    ['cormorant-garamond-latin-400-normal.woff2', 400, 'normal'],
    ['cormorant-garamond-latin-500-normal.woff2', 500, 'normal'],
    ['cormorant-garamond-latin-300-italic.woff2', 300, 'italic'],
    ['cormorant-garamond-latin-400-italic.woff2', 400, 'italic'],
  ];
  let fontsCss = '';
  for (const [file, weight, style] of latin) {
    const buf = await fs.readFile(p('assets/fonts', file));
    fontsCss += `@font-face{font-family:'Cormorant Garamond';font-style:${style};font-weight:${weight};font-display:swap;src:url(data:font/woff2;base64,${b64(buf)}) format('woff2');}\n`;
  }
  fontsCss += `@font-face{font-family:'Noto Serif SC';font-style:normal;font-weight:300;font-display:swap;src:url(data:font/woff2;base64,${b64(subsetLight)}) format('woff2');}\n`;
  fontsCss += `@font-face{font-family:'Noto Serif SC';font-style:normal;font-weight:400;font-display:swap;src:url(data:font/woff2;base64,${b64(subsetReg)}) format('woff2');}\n`;

  const result = await build({
    entryPoints: [p('src/main.js')],
    bundle: true,
    minify: true,
    format: 'iife',
    target: ['es2020'],
    write: false,
    legalComments: 'none',
    logLevel: 'info',
    define: { 'process.env.NODE_ENV': '"production"' },
  });
  let js = result.outputFiles[0].text;
  js = js.replace(/<\/script/gi, '<\\/script');

  let out = html
    .replace('/*__FONTS__*/', () => fontsCss)
    .replace('/*__CSS__*/', () => css)
    .replace('/*__JS__*/', () => js);

  await fs.mkdir(p('dist'), { recursive: true });
  await fs.mkdir(p('docs'), { recursive: true });
  await fs.writeFile(p('dist/index.html'), out, 'utf8');
  await fs.writeFile(p('docs/index.html'), out, 'utf8');
  await fs.writeFile(p('index.html'), out, 'utf8');

  const kb = (n) => (n / 1024).toFixed(0) + ' KB';
  console.log(`\nfonts: cormorant ${kb(latin.reduce((s, [f]) => s + 0, 0))} | noto-light ${kb(subsetLight.length)} | noto-reg ${kb(subsetReg.length)} | subset chars ${cjkSet.size}`);
  console.log(`bundle: ${kb(js.length)} | final html: ${kb(out.length)}`);
  console.log('written: index.html, dist/index.html, docs/index.html');
}

main().catch((err) => { console.error(err); process.exit(1); });
