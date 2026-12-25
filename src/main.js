import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { createExteriorScene } from './exterior.js';
import { createInteriorScene } from './interior.js';
import { createAudioEngine } from './audio.js';

const $ = (sel) => document.querySelector(sel);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/* ------------------------------------------------------------------ */
/* Gift link personalisation: ?to=名字&from=名字                        */
/* ------------------------------------------------------------------ */
function readParams() {
  const params = new URLSearchParams(window.location.search);
  const clean = (s) => (s || '').replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, 24);
  return { to: clean(params.get('to')), from: clean(params.get('from')) };
}

function setupCopy() {
  const { to, from } = readParams();
  const elTo = $('#greet-to'), elFrom = $('#greet-from');
  if (to) {
    elTo.textContent = `给 ${to}：`;
    elTo.hidden = false;
    document.title = `圣诞快乐，${to}`;
  }
  if (from) {
    elFrom.textContent = `—— ${from}`;
    elFrom.hidden = false;
  }
  // intro subtitle can greet the recipient directly when ?to= is present
  if (to) {
    const sub = $('#intro-sub');
    if (sub) sub.textContent = `${to}，雪下得很大，屋里有棵树在等你。`;
  }
}

function showToast(msg) {
  const t = $('#toast');
  if (!t) return;
  t.textContent = msg;
  t.classList.add('is-visible');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => t.classList.remove('is-visible'), 2600);
}

function shareUrl() {
  const url = new URL(window.location.href);
  // A recipient re-sharing the card should not keep someone else's "to" name.
  url.searchParams.delete('to');
  url.searchParams.delete('debug');
  url.hash = '';
  return url.toString();
}

function legacyCopy(text) {
  try {
    const ta = document.createElement('textarea');
    ta.value = text; ta.setAttribute('readonly', '');
    ta.style.position = 'fixed'; ta.style.top = '0'; ta.style.left = '0'; ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.focus(); ta.select();
    ta.setSelectionRange(0, ta.value.length);
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch (e) { return false; }
}

async function shareCard() {
  const url = shareUrl();
  const title = document.title || '圣诞快乐';
  const text = '雪夜，有一棵圣诞树为你亮起。';
  // Phones can use the native share sheet (WeChat, Messages, …); desktops copy the link instead.
  const touch = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  if (touch && typeof navigator.share === 'function') {
    try {
      await navigator.share({ title, text, url });
      return;
    } catch (err) {
      if (err && err.name === 'AbortError') return;
      // fall through to copying
    }
  }
  let copied = false;
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(url);
      copied = true;
    }
  } catch (e) { copied = false; }
  if (!copied) copied = legacyCopy(url);
  showToast(copied ? '链接已复制，去发给朋友吧' : '复制失败，请手动复制地址栏链接');
}

