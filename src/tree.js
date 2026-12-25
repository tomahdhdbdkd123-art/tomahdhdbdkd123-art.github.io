import * as THREE from 'three';
import {
  makeRng, clamp, lerp, smoothstep, easeInOut,
  makeNeedleTexture, makeGlowTexture, makeStarFlareTexture, makeBarkTexture,
} from './textures.js';

const Y_AXIS = new THREE.Vector3(0, 1, 0);
const UP = new THREE.Vector3(0, 1, 0);

const NEEDLE_PALETTE = [
  ['#1a452b', 0.26],
  ['#1f4e30', 0.25],
  ['#255535', 0.18],
  ['#2c5e38', 0.10],
  ['#1a4639', 0.11],
  ['#356740', 0.05],
  ['#407148', 0.02],
  ['#133725', 0.03],
];
const ORNAMENT_COLORS = {
  glossy: ['#a31426', '#c11a2c', '#d8a84a', '#0f5a3f', '#1b2e63', '#b24a5a', '#ead7b0', '#8e1420', '#c63a3f', '#194b6b', '#7d1a2a', '#d9b25f'],
  metallic: ['#d9a441', '#f0d08a', '#c3c7cc', '#c77b4a', '#a8762a', '#e3c98f', '#b8893a', '#dfc07a'],
  matte: ['#8a1825', '#1e3b2a', '#e6d8bd', '#1b2a4a', '#a35c4a', '#5c1b22', '#2c4a36', '#c7a26a'],
};
const BULB_COLORS = [
  ['#ffb15a', 0.48],
  ['#ffc977', 0.37],
  ['#fff0d2', 0.15],
];

function pickWeighted(rng, list) {
  let r = rng();
  for (const [val, w] of list) { if (r < w) return val; r -= w; }
  return list[0][0];
}

