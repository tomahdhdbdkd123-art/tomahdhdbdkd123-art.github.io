import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import {
  makeRng, clamp, lerp, smoothstep, easeOut, easeInOut,
  makeGlowTexture, makeSoftDiscTexture, makeFlameTexture,
  makePlankTexture, makeStoneTexture, makeBarkTexture, makeRugTexture,
  makeSnowWindowTexture, makeGiftWrapTexture, makeEnvMap,
  makeStarFlareTexture,
} from './textures.js';
import { createFallingParticles, createMotes } from './particles.js';
import { createTree } from './tree.js';

export const TREE_POS = new THREE.Vector3(0.45, 0, -1.05);

export function createInteriorScene(renderer) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x050607);
  scene.fog = new THREE.FogExp2(0x0a0806, 0.022);
  scene.environment = makeEnvMap(renderer, 'interior');
  scene.environmentIntensity = 0.55;

  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 80);
  const rng = makeRng(101);

  const glowTex = makeGlowTexture(128);
  const softTex = makeSoftDiscTexture(128, 0.3);
  const flareTex = makeStarFlareTexture(512);
  const flameTex = makeFlameTexture(128);
  const candleMat = new THREE.MeshStandardMaterial({ color: 0xe9dcc2, roughness: 0.6, emissive: 0x3a240e, emissiveIntensity: 0.35 });

  /* ================================================================ */
  /* Room shell                                                        */
  /* ================================================================ */
  const floorTex = makePlankTexture({ w: 1024, h: 1024, planks: 8, base: [64, 39, 22], vary: 14, seed: 12, repeat: [2.6, 2.2] });
  const floorMat = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.5, metalness: 0.0, envMapIntensity: 0.55, color: 0xd8c4b0 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(18, 16), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, 3.2);
  scene.add(floor);

  const wallTex = makePlankTexture({ w: 1024, h: 1024, planks: 16, base: [50, 31, 19], vary: 11, seed: 19, vertical: true, grain: 0.7, repeat: [2.2, 1] });
  const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.86, metalness: 0, envMapIntensity: 0.22, color: 0xd2c0b0 });
  const backWall = new THREE.Mesh(new THREE.PlaneGeometry(18, 4.3), wallMat);
  backWall.position.set(0, 2.0, -3.22);
  scene.add(backWall);

  // side walls + ceiling
  const sideMat = new THREE.MeshStandardMaterial({ map: makePlankTexture({ w: 512, h: 512, planks: 10, base: [42, 27, 17], vary: 9, seed: 23, vertical: true, grain: 0.6, repeat: [2, 1] }), roughness: 0.9, envMapIntensity: 0.15 });
  const sideL = new THREE.Mesh(new THREE.PlaneGeometry(14, 4.3), sideMat);
  sideL.rotation.y = Math.PI / 2; sideL.position.set(-9, 2.0, 3.2); scene.add(sideL);
  const sideR = sideL.clone(); sideR.rotation.y = -Math.PI / 2; sideR.position.x = 9; scene.add(sideR);

  const ceilMat = new THREE.MeshStandardMaterial({ color: 0x1e130c, roughness: 0.95, envMapIntensity: 0.1 });
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(18, 16), ceilMat);
  ceiling.rotation.x = Math.PI / 2; ceiling.position.set(0, 3.98, 3.2);
  scene.add(ceiling);

  const beamMat = new THREE.MeshStandardMaterial({ color: 0x2c1b10, roughness: 0.82, envMapIntensity: 0.2 });
  for (const z of [-2.5, -1.0, 0.5, 2.0, 3.5, 5.0]) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(18, 0.17, 0.2), beamMat);
    beam.position.set(0, 3.82, z);
    scene.add(beam);
  }
  // baseboard along back wall
  const baseboard = new THREE.Mesh(new THREE.BoxGeometry(18, 0.16, 0.06), beamMat);
  baseboard.position.set(0, 0.08, -3.17);
  scene.add(baseboard);

  /* ================================================================ */
  /* Window with snowy night view                                      */
  /* ================================================================ */
  const WX = -2.42, WY = 1.86, WW = 2.34, WH = 1.84;
  {
    const snowTex = makeSnowWindowTexture();
    const snowMat = new THREE.MeshBasicMaterial({ map: snowTex, color: 0x9db2d6, toneMapped: true });
    const view = new THREE.Mesh(new THREE.PlaneGeometry(WW, WH), snowMat);
    view.position.set(WX, WY, -3.17);
    scene.add(view);

    // frame
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x2b1a10, roughness: 0.6, metalness: 0.0, envMapIntensity: 0.4 });
    const frameD = 0.16, frameT = 0.13;
    const addBox = (w, h, d, x, y, z, mat = frameMat) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); scene.add(m); return m; };
    addBox(WW + frameT * 2, frameT, frameD, WX, WY + WH / 2 + frameT / 2, -3.04);
    addBox(WW + frameT * 2 + 0.12, frameT * 1.1, 0.3, WX, WY - WH / 2 - frameT / 2, -3.0); // sill
    addBox(frameT, WH + frameT, frameD, WX - WW / 2 - frameT / 2, WY, -3.04);
    addBox(frameT, WH + frameT, frameD, WX + WW / 2 + frameT / 2, WY, -3.04);
    // muntins
    const muntinMat = new THREE.MeshStandardMaterial({ color: 0x23150d, roughness: 0.55, envMapIntensity: 0.35 });
    addBox(0.055, WH, 0.07, WX, WY, -3.08, muntinMat);
    addBox(WW, 0.055, 0.07, WX, WY, -3.08, muntinMat);
    // subtle inner shadow reveal
    addBox(WW + 0.05, 0.03, 0.05, WX, WY + WH / 2, -3.1, muntinMat);

    // curtains: wavy cloth panels either side
    const curtainMat = new THREE.MeshPhysicalMaterial({ color: 0x46171e, roughness: 0.95, metalness: 0, sheen: 0.45, sheenRoughness: 0.6, sheenColor: new THREE.Color(0xc46060), side: THREE.DoubleSide, envMapIntensity: 0.2 });
    const makeCurtain = (w, h, waves, amp) => {
      const g = new THREE.PlaneGeometry(w, h, 26, 6);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i);
        const u = (x + w / 2) / w;
        const v = (y + h / 2) / h;
        const gather = 0.75 + 0.25 * Math.sin(v * Math.PI * 0.5);
        const pinch = 1 - 0.36 * Math.exp(-Math.pow((v - 0.42) / 0.105, 2));
        p.setZ(i, Math.sin(u * Math.PI * waves * 2) * amp * gather * (0.72 + 0.28 * pinch) + (1 - v) * 0.02);
        p.setX(i, x * (0.86 + 0.14 * (1 - v * 0.2)) * pinch);
      }
      g.computeVertexNormals();
      return g;
    };
    const curL = new THREE.Mesh(makeCurtain(0.58, 2.32, 3.2, 0.05), curtainMat);
    curL.position.set(WX - WW / 2 - 0.28, WY + 0.2, -2.96);
    scene.add(curL);
    const curR = new THREE.Mesh(makeCurtain(0.58, 2.32, 3.2, 0.05), curtainMat);
    curR.position.set(WX + WW / 2 + 0.28, WY + 0.2, -2.96);
    scene.add(curR);
    // brass tie-backs at the pinch point
    const tieMat = new THREE.MeshStandardMaterial({ color: 0xc09a55, metalness: 0.75, roughness: 0.34, envMapIntensity: 1.0 });
    for (const tx of [WX - WW / 2 - 0.28, WX + WW / 2 + 0.28]) {
      const tie = new THREE.Mesh(new RoundedBoxGeometry(0.3, 0.05, 0.17, 2, 0.02), tieMat);
      tie.position.set(tx, WY + 0.2 - 2.32 / 2 + 0.42 * 2.32, -2.95);
      scene.add(tie);
    }
    // rod
    const rodMat = new THREE.MeshStandardMaterial({ color: 0x8c6a3a, metalness: 0.85, roughness: 0.32, envMapIntensity: 1.1 });
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 4.1, 12), rodMat);
    rod.rotation.z = Math.PI / 2; rod.position.set(WX, WY + WH / 2 + 0.3, -2.94);
    scene.add(rod);
    for (const dx of [-2.05, 2.05]) {
      const fin = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 10), rodMat);
      fin.position.set(WX + dx, WY + WH / 2 + 0.3, -2.94); scene.add(fin);
    }

    // two candles on the sill
    const mkCandle = (x, h) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.038, h, 14), candleMat);
      m.position.set(x, WY - WH / 2 + 0.002 + h / 2, -2.98);
      scene.add(m);
      const fm = new THREE.SpriteMaterial({ map: glowTex, color: 0xffc06a, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
      const s = new THREE.Sprite(fm); s.position.set(x, m.position.y + h / 2 + 0.045, -2.97); s.scale.set(0.16, 0.16, 1); scene.add(s);
      return s;
    };
    const candleGlows = [mkCandle(WX + 0.78, 0.19), mkCandle(WX + 0.88, 0.12), mkCandle(WX + 0.66, 0.09)];
    scene.userData.candleGlows = candleGlows;
  }
  // snow falling outside the window (behind muntins)
  const snowWindow = createFallingParticles({
    count: 130, bounds: { minX: WX - WW / 2 + 0.05, maxX: WX + WW / 2 - 0.05, minY: WY - WH / 2 + 0.04, maxY: WY + WH / 2 - 0.04, minZ: -3.14, maxZ: -3.105 },
    size: 0.032, sizeVar: [0.4, 1.25], speed: [0.35, 0.8], sway: 0.05, windX: 0.03, driftZ: 0.005, color: 0xffffff, opacity: 0.95,
    texture: softTex, seed: 57, twinkle: 0.15, nearFade: [0.02, 0.25],
  });
  scene.add(snowWindow.points);

  /* ================================================================ */
  /* Fireplace                                                         */
  /* ================================================================ */
  const FX = 3.22;
  const fire = { flames: [], sparks: null, lightA: null, lightB: null, glow: null, shaderMat: null };
  {
    const stoneTex = makeStoneTexture({ seed: 21, repeat: [1.2, 1.6] });
    const stoneMat = new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.94, metalness: 0, envMapIntensity: 0.25, color: 0xd9d2c8 });
    const box = (w, h, d, x, y, z, mat = stoneMat) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); scene.add(m); return m; };
    const frontZ = -2.86, depth = 0.62;
    // piers and lintel around opening (opening x 2.76..3.68, y 0.32..1.44)
    box(0.5, 2.12, depth, 2.50, 1.06, frontZ);
    box(0.5, 2.12, depth, 3.94, 1.06, frontZ);
    box(1.96, 0.66, depth, FX, 1.77, frontZ);
    box(1.96, 1.9, depth - 0.06, FX, 3.0, frontZ - 0.03);
    // firebox dark interior
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x070504, roughness: 1 });
    box(1.0, 1.2, 0.05, FX, 0.88, -2.93, darkMat);
    box(0.05, 1.2, 0.42, 2.76, 0.88, -2.78, darkMat);
    box(0.05, 1.2, 0.42, 3.68, 0.88, -2.78, darkMat);
    // hearth slab
    box(2.42, 0.34, 0.9, FX, 0.17, -2.62);
    // mantel
    const mantelMat = new THREE.MeshStandardMaterial({ color: 0x3a2213, roughness: 0.55, envMapIntensity: 0.5 });
    box(2.2, 0.15, 0.36, FX, 1.53, -2.44, mantelMat);
    box(2.0, 0.08, 0.26, FX, 1.43, -2.48, mantelMat);

    // logs (charred bark)
    const logMat = new THREE.MeshStandardMaterial({ map: makeBarkTexture({ seed: 71, repeat: [1, 1], base: [30, 22, 16] }), roughness: 0.95, color: 0x6b5a48 });
    const logGeo = new THREE.CylinderGeometry(0.07, 0.075, 0.62, 12, 1);
    const logs = [
      [FX - 0.13, 0.46, -2.75, 0.08, Math.PI / 2 + 0.08],
      [FX + 0.14, 0.45, -2.8, -0.1, Math.PI / 2 - 0.06],
      [FX + 0.02, 0.56, -2.79, 0.05, Math.PI / 2 + 0.18],
    ];
    for (const [x, y, z, ry, rz] of logs) {
      const l = new THREE.Mesh(logGeo, logMat);
      l.position.set(x, y, z); l.rotation.set(0.1, ry, rz);
      scene.add(l);
    }
    // glowing embers under logs
    const emberMat = new THREE.MeshBasicMaterial({ color: 0xff7a22, toneMapped: false });
    for (let i = 0; i < 14; i++) {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.018 + rng() * 0.018, 6, 5), emberMat);
      e.position.set(FX + (rng() - 0.5) * 0.72, 0.365 + rng() * 0.03, -2.72 + (rng() - 0.5) * 0.18);
      scene.add(e);
    }
    // fire bed glow plane
    const bedGlowMat = new THREE.SpriteMaterial({ map: glowTex, color: 0xff7a28, transparent: true, opacity: 0.62, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: true, toneMapped: false });
    const bedGlow = new THREE.Sprite(bedGlowMat);
    bedGlow.position.set(FX, 0.46, -2.72); bedGlow.scale.set(1.05, 0.5, 1);
    scene.add(bedGlow);

    // procedural flame sheet — animated fractal noise gives living, overlapping tongues
    const fireShader = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 } },
      vertexShader: /* glsl */`
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
      `,
      fragmentShader: /* glsl */`
        uniform float uTime;
        varying vec2 vUv;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
        float noise(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
        }
        float fbm(vec2 p) {
          float v = 0.0, a = 0.5;
          mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
          for (int i = 0; i < 4; i++) { v += a * noise(p); p = m * p + vec2(1.7, 9.2); a *= 0.5; }
          return v;
        }
        void main() {
          vec2 uv = vUv;
          float t = uTime;
          float x = (uv.x - 0.5) * 2.0;
          float rise = uv.y;
          float n1 = fbm(vec2(uv.x * 3.6 + 0.7, rise * 2.6 - t * 1.15));
          float n2 = fbm(vec2(uv.x * 9.0 - 0.4, rise * 6.5 - t * 2.1 + 3.7));
          float n3 = fbm(vec2(uv.x * 5.2 + 2.2, rise * 4.2 - t * 1.6 + 1.1));
          // sway increases with height
          float sway = (n1 - 0.5) * 0.7 * (0.25 + rise);
          float fx = x + sway;
          // three overlapping tongues merging at the base
          float w = mix(0.9, 0.14, pow(rise, 0.85));
          float body = smoothstep(w, w * 0.25, abs(fx));
          float side = smoothstep(0.55, 0.08, abs(fx + 0.42 - rise * 0.25)) * smoothstep(0.75, 0.2, rise);
          float side2 = smoothstep(0.5, 0.06, abs(fx - 0.46 + rise * 0.2)) * smoothstep(0.7, 0.15, rise);
          // carve licking tongues out of the body with noise
          float licking = smoothstep(0.3, 0.72, n2 * 0.75 + n3 * 0.5);
          float flames = (body * (0.55 + 0.6 * n3) + 0.3 * side + 0.26 * side2) * (0.35 + 0.85 * licking);
          flames = smoothstep(0.24, 0.82, flames);
          // vertical envelope
          float topFade = 1.0 - smoothstep(0.5, 0.99, rise + (n1 - 0.5) * 0.35);
          float bottomFade = smoothstep(0.0, 0.07, rise);
          float alpha = clamp(flames * topFade * bottomFade, 0.0, 1.0);
          // heat ramp: deep orange edges → amber → warm gold core (no blue-white hotspot)
          float heat = clamp(flames * 0.8 + n2 * 0.25 + (1.0 - rise) * 0.12, 0.0, 1.0);
          vec3 cDeep = vec3(0.86, 0.16, 0.015);
          vec3 cMid = vec3(1.0, 0.42, 0.05);
          vec3 cGold = vec3(1.0, 0.72, 0.24);
          vec3 col = mix(cDeep, cMid, smoothstep(0.15, 0.55, heat));
          col = mix(col, cGold, smoothstep(0.68, 0.98, heat));
          gl_FragColor = vec4(col * 1.05, alpha * 0.95);
        }
      `,
    });
    const fireSheet = new THREE.Mesh(new THREE.PlaneGeometry(0.82, 0.64), fireShader);
    fireSheet.position.set(FX, 0.71, -2.68);
    fireSheet.renderOrder = 5;
    scene.add(fireSheet);
    fire.shaderMat = fireShader;

    // soft accent flame sprites (kept subtle under the shader flame)
    // (soft halo, embers and sparks add the glow around the procedural flame sheet)
    // big warm halo
    const haloMat = new THREE.SpriteMaterial({ map: glowTex, color: 0xff8a3a, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: true, toneMapped: false });
    const halo = new THREE.Sprite(haloMat);
    halo.position.set(FX, 0.8, -2.6); halo.scale.set(2.1, 1.9, 1);
    halo.renderOrder = 5;
    scene.add(halo);
    fire.glow = halo;

    // sparks rising
    fire.sparks = createFallingParticles({
      count: 26, bounds: { minX: FX - 0.32, maxX: FX + 0.32, minY: 0.5, maxY: 1.45, minZ: -2.8, maxZ: -2.6 },
      size: 0.03, sizeVar: [0.3, 0.9], speed: [0.45, 1.1], sway: 0.06, windX: 0.02, driftZ: 0.03, color: 0xffa54a, opacity: 0.9,
      texture: glowTex, additive: true, seed: 88, twinkle: 0.85, twinkleSpeed: 5.0, rise: true, nearFade: [0.05, 0.4],
    });
    scene.add(fire.sparks.points);

    // mantel candles
    for (const dx of [-0.88, 0.9]) {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.065, 0.03, 14), new THREE.MeshStandardMaterial({ color: 0x9c773d, metalness: 0.9, roughness: 0.35 }));
      base.position.set(FX + dx, 1.63, -2.44); scene.add(base);
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.2, 12), candleMat);
      c.position.set(FX + dx, 1.75, -2.44); scene.add(c);
      const fm = new THREE.SpriteMaterial({ map: glowTex, color: 0xffc373, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
      const f = new THREE.Sprite(fm); f.position.set(FX + dx, 1.895, -2.42); f.scale.set(0.2, 0.2, 1); scene.add(f);
    }

    // wreath above mantel
    const wreath = new THREE.Group();
    wreath.position.set(FX, 2.56, -2.56);
    const wreathMat = new THREE.MeshStandardMaterial({ color: 0x1c4029, roughness: 0.92, metalness: 0 });
    const torus = new THREE.Mesh(new THREE.TorusGeometry(0.345, 0.085, 12, 48), wreathMat);
    wreath.add(torus);
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2 + rng() * 0.2;
      const rr = 0.345 + (rng() - 0.5) * 0.12;
      const blob = new THREE.Mesh(new THREE.SphereGeometry(0.055 + rng() * 0.035, 7, 6), wreathMat);
      blob.position.set(Math.cos(a) * rr, Math.sin(a) * rr, 0.05 + (rng() - 0.5) * 0.05);
      blob.scale.set(1.0, 1.35, 0.7);
      blob.rotation.z = a;
      wreath.add(blob);
    }
    const berryMat = new THREE.MeshStandardMaterial({ color: 0xa81725, roughness: 0.35, metalness: 0.1 });
    for (let i = 0; i < 12; i++) {
      const a = rng() * Math.PI * 2, rr = 0.3 + rng() * 0.13;
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.026 + rng() * 0.01, 8, 6), berryMat);
      b.position.set(Math.cos(a) * rr, Math.sin(a) * rr, 0.11);
      wreath.add(b);
    }
    // small warm lights tucked into wreath
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + 0.3;
      const sm = new THREE.SpriteMaterial({ map: glowTex, color: 0xffcf86, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
      const sp = new THREE.Sprite(sm);
      sp.position.set(Math.cos(a) * 0.36, Math.sin(a) * 0.36, 0.13);
      sp.scale.set(0.12, 0.12, 1);
      wreath.add(sp);
    }
    // red bow
    const bowMat = new THREE.MeshStandardMaterial({ color: 0x8f1421, roughness: 0.45, metalness: 0.05, envMapIntensity: 0.7 });
    for (const sgn of [-1, 1]) {
      const loop = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.026, 8, 18), bowMat);
      loop.position.set(FX + sgn * 0.075, 2.22, -2.42);
      loop.scale.set(1, 0.7, 0.7);
      loop.rotation.z = sgn * 0.45;
      scene.add(loop);
    }
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), bowMat);
    knot.position.set(FX, 2.22, -2.41); scene.add(knot);
    scene.add(wreath);

    // stockings
    const mkStocking = (x, bodyColor, cuffColor, rot = 0) => {
      const shape = new THREE.Shape();
      shape.moveTo(-0.075, 0); shape.lineTo(0.075, 0);
      shape.lineTo(0.075, -0.32); shape.lineTo(0.2, -0.38);
      shape.quadraticCurveTo(0.24, -0.48, 0.12, -0.51);
      shape.quadraticCurveTo(-0.02, -0.53, -0.075, -0.44);
      shape.lineTo(-0.075, 0);
      const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2, curveSegments: 8 });
      geo.center();
      const mat = new THREE.MeshPhysicalMaterial({ color: bodyColor, roughness: 0.85, sheen: 0.8, sheenColor: new THREE.Color(0xffb0b0), sheenRoughness: 0.5 });
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, 1.13, -2.34);
      m.rotation.z = rot;
      scene.add(m);
      const cuff = new THREE.Mesh(new RoundedBoxGeometry(0.18, 0.075, 0.1, 2, 0.03), new THREE.MeshStandardMaterial({ color: cuffColor, roughness: 0.95 }));
      cuff.position.set(x - Math.sin(rot) * -0.26, 1.13 + Math.cos(rot) * 0.26, -2.34);
      cuff.rotation.z = rot;
      scene.add(cuff);
    };
    mkStocking(FX - 0.33, 0x7c1420, 0xe8dcc4, 0.03);
    mkStocking(FX - 0.03, 0xcbb994, 0x7f1622, 0.06);
    mkStocking(FX + 0.27, 0x1e3d2c, 0xe8dcc4, -0.04);

    // fire lights
    fire.lightA = new THREE.PointLight(0xff9a4a, 10.5, 11, 1.8);
    fire.lightA.position.set(FX, 0.88, -2.3);
    scene.add(fire.lightA);
    fire.lightB = new THREE.PointLight(0xff7b30, 4.5, 8, 1.8);
    fire.lightB.position.set(FX, 0.56, -1.72);
    scene.add(fire.lightB);

    // floor pool from fire
    const poolMat = new THREE.MeshBasicMaterial({ map: glowTex, color: 0xff8a3c, transparent: true, opacity: 0.15, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 3.2), poolMat);
    pool.rotation.x = -Math.PI / 2; pool.position.set(FX - 0.25, 0.014, -1.35);
    scene.add(pool);
    fire.pool = pool;
  }

  /* ================================================================ */
  /* Floor lamp near the window                                        */
  /* ================================================================ */
  const lampLight = new THREE.PointLight(0xffb267, 10.0, 7, 1.8);
  {
    const LX = -4.1, LZ = -2.1;
    const brass = new THREE.MeshStandardMaterial({ color: 0x9a783f, metalness: 0.9, roughness: 0.35, envMapIntensity: 1.0 });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.045, 24), brass);
    base.position.set(LX, 0.025, LZ); scene.add(base);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 1.52, 12), brass);
    pole.position.set(LX, 0.8, LZ); scene.add(pole);
    const shadeMat = new THREE.MeshStandardMaterial({ color: 0xf2ddb4, roughness: 0.9, emissive: 0xffa94f, emissiveIntensity: 0.75, side: THREE.DoubleSide, envMapIntensity: 0.1 });
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.34, 0.4, 28, 1, true), shadeMat);
    shade.position.set(LX, 1.76, LZ); scene.add(shade);
    const shadeGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffb862, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    shadeGlow.position.set(LX, 1.74, LZ + 0.05); shadeGlow.scale.set(1.5, 1.4, 1); scene.add(shadeGlow);
    lampLight.position.set(LX, 1.66, LZ + 0.15);
    scene.add(lampLight);
  }

  /* ================================================================ */
  /* Rug + tree                                                        */
  /* ================================================================ */
  const rug = new THREE.Mesh(
    new THREE.CircleGeometry(2.62, 96),
    new THREE.MeshStandardMaterial({ map: makeRugTexture(1024), roughness: 0.96, metalness: 0, envMapIntensity: 0.12, color: 0xffffff }),
  );
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(TREE_POS.x, 0.012, TREE_POS.z + 0.28);
  scene.add(rug);
  scene.userData.rug = rug;

  const tree = createTree({ height: 3.42, baseRadius: 1.28, seed: 7, showSkirt: true });
  tree.group.position.copy(TREE_POS);
  scene.add(tree.group);

  // warm light pool spilling onto the floor from the tree (after lit)
  const treePoolMat = new THREE.MeshBasicMaterial({ map: glowTex, color: 0xffb25f, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const treePool = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 4.0), treePoolMat);
  treePool.rotation.x = -Math.PI / 2;
  treePool.position.set(TREE_POS.x, 0.018, TREE_POS.z + 1.1);
  scene.add(treePool);

  // cool light pool from the window on the floor
  {
    const poolMat = new THREE.MeshBasicMaterial({ map: glowTex, color: 0x6f96d8, transparent: true, opacity: 0.11, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.6), poolMat);
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(WX + 0.25, 0.016, -2.1);
    scene.add(pool);
  }

  /* ================================================================ */
  /* Gifts                                                             */
  /* ================================================================ */
  const shadowTex = (() => {
    const c = document.createElement('canvas'); c.width = 128; c.height = 128;
    const x = c.getContext('2d');
    const g = x.createRadialGradient(64, 64, 4, 64, 64, 62);
    g.addColorStop(0, 'rgba(0,0,0,0.62)'); g.addColorStop(0.55, 'rgba(0,0,0,0.35)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  })();
  const wrapCache = {};
  const wrapMat = (kind) => {
    if (!wrapCache[kind]) {
      wrapCache[kind] = new THREE.MeshPhysicalMaterial({
        map: makeGiftWrapTexture(kind, 3), roughness: 0.58, metalness: 0.0,
        clearcoat: 0.35, clearcoatRoughness: 0.35, envMapIntensity: 0.5,
      });
    }
    return wrapCache[kind];
  };
  const satinCache = {};
  const satinMat = (hex, metallic = 0.0) => {
    const key = hex + metallic;
    if (!satinCache[key]) {
      satinCache[key] = new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(hex), roughness: metallic > 0 ? 0.28 : 0.36, metalness: metallic,
        sheen: 1.0, sheenRoughness: 0.35, sheenColor: new THREE.Color(hex), envMapIntensity: 1.0,
      });
    }
    return satinCache[key];
  };

  function createGift({ pos, size: [w, h, d], wrap, ribbon, ribbonMetal = 0, ribbonW = 0.05, rot = 0, bow = true }) {
    const g = new THREE.Group();
    const box = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, 0.022), wrapMat(wrap));
    box.position.y = h / 2;
    g.add(box);
    const rm = satinMat(ribbon, ribbonMetal);
    const bandX = new THREE.Mesh(new THREE.BoxGeometry(w + 0.012, h + 0.012, ribbonW), rm);
    bandX.position.y = h / 2;
    g.add(bandX);
    const bandZ = new THREE.Mesh(new THREE.BoxGeometry(ribbonW, h + 0.012, d + 0.012), rm);
    bandZ.position.y = h / 2;
    g.add(bandZ);
    if (bow) {
      const bowY = h + 0.02;
      for (const sgn of [-1, 1]) {
        const loop = new THREE.Mesh(new THREE.TorusGeometry(w * 0.2, ribbonW * 0.42, 8, 20), rm);
        loop.position.set(sgn * w * 0.16, bowY + 0.015, 0);
        loop.rotation.set(Math.PI / 2, 0, sgn * 0.55);
        loop.scale.set(1, 1, 0.62);
        g.add(loop);
      }
      const knot = new THREE.Mesh(new THREE.SphereGeometry(ribbonW * 0.62, 10, 8), rm);
      knot.position.set(0, bowY + 0.025, 0);
      g.add(knot);
      // two tails
      for (const sgn of [-1, 1]) {
        const tail = new THREE.Mesh(new RoundedBoxGeometry(ribbonW * 0.72, 0.012, d * 0.38, 2, 0.005), rm);
        tail.position.set(sgn * w * 0.17, bowY - 0.002, d * 0.2);
        tail.rotation.y = sgn * 0.5;
        g.add(tail);
      }
    }
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.9, d * 1.9), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.75, depthWrite: false, toneMapped: false }));
    sh.rotation.x = -Math.PI / 2;
    sh.position.set(0.03, 0.004, 0.04);
    g.add(sh);

    g.position.set(pos[0], 0.018, pos[1]);
    g.rotation.y = rot;
    scene.add(g);
    return g;
  }

  // positions are world x,z around the tree
  createGift({ pos: [TREE_POS.x - 0.95, TREE_POS.z + 1.42], size: [0.62, 0.44, 0.5], wrap: 'kraft', ribbon: 0x7c1622, ribbonW: 0.055, rot: 0.35 });
  createGift({ pos: [TREE_POS.x + 0.18, TREE_POS.z + 1.62], size: [0.5, 0.34, 0.42], wrap: 'burgundy', ribbon: 0xd9b062, ribbonMetal: 0.75, ribbonW: 0.045, rot: -0.22 });
  createGift({ pos: [TREE_POS.x + 1.02, TREE_POS.z + 1.25], size: [0.36, 0.5, 0.34], wrap: 'forest', ribbon: 0xe0bd72, ribbonMetal: 0.7, ribbonW: 0.042, rot: 0.5 });
  createGift({ pos: [TREE_POS.x - 0.32, TREE_POS.z + 1.18], size: [0.3, 0.22, 0.27], wrap: 'ivory', ribbon: 0xa11a26, ribbonW: 0.034, rot: 0.8 });
  createGift({ pos: [TREE_POS.x + 0.74, TREE_POS.z + 1.72], size: [0.42, 0.15, 0.32], wrap: 'navy', ribbon: 0xd8c091, ribbonMetal: 0.55, ribbonW: 0.036, rot: -0.45 });
  createGift({ pos: [TREE_POS.x - 1.42, TREE_POS.z + 0.86], size: [0.3, 0.36, 0.3], wrap: 'red', ribbon: 0xe2bd70, ribbonMetal: 0.7, ribbonW: 0.038, rot: -0.5 });
  createGift({ pos: [TREE_POS.x + 1.46, TREE_POS.z + 0.7], size: [0.32, 0.26, 0.3], wrap: 'forest', ribbon: 0xb21e2c, ribbonW: 0.036, rot: 0.15 });
  createGift({ pos: [TREE_POS.x + 0.18, TREE_POS.z + 2.05], size: [0.34, 0.12, 0.26], wrap: 'ivory', ribbon: 0x17402c, ribbonW: 0.03, rot: 0.25, bow: false });

  /* ================================================================ */
  /* Small fairy-light strings (window top + mantel)                   */
  /* ================================================================ */
  const fairy = [];
  {
    const addString = (from, to, n, sag, color, size) => {
      const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to);
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n;
        const p = a.clone().lerp(b, t);
        p.y -= sag * Math.sin(t * Math.PI);
        const m = new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
        const sp = new THREE.Sprite(m);
        sp.position.copy(p);
        const s = size * (0.8 + rng() * 0.45);
        sp.scale.set(s, s, 1);
        scene.add(sp);
        fairy.push({ sp, base: s, phase: rng() * 6.28, speed: 0.7 + rng() * 1.2, baseO: 0.8 + rng() * 0.15 });
      }
    };
    addString([WX - 1.5, WY + WH / 2 + 0.18, -2.92], [WX + 1.5, WY + WH / 2 + 0.18, -2.92], 13, 0.09, 0xffc478, 0.13);
    addString([FX - 1.02, 1.5, -2.3], [FX + 1.02, 1.5, -2.3], 15, 0.1, 0xffc070, 0.12);
  }

  /* ================================================================ */
  /* Floating motes (appear when the tree is lit)                      */
  /* ================================================================ */
  const motes = createMotes({
    count: 80, bounds: { minX: -3.0, maxX: 3.6, minY: 0.35, maxY: 3.35, minZ: -2.3, maxZ: 2.4 }, texture: glowTex, seed: 14,
  });
  scene.add(motes.points);

  /* ================================================================ */
  /* Lights                                                            */
  /* ================================================================ */
  const hemi = new THREE.HemisphereLight(0x8aa2cc, 0x2a1a10, 1.1);
  const coolFill = new THREE.DirectionalLight(0x7fa3e6, 0.3);
  coolFill.position.set(-5, 3.6, 0.5);
  scene.add(coolFill);
  scene.add(hemi);
  // cool key from the window
  const moonSpot = new THREE.SpotLight(0x8fb2ff, 46, 14, 0.64, 0.75, 1.5);
  moonSpot.position.set(WX - 0.3, WY + 0.25, -2.95);
  moonSpot.target.position.set(TREE_POS.x - 0.4, 1.55, TREE_POS.z + 0.2);
  scene.add(moonSpot, moonSpot.target);
  scene.userData.moonBase = 46;

  // warm fill that rises with the tree lights
  const warmFill = new THREE.PointLight(0xffd0a0, 0, 14, 1.5);
  warmFill.position.set(-0.2, 3.1, 3.2);
  scene.add(warmFill);
  const warmFill2 = new THREE.PointLight(0xffb672, 0, 9, 1.7);
  warmFill2.position.set(1.8, 0.8, 1.6);
  scene.add(warmFill2);
  const frontGlow = new THREE.PointLight(0xffc080, 0, 10, 1.8);
  frontGlow.position.set(TREE_POS.x - 0.1, 1.6, TREE_POS.z + 2.4);
  scene.add(frontGlow);
  // warm wash on the back wall so the timber grain reads once the tree is lit
  const wallWash = new THREE.PointLight(0xffb777, 0, 9, 1.8);
  wallWash.position.set(-0.4, 2.75, -1.85);
  scene.add(wallWash);

  /* ================================================================ */
  /* Camera rig                                                        */
  /* ================================================================ */
  const PIVOT = new THREE.Vector3(TREE_POS.x, 1.88, TREE_POS.z);
  const rig = {
    yaw: 0, pitch: 0.03, targetYaw: 0, targetPitch: 0.03,
    radius: 8.8, homeRadius: 8.8, radiusOffset: 0,
    dragging: false, lastX: 0, lastY: 0,
    time: 0, wide: true,
  };
  let homeRadius = 7.2;
  let lookOffsetX = -0.5;

  function computeFraming() {
    const aspect = camera.aspect;
    const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    rig.wide = aspect >= 0.9;
    let dist;
    if (rig.wide) {
      const halfH = 2.58;
      dist = halfH / tanV + 0.5;
      lookOffsetX = -0.55;
    } else {
      const halfW = 1.46;
      const halfH = aspect > 0.62 ? 2.05 : 1.86;
      dist = Math.max(halfH / tanV, halfW / (tanV * aspect)) + 0.35;
      lookOffsetX = 0;
    }
    homeRadius = dist;
    return dist;
  }

  function resize(width, height) {
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    const d = computeFraming();
    if (Math.abs(rig.radius - rig.homeRadius) < 0.02 || rig.radius === 8.8) rig.radius = d;
    rig.homeRadius = d;
  }

  /* ================================================================ */
  /* State + star sparkle burst                                        */
  /* ================================================================ */
  const state = {
    active: false,
    litTarget: 0,     // 0 = unlit, 1 = lit
    lit: 0,           // smoothed 0..1
    enterT: 1,        // 0..1 reveal progress (set by main on transition)
    enterDur: 3.2,
    time: 0,
    boost: 0,
  };
  const burstSprites = [];
  const burstRng = makeRng(303);

  function burstStar() {
    const origin = tree.starGroup.getWorldPosition(new THREE.Vector3());
    origin.z += 0.22;
    for (let i = 0; i < 28; i++) {
      const m = new THREE.SpriteMaterial({ map: glowTex, color: i % 3 === 0 ? 0xfff3d6 : 0xffc470, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
      const sp = new THREE.Sprite(m);
      sp.position.copy(origin);
      const size = 0.09 + burstRng() * 0.16;
      sp.scale.set(size, size, 1);
      const a = burstRng() * Math.PI * 2;
      const el = (burstRng() - 0.3) * 1.5;
      const sp2 = 0.8 + burstRng() * 1.8;
      scene.add(sp);
      burstSprites.push({ sp, vx: Math.cos(a) * Math.cos(el) * sp2, vy: Math.sin(el) * sp2 + 0.45, vz: Math.sin(a) * Math.cos(el) * sp2 * 0.6 + 0.25, life: 1.5 + burstRng() * 0.8, age: 0, size });
    }
  }

  /* ================================================================ */
  /* Update                                                            */
  /* ================================================================ */
  function update(time, dt, { projScale } = {}) {
    state.time = time;
    const k = 1 - Math.exp(-dt * 0.8);
    state.lit += (state.litTarget - state.lit) * k;
    if (Math.abs(state.litTarget - state.lit) < 0.001) state.lit = state.litTarget;
    const lit = state.lit;
    state.boost = Math.max(0, state.boost - dt * 1.2);

    // tree progress: cascade then star
    tree.setProgress(lit * 1.5);
    tree.update(time, dt, projScale);

    // fire flicker
    const flick = 0.82 + 0.12 * Math.sin(time * 8.3) + 0.07 * Math.sin(time * 17.7 + 1.2) + 0.05 * Math.sin(time * 27.1 + 0.4);
    const flick2 = 0.88 + 0.1 * Math.sin(time * 6.7 + 2) + 0.06 * Math.sin(time * 15.1);
    if (fire.lightA) fire.lightA.intensity = 12 * flick;
    if (fire.lightB) fire.lightB.intensity = 5 * flick2;
    if (fire.pool) fire.pool.material.opacity = 0.16 * flick;
    if (fire.glow) fire.glow.material.opacity = 0.31 + 0.08 * flick;
    if (fire.shaderMat) fire.shaderMat.uniforms.uTime.value = time;
    for (const f of fire.flames) {
      const fl = 0.78 + 0.24 * Math.sin(time * f.spd + f.ph) + 0.08 * Math.sin(time * f.spd * 2.3 + f.ph * 1.7);
      f.sp.scale.set(f.sx * (0.88 + 0.14 * Math.sin(time * f.spd * 1.3 + f.ph * 2)), f.sy * fl, 1);
      f.sp.position.x = f.baseX + Math.sin(time * f.spd * 0.7 + f.ph) * 0.025;
      f.sp.position.y = f.baseY + (fl - 0.85) * 0.12;
      f.sp.material.opacity = clamp(f.op * (0.82 + 0.2 * flick) * 0.5, 0, 1);
    }
    if (fire.sparks) fire.sparks.update(time, projScale);
    snowWindow.update(time, projScale);
    motes.update(time, projScale, { opacity: 0.0 + smoothstep(0.15, 0.9, lit) * 0.55 });

    // candle + fairy twinkle
    if (scene.userData.candleGlows) {
      scene.userData.candleGlows.forEach((s, i) => {
        const v = 0.82 + 0.18 * Math.sin(time * (7 + i * 1.7) + i * 2.1);
        s.material.opacity = 0.85 * v;
        s.scale.setScalar(0.15 + 0.025 * v);
      });
    }
    for (const f of fairy) {
      const tw = 0.72 + 0.28 * Math.sin(time * f.speed + f.phase);
      f.sp.material.opacity = f.baseO * tw;
      f.sp.scale.setScalar(f.base * (0.9 + 0.12 * tw));
    }

    // room lighting follows lit state
    const warm = smoothstep(0.1, 1.05, lit);
    treePoolMat.opacity = 0.18 * warm;
    warmFill.intensity = 1.4 + 5.6 * warm;
    warmFill2.intensity = 0.4 + 2.9 * warm;
    frontGlow.intensity = 0.9 + 4.0 * warm;
    wallWash.intensity = 5.6 * warm;
    scene.environmentIntensity = lerp(0.55, 0.78, warm);
    hemi.intensity = lerp(1.05, 1.08, warm);
    state.exposure = lerp(1.03, 1.1, warm) + state.boost * 0.03;

    // burst sprites
    for (let i = burstSprites.length - 1; i >= 0; i--) {
      const p = burstSprites[i];
      p.age += dt;
      const t = p.age / p.life;
      if (t >= 1) {
        scene.remove(p.sp); p.sp.material.dispose(); burstSprites.splice(i, 1);
        continue;
      }
      p.vy -= dt * 0.9;
      p.sp.position.x += p.vx * dt;
      p.sp.position.y += p.vy * dt;
      p.sp.position.z += p.vz * dt;
      // drag
      p.vx *= 1 - dt * 1.2; p.vy *= 1 - dt * 0.5; p.vz *= 1 - dt * 1.2;
      const tw = 0.7 + 0.3 * Math.sin(p.age * 18 + i);
      p.sp.material.opacity = (1 - t) * (1 - t) * tw;
      p.sp.scale.setScalar(p.size * (0.7 + 0.7 * Math.sin(Math.min(1, t * 2) * Math.PI * 0.5)));
    }

    // camera
    rig.time += dt;
    if (!rig.dragging) {
      // gentle return to centre over time? keep user's chosen angle, just add a slow breathing sway
    }
    const motion = state.reduced ? 0.2 : 1;
    const swayYaw = Math.sin(time * 0.11) * 0.032 * motion;
    const swayPitch = Math.sin(time * 0.17 + 1.0) * 0.012 * motion;
    rig.yaw += (rig.targetYaw - rig.yaw) * (1 - Math.exp(-dt * 4.5));
    rig.pitch += (rig.targetPitch - rig.pitch) * (1 - Math.exp(-dt * 4.5));

    const enterE = easeOut(clamp(state.enterT, 0, 1));
    const radius = rig.homeRadius * lerp(0.66, 1.0, enterE) + rig.radiusOffset;
    const entryYaw = lerp(-0.16, 0, enterE);
    const yaw = rig.yaw + swayYaw + entryYaw;
    const pitch = clamp(rig.pitch + swayPitch + lerp(0.05, 0, enterE), -0.12, 0.2);
    camera.position.set(
      PIVOT.x + Math.sin(yaw) * Math.cos(pitch) * radius,
      PIVOT.y + Math.sin(pitch) * radius,
      PIVOT.z + Math.cos(yaw) * Math.cos(pitch) * radius,
    );
    const lookOffset = lookOffsetX * (rig.wide ? lerp(0.2, 1, enterE) : 0);
    camera.lookAt(PIVOT.x + lookOffset, PIVOT.y - 0.06 + lerp(0.1, 0, enterE), PIVOT.z);
  }

  /* ---------------- pointer drag (wired by main) ---------------- */
  function onPointerDown(x, y) {
    if (!state.active) return;
    rig.dragging = true; rig.lastX = x; rig.lastY = y;
  }
  function onPointerMove(x, y) {
    if (!rig.dragging) return;
    const dx = x - rig.lastX, dy = y - rig.lastY;
    rig.lastX = x; rig.lastY = y;
    rig.targetYaw = clamp(rig.targetYaw - dx * 0.0032, -0.6, 0.6);
    rig.targetPitch = clamp(rig.targetPitch + dy * 0.0014, -0.06, 0.14);
  }
  function onPointerUp() { rig.dragging = false; }

  function setLit(on) {
    state.litTarget = on ? 1 : 0;
    if (on) state.boost = Math.max(state.boost, 0.35);
  }
  function setActive(on) {
    state.active = on;
    if (on) { rig.radius = homeRadius; }
  }
  function startEnter() {
    state.enterT = 0;
    rig.targetYaw = 0; rig.yaw = 0; rig.targetPitch = 0.03; rig.pitch = 0.03;
  }
  function hitStar(ndc, raycaster) {
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObject(tree.starHit, false);
    return hits.length > 0;
  }
  function boostStar() {
    tree.boostStar();
    state.boost = 1;
    burstStar();
  }

  function stepEnter(dt) {
    if (state.enterT < 1) state.enterT = Math.min(1, state.enterT + dt / state.enterDur);
  }

  return {
    scene, camera, tree, state, rig, update, resize, setLit, setActive, startEnter, stepEnter, hitStar, boostStar,
    onPointerDown, onPointerMove, onPointerUp,
    get lookOffsetX() { return lookOffsetX; },
    bloom: { strength: 0.3, radius: 0.55, threshold: 0.86 },
  };
}