/* ------------------------------------------------------------------ */
/* Boot                                                                */
/* ------------------------------------------------------------------ */
function boot() {
  const app = $('#app');
  const canvas = $('#scene');
  const flash = $('#flash');
  const intro = $('#intro');
  const gate2 = $('#gate2');
  const after = $('#after');
  const loader = $('#loader');
  const toast = $('#toast');
  const btnEnter = $('#btn-enter');
  const btnLight = $('#btn-light');
  const btnSound = $('#btn-sound');
  const btnShare = $('#btn-share');
  const iconSoundOn = $('#icon-sound-on');
  const iconSoundOff = $('#icon-sound-off');

  setupCopy();

  const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance', stencil: false });
  } catch (e) {
    showFallback();
    return;
  }
  if (!renderer.capabilities.isWebGL2) {
    showFallback();
    return;
  }

  function showFallback() {
    if (loader) loader.classList.add('is-hidden');
    app.classList.add('no-webgl');
    const fb = $('#fallback');
    if (fb) fb.hidden = false;
    // The blessing should still be readable even without 3D.
    if (intro) intro.classList.add('is-leaving');
    if (after) { after.classList.add('is-visible'); }
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.setClearColor(0x050914, 1);

  let exterior, interior;
  try {
    exterior = createExteriorScene(renderer);
    interior = createInteriorScene(renderer);
  } catch (e) {
    console.error('[xmas] scene init failed', e);
    showFallback();
    return;
  }

  const audio = createAudioEngine();

  // post-processing (one composer, render targets swapped by stage)
  const isSmallScreen = Math.min(window.innerWidth, window.innerHeight) < 600;
  // HDR render target for nicer bloom; fall back gracefully on GPUs without half-float render support.
  const gl = renderer.getContext();
  const hdrOK = !!(gl.getExtension('EXT_color_buffer_half_float') || gl.getExtension('EXT_color_buffer_float'));
  const rt = new THREE.WebGLRenderTarget(2, 2, hdrOK
    ? { type: THREE.HalfFloatType, samples: isSmallScreen ? 2 : 4 }
    : { type: THREE.UnsignedByteType, samples: 0 });
  const composer = new EffectComposer(renderer, rt);
  const renderPass = new RenderPass(exterior.scene, exterior.camera);
  const bloomPass = new UnrealBloomPass(new THREE.Vector2(2, 2), exterior.bloom.strength, exterior.bloom.radius, exterior.bloom.threshold);
  const outputPass = new OutputPass();
  composer.addPass(renderPass);
  composer.addPass(bloomPass);
  composer.addPass(outputPass);

  // expose for tests / debugging
  window.__xmas = { exterior, interior, audio, renderer, get stage() { return stage; } };

  /* ---------------- sizing ---------------- */
  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    const pr = Math.min(window.devicePixelRatio || 1, w > 900 ? 1.75 : 1.5);
    renderer.setPixelRatio(pr);
    renderer.setSize(w, h, false);
    composer.setPixelRatio(pr);
    composer.setSize(w, h);
    exterior.resize(w, h);
    interior.resize(w, h);
  }
  resize();
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', () => setTimeout(resize, 180));

  /* ---------------- flow state ---------------- */
  let stage = 'exterior'; // 'exterior' | 'interior' | 'lit'
  let mode = 'intro';     // 'intro' | 'entering' | 'gate2' | 'lighting' | 'lit'
  let swapped = false;
  let afterShown = false;
  let gateShown = false;
  let chimed = false;
  let flashDisplay = 0;
  let time = 0;
  let last = performance.now();
  const startPerf = last;
  let hintsTimer = null;

  function hide(el) {
    el.classList.remove('is-visible');
    el.setAttribute('aria-hidden', 'true');
  }
  function reveal(el) {
    el.classList.add('is-visible');
    el.setAttribute('aria-hidden', 'false');
  }

  function onEnter() {
    if (mode !== 'intro') return;
    mode = 'entering';
    audio.onFirstGesture();
    app.dataset.mode = 'entering';
    intro.classList.add('is-leaving');
    intro.setAttribute('aria-hidden', 'true');
    exterior.startEnter();
  }

  function switchToInterior() {
    if (swapped) return;
    swapped = true;
    stage = 'interior';
    app.dataset.stage = 'interior';
    interior.setActive(true);
    interior.startEnter();
    exterior.state.active = false;
    audio.setScene('interior');
  }

  function showGate2() {
    if (gateShown) return;
    gateShown = true;
    mode = 'gate2';
    app.dataset.mode = 'gate2';
    reveal(gate2);
  }

  function onLight() {
    if (mode !== 'gate2') return;
    mode = 'lighting';
    app.dataset.mode = 'lighting';
    audio.ensure();
    audio.startMusic();
    interior.setLit(true);
    hide(gate2);
    btnLight.blur();
  }

  function showAfter() {
    if (afterShown) return;
    afterShown = true;
    mode = 'lit';
    stage = 'lit';
    app.dataset.mode = 'lit';
    app.dataset.stage = 'lit';
    reveal(after);
    updateSoundButton();
    clearTimeout(hintsTimer);
    hintsTimer = setTimeout(() => {
      const hints = $('#hints');
      if (hints) hints.classList.add('is-faded');
    }, 9000);
  }

  function updateSoundButton() {
    const muted = audio.isMuted;
    if (iconSoundOn) iconSoundOn.style.display = muted ? 'none' : '';
    if (iconSoundOff) iconSoundOff.style.display = muted ? '' : 'none';
    btnSound.setAttribute('aria-pressed', String(muted));
    btnSound.setAttribute('aria-label', muted ? '开启声音' : '静音');
    btnSound.title = muted ? '开启声音' : '静音';
  }

  btnEnter.addEventListener('click', onEnter);
  btnLight.addEventListener('click', onLight);
  btnShare.addEventListener('click', shareCard);
  btnSound.addEventListener('click', () => {
    audio.onFirstGesture();
    audio.toggleMute();
    updateSoundButton();
  });

  // keyboard: space / enter on canvas not needed; "m" toggles sound once lit
  window.addEventListener('keydown', (e) => {
    if ((e.key === 'm' || e.key === 'M') && afterShown) { audio.toggleMute(); updateSoundButton(); }
  });

  /* ---------------- pointer interaction ---------------- */
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let downInfo = null;

  function pointerNdc(e) {
    const r = canvas.getBoundingClientRect();
    ndc.x = ((e.clientX - r.left) / r.width) * 2 - 1;
    ndc.y = -((e.clientY - r.top) / r.height) * 2 + 1;
    return ndc;
  }

  window.addEventListener('pointermove', (e) => {
    const nx = (e.clientX / window.innerWidth) * 2 - 1;
    const ny = (e.clientY / window.innerHeight) * 2 - 1;
    if (stage === 'exterior') exterior.setPointer(nx, ny);
    if (downInfo && downInfo.interior && mode === 'lit') {
      interior.onPointerMove(e.clientX, e.clientY);
      if (Math.hypot(e.clientX - downInfo.x, e.clientY - downInfo.y) > 6) downInfo.moved = true;
    }
  }, { passive: true });

  canvas.addEventListener('pointerdown', (e) => {
    if (stage === 'lit') {
      downInfo = { x: e.clientX, y: e.clientY, interior: true, moved: false, id: e.pointerId };
      interior.onPointerDown(e.clientX, e.clientY);
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    }
  });

  function endPointer(e) {
    if (!downInfo) return;
    const info = downInfo;
    downInfo = null;
    if (info.interior) interior.onPointerUp();
    if (!info.moved && mode === 'lit' && stage === 'lit') {
      pointerNdc(e);
      if (interior.hitStar(ndc, raycaster)) {
        interior.boostStar();
        audio.chime();
      }
    }
  }
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', () => { downInfo = null; interior.onPointerUp(); });

  /* ---------------- render loop ---------------- */
  function projScaleFor(camera) {
    const hPx = renderer.domElement.height;
    return hPx / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
  }
  let firstFrame = true;
  let prevStage = 'exterior';

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
    last = now;
    time = (now - startPerf) / 1000;

    if (stage === 'exterior') {
      exterior.state.reduced = reducedMotion;
      exterior.update(time, dt, { projScale: projScaleFor(exterior.camera) });
      renderPass.scene = exterior.scene;
      renderPass.camera = exterior.camera;
      bloomPass.strength = exterior.bloom.strength;
      bloomPass.radius = exterior.bloom.radius;
      bloomPass.threshold = exterior.bloom.threshold;
      renderer.toneMappingExposure = 1.02;

      if (mode === 'entering') {
        const t = exterior.state.enterT;
        flashDisplay = smoothstep(0.5, 0.86, t);
        if (t >= 0.86) switchToInterior();
      }
    } else {
      interior.state.reduced = reducedMotion;
      interior.stepEnter(dt);
      interior.update(time, dt, { projScale: projScaleFor(interior.camera) });
      renderPass.scene = interior.scene;
      renderPass.camera = interior.camera;
      bloomPass.strength = interior.bloom.strength;
      bloomPass.radius = interior.bloom.radius;
      bloomPass.threshold = interior.bloom.threshold;
      renderer.toneMappingExposure = interior.state.exposure;

      if (stage === 'interior') {
        const enterT = interior.state.enterT;
        flashDisplay = 1 - smoothstep(0.02, 0.55, enterT);
        if (enterT > 0.38) showGate2();
      } else {
        flashDisplay = Math.max(0, flashDisplay - dt * 2.5);
      }
      if (mode === 'lighting' && !afterShown && interior.state.lit > 0.86) showAfter();
      if (mode === 'lit' && !chimed && interior.state.lit > 0.935) { chimed = true; audio.chime(); }
    }

    flash.style.opacity = flashDisplay.toFixed(3);
    flash.style.pointerEvents = 'none';

    try {
      composer.render();
    } catch (e) {
      console.error('[xmas] render failed', e);
    }

    if (firstFrame) {
      firstFrame = false;
      // let the first frame hit the screen before lifting the curtain
      requestAnimationFrame(() => {
        loader.classList.add('is-hidden');
        setTimeout(() => { if (loader) loader.style.display = 'none'; }, 900);
        intro.classList.add('is-ready');
      });
    }
  }
  // Dev preview: ?debug=interior or ?debug=lit jumps straight to a scene for visual checks.
  const debugMode = new URLSearchParams(window.location.search).get('debug');
  if (debugMode === 'interior' || debugMode === 'lit') {
    intro.classList.add('is-leaving');
    intro.setAttribute('aria-hidden', 'true');
    switchToInterior();
    interior.state.enterT = 1;
    showGate2();
    if (debugMode === 'lit') {
      interior.setLit(true);
      interior.state.lit = 1;
      interior.tree.state.current = 1.5;
      showGate2();
      hide(gate2);
      showAfter();
    }
  }

  requestAnimationFrame(frame);

  // pause/resume audio safely when the tab returns
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      exterior.setPointer(0, 0);
    }
  });
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