export function createTree({
  height = 3.42,
  baseRadius = 1.28,
  seed = 7,
  needleDensity = 1.0,
  showSkirt = true,
} = {}) {
  const rng = makeRng(seed);
  const group = new THREE.Group();
  group.name = 'tree';

  const yMin = 0.34;
  const yTop = height - 0.05;
  const radiusAt = (y) => {
    const t = clamp((y - yMin) / (yTop - yMin), 0, 1);
    const taper = Math.pow(1 - t, 0.93);
    const flare = 1 - 0.17 * Math.exp(-t * 15);
    const wobble = 1 + 0.03 * Math.sin(t * 21 + 1.2) + 0.018 * Math.sin(t * 43 + 0.4);
    return Math.max(0.03, baseRadius * taper * flare * wobble);
  };

  /* ---------------- textures ---------------- */
  const needleTexA = makeNeedleTexture(512, 3, { density: 1.05, frost: 0 });
  const needleTexB = makeNeedleTexture(512, 9, { density: 0.9, frost: 0.14 });
  const glowTex = makeGlowTexture(128);
  const flareTex = makeStarFlareTexture(512);

  /* ---------------- inner dark core ---------------- */
  {
    const pts = [];
    const startY = 0.16;
    for (let i = 0; i <= 18; i++) {
      const y = lerp(startY, yTop + 0.06, i / 18);
      const r = radiusAt(Math.max(y, yMin)) * 0.62 * (i === 0 ? 0.7 : 1);
      pts.push(new THREE.Vector2(Math.max(0.015, r), y));
    }
    pts.push(new THREE.Vector2(0.012, height - 0.02));
    const coreGeo = new THREE.LatheGeometry(pts, 28);
    const coreMat = new THREE.MeshStandardMaterial({ color: 0x0b1f15, roughness: 0.96, metalness: 0 });
    const core = new THREE.Mesh(coreGeo, coreMat);
    core.castShadow = false; core.receiveShadow = false;
    group.add(core);
  }

  /* ---------------- trunk ---------------- */
  {
    const bark = makeBarkTexture({ seed: 23, repeat: [2, 1] });
    const trunkMat = new THREE.MeshStandardMaterial({ map: bark, color: 0x8a6a4c, roughness: 0.95 });
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.095, 0.75, 14, 4), trunkMat);
    trunk.position.y = 0.375;
    group.add(trunk);
  }

  /* ---------------- needle cards ---------------- */
  const cardsA = [];
  const cardsB = [];
  const tmpMatrix = new THREE.Matrix4();
  const tmpQuat = new THREE.Quaternion();
  const tmpQuat2 = new THREE.Quaternion();
  const tmpScale = new THREE.Vector3();
  const tmpCenter = new THREE.Vector3();
  const tmpDir = new THREE.Vector3();
  const tmpColor = new THREE.Color();

  const palColors = NEEDLE_PALETTE.map(([c, w]) => [new THREE.Color(c), w]);

  function addCard(bucket, p, dir, size, roll, shade = 1, width = 0.8) {
    // fan base sits at p; card centre is half a card along dir
    tmpCenter.copy(p).addScaledVector(dir, size * 0.45);
    tmpQuat.setFromUnitVectors(Y_AXIS, dir);
    tmpQuat2.setFromAxisAngle(Y_AXIS, roll);
    tmpQuat.multiply(tmpQuat2);
    tmpScale.set(size * width, size, 1);
    tmpMatrix.compose(tmpCenter, tmpQuat, tmpScale);
    const col = tmpColor.copy(pickWeighted(rng, palColors)).multiplyScalar(shade);
    bucket.push({ matrix: tmpMatrix.clone(), color: col.clone() });
  }

  function addSpray(basePoint, tangent, outDir, size, count, spread = 0.45) {
    for (let i = 0; i < count; i++) {
      const dir = tmpDir.copy(tangent).multiplyScalar(lerp(0.85, 0.45, i / Math.max(1, count - 1)))
        .addScaledVector(outDir, 0.2 + 0.3 * i / count)
        .addScaledVector(UP, 0.18 + rng() * 0.25)
        .add(new THREE.Vector3((rng() - 0.5) * spread, (rng() - 0.5) * spread * 0.8, (rng() - 0.5) * spread));
      dir.normalize();
      const s = size * (0.86 + rng() * 0.3);
      const shade = 0.82 + rng() * 0.36;
      const roll = (rng() * 2 - 1) * 1.35;
      const bucket = rng() < 0.07 ? cardsB : cardsA;
      const p = basePoint.clone().add(new THREE.Vector3((rng() - 0.5) * 0.025, (rng() - 0.5) * 0.025, (rng() - 0.5) * 0.025));
      addCard(bucket, p, dir, s, roll, shade, 0.74 + rng() * 0.26);
    }
  }

  const layers = 30;
  for (let li = 0; li < layers; li++) {
    const frac = li / (layers - 1);
    const y = lerp(yMin, yTop - 0.02, Math.pow(frac, 0.97));
    const nB = Math.max(4, Math.min(14, Math.round(lerp(12.8, 5.0, frac) + (rng() - 0.5) * 1.4)));
    const a0 = li * 2.39996 + rng() * 0.6;
    const baseR = radiusAt(y);
    for (let bi = 0; bi < nB; bi++) {
      const ang = a0 + (bi / nB) * Math.PI * 2 + (rng() - 0.5) * (Math.PI * 2 / nB) * 0.62;
      const out = new THREE.Vector3(Math.cos(ang), 0, Math.sin(ang));
      const side = new THREE.Vector3(-Math.sin(ang), 0, Math.cos(ang));
      const len = baseR * (0.86 + rng() * 0.24) * (frac < 0.12 ? 1.04 : 1);
      const droop = len * lerp(0.25, 0.1, frac) * (0.72 + rng() * 0.5);
      const p0 = out.clone().multiplyScalar(0.035).setY(y);
      const p1 = p0.clone().addScaledVector(out, len * 0.33).addScaledVector(UP, len * 0.055 + (rng() - 0.5) * 0.02);
      const p2 = p0.clone().addScaledVector(out, len * 0.72).addScaledVector(UP, -droop * 0.62).addScaledVector(side, (rng() - 0.5) * len * 0.06);
      const p3 = p0.clone().addScaledVector(out, len * 1.0).addScaledVector(UP, -droop).addScaledVector(side, (rng() - 0.5) * len * 0.09);
      const curve = new THREE.CubicBezierCurve3(p0, p1, p2, p3);
      const nMain = Math.max(5, Math.round(len * 13.5 * needleDensity));
      const cardSize = lerp(0.31, 0.195, frac);

      for (let j = 0; j < nMain; j++) {
        const u = 0.07 + Math.pow(j / (nMain - 1), 0.94) * 0.93;
        const p = curve.getPoint(u);
        const T = curve.getTangent(u).normalize();
        // primary card roughly along the twig
        const d1 = tmpDir.copy(T).multiplyScalar(0.72).addScaledVector(out, 0.28)
          .addScaledVector(UP, 0.2 + rng() * 0.22)
          .add(new THREE.Vector3((rng() - 0.5) * 0.7, (rng() - 0.5) * 0.55, (rng() - 0.5) * 0.7)).normalize();
        const s1 = cardSize * (0.82 + rng() * 0.34) * (0.88 + u * 0.18);
        const shade = (0.72 + 0.42 * u) * (0.85 + rng() * 0.3);
        addCard(rng() < 0.07 ? cardsB : cardsA, p, d1, s1, (rng() * 2 - 1) * 1.25, shade, 0.78 + rng() * 0.24);
        // secondary card, plastered crosswise, to add volume
        if (rng() < 0.95) {
          const d2 = new THREE.Vector3()
            .addScaledVector(out, 0.35 + rng() * 0.5)
            .addScaledVector(UP, 0.2 + rng() * 0.45)
            .addScaledVector(T, 0.2 + rng() * 0.3)
            .add(new THREE.Vector3((rng() - 0.5) * 0.9, (rng() - 0.5) * 0.5, (rng() - 0.5) * 0.9)).normalize();
          const s2 = cardSize * (0.62 + rng() * 0.3);
          addCard(rng() < 0.08 ? cardsB : cardsA, p, d2, s2, (rng() * 2 - 1) * 1.3, shade * (0.8 + rng() * 0.25), 0.8 + rng() * 0.25);
        }
      }
      // tip tuft
      const tipP = curve.getPoint(1);
      const tipT = curve.getTangent(1).normalize();
      for (let k = 0; k < 4; k++) {
        const d = tmpDir.copy(tipT).multiplyScalar(0.6).addScaledVector(UP, 0.35 + rng() * 0.2).addScaledVector(out, 0.15)
          .add(new THREE.Vector3((rng() - 0.5) * 0.7, (rng() - 0.5) * 0.5, (rng() - 0.5) * 0.7)).normalize();
        addCard(rng() < 0.12 ? cardsB : cardsA, tipP, d, cardSize * (0.72 + rng() * 0.22), (rng() * 2 - 1) * 1.4, 1.02 + rng() * 0.22, 0.8);
      }

      // side twigs
      if (len > 0.42) {
        const twigUs = frac < 0.5 ? [0.22, 0.42, 0.62, 0.82] : [0.3, 0.55, 0.78];
        let sgn = rng() > 0.5 ? 1 : -1;
        for (const u of twigUs) {
          sgn = -sgn;
          const twLen = len * (0.2 + rng() * 0.16) * (1 - u * 0.35);
          if (twLen < 0.08) continue;
          const bp = curve.getPoint(u);
          const sd = side.clone().multiplyScalar(sgn * (0.72 + rng() * 0.3)).add(out.clone().multiplyScalar(0.55));
          const q0 = bp.clone();
          const q1 = bp.clone().addScaledVector(sd, twLen * 0.42).addScaledVector(UP, twLen * 0.08);
          const q2 = bp.clone().addScaledVector(sd, twLen * 0.78).addScaledVector(UP, -twLen * 0.16);
          const q3 = bp.clone().addScaledVector(sd, twLen * 1.0).addScaledVector(UP, -twLen * 0.06);
          const tc = new THREE.CubicBezierCurve3(q0, q1, q2, q3);
          const nT = Math.max(3, Math.round(twLen * 15 * needleDensity));
          for (let j = 0; j < nT; j++) {
            const uu = 0.12 + (j / Math.max(1, nT - 1)) * 0.88;
            const tp = tc.getPoint(uu);
            const tt = tc.getTangent(uu).normalize();
            const d = tmpDir.copy(tt).multiplyScalar(0.6).addScaledVector(UP, 0.22 + rng() * 0.3).addScaledVector(sd, 0.25)
              .add(new THREE.Vector3((rng() - 0.5) * 0.65, (rng() - 0.5) * 0.45, (rng() - 0.5) * 0.65)).normalize();
            addCard(rng() < 0.07 ? cardsB : cardsA, tp, d, cardSize * (0.72 + rng() * 0.28), (rng() * 2 - 1) * 1.3, (0.74 + 0.3 * uu) * (0.85 + rng() * 0.3), 0.8);
          }
        }
      }
    }
  }

  // top spire sprigs to hide anything under the star
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2 + rng();
    const p = new THREE.Vector3(Math.cos(a) * 0.02, height - 0.2 + rng() * 0.12, Math.sin(a) * 0.02);
    const d = new THREE.Vector3(Math.cos(a) * 0.28, 1, Math.sin(a) * 0.28).normalize();
    addCard(k % 4 === 0 ? cardsB : cardsA, p, d, 0.19 + rng() * 0.05, rng() * 6.28, 1.0 + rng() * 0.15, 0.8);
  }

  function buildInstanced(cards, tex, name) {
    const geo = new THREE.PlaneGeometry(1, 1);
    const mat = new THREE.MeshStandardMaterial({
      map: tex, alphaTest: 0.3, side: THREE.DoubleSide,
      roughness: 0.86, metalness: 0.0, envMapIntensity: 0.35,
      color: 0xffffff,
    });
    // alpha-to-coverage gives soft needle edges under MSAA; harmless if unsupported
    mat.alphaToCoverage = true;
    const mesh = new THREE.InstancedMesh(geo, mat, cards.length);
    mesh.name = name;
    for (let i = 0; i < cards.length; i++) {
      mesh.setMatrixAt(i, cards[i].matrix);
      mesh.setColorAt(i, cards[i].color);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.frustumCulled = false;
    return mesh;
  }
  group.add(buildInstanced(cardsA, needleTexA, 'needles-a'));
  group.add(buildInstanced(cardsB, needleTexB, 'needles-b'));

  /* ---------------- ornaments ---------------- */
  const finishMat = {
    glossy: new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.07, metalness: 0.35, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 2.1 }),
    metallic: new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.18, metalness: 1.0, envMapIntensity: 1.9 }),
    matte: new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.78, metalness: 0.0, sheen: 0.9, sheenRoughness: 0.5, sheenColor: new THREE.Color(0xffffff), envMapIntensity: 0.55 }),
  };
  const sphereGeo = new THREE.SphereGeometry(1, 26, 18);
  const capGeo = new THREE.CylinderGeometry(0.42, 0.5, 0.62, 10);
  const loopGeo = new THREE.TorusGeometry(0.34, 0.085, 6, 14);
  const threadGeo = new THREE.CylinderGeometry(0.045, 0.045, 1, 4);
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xd6a64c, roughness: 0.3, metalness: 1.0, envMapIntensity: 1.5 });
  const threadMat = new THREE.MeshStandardMaterial({ color: 0x2a231b, roughness: 0.9 });

  const specs = [];
  const usedAngles = [];
  function surfacePos(y, rFactor, preferFront = false) {
    const rad = radiusAt(y);
    let best = null;
    for (let tries = 0; tries < (preferFront ? 8 : 1); tries++) {
      const ang = preferFront ? (rng() * 1.5 - 0.75) + Math.PI / 2 : rng() * Math.PI * 2;
      const r = rad * rFactor;
      const pos = new THREE.Vector3(Math.cos(ang) * r, y, Math.sin(ang) * r);
      if (!preferFront) return pos;
      if (!best || pos.z > best.z) best = pos;
    }
    return best;
  }
  // hero baubles near the front, lower-mid tree
  const heroSpecs = [
    { y: 1.12, r: 0.118, finish: 'glossy', color: '#b01426', rf: 0.88 },
    { y: 1.72, r: 0.105, finish: 'metallic', color: '#e8c06a', rf: 0.88 },
    { y: 2.34, r: 0.1, finish: 'glossy', color: '#d8a84a', rf: 0.86 },
    { y: 0.82, r: 0.095, finish: 'glossy', color: '#0f5a3f', rf: 0.88 },
    { y: 1.42, r: 0.09, finish: 'glossy', color: '#1b2e63', rf: 0.88 },
    { y: 2.0, r: 0.09, finish: 'glossy', color: '#b01426', rf: 0.86 },
  ];
  for (const h of heroSpecs) {
    const pos = surfacePos(h.y, h.rf, true);
    pos.y -= 0.05;
    specs.push({ pos, r: h.r, finish: h.finish, color: new THREE.Color(h.color), hero: true });
  }
  const countByFinish = { glossy: 24, metallic: 15, matte: 17 };
  for (const [finish, count] of Object.entries(countByFinish)) {
    const colors = ORNAMENT_COLORS[finish];
    for (let i = 0; i < count; i++) {
      const y = 0.62 + Math.pow(rng(), 0.82) * (height - 0.95);
      const r = (rng() < 0.26 ? 0.056 + rng() * 0.028 : 0.072 + rng() * 0.036);
      const rf = 0.8 + rng() * 0.12;
      const pos = surfacePos(y, rf);
      pos.y -= r * 0.8;
      specs.push({ pos, r, finish, color: new THREE.Color(colors[Math.floor(rng() * colors.length)]) });
    }
  }
  // build instanced sets
  const byFinish = { glossy: [], metallic: [], matte: [] };
  for (const s of specs) byFinish[s.finish].push(s);
  const ornamentMeshes = [];
  for (const [finish, list] of Object.entries(byFinish)) {
    const mesh = new THREE.InstancedMesh(sphereGeo, finishMat[finish], list.length);
    mesh.frustumCulled = false;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const sc = new THREE.Vector3();
    list.forEach((s, i) => {
      q.setFromEuler(new THREE.Euler((rng() - 0.5) * 0.25, rng() * 6.28, (rng() - 0.5) * 0.25));
      sc.set(s.r, s.r * 1.04, s.r);
      m.compose(s.pos, q, sc);
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, s.color);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor.needsUpdate = true;
    group.add(mesh);
    ornamentMeshes.push(mesh);
  }
  // caps + loops + hanging threads
  {
    const N = specs.length;
    const caps = new THREE.InstancedMesh(capGeo, goldMat, N);
    const loops = new THREE.InstancedMesh(loopGeo, goldMat, N);
    const threads = new THREE.InstancedMesh(threadGeo, threadMat, N);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), p = new THREE.Vector3();
    const e = new THREE.Euler();
    specs.forEach((s, i) => {
      const capR = s.r * 0.3;
      p.set(s.pos.x, s.pos.y + s.r * 1.05, s.pos.z);
      e.set((rng() - 0.5) * 0.18, rng() * 6.28, (rng() - 0.5) * 0.18); q.setFromEuler(e);
      sc.set(capR, s.r * 0.3, capR); m.compose(p, q, sc); caps.setMatrixAt(i, m);

      p.set(s.pos.x, s.pos.y + s.r * 1.08 + capR * 0.62, s.pos.z);
      e.set(0, rng() * 6.28, 0); q.setFromEuler(e);
      sc.set(capR, capR, capR); m.compose(p, q, sc); loops.setMatrixAt(i, m);

      const th = 0.1 + s.r * 0.5;
      p.set(s.pos.x, s.pos.y + s.r * 1.08 + capR * 0.72 + th * 0.5 - 0.02, s.pos.z);
      q.identity(); sc.set(1, th, 1); m.compose(p, q, sc); threads.setMatrixAt(i, m);
    });
    caps.instanceMatrix.needsUpdate = true;
    loops.instanceMatrix.needsUpdate = true;
    threads.instanceMatrix.needsUpdate = true;
    caps.frustumCulled = loops.frustumCulled = threads.frustumCulled = false;
    group.add(caps, loops, threads);
  }

  /* ---------------- fairy lights ---------------- */
  const BULB_COUNT = 164;
  const bulbPos = new Float32Array(BULB_COUNT * 3);
  const bulbCol = new Float32Array(BULB_COUNT * 3);
  const bulbSize = new Float32Array(BULB_COUNT);
  const bulbPhase = new Float32Array(BULB_COUNT);
  const bulbSpeed = new Float32Array(BULB_COUNT);
  const bulbDelay = new Float32Array(BULB_COUNT);
  for (let i = 0; i < BULB_COUNT; i++) {
    const y = 0.42 + Math.pow(rng(), 0.92) * (height - 0.74);
    const ang = rng() * Math.PI * 2;
    const rf = 0.72 + rng() * 0.25;
    const r = radiusAt(y) * rf;
    bulbPos[i * 3] = Math.cos(ang) * r;
    bulbPos[i * 3 + 1] = y + (rng() - 0.5) * 0.05;
    bulbPos[i * 3 + 2] = Math.sin(ang) * r;
    const c = new THREE.Color(pickWeighted(rng, BULB_COLORS));
    bulbCol[i * 3] = c.r; bulbCol[i * 3 + 1] = c.g; bulbCol[i * 3 + 2] = c.b;
    bulbSize[i] = (0.072 + rng() * 0.058) * (rng() < 0.1 ? 1.35 : 1.0);
    bulbPhase[i] = rng() * 6.2831;
    bulbSpeed[i] = 0.8 + rng() * 1.7;
    bulbDelay[i] = clamp((y / height) * 0.9 + rng() * 0.28 - 0.02, 0, 1.25);
  }
  const bulbGeo = new THREE.BufferGeometry();
  bulbGeo.setAttribute('position', new THREE.BufferAttribute(bulbPos, 3));
  bulbGeo.setAttribute('aColor', new THREE.BufferAttribute(bulbCol, 3));
  bulbGeo.setAttribute('aSize', new THREE.BufferAttribute(bulbSize, 1));
  bulbGeo.setAttribute('aPhase', new THREE.BufferAttribute(bulbPhase, 1));
  bulbGeo.setAttribute('aSpeed', new THREE.BufferAttribute(bulbSpeed, 1));
  bulbGeo.setAttribute('aDelay', new THREE.BufferAttribute(bulbDelay, 1));

  const bulbMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uLit: { value: 0 },
      uProjScale: { value: 1000 },
      uBoost: { value: 0 },
      uMap: { value: glowTex },
    },
    vertexShader: /* glsl */`
      uniform float uTime, uLit, uProjScale, uBoost;
      attribute vec3 aColor;
      attribute float aSize, aPhase, aSpeed, aDelay;
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        float on = smoothstep(aDelay, aDelay + 0.26, uLit);
        float tw = 0.8 + 0.2 * sin(uTime * aSpeed + aPhase);
        float tw2 = 0.9 + 0.1 * sin(uTime * aSpeed * 2.7 + aPhase * 3.0);
        float blink = mix(1.0, tw * tw2, on);
        vColor = aColor * (0.82 + 0.28 * on + 0.2 * uBoost);
        vAlpha = on * blink * (0.6 + 0.12 * uBoost);
        float sz = aSize * (0.78 + 0.22 * tw) * (1.0 + 0.16 * uBoost);
        gl_PointSize = clamp(sz * uProjScale / max(-mv.z, 0.05), 0.0, 180.0);
      }
    `,
    fragmentShader: /* glsl */`
      uniform sampler2D uMap;
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        vec4 t = texture2D(uMap, gl_PointCoord);
        float a = t.a * vAlpha;
        if (a < 0.004) discard;
        gl_FragColor = vec4(vColor * t.rgb, a);
      }
    `,
  });
  const bulbPoints = new THREE.Points(bulbGeo, bulbMat);
  bulbPoints.frustumCulled = false;
  bulbPoints.renderOrder = 20;
  group.add(bulbPoints);

  /* ---------------- star topper ---------------- */
  const starGroup = new THREE.Group();
  starGroup.position.set(0, height + 0.1, 0);
  group.add(starGroup);
  {
    const shape = new THREE.Shape();
    const points = 5, outer = 0.21, inner = 0.088;
    for (let i = 0; i < points * 2; i++) {
      const rr = i % 2 === 0 ? outer : inner;
      const a = (i / (points * 2)) * Math.PI * 2 - Math.PI / 2;
      const px = Math.cos(a) * rr, py = Math.sin(a) * rr;
      if (i === 0) shape.moveTo(px, py); else shape.lineTo(px, py);
    }
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.055, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.028, bevelSegments: 3, curveSegments: 2 });
    geo.translate(0, 0, -0.0275);
    geo.computeVertexNormals();
    const starMat = new THREE.MeshStandardMaterial({
      color: 0xd9a84e, metalness: 1.0, roughness: 0.22, envMapIntensity: 1.6,
      emissive: 0xffb347, emissiveIntensity: 0.04,
    });
    const starMesh = new THREE.Mesh(geo, starMat);
    starMesh.rotation.y = -0.22;
    starMesh.rotation.x = 0.04;
    starGroup.add(starMesh);

    // small socket under the star
    const socket = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.055, 0.1, 10), goldMat);
    socket.position.y = -0.2;
    starGroup.add(socket);
  }
  const flareMat = new THREE.SpriteMaterial({
    map: flareTex, color: 0xffdca4, transparent: true, opacity: 0,
    blending: THREE.AdditiveBlending, depthWrite: false, depthTest: true, toneMapped: false,
  });
  const flare = new THREE.Sprite(flareMat);
  flare.position.copy(starGroup.position);
  flare.position.z += 0.05;
  flare.scale.setScalar(1.5);
  flare.renderOrder = 25;
  group.add(flare);

  const haloMat = new THREE.SpriteMaterial({
    map: glowTex, color: 0xffc275, transparent: true, opacity: 0,
    blending: THREE.AdditiveBlending, depthWrite: false, depthTest: true, toneMapped: false,
  });
  const starHalo = new THREE.Sprite(haloMat);
  starHalo.position.copy(starGroup.position);
  starHalo.position.z += 0.06;
  starHalo.scale.setScalar(1.7);
  starHalo.renderOrder = 24;
  group.add(starHalo);

  const starHit = new THREE.Mesh(new THREE.SphereGeometry(0.38, 8, 6), new THREE.MeshBasicMaterial({ visible: false }));
  starHit.position.copy(starGroup.position);
  group.add(starHit);

  /* ---------------- lights inside tree ---------------- */
  const warmLights = [];
  const lightDefs = [
    [-0.55, 1.05, 0.5, 3.4],
    [0.55, 1.7, 0.4, 3.8],
    [0.1, 2.5, 0.25, 3.2],
    [-0.32, 2.1, -0.25, 2.5],
  ];
  for (const [x, y, z, base] of lightDefs) {
    const l = new THREE.PointLight(0xffb060, 0, 8, 1.8);
    l.position.set(x, y, z);
    l.userData.base = base;
    group.add(l);
    warmLights.push(l);
  }
  const starLight = new THREE.PointLight(0xffd7a0, 0, 8, 1.8);
  starLight.position.set(0, height + 0.2, 0.35);
  starLight.userData.base = 2.8;
  group.add(starLight);

  /* ---------------- velvet tree skirt ---------------- */
  let skirt = null;
  if (showSkirt) {
    const radialSeg = 96, rings = 16;
    const rIn = 0.36, rOut = 1.3;
    const positions = [], uvs = [], indices = [];
    for (let ri = 0; ri <= rings; ri++) {
      const t = ri / rings;
      for (let ai = 0; ai <= radialSeg; ai++) {
        const a = (ai / radialSeg) * Math.PI * 2;
        const edge = 1 + 0.025 * Math.sin(a * 9 + 0.6);
        const r = lerp(rIn, rOut * edge, t);
        const fold = Math.sin(a * 15 + t * 2.2 + 0.4) * 0.03 * Math.pow(t, 1.25) + Math.sin(a * 31 + 1.0) * 0.008 * t;
        const y = 0.012 + t * 0.085 + fold;
        positions.push(Math.cos(a) * r, y, Math.sin(a) * r);
        uvs.push(ai / radialSeg, t);
      }
    }
    for (let ri = 0; ri < rings; ri++) {
      for (let ai = 0; ai < radialSeg; ai++) {
        const a = ri * (radialSeg + 1) + ai;
        const b = a + radialSeg + 1;
        indices.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
    const skirtGeo = new THREE.BufferGeometry();
    skirtGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    skirtGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    skirtGeo.setIndex(indices);
    skirtGeo.computeVertexNormals();
    const skirtMat = new THREE.MeshPhysicalMaterial({
      color: 0x5e1019, roughness: 0.93, metalness: 0,
      sheen: 1.0, sheenRoughness: 0.55, sheenColor: new THREE.Color(0xff9c9c),
      side: THREE.DoubleSide, envMapIntensity: 0.35,
    });
    skirt = new THREE.Mesh(skirtGeo, skirtMat);
    group.add(skirt);

    // fluffy cream trim
    const furMat = new THREE.MeshStandardMaterial({ color: 0xece4d6, roughness: 1.0, metalness: 0 });
    const fur = new THREE.Mesh(new THREE.TorusGeometry(1.305, 0.05, 10, 120), furMat);
    fur.rotation.x = Math.PI / 2;
    fur.position.y = 0.085;
    fur.scale.set(1, 1.02, 1.0);
    group.add(fur);
  }

  /* ---------------- animation state ---------------- */
  const state = {
    target: 0,
    current: 0,
    boost: 0,
    boostDecay: 1,
  };

  function setProgress(p) { state.target = p; }
  function boostStar() { state.boost = 1; }

  function update(time, dt, projScale) {
    // ease current toward target
    const k = 1 - Math.exp(-dt * 3.0);
    state.current += (state.target - state.current) * k;
    if (Math.abs(state.target - state.current) < 0.0005) state.current = state.target;
    state.boost = Math.max(0, state.boost - dt * 1.1);

    const p = state.current;
    bulbMat.uniforms.uTime.value = time;
    bulbMat.uniforms.uLit.value = p;
    bulbMat.uniforms.uBoost.value = state.boost;
    if (projScale) bulbMat.uniforms.uProjScale.value = projScale;

    const starOn = smoothstep(1.12, 1.42, p);
    const starBoost = state.boost * 0.6;
    starGroup.rotation.y = -0.22 + Math.sin(time * 0.35) * 0.12;
    const stMat = starGroup.children[0].material;
    stMat.emissiveIntensity = 0.04 + starOn * (1.15 + Math.sin(time * 2.3) * 0.12) + starBoost * 1.8;
    stMat.color.setHex(0xd9a84e).lerp(new THREE.Color(0xffe6b0), starOn * 0.65);

    const flarePulse = 0.92 + 0.08 * Math.sin(time * 1.7);
    flare.material.opacity = clamp(starOn * 0.58 * flarePulse + state.boost * 0.38, 0, 1);
    flare.scale.setScalar(1.0 * (0.88 + starOn * 0.2) * (1 + state.boost * 0.4));
    flare.material.rotation = Math.sin(time * 0.14) * 0.14;
    haloMat.opacity = clamp(starOn * 0.34 + state.boost * 0.25, 0, 1);
    starHalo.scale.setScalar(1.18 + Math.sin(time * 1.3) * 0.05 + state.boost * 0.3);

    const overall = smoothstep(0, 1.15, p);
    for (const l of warmLights) {
      l.intensity = l.userData.base * overall * (0.94 + 0.06 * Math.sin(time * 2.1 + l.position.y));
    }
    starLight.intensity = starLight.userData.base * starOn * (0.9 + 0.1 * Math.sin(time * 2.4)) + state.boost * 6;
  }

  return {
    group, setProgress, update, boostStar, starHit, flare, starGroup,
    radiusAt, state,
    counts: { cards: cardsA.length + cardsB.length, ornaments: specs.length, bulbs: BULB_COUNT },
  };
}
