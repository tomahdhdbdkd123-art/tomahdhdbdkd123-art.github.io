import * as THREE from 'three';

/* ------------------------------------------------------------------ */
/* Deterministic RNG + tiny helpers                                    */
/* ------------------------------------------------------------------ */
export function makeRng(seed = 1) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
export const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const easeOut = (t) => 1 - Math.pow(1 - t, 3);

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

function toTexture(canvas, { srgb = true, repeat = null, anisotropy = 4 } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  if (repeat) {
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeat[0], repeat[1]);
  }
  tex.needsUpdate = true;
  return tex;
}

/* ------------------------------------------------------------------ */
/* Sprite-ish textures                                                 */
/* ------------------------------------------------------------------ */
export function makeGlowTexture(size = 128, { core = 0.18, mid = 0.45 } = {}) {
  const c = makeCanvas(size, size);
  const x = c.getContext('2d');
  const g = x.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(core, 'rgba(255,255,255,0.95)');
  g.addColorStop(mid, 'rgba(255,255,255,0.32)');
  g.addColorStop(0.78, 'rgba(255,255,255,0.07)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Soft round sprite used for snow / bokeh / smoke (white, alpha falloff). */
export function makeSoftDiscTexture(size = 128, hardness = 0.25) {
  const c = makeCanvas(size, size);
  const x = c.getContext('2d');
  const g = x.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(hardness, 'rgba(255,255,255,0.9)');
  g.addColorStop(0.72, 'rgba(255,255,255,0.25)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.beginPath(); x.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2); x.fill();
  return new THREE.CanvasTexture(c);
}

/** Bokeh disc: flat-ish centre with a slightly brighter rim. */
export function makeBokehTexture(size = 128) {
  const c = makeCanvas(size, size);
  const x = c.getContext('2d');
  const g = x.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,255,255,0.36)');
  g.addColorStop(0.62, 'rgba(255,255,255,0.42)');
  g.addColorStop(0.86, 'rgba(255,255,255,0.78)');
  g.addColorStop(0.96, 'rgba(255,255,255,0.28)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(c);
}

/** Star flare: hot core, soft halo, 4 long + 4 short rays. White with alpha. */
export function makeStarFlareTexture(size = 512) {
  const c = makeCanvas(size, size);
  const x = c.getContext('2d');
  const cx = size / 2, cy = size / 2;
  x.globalCompositeOperation = 'lighter';

  // soft halo
  let g = x.createRadialGradient(cx, cy, 0, cx, cy, size * 0.5);
  g.addColorStop(0, 'rgba(255,240,210,0.95)');
  g.addColorStop(0.12, 'rgba(255,214,150,0.62)');
  g.addColorStop(0.32, 'rgba(255,180,100,0.2)');
  g.addColorStop(0.62, 'rgba(255,160,80,0.05)');
  g.addColorStop(1, 'rgba(255,150,70,0)');
  x.fillStyle = g; x.fillRect(0, 0, size, size);

  // rays
  const drawRay = (angle, length, width, alpha) => {
    x.save();
    x.translate(cx, cy);
    x.rotate(angle);
    const lg = x.createLinearGradient(-length, 0, length, 0);
    lg.addColorStop(0, 'rgba(255,220,160,0)');
    lg.addColorStop(0.42, 'rgba(255,235,200,0.55)');
    lg.addColorStop(0.5, `rgba(255,250,235,${alpha})`);
    lg.addColorStop(0.58, 'rgba(255,235,200,0.55)');
    lg.addColorStop(1, 'rgba(255,220,160,0)');
    x.fillStyle = lg;
    x.beginPath();
    x.moveTo(-length, 0);
    x.quadraticCurveTo(0, -width, length, 0);
    x.quadraticCurveTo(0, width, -length, 0);
    x.fill();
    x.restore();
  };
  drawRay(0, size * 0.49, size * 0.022, 0.95);
  drawRay(Math.PI / 2, size * 0.49, size * 0.022, 0.95);
  drawRay(Math.PI / 4, size * 0.3, size * 0.011, 0.55);
  drawRay(-Math.PI / 4, size * 0.3, size * 0.011, 0.55);
  drawRay(Math.PI / 8, size * 0.2, size * 0.007, 0.3);
  drawRay(-Math.PI / 8, size * 0.2, size * 0.007, 0.3);

  // hot core
  g = x.createRadialGradient(cx, cy, 0, cx, cy, size * 0.09);
  g.addColorStop(0, 'rgba(255,255,248,1)');
  g.addColorStop(0.4, 'rgba(255,244,214,0.9)');
  g.addColorStop(1, 'rgba(255,220,160,0)');
  x.fillStyle = g; x.beginPath(); x.arc(cx, cy, size * 0.09, 0, Math.PI * 2); x.fill();

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/* ------------------------------------------------------------------ */
/* Fir needle sprig card (luminance texture, tinted per instance)      */
/* ------------------------------------------------------------------ */
export function makeNeedleTexture(size = 512, seed = 3, { density = 1, frost = 0 } = {}) {
  const rng = makeRng(seed);
  const c = makeCanvas(size, size);
  const x = c.getContext('2d');
  x.clearRect(0, 0, size, size);
  const bx = size * 0.5, by = size * 0.97;
  const n = Math.round(30 * density);

  // Draw needles from shortest (back) to longest (front) so the fan fills up.
  const needles = [];
  for (let i = 0; i < n; i++) {
    const spread = (rng() * 2 - 1);
    const ang = spread * 1.22 + (rng() - 0.5) * 0.12; // from vertical, ±70°
    const len = size * (0.34 + 0.62 * Math.pow(rng(), 0.55)) * (1 - 0.28 * Math.abs(spread));
    needles.push({ ang, len, w: (2.6 + rng() * 2.6), curve: (rng() - 0.5) * 0.35, shade: 0.5 + rng() * 0.5, order: len });
  }
  needles.sort((a, b) => a.order - b.order);

  // slim twig stem
  x.strokeStyle = 'rgba(105,84,54,0.95)';
  x.lineCap = 'round';
  x.lineWidth = size * 0.024;
  x.beginPath();
  x.moveTo(bx, by);
  x.quadraticCurveTo(bx + size * 0.012, by - size * 0.32, bx + (rng() - 0.5) * size * 0.05, by - size * 0.86);
  x.stroke();

  for (const nd of needles) {
    const dx = Math.sin(nd.ang), dy = -Math.cos(nd.ang);
    const ex = bx + dx * nd.len, ey = by + dy * nd.len;
    // modulate curve perpendicular to the needle
    const px = -dy, py = dx;
    const cx = bx + dx * nd.len * 0.55 + px * nd.curve * nd.len * 0.28;
    const cy = by + dy * nd.len * 0.55 + py * nd.curve * nd.len * 0.28;

    const lum = Math.round(150 + nd.shade * 105); // 150..255
    const g = x.createLinearGradient(bx, by, ex, ey);
    g.addColorStop(0, `rgba(${Math.round(lum * 0.42)},${Math.round(lum * 0.46)},${Math.round(lum * 0.36)},0.98)`);
    g.addColorStop(0.55, `rgba(${Math.round(lum * 0.86)},${Math.round(lum * 0.92)},${Math.round(lum * 0.72)},0.99)`);
    g.addColorStop(1, `rgba(${lum},${Math.min(255, Math.round(lum * 1.02))},${Math.round(lum * 0.8)},1)`);
    x.strokeStyle = g;
    x.lineCap = 'round';
    x.lineWidth = nd.w * (size / 512);
    x.beginPath();
    x.moveTo(bx + dx * size * 0.02, by + dy * size * 0.02);
    x.quadraticCurveTo(cx, cy, ex, ey);
    x.stroke();

    // light catching the upper edge
    x.strokeStyle = `rgba(255,255,235,${0.1 + nd.shade * 0.12})`;
    x.lineWidth = nd.w * 0.32 * (size / 512);
    x.beginPath();
    x.moveTo(bx + dx * size * 0.08, by + dy * size * 0.08);
    x.quadraticCurveTo(cx - px * 1.2, cy - py * 1.2, ex, ey);
    x.stroke();

    if (frost > 0 && rng() < frost) {
      const fg = x.createLinearGradient(bx + dx * nd.len * 0.55, by + dy * nd.len * 0.55, ex, ey);
      fg.addColorStop(0, 'rgba(235,244,255,0)');
      fg.addColorStop(1, 'rgba(240,248,255,0.9)');
      x.strokeStyle = fg;
      x.lineWidth = nd.w * (size / 512) * 0.85;
      x.beginPath();
      x.moveTo(bx + dx * nd.len * 0.55, by + dy * nd.len * 0.55);
      x.quadraticCurveTo(cx, cy, ex, ey);
      x.stroke();
    }
  }
  const t = toTexture(c, { srgb: true, anisotropy: 8 });
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

/* ------------------------------------------------------------------ */
/* Wood, floor, stone, bark, snow, rug                                 */
/* ------------------------------------------------------------------ */
function noiseBlob(ctx, rng, x, y, r, color, alpha) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${color},${alpha})`);
  g.addColorStop(1, `rgba(${color},0)`);
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

/** Horizontal plank texture (floor / walls). Returns map only; grayscale bump can be derived. */
export function makePlankTexture({
  w = 1024, h = 1024, planks = 8, base = [74, 46, 27], vary = 16, seed = 11, vertical = false, grain = 1, seam = 0.55, repeat = null,
} = {}) {
  const rng = makeRng(seed);
  const c = makeCanvas(w, h);
  const x = c.getContext('2d');
  x.fillStyle = `rgb(${base[0]},${base[1]},${base[2]})`;
  x.fillRect(0, 0, w, h);

  if (vertical) { x.save(); x.translate(w, 0); x.rotate(Math.PI / 2); x.scale(-1, 1); }

  const pw = w / planks;
  for (let i = 0; i < planks; i++) {
    const v = (rng() * 2 - 1) * vary;
    const col = [base[0] + v, base[1] + v * 0.72, base[2] + v * 0.5];
    x.fillStyle = `rgb(${col.map((n) => Math.round(n)).join(',')})`;
    x.fillRect(i * pw, 0, pw + 0.5, h);

    // long grain strokes
    for (let k = 0; k < 26 * grain; k++) {
      const gx = i * pw + rng() * pw;
      const alpha = 0.04 + rng() * 0.1;
      const lite = rng() > 0.55;
      x.strokeStyle = lite ? `rgba(255,214,160,${alpha * 0.7})` : `rgba(15,7,2,${alpha})`;
      x.lineWidth = 0.6 + rng() * 1.8;
      x.beginPath();
      let py = -10;
      let px = gx;
      x.moveTo(px, py);
      while (py < h + 10) {
        const step = 18 + rng() * 46;
        px += (rng() - 0.5) * 5;
        py += step;
        x.lineTo(px, py);
      }
      x.stroke();
    }
    // occasional knot
    if (rng() < 0.45) {
      const kx = i * pw + pw * (0.25 + rng() * 0.5), ky = rng() * h;
      for (let r = 14; r > 1; r -= 3) {
        x.strokeStyle = `rgba(20,10,4,${0.05 + rng() * 0.07})`;
        x.lineWidth = 1.2;
        x.beginPath();
        x.ellipse(kx, ky, r * 0.55, r * 1.6, 0.1, 0, Math.PI * 2);
        x.stroke();
      }
    }
    // seam
    x.fillStyle = `rgba(8,5,3,${seam})`;
    x.fillRect(i * pw, 0, 2.2, h);
    x.fillStyle = 'rgba(255,220,180,0.06)';
    x.fillRect(i * pw + 2.2, 0, 1.4, h);
  }

  // soft overall mottling
  for (let k = 0; k < 30; k++) {
    noiseBlob(x, rng, rng() * w, rng() * h, 60 + rng() * 180, rng() > 0.5 ? '255,210,160' : '8,4,2', 0.035 + rng() * 0.035);
  }
  if (vertical) x.restore();

  return toTexture(c, { srgb: true, repeat });
}

export function makeStoneTexture({ w = 512, h = 512, seed = 21, repeat = null } = {}) {
  const rng = makeRng(seed);
  const c = makeCanvas(w, h);
  const x = c.getContext('2d');
  x.fillStyle = '#2a2622'; // mortar
  x.fillRect(0, 0, w, h);
  const rows = 6;
  const rh = h / rows;
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * 0.5;
    const cols = 4;
    const cw = w / cols;
    for (let cc = -1; cc <= cols; cc++) {
      const bx = (cc + offset) * cw;
      const by = r * rh;
      const bw = cw - 7 - rng() * 6;
      const bh = rh - 7 - rng() * 5;
      const l = 62 + rng() * 34;
      const warm = rng() * 12;
      x.fillStyle = `rgb(${l + warm + 6},${l + warm * 0.4},${l + 4})`;
      const rr = 6 + rng() * 6;
      x.beginPath();
      x.roundRect(bx + 4 + rng() * 4, by + 4 + rng() * 3, bw, bh, rr);
      x.fill();
      // highlight top-left, shade bottom-right
      x.strokeStyle = 'rgba(255,240,220,0.12)'; x.lineWidth = 2;
      x.beginPath(); x.moveTo(bx + 10, by + 7); x.lineTo(bx + 10 + bw * 0.6, by + 7); x.stroke();
      x.strokeStyle = 'rgba(0,0,0,0.28)'; x.lineWidth = 3;
      x.beginPath(); x.moveTo(bx + 8, by + 8 + bh); x.lineTo(bx + 8 + bw, by + 8 + bh); x.stroke();
      // speckle
      for (let k = 0; k < 26; k++) {
        x.fillStyle = rng() > 0.5 ? 'rgba(255,245,230,0.08)' : 'rgba(0,0,0,0.12)';
        const sx = bx + 8 + rng() * bw, sy = by + 8 + rng() * bh;
        x.fillRect(sx, sy, 1 + rng() * 2.4, 1 + rng() * 2);
      }
    }
  }
  for (let k = 0; k < 18; k++) noiseBlob(x, rng, rng() * w, rng() * h, 40 + rng() * 100, '0,0,0', 0.12);
  return toTexture(c, { srgb: true, repeat });
}

/** Fir bark texture for logs / trunk. */
export function makeBarkTexture({ w = 512, h = 512, seed = 31, repeat = [1, 2], base = [52, 34, 22] } = {}) {
  const rng = makeRng(seed);
  const c = makeCanvas(w, h);
  const x = c.getContext('2d');
  x.fillStyle = `rgb(${base.join(',')})`;
  x.fillRect(0, 0, w, h);
  // ridges running around the log (horizontal in UV if cylinder's V is along height)
  for (let i = 0; i < 200; i++) {
    const y = rng() * h;
    const alpha = 0.08 + rng() * 0.2;
    x.strokeStyle = rng() > 0.5 ? `rgba(8,5,2,${alpha})` : `rgba(180,130,86,${alpha * 0.45})`;
    x.lineWidth = 1 + rng() * 3.5;
    x.beginPath();
    let px = -10, py = y;
    x.moveTo(px, py);
    while (px < w + 10) {
      px += 20 + rng() * 30;
      py += (rng() - 0.5) * 8;
      x.lineTo(px, py);
    }
    x.stroke();
  }
  // dark cracks
  for (let i = 0; i < 26; i++) {
    x.strokeStyle = `rgba(4,2,1,${0.35 + rng() * 0.3})`;
    x.lineWidth = 1.5 + rng() * 2.5;
    x.beginPath();
    let px = rng() * w, py = rng() * h;
    x.moveTo(px, py);
    for (let k = 0; k < 5; k++) { px += (rng() - 0.5) * 30; py += 12 + rng() * 20; x.lineTo(px, py); }
    x.stroke();
  }
  // snow dusting patches (subtle) optional left to caller
  return toTexture(c, { srgb: true, repeat });
}

/** Snow-covered ground: soft cool mottled map + bump. */
export function makeSnowGroundTextures(seed = 41) {
  const rng = makeRng(seed);
  const build = (bump) => {
    const s = 512;
    const c = makeCanvas(s, s);
    const x = c.getContext('2d');
    x.fillStyle = bump ? '#808080' : '#cdd8ea';
    x.fillRect(0, 0, s, s);
    for (let k = 0; k < 260; k++) {
      const r = 10 + rng() * 70;
      const px = rng() * s, py = rng() * s;
      if (bump) noiseBlob(x, rng, px, py, r, rng() > 0.5 ? '255,255,255' : '10,10,10', 0.08 + rng() * 0.1);
      else {
        const lite = rng() > 0.45;
        noiseBlob(x, rng, px, py, r, lite ? '248,251,255' : '120,148,192', 0.08 + rng() * 0.1);
      }
    }
    // tiny sparkles
    if (!bump) {
      for (let k = 0; k < 500; k++) {
        x.fillStyle = `rgba(255,255,255,${0.15 + rng() * 0.35})`;
        x.fillRect(rng() * s, rng() * s, 1 + rng() * 1.4, 1 + rng() * 1.4);
      }
    }
    const t = toTexture(c, { srgb: !bump, repeat: [7, 7] });
    return t;
  };
  return { map: build(false), bump: build(true) };
}

/** Woven wool rug (round). */
export function makeRugTexture(size = 1024) {
  const rng = makeRng(77);
  const c = makeCanvas(size, size);
  const x = c.getContext('2d');
  const cx = size / 2, cy = size / 2;
  const R = size / 2;

  // base
  const bg = x.createRadialGradient(cx, cy, R * 0.1, cx, cy, R);
  bg.addColorStop(0, '#c8b394');
  bg.addColorStop(0.78, '#bfa886');
  bg.addColorStop(1, '#a78f70');
  x.fillStyle = bg;
  x.fillRect(0, 0, size, size);

  // subtle woven texture
  for (let i = 0; i < 14000; i++) {
    x.fillStyle = rng() > 0.5 ? `rgba(255,244,224,${0.03 + rng() * 0.07})` : `rgba(70,48,28,${0.03 + rng() * 0.08})`;
    x.fillRect(rng() * size, rng() * size, 1 + rng() * 2.6, 1 + rng() * 1.6);
  }

  // concentric bands
  const band = (r0, r1, color) => {
    x.beginPath();
    x.arc(cx, cy, r1, 0, Math.PI * 2);
    x.arc(cx, cy, r0, 0, Math.PI * 2, true);
    x.fillStyle = color;
    x.fill();
  };
  band(R * 0.86, R * 0.905, '#7b302b');
  band(R * 0.83, R * 0.845, '#b58a4d');
  band(R * 0.79, R * 0.80, '#34483a');
  band(R * 0.56, R * 0.575, '#7b302b');
  band(R * 0.535, R * 0.545, '#b58a4d');

  // outer zig-zag (triangle border) between 0.62 and 0.77
  x.fillStyle = '#5c2b27';
  const n = 44;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const a2 = ((i + 0.5) / n) * Math.PI * 2;
    x.beginPath();
    x.moveTo(cx + Math.cos(a) * R * 0.64, cy + Math.sin(a) * R * 0.64);
    x.lineTo(cx + Math.cos(a2) * R * 0.765, cy + Math.sin(a2) * R * 0.765);
    x.lineTo(cx + Math.cos(((i + 1) / n) * Math.PI * 2) * R * 0.64, cy + Math.sin(((i + 1) / n) * Math.PI * 2) * R * 0.64);
    x.fill();
  }
  // small dots on outer band
  x.fillStyle = '#e2cfae';
  for (let i = 0; i < 84; i++) {
    const a = (i / 84) * Math.PI * 2;
    x.beginPath();
    x.arc(cx + Math.cos(a) * R * 0.872, cy + Math.sin(a) * R * 0.872, 3.2, 0, Math.PI * 2);
    x.fill();
  }

  // central motif: 8-point star + petals (muted, woven look)
  const star = (radius, inner, points, rot, color) => {
    x.beginPath();
    for (let i = 0; i < points * 2; i++) {
      const r = i % 2 === 0 ? radius : inner;
      const a = rot + (i / (points * 2)) * Math.PI * 2;
      const px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r;
      if (i === 0) x.moveTo(px, py); else x.lineTo(px, py);
    }
    x.closePath();
    x.fillStyle = color;
    x.fill();
  };
  star(R * 0.46, R * 0.2, 12, 0, '#7b302b');
  star(R * 0.3, R * 0.13, 8, Math.PI / 8, '#d9c7a7');
  star(R * 0.2, R * 0.085, 8, 0, '#34483a');
  star(R * 0.09, R * 0.04, 8, Math.PI / 8, '#b58a4d');
  // petals around the centre
  x.strokeStyle = '#34483a';
  x.lineWidth = R * 0.014;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    x.beginPath();
    x.arc(cx + Math.cos(a) * R * 0.49, cy + Math.sin(a) * R * 0.49, R * 0.035, 0, Math.PI * 2);
    x.stroke();
  }

  // weave over everything to blend print into cloth
  for (let i = 0; i < 9000; i++) {
    x.fillStyle = rng() > 0.5 ? `rgba(40,28,20,${0.04 + rng() * 0.06})` : `rgba(255,244,226,${0.03 + rng() * 0.06})`;
    x.fillRect(rng() * size, rng() * size, 2 + rng() * 3, 1.2);
  }
  // darken rim
  const edge = x.createRadialGradient(cx, cy, R * 0.86, cx, cy, R);
  edge.addColorStop(0, 'rgba(0,0,0,0)');
  edge.addColorStop(1, 'rgba(20,10,4,0.38)');
  x.fillStyle = edge;
  x.fillRect(0, 0, size, size);

  return toTexture(c, { srgb: true, anisotropy: 8 });
}

/* ------------------------------------------------------------------ */
/* Spherical environment maps (PMREM) for glass & metal reflections     */
/* ------------------------------------------------------------------ */
export function makeEnvMap(renderer, kind = 'interior') {
  const w = 1024, h = 512;
  const c = makeCanvas(w, h);
  const x = c.getContext('2d');
  if (kind === 'interior') {
    const g = x.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#0a0d12');
    g.addColorStop(0.42, '#161412');
    g.addColorStop(0.62, '#241811');
    g.addColorStop(1, '#0c0907');
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    // cool window (left-ish in equirect)
    const wg = x.createLinearGradient(120, 150, 330, 340);
    wg.addColorStop(0, 'rgba(84,132,206,0.95)');
    wg.addColorStop(1, 'rgba(24,52,104,0.85)');
    x.fillStyle = wg; x.fillRect(118, 148, 210, 190);
    x.fillStyle = 'rgba(12,18,30,0.85)';
    x.fillRect(210, 148, 16, 190); x.fillRect(118, 236, 210, 14);
    // fire glow (right)
    let fg = x.createRadialGradient(720, 330, 0, 720, 330, 190);
    fg.addColorStop(0, 'rgba(255,196,112,1)');
    fg.addColorStop(0.35, 'rgba(255,128,48,0.9)');
    fg.addColorStop(1, 'rgba(255,90,20,0)');
    x.fillStyle = fg; x.fillRect(480, 130, 480, 382);
    // bright embers / lamp
    noiseBlob(x, makeRng(5), 690, 400, 60, '255,226,170', 0.9);
    // warm fairy dots — these make ornaments sparkle
    const rng = makeRng(17);
    for (let i = 0; i < 90; i++) {
      const px = 400 + rng() * 600, py = 120 + rng() * 270;
      const r = 3 + rng() * 8;
      const col = rng() > 0.25 ? '255,196,120' : '255,236,200';
      const gg = x.createRadialGradient(px, py, 0, px, py, r * 2.6);
      gg.addColorStop(0, `rgba(255,248,232,${0.85 + rng() * 0.15})`);
      gg.addColorStop(0.35, `rgba(${col},0.75)`);
      gg.addColorStop(1, `rgba(${col},0)`);
      x.fillStyle = gg; x.fillRect(px - r * 3, py - r * 3, r * 6, r * 6);
    }
    // gold star at top
    noiseBlob(x, rng, 560, 70, 130, '255,220,150', 0.85);
    noiseBlob(x, rng, 560, 70, 34, '255,250,235', 1);
    // faint floor bounce
    const fb = x.createLinearGradient(0, h * 0.72, 0, h);
    fb.addColorStop(0, 'rgba(90,56,30,0)');
    fb.addColorStop(1, 'rgba(120,76,40,0.45)');
    x.fillStyle = fb; x.fillRect(0, h * 0.72, w, h * 0.28);
  } else {
    const g = x.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#050a17');
    g.addColorStop(0.45, '#0e2142');
    g.addColorStop(0.62, '#25426e');
    g.addColorStop(0.7, '#8aa4c8');
    g.addColorStop(1, '#263a58');
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    noiseBlob(x, makeRng(3), 800, 110, 150, '210,228,255', 0.95);
    noiseBlob(x, makeRng(4), 800, 110, 34, '255,255,250', 1);
    // warm window blobs
    noiseBlob(x, makeRng(6), 420, 320, 110, '255,180,96', 0.85);
    noiseBlob(x, makeRng(7), 620, 330, 70, '255,160,80', 0.6);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromEquirectangular(tex).texture;
  tex.dispose();
  pmrem.dispose();
  return env;
}

/* ------------------------------------------------------------------ */
/* Cabin window glow (exterior)                                        */
/* ------------------------------------------------------------------ */
export function makeCabinWindowTexture(variant = 'tree') {
  const w = 512, h = 512;
  const c = makeCanvas(w, h);
  const x = c.getContext('2d');
  // warm interior glow
  const g = x.createRadialGradient(w * 0.52, h * 0.55, 20, w * 0.5, h * 0.5, w * 0.72);
  g.addColorStop(0, '#ffe7b8');
  g.addColorStop(0.35, '#ffc476');
  g.addColorStop(0.72, '#e9883f');
  g.addColorStop(1, '#a24f21');
  x.fillStyle = g; x.fillRect(0, 0, w, h);

  // back wall hint: vertical warm planks
  x.globalAlpha = 0.16;
  for (let i = 0; i < 10; i++) {
    x.fillStyle = i % 2 ? '#7a3c16' : '#ffdca4';
    x.fillRect((i / 10) * w, 0, w / 20, h);
  }
  x.globalAlpha = 1;

  if (variant === 'tree') {
    // dark tree silhouette on the right half of the window
    const tx = w * 0.64, base = h * 1.02, top = h * 0.2;
    x.fillStyle = 'rgba(34,26,16,0.86)';
    for (let i = 0; i < 6; i++) {
      const t = i / 5;
      const yy = base - (base - top) * (t * 0.86 + 0.08);
      const half = (w * 0.2) * (1 - t * 0.78);
      x.beginPath();
      x.moveTo(tx, yy - h * 0.19 * (1 - t * 0.45));
      x.quadraticCurveTo(tx + half * 0.3, yy - h * 0.05, tx + half, yy + h * 0.04);
      x.quadraticCurveTo(tx + half * 0.3, yy + h * 0.02, tx, yy + h * 0.05);
      x.quadraticCurveTo(tx - half * 0.3, yy + h * 0.02, tx - half, yy + h * 0.04);
      x.quadraticCurveTo(tx - half * 0.3, yy - h * 0.05, tx, yy - h * 0.19 * (1 - t * 0.45));
      x.fill();
    }
    x.fillStyle = 'rgba(28,18,10,0.9)';
    x.fillRect(tx - 9, base - h * 0.12, 18, h * 0.12);
    // a few very dim red / gold baubles
    const dots = [[0.6, 0.62, '#c4452f'], [0.7, 0.56, '#e2b25e'], [0.64, 0.74, '#b83b2c'], [0.74, 0.78, '#d9a652'], [0.58, 0.84, '#c99b4a']];
    for (const [dx, dy, col] of dots) {
      x.fillStyle = col;
      x.beginPath(); x.arc(w * dx, h * dy, 5, 0, Math.PI * 2); x.fill();
    }
    // a lamp glow on the left
    noiseBlob(x, makeRng(9), w * 0.28, h * 0.6, w * 0.22, '255,236,190', 0.85);
    x.fillStyle = 'rgba(70,38,18,0.7)';
    x.beginPath(); x.moveTo(w * 0.25, h * 0.58); x.lineTo(w * 0.31, h * 0.58); x.lineTo(w * 0.32, h * 0.66); x.lineTo(w * 0.24, h * 0.66); x.fill();
  } else {
    // lamp + armchair silhouette, tall candle glow
    noiseBlob(x, makeRng(12), w * 0.5, h * 0.46, w * 0.4, '255,240,200', 0.9);
    x.fillStyle = 'rgba(62,32,14,0.75)';
    x.beginPath(); x.moveTo(w * 0.37, h * 0.44); x.lineTo(w * 0.63, h * 0.44); x.lineTo(w * 0.7, h * 0.62); x.lineTo(w * 0.3, h * 0.62); x.closePath(); x.fill();
    x.fillRect(w * 0.49, h * 0.62, 12, h * 0.25);
    x.beginPath(); x.ellipse(w * 0.5, h * 0.88, w * 0.13, 16, 0, 0, Math.PI * 2); x.fill();
    // framed picture
    x.strokeStyle = 'rgba(70,36,16,0.6)'; x.lineWidth = 8;
    x.strokeRect(w * 0.1, h * 0.2, w * 0.2, h * 0.24);
    // plant
    x.fillStyle = 'rgba(38,50,28,0.72)';
    for (let i = 0; i < 7; i++) {
      x.beginPath();
      x.ellipse(w * 0.82 + (i - 3) * 8, h * 0.78 - Math.abs(i - 3) * 6, 11, 46, (i - 3) * 0.22, 0, Math.PI * 2);
      x.fill();
    }
    x.fillStyle = 'rgba(80,44,22,0.8)';
    x.fillRect(w * 0.74, h * 0.82, w * 0.16, h * 0.12);
  }

  // curtains on both sides: deep green velvet folds
  const drawCurtain = (x0, w0, dir) => {
    const cg = x.createLinearGradient(x0, 0, x0 + w0, 0);
    cg.addColorStop(0, '#1f3a2a');
    cg.addColorStop(0.5, '#2f573d');
    cg.addColorStop(1, '#182d21');
    x.fillStyle = cg;
    x.beginPath();
    x.moveTo(x0, 0);
    x.lineTo(x0 + w0, 0);
    x.quadraticCurveTo(x0 + w0 * (0.72 - dir * 0.1), h * 0.55, x0 + w0 * (0.42 + dir * 0.28), h);
    x.lineTo(x0, h);
    x.closePath();
    x.fill();
    x.globalAlpha = 0.28;
    x.strokeStyle = '#0a1710';
    x.lineWidth = 7;
    for (let i = 0; i < 4; i++) {
      x.beginPath();
      x.moveTo(x0 + (w0 * (i + 1)) / 5, 0);
      x.quadraticCurveTo(x0 + w0 * 0.36, h * 0.5, x0 + w0 * 0.18, h);
      x.stroke();
    }
    x.globalAlpha = 1;
  };
  drawCurtain(0, w * 0.23, -1);
  drawCurtain(w * 0.77, w * 0.23, 1);

  // soft vignette at pane edges
  const vg = x.createRadialGradient(w / 2, h / 2, w * 0.25, w / 2, h / 2, w * 0.72);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(14,8,4,0.55)');
  x.fillStyle = vg; x.fillRect(0, 0, w, h);

  return toTexture(c, { srgb: true, anisotropy: 8 });
}

/* ------------------------------------------------------------------ */
/* Snowy night view through the interior window                        */
/* ------------------------------------------------------------------ */
export function makeSnowWindowTexture() {
  const w = 768, h = 640;
  const c = makeCanvas(w, h);
  const x = c.getContext('2d');
  const rng = makeRng(55);

  // sky
  let g = x.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#071226');
  g.addColorStop(0.42, '#152c54');
  g.addColorStop(0.68, '#2f4f80');
  g.addColorStop(0.82, '#7288ad');
  g.addColorStop(1, '#b7c6dd');
  x.fillStyle = g; x.fillRect(0, 0, w, h);

  // stars
  for (let i = 0; i < 140; i++) {
    const sx = rng() * w, sy = rng() * h * 0.55;
    x.fillStyle = `rgba(230,240,255,${0.2 + rng() * 0.6})`;
    x.beginPath(); x.arc(sx, sy, 0.6 + rng() * 1.3, 0, Math.PI * 2); x.fill();
  }
  // moon + halo
  noiseBlob(x, rng, w * 0.76, h * 0.2, 150, '190,214,255', 0.45);
  noiseBlob(x, rng, w * 0.76, h * 0.2, 34, '245,248,255', 0.98);
  noiseBlob(x, rng, w * 0.76, h * 0.2, 22, '255,255,255', 1);

  // distant ridge lines (pine forest silhouettes)
  const drawRidge = (baseY, amp, color, alpha, seed) => {
    const r2 = makeRng(seed);
    x.fillStyle = color;
    x.globalAlpha = alpha;
    x.beginPath();
    x.moveTo(0, h);
    x.lineTo(0, baseY);
    for (let i = 0; i <= 40; i++) {
      const px = (i / 40) * w;
      const py = baseY - amp * (0.35 + 0.65 * r2()) - Math.sin(i * 0.6) * amp * 0.4;
      x.lineTo(px, py);
    }
    x.lineTo(w, h);
    x.closePath();
    x.fill();
    x.globalAlpha = 1;
  };
  const pines = (baseY, count, hMin, hMax, color, alpha) => {
    x.globalAlpha = alpha;
    x.fillStyle = color;
    for (let i = 0; i < count; i++) {
      const px = rng() * w;
      const ph = hMin + rng() * (hMax - hMin);
      const pw = ph * 0.28;
      const py = baseY + rng() * (h * 0.05);
      for (let k = 0; k < 4; k++) {
        const t = k / 4;
        const yy = py - ph * (0.25 + t * 0.7);
        const ww = pw * (1 - t * 0.68);
        x.beginPath();
        x.moveTo(px, yy - ph * 0.3);
        x.lineTo(px + ww, yy + ph * 0.12);
        x.lineTo(px - ww, yy + ph * 0.12);
        x.closePath();
        x.fill();
      }
    }
    x.globalAlpha = 1;
  };
  drawRidge(h * 0.66, 26, '#1a2c4e', 0.85, 5);
  pines(h * 0.7, 26, 50, 110, '#12203a', 0.85);
  drawRidge(h * 0.74, 18, '#243c62', 0.9, 8);
  pines(h * 0.8, 16, 80, 170, '#0d192e', 0.95);

  // snowy ground: rolling drifts
  g = x.createLinearGradient(0, h * 0.74, 0, h);
  g.addColorStop(0, '#aebfd8');
  g.addColorStop(0.35, '#c9d6e8');
  g.addColorStop(1, '#e6edf7');
  x.fillStyle = g;
  x.beginPath();
  x.moveTo(0, h);
  x.lineTo(0, h * 0.82);
  x.bezierCurveTo(w * 0.25, h * 0.74, w * 0.5, h * 0.86, w * 0.75, h * 0.8);
  x.bezierCurveTo(w * 0.88, h * 0.77, w * 0.96, h * 0.8, w, h * 0.82);
  x.lineTo(w, h); x.closePath(); x.fill();

  // warm distant house lights (tiny bokeh)
  for (let i = 0; i < 9; i++) {
    const px = rng() * w, py = h * (0.68 + rng() * 0.1);
    noiseBlob(x, rng, px, py, 7 + rng() * 10, '255,198,124', 0.8);
    noiseBlob(x, rng, px, py, 2.4, '255,240,210', 1);
  }
  // sparkles on snow
  for (let i = 0; i < 180; i++) {
    x.fillStyle = `rgba(255,255,255,${0.15 + rng() * 0.4})`;
    x.fillRect(rng() * w, h * (0.8 + rng() * 0.2), 1 + rng() * 2, 1 + rng() * 1.6);
  }

  // frosted pane edges
  const frost = x.createRadialGradient(w / 2, h / 2, w * 0.34, w / 2, h / 2, w * 0.72);
  frost.addColorStop(0, 'rgba(220,235,255,0)');
  frost.addColorStop(0.82, 'rgba(210,228,250,0.12)');
  frost.addColorStop(1, 'rgba(225,238,255,0.45)');
  x.fillStyle = frost; x.fillRect(0, 0, w, h);

  return toTexture(c, { srgb: true, anisotropy: 8 });
}

/* ------------------------------------------------------------------ */
/* Flame sprite (soft teardrop, white→transparent) for fire layer      */
/* ------------------------------------------------------------------ */
export function makeFlameTexture(size = 128) {
  const c = makeCanvas(size, size * 2);
  const x = c.getContext('2d');
  const w = size, h = size * 2;
  const draw = (cx, base, ww, hh, alpha) => {
    const g = x.createRadialGradient(cx, base - hh * 0.42, 2, cx, base - hh * 0.4, hh * 0.62);
    g.addColorStop(0, `rgba(255,252,235,${alpha})`);
    g.addColorStop(0.3, `rgba(255,224,150,${alpha * 0.9})`);
    g.addColorStop(0.62, `rgba(255,150,54,${alpha * 0.55})`);
    g.addColorStop(1, 'rgba(255,90,20,0)');
    x.fillStyle = g;
    x.beginPath();
    x.moveTo(cx, base - hh);
    x.bezierCurveTo(cx + ww, base - hh * 0.55, cx + ww * 0.8, base - hh * 0.1, cx, base);
    x.bezierCurveTo(cx - ww * 0.8, base - hh * 0.1, cx - ww, base - hh * 0.55, cx, base - hh);
    x.fill();
  };
  draw(w / 2, h * 0.96, w * 0.24, h * 0.86, 0.95);
  x.globalCompositeOperation = 'lighter';
  draw(w / 2, h * 0.96, w * 0.13, h * 0.62, 0.9);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/* ------------------------------------------------------------------ */
/* Gift wrap textures                                                  */
/* ------------------------------------------------------------------ */
export function makeGiftWrapTexture(kind = 'kraft', seed = 1) {
  const s = 256;
  const c = makeCanvas(s, s);
  const x = c.getContext('2d');
  const rng = makeRng(seed);
  if (kind === 'kraft') {
    x.fillStyle = '#b89263'; x.fillRect(0, 0, s, s);
    for (let i = 0; i < 900; i++) {
      x.strokeStyle = rng() > 0.5 ? 'rgba(90,60,30,0.12)' : 'rgba(240,220,180,0.12)';
      x.lineWidth = 1;
      const px = rng() * s, py = rng() * s;
      x.beginPath(); x.moveTo(px, py); x.lineTo(px + (rng() - 0.5) * 26, py + (rng() - 0.5) * 8); x.stroke();
    }
  } else if (kind === 'burgundy') {
    x.fillStyle = '#6c1721'; x.fillRect(0, 0, s, s);
    x.fillStyle = 'rgba(190,120,70,0.32)';
    for (let yy = 16; yy < s; yy += 42) for (let xx = 16; xx < s; xx += 42) {
      x.beginPath();
      x.arc(xx + ((yy / 42) % 2) * 21, yy, 2.6, 0, Math.PI * 2); x.fill();
    }
    for (let i = 0; i < 500; i++) { x.fillStyle = `rgba(255,220,180,${rng() * 0.05})`; x.fillRect(rng() * s, rng() * s, 2, 1); }
  } else if (kind === 'forest') {
    x.fillStyle = '#16382a'; x.fillRect(0, 0, s, s);
    x.strokeStyle = 'rgba(205,170,96,0.38)'; x.lineWidth = 1.4;
    for (let i = -s; i < s * 2; i += 30) {
      x.beginPath(); x.moveTo(i, 0); x.lineTo(i + s, s); x.stroke();
      x.beginPath(); x.moveTo(i + s, 0); x.lineTo(i, s); x.stroke();
    }
    for (let i = 0; i < 400; i++) { x.fillStyle = `rgba(255,235,200,${rng() * 0.05})`; x.fillRect(rng() * s, rng() * s, 2, 1); }
  } else if (kind === 'ivory') {
    x.fillStyle = '#e4d6bb'; x.fillRect(0, 0, s, s);
    x.fillStyle = 'rgba(150,40,32,0.5)';
    for (let yy = 16; yy < s; yy += 36) for (let xx = 16; xx < s; xx += 36) {
      x.beginPath();
      x.moveTo(xx, yy - 5); x.lineTo(xx + 5, yy); x.lineTo(xx, yy + 5); x.lineTo(xx - 5, yy); x.closePath(); x.fill();
    }
    for (let i = 0; i < 500; i++) { x.fillStyle = `rgba(90,60,30,${rng() * 0.06})`; x.fillRect(rng() * s, rng() * s, 2, 1); }
  } else if (kind === 'navy') {
    x.fillStyle = '#14203c'; x.fillRect(0, 0, s, s);
    x.fillStyle = 'rgba(215,195,150,0.45)';
    for (let i = 0; i < 90; i++) {
      const px = rng() * s, py = rng() * s, r = 1 + rng() * 2.2;
      x.beginPath(); x.arc(px, py, r, 0, Math.PI * 2); x.fill();
    }
    for (let i = 0; i < 12; i++) {
      x.save(); x.translate(rng() * s, rng() * s); x.rotate(rng() * 6.28);
      x.fillStyle = 'rgba(220,200,150,0.5)';
      x.fillRect(-5, -0.6, 10, 1.2); x.fillRect(-0.6, -5, 1.2, 10); x.restore();
    }
  } else {
    x.fillStyle = '#8a1d27'; x.fillRect(0, 0, s, s);
    x.fillStyle = 'rgba(230,195,130,0.32)';
    for (let yy = 12; yy < s; yy += 28) for (let xx = 12; xx < s; xx += 28) { x.beginPath(); x.arc(xx, yy, 1.8, 0, Math.PI * 2); x.fill(); }
  }
  return toTexture(c, { srgb: true, repeat: [2, 2] });
}

/* ------------------------------------------------------------------ */
/* Soft grain tile (film noise) for CSS overlay                        */
/* ------------------------------------------------------------------ */
export function makeGrainDataURL(size = 128) {
  const c = makeCanvas(size, size);
  const x = c.getContext('2d');
  const img = x.createImageData(size, size);
  const rng = makeRng(99);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = Math.round(110 + rng() * 120);
    img.data[i] = v; img.data[i + 1] = v; img.data[i + 2] = v;
    img.data[i + 3] = Math.round(rng() * 255);
  }
  x.putImageData(img, 0, 0);
  return c.toDataURL('image/png');
}
