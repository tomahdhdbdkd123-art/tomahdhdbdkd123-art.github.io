import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import {
  makeRng, clamp, lerp, smoothstep, easeInOut, easeOut,
  makeGlowTexture, makeSoftDiscTexture, makeBokehTexture,
  makeBarkTexture, makeSnowGroundTextures, makeCabinWindowTexture,
  makeStoneTexture, makeEnvMap, makePlankTexture,
} from './textures.js';
import { createFallingParticles, createForegroundBokeh, createSmoke } from './particles.js';

/** Snow terrain height at world (x, z). Kept near zero around the cabin and path. */
function heightAt(x, z) {
  const away = smoothstep(5.0, 8.6, Math.abs(x)) * smoothstep(4.8, 8.2, Math.abs(z + 1.2));
  let h = away * (
    0.42 * Math.sin(x * 0.3 + 0.7) * Math.cos(z * 0.25)
    + 0.24 * Math.sin(x * 0.62 + z * 0.4 + 1.2)
    + 0.1 * Math.sin(x * 1.5 - z * 0.9 + 0.4)
  );
  const g = (x0, z0, a, sx, sz) => a * Math.exp(-(((x - x0) ** 2) / (2 * sx * sx) + ((z - z0) ** 2) / (2 * sz * sz)));
  h += g(-4.9, 1.0, 0.42, 1.2, 1.9) + g(4.9, 0.7, 0.4, 1.2, 1.9) + g(-3.9, 3.0, 0.16, 1.8, 1.3) + g(3.9, 3.2, 0.15, 1.8, 1.3);
  const r = Math.hypot(x, z + 2);
  h += smoothstep(13, 36, r) * (1.4 + 0.7 * Math.sin(x * 0.15 + z * 0.1));
  return h;
}

export function createExteriorScene(renderer) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x050b18);
  scene.fog = new THREE.FogExp2(0x0b1a33, 0.026);
  scene.environment = makeEnvMap(renderer, 'exterior');
  scene.environmentIntensity = 0.55;

  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 160);
  const rng = makeRng(202);
  const glowTex = makeGlowTexture(128);
  const softTex = makeSoftDiscTexture(128, 0.3);
  const bokehTex = makeBokehTexture(128);

  /* ================================================================ */
  /* Sky, moon, stars                                                  */
  /* ================================================================ */
  {
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: {
        cTop: { value: new THREE.Color(0x02050e) },
        cMid: { value: new THREE.Color(0x091733) },
        cHorizon: { value: new THREE.Color(0x1f3760) },
        cBottom: { value: new THREE.Color(0x0a1528) },
      },
      vertexShader: /* glsl */`
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */`
        uniform vec3 cTop, cMid, cHorizon, cBottom;
        varying vec3 vDir;
        void main() {
          float h = normalize(vDir).y;
          vec3 col = mix(cHorizon, cMid, smoothstep(0.0, 0.28, h));
          col = mix(col, cTop, smoothstep(0.22, 0.78, h));
          col = mix(cBottom, col, smoothstep(-0.35, 0.02, h));
          // faint horizon glow
          col += vec3(0.05, 0.055, 0.06) * exp(-abs(h) * 14.0);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const sky = new THREE.Mesh(new THREE.SphereGeometry(110, 32, 20), skyMat);
    scene.add(sky);

    // stars
    const N = 520;
    const pos = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      const u = rng() * Math.PI * 2;
      const v = 0.08 + Math.pow(rng(), 0.8) * 0.9;
      const r = 95;
      const cy = Math.sin(v * Math.PI * 0.5);
      const cxz = Math.cos(v * Math.PI * 0.5);
      pos[i * 3] = Math.cos(u) * cxz * r;
      pos[i * 3 + 1] = cy * r * 0.75 + 4;
      pos[i * 3 + 2] = Math.sin(u) * cxz * r - 20;
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const stars = new THREE.Points(sg, new THREE.PointsMaterial({
      color: 0xd8e4ff, size: 0.7, sizeAttenuation: true, map: glowTex, transparent: true, opacity: 0.85,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false,
    }));
    scene.add(stars);

    // moon
    const moonPos = new THREE.Vector3(4.5, 12.5, -42);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0x8fb2ff, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false }));
    halo.position.copy(moonPos); halo.scale.set(18, 18, 1); scene.add(halo);
    const disc = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xf2f6ff, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false }));
    disc.position.copy(moonPos); disc.scale.set(3.0, 3.0, 1); scene.add(disc);
    // soft clouds near the horizon
    for (let i = 0; i < 7; i++) {
      const cl = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: 0x3b5580, transparent: true, opacity: 0.16 + rng() * 0.08, depthWrite: false, fog: false }));
      cl.position.set(-30 + rng() * 60, 7 + rng() * 9, -60 - rng() * 15);
      cl.scale.set(26 + rng() * 22, 7 + rng() * 4, 1);
      scene.add(cl);
    }
  }

  /* ================================================================ */
  /* Snow terrain                                                      */
  /* ================================================================ */
  {
    const snowTex = makeSnowGroundTextures(41);
    const geo = new THREE.PlaneGeometry(96, 84, 150, 130);
    geo.rotateX(-Math.PI / 2);
    const p = geo.attributes.position;
    const zCenter = -10;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i) + zCenter;
      p.setY(i, heightAt(x, z));
    }
    geo.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({
      map: snowTex.map, bumpMap: snowTex.bump, bumpScale: 0.3,
      color: 0xf2f6ff, roughness: 0.86, metalness: 0.0, envMapIntensity: 0.55,
    });
    const ground = new THREE.Mesh(geo, mat);
    ground.position.z = zCenter;
    scene.add(ground);

    // footprint trail leading to the porch
    const printMat = new THREE.MeshBasicMaterial({ color: 0x5f7698, transparent: true, opacity: 0.32, depthWrite: false, toneMapped: true });
    const printGeo = new THREE.CircleGeometry(0.12, 14);
    printGeo.rotateX(-Math.PI / 2);
    printGeo.scale(0.72, 1, 1.55);
    const trail = [
      [0.75, 7.6], [0.55, 6.85], [0.42, 6.1], [0.28, 5.35], [0.12, 4.6], [-0.02, 3.85], [-0.16, 3.15], [-0.1, 2.62],
    ];
    trail.forEach(([tx, tz], i) => {
      for (const sgn of [-1, 1]) {
        const m = new THREE.Mesh(printGeo, printMat);
        const x = tx + sgn * 0.16, z = tz + (sgn === 1 ? 0.12 : 0);
        m.position.set(x, heightAt(x, z) + 0.012, z);
        m.rotation.y = -0.1 + (sgn * 0.08);
        scene.add(m);
      }
    });
  }

  /* ================================================================ */
  /* Log cabin                                                         */
  /* ================================================================ */
  const cabin = new THREE.Group();
  scene.add(cabin);
  const addBox = (w, h, d, x, y, z, mat, parent = cabin) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z); parent.add(m); return m;
  };

  const woodDark = new THREE.MeshStandardMaterial({ color: 0x26170e, roughness: 0.78, envMapIntensity: 0.3 });
  const woodTrim = new THREE.MeshStandardMaterial({ color: 0x33200f, roughness: 0.72, envMapIntensity: 0.35 });
  const snowMat = new THREE.MeshStandardMaterial({ color: 0xcfdbea, roughness: 0.86, metalness: 0, envMapIntensity: 0.4 });
  const snowMatDim = new THREE.MeshStandardMaterial({ color: 0xb4c4de, roughness: 0.9, metalness: 0, envMapIntensity: 0.32 });

  // --- log wall ---
  const logTex = makeBarkTexture({ w: 512, h: 512, seed: 61, repeat: [2.2, 1.4], base: [58, 36, 21] });
  logTex.rotation = Math.PI / 2; logTex.center.set(0.5, 0.5);
  const logMat = new THREE.MeshStandardMaterial({ map: logTex, roughness: 0.82, metalness: 0, color: 0xcaa882, envMapIntensity: 0.25 });
  const logGeo = new THREE.CylinderGeometry(0.148, 0.148, 1, 14, 1);
  for (let i = 0; i < 11; i++) {
    const y = 0.36 + i * 0.27;
    const len = 7.55 + ((i % 2) ? 0.34 : 0.0) + (rng() - 0.5) * 0.08;
    const log = new THREE.Mesh(logGeo, logMat);
    log.rotation.z = Math.PI / 2;
    log.scale.set(1, len, 1);
    log.position.set((i % 2 ? 0.08 : -0.06), y, 0);
    cabin.add(log);
  }

  // --- gable ---
  {
    const gx = 3.86, gy0 = 3.21, peak = 5.28;
    const shape = new THREE.Shape();
    shape.moveTo(-gx, gy0); shape.lineTo(gx, gy0); shape.lineTo(0, peak); shape.closePath();
    const gGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.24, bevelEnabled: false });
    const gTex = makePlankTexture({ w: 512, h: 512, planks: 14, base: [48, 29, 16], vary: 10, seed: 33, vertical: true, grain: 0.7 });
    const gMat = new THREE.MeshStandardMaterial({ map: gTex, roughness: 0.86, color: 0xc8b39c, envMapIntensity: 0.2 });
    const gable = new THREE.Mesh(gGeo, gMat);
    gable.position.z = -0.12;
    cabin.add(gable);
    addBox(8.0, 0.16, 0.34, 0, gy0, 0.1, woodDark);
    // battens
    for (const bx of [-2.5, -1.25, 1.25, 2.5]) {
      const top = gy0 + (peak - gy0) * (1 - Math.abs(bx) / gx);
      addBox(0.07, top - gy0, 0.06, bx, (gy0 + top) / 2, 0.14, woodDark);
    }
    addBox(0.09, peak - gy0, 0.06, 0, (gy0 + peak) / 2, 0.15, woodDark);
    // round attic window
    const winTex = makeCabinWindowTexture('lamp');
    const discMat = new THREE.MeshBasicMaterial({ map: winTex, color: 0xdcc4a2, toneMapped: true });
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.24, 28), discMat);
    disc.position.set(0, 4.05, 0.135); cabin.add(disc);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.255, 0.045, 8, 28), woodTrim);
    ring.position.set(0, 4.05, 0.14); cabin.add(ring);
    addBox(0.48, 0.04, 0.03, 0, 4.05, 0.16, woodTrim);
    addBox(0.04, 0.48, 0.03, 0, 4.05, 0.16, woodTrim);
    const ag = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffb966, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    ag.position.set(0, 4.05, 0.3); ag.scale.set(1.5, 1.5, 1); cabin.add(ag);
  }

  // --- roof with thick snow ---
  {
    const theta = Math.atan2(5.28 - 3.05, 4.15);
    const slopeLen = Math.hypot(4.15, 2.23) + 0.55;
    const roofDark = new THREE.MeshStandardMaterial({ color: 0x1c1512, roughness: 0.88, envMapIntensity: 0.2 });
    for (const sgn of [-1, 1]) {
      const rot = sgn === 1 ? -theta : theta;
      const slab = new THREE.Mesh(new RoundedBoxGeometry(slopeLen, 0.16, 7.0, 2, 0.04), roofDark);
      slab.position.set(sgn * 2.06, 4.28, -2.35);
      slab.rotation.z = rot;
      cabin.add(slab);
      // snow blanket
      const nx = Math.sin(theta) * (sgn === 1 ? 1 : -1) * -1; // outward-ish
      const normal = new THREE.Vector3(sgn * Math.sin(theta), Math.cos(theta), 0);
      const snow = new THREE.Mesh(new RoundedBoxGeometry(slopeLen + 0.1, 0.24, 7.12, 4, 0.11), snowMat);
      snow.position.set(sgn * 2.06, 4.28, -2.35).addScaledVector(normal, 0.19);
      snow.rotation.z = rot;
      cabin.add(snow);
      // eave roll
      const eaveX = sgn * (2.06 + Math.cos(theta) * (slopeLen / 2 - 0.12));
      const eaveY = 4.28 - Math.sin(theta) * (slopeLen / 2 - 0.12);
      const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 7.16, 14), snowMat);
      roll.rotation.x = Math.PI / 2;
      roll.position.set(eaveX + sgn * 0.02, eaveY + 0.08, -2.35);
      cabin.add(roll);
      // soft snow lumps along the front roof edge
      for (let k = 0; k < 4; k++) {
        const lump = new THREE.Mesh(new THREE.SphereGeometry(0.24 + rng() * 0.1, 12, 8), snowMat);
        lump.scale.set(1.25, 0.6, 0.9);
        const tt = 0.15 + k * 0.24;
        lump.position.set(sgn * (0.3 + tt * 3.6), 5.16 - tt * 2.05 + 0.24, 1.05 - rng() * 0.1);
        cabin.add(lump);
      }
    }
    // ridge snow roll
    const ridge = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.17, 7.15, 14), snowMat);
    ridge.rotation.x = Math.PI / 2;
    ridge.position.set(0, 5.45, -2.35);
    cabin.add(ridge);

    // icicles under the porch roof edge
    const iceMat = new THREE.MeshStandardMaterial({ color: 0xd6e8ff, roughness: 0.12, metalness: 0.15, transparent: true, opacity: 0.72, emissive: 0x3c5a86, emissiveIntensity: 0.35, envMapIntensity: 1.2 });
    for (let k = 0; k < 9; k++) {
      const ih = 0.1 + rng() * 0.26;
      const ice = new THREE.Mesh(new THREE.ConeGeometry(0.026 + rng() * 0.012, ih, 6), iceMat);
      ice.position.set(-1.75 + k * 0.42 + rng() * 0.12, 2.6 - ih * 0.5, 2.06);
      ice.rotation.x = Math.PI;
      cabin.add(ice);
    }
  }

  // --- chimney ---
  const smokeOrigin = new THREE.Vector3(2.55, 6.46, -1.55);
  {
    const stoneTex = makeStoneTexture({ seed: 51, repeat: [1, 2] });
    const stoneMat = new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.95, color: 0xc9c0b4, envMapIntensity: 0.25 });
    addBox(0.74, 1.85, 0.74, 2.55, 5.28, -1.55, stoneMat);
    addBox(0.9, 0.12, 0.9, 2.55, 6.22, -1.55, new THREE.MeshStandardMaterial({ color: 0x2b2724, roughness: 0.9 }));
    const capSnow = new THREE.Mesh(new RoundedBoxGeometry(0.98, 0.17, 0.98, 3, 0.07), snowMat);
    capSnow.position.set(2.55, 6.36, -1.55); cabin.add(capSnow);
    // snow draped on the roof where chimney meets
    const dr = new THREE.Mesh(new RoundedBoxGeometry(1.25, 0.2, 1.2, 3, 0.09), snowMat);
    dr.position.set(2.55, 4.68, -1.55); dr.rotation.z = -0.35; cabin.add(dr);
  }

  /* ---------------- windows ---------------- */
  const windowTexA = makeCabinWindowTexture('tree');
  const windowTexB = makeCabinWindowTexture('lamp');
  function addWindow(cx, cy, w, h, tex) {
    const g = new THREE.Group();
    g.position.set(cx, cy, 0.165);
    const glowPlane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: true, color: 0xe4cfb2 }));
    g.add(glowPlane);
    // outer frame
    const ft = 0.11, fd = 0.16;
    addBox(w + ft * 2, ft, fd, 0, h / 2 + ft / 2, 0.0, woodDark, g);
    addBox(w + ft * 2, ft, fd, 0, -h / 2 - ft / 2, 0.0, woodDark, g);
    addBox(ft, h + ft, fd, -w / 2 - ft / 2, 0, 0.0, woodDark, g);
    addBox(ft, h + ft, fd, w / 2 + ft / 2, 0, 0.0, woodDark, g);
    // muntins
    addBox(0.05, h, 0.05, 0, 0, 0.065, woodDark, g);
    addBox(w, 0.05, 0.05, 0, 0, 0.065, woodDark, g);
    // sill + snow
    addBox(w + 0.36, 0.09, 0.24, 0, -h / 2 - ft - 0.03, 0.08, woodTrim, g);
    const sillSnow = new THREE.Mesh(new RoundedBoxGeometry(w + 0.3, 0.075, 0.24, 3, 0.035), snowMat);
    sillSnow.position.set(0, -h / 2 - ft + 0.045, 0.11);
    g.add(sillSnow);
    // little snow heaps at the bottom corners
    for (const sgn of [-1, 1]) {
      const heap = new THREE.Mesh(new RoundedBoxGeometry(0.28, 0.12, 0.22, 3, 0.055), snowMat);
      heap.position.set(sgn * (w / 2 - 0.1), -h / 2 - ft + 0.085, 0.13);
      g.add(heap);
    }
    // window halo
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffb264, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    halo.position.set(0, 0, 0.22); halo.scale.set(w * 1.9, h * 2.0, 1);
    g.add(halo);
    cabin.add(g);
    return g;
  }
  const winL = addWindow(-2.45, 1.94, 1.86, 1.42, windowTexA);
  const winR = addWindow(2.18, 1.97, 1.86, 1.42, windowTexB);
  // snow-covered window boxes with greenery
  for (const [wx, wy] of [[-2.45, 1.12], [2.18, 1.15]]) {
    addBox(1.35, 0.16, 0.24, wx, wy, 0.32, woodDark);
    const boxSnow = new THREE.Mesh(new RoundedBoxGeometry(1.38, 0.13, 0.27, 3, 0.06), snowMat);
    boxSnow.position.set(wx, wy + 0.135, 0.33); cabin.add(boxSnow);
    const greenMat = new THREE.MeshStandardMaterial({ color: 0x173a28, roughness: 0.95 });
    for (let k = 0; k < 5; k++) {
      const sprig = new THREE.Mesh(new THREE.ConeGeometry(0.07 + rng() * 0.04, 0.24 + rng() * 0.14, 7), greenMat);
      sprig.position.set(wx - 0.55 + k * 0.27, wy + 0.27 + rng() * 0.04, 0.34 + rng() * 0.04);
      sprig.rotation.z = (rng() - 0.5) * 0.6;
      cabin.add(sprig);
    }
  }

  /* ---------------- porch ---------------- */
  const porchMat = new THREE.MeshStandardMaterial({ map: makePlankTexture({ w: 512, h: 512, planks: 10, base: [62, 41, 24], vary: 12, seed: 44, repeat: [1.6, 1] }), roughness: 0.82, color: 0xcbb29a, envMapIntensity: 0.25 });
  {
    const deck = new THREE.Mesh(new RoundedBoxGeometry(3.7, 0.2, 1.95, 2, 0.03), porchMat);
    deck.position.set(0, 0.13, 0.83); cabin.add(deck);
    // snow on deck edges
    for (const sgn of [-1, 1]) {
      const sSnow = new THREE.Mesh(new RoundedBoxGeometry(0.34, 0.12, 1.86, 3, 0.055), snowMat);
      sSnow.position.set(sgn * 1.68, 0.27, 0.86); cabin.add(sSnow);
    }
    // steps
    addBox(2.0, 0.15, 0.46, 0, 0.065, 1.98, porchMat);
    addBox(2.25, 0.11, 0.46, 0, 0.02, 2.35, porchMat);
    const stepSnowL = new THREE.Mesh(new RoundedBoxGeometry(0.5, 0.1, 0.44, 3, 0.045), snowMat);
    stepSnowL.position.set(-0.98, 0.15, 1.99); cabin.add(stepSnowL);
    const stepSnowR = stepSnowL.clone(); stepSnowR.position.x = 0.98; cabin.add(stepSnowR);
    // posts
    for (const sgn of [-1, 1]) {
      addBox(0.15, 2.56, 0.15, sgn * 1.6, 1.43, 1.56, woodTrim);
      addBox(0.24, 0.1, 0.24, sgn * 1.6, 0.27, 1.56, woodTrim);
      const postSnowBase = new THREE.Mesh(new RoundedBoxGeometry(0.36, 0.15, 0.36, 3, 0.07), snowMat);
      postSnowBase.position.set(sgn * 1.6, 0.16, 1.58); cabin.add(postSnowBase);
      // brackets
      addBox(0.07, 0.42, 0.07, sgn * 1.48, 2.55, 1.46, woodTrim).rotation.z = sgn * -0.7;
    }
    // porch shed roof
    const prot = 0.175;
    const porchRoof = new THREE.Mesh(new RoundedBoxGeometry(4.0, 0.13, 2.05, 2, 0.03), new THREE.MeshStandardMaterial({ color: 0x1d1612, roughness: 0.86 }));
    porchRoof.position.set(0, 2.83, 0.98); porchRoof.rotation.x = prot; cabin.add(porchRoof);
    const porchSnow = new THREE.Mesh(new RoundedBoxGeometry(4.06, 0.14, 2.1, 4, 0.065), snowMat);
    porchSnow.position.set(0, 2.955, 1.01); porchSnow.rotation.x = prot; cabin.add(porchSnow);
    const pEave = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 4.08, 12), snowMat);
    pEave.rotation.z = Math.PI / 2;
    pEave.position.set(0, 2.7, 2.01); cabin.add(pEave);
    // snow lumps on porch roof front corners
    for (const sgn of [-1, 1]) {
      const lump = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), snowMat);
      lump.scale.set(1.4, 0.55, 0.8);
      lump.position.set(sgn * 1.72, 2.76, 1.95); cabin.add(lump);
    }
  }

  /* ---------------- door + doorway glow ---------------- */
  const DOOR = { x: -0.15, w: 1.28, h: 2.26, bottom: 0.23 };
  // warm doorway glimpse just in front of the logs, behind the door slab
  {
    const c = document.createElement('canvas'); c.width = 256; c.height = 512;
    const x = c.getContext('2d');
    const g = x.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0, '#f8e2b8'); g.addColorStop(0.45, '#f0c282'); g.addColorStop(0.8, '#d99555'); g.addColorStop(1, '#a9632f');
    x.fillStyle = g; x.fillRect(0, 0, 256, 512);
    // interior plank wall hints
    x.globalAlpha = 0.16;
    for (let i = 0; i < 9; i++) {
      x.fillStyle = i % 2 ? '#5a3216' : '#fff1d2';
      x.fillRect(i * 29, 0, 11, 420);
    }
    x.globalAlpha = 1;
    // floor
    const fg = x.createLinearGradient(0, 400, 0, 512);
    fg.addColorStop(0, 'rgba(120,70,34,0.1)'); fg.addColorStop(1, 'rgba(84,44,18,0.72)');
    x.fillStyle = fg; x.fillRect(0, 400, 256, 112);
    x.strokeStyle = 'rgba(70,36,14,0.35)'; x.lineWidth = 2;
    x.beginPath(); x.moveTo(0, 410); x.lineTo(256, 410); x.stroke();
    // unlit tree + lamp silhouettes, slightly blurred like a glance through warm glass
    x.filter = 'blur(2.2px)';
    const tx = 178, base = 446, top = 150;
    x.fillStyle = 'rgba(52,36,22,0.6)';
    for (let i = 0; i < 5; i++) {
      const t = i / 4;
      const yy = base - (base - top) * (t * 0.88 + 0.1);
      const half = 52 * (1 - t * 0.74);
      x.beginPath();
      x.moveTo(tx, yy - 54 * (1 - t * 0.4));
      x.quadraticCurveTo(tx + half * 0.35, yy - 14, tx + half, yy + 10);
      x.quadraticCurveTo(tx + half * 0.3, yy + 4, tx, yy + 14);
      x.quadraticCurveTo(tx - half * 0.3, yy + 4, tx - half, yy + 10);
      x.quadraticCurveTo(tx - half * 0.35, yy - 14, tx, yy - 54 * (1 - t * 0.4));
      x.fill();
    }
    x.fillStyle = 'rgba(48,32,18,0.6)'; x.fillRect(tx - 5, base - 28, 10, 36);
    x.fillRect(60, 322, 8, 88);
    x.beginPath(); x.moveTo(40, 274); x.lineTo(88, 274); x.lineTo(100, 322); x.lineTo(28, 322); x.closePath(); x.fill();
    x.filter = 'none';
    // warm lamp glow on the left
    let rg = x.createRadialGradient(64, 300, 4, 64, 300, 120);
    rg.addColorStop(0, 'rgba(255,246,220,0.92)'); rg.addColorStop(0.45, 'rgba(255,214,150,0.35)'); rg.addColorStop(1, 'rgba(255,190,110,0)');
    x.fillStyle = rg; x.fillRect(0, 0, 256, 512);
    // wash everything in a soft golden bloom so the glimpse feels out of focus, not flat
    const wash = x.createRadialGradient(128, 270, 10, 128, 270, 250);
    wash.addColorStop(0, 'rgba(255,226,170,0.62)'); wash.addColorStop(0.45, 'rgba(255,205,140,0.3)'); wash.addColorStop(1, 'rgba(255,190,120,0)');
    x.fillStyle = wash; x.fillRect(0, 0, 256, 512);
    for (let i = 0; i < 14; i++) {
      const bx = 20 + Math.random() * 216, by = 40 + Math.random() * 380, br = 8 + Math.random() * 22;
      const bg = x.createRadialGradient(bx, by, 0, bx, by, br);
      bg.addColorStop(0, 'rgba(255,244,214,0.34)'); bg.addColorStop(1, 'rgba(255,220,160,0)');
      x.fillStyle = bg; x.fillRect(bx - br, by - br, br * 2, br * 2);
    }
    // soft vignette
    const vg = x.createRadialGradient(128, 250, 70, 128, 256, 330);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(50,22,6,0.45)');
    x.fillStyle = vg; x.fillRect(0, 0, 256, 512);
    const glowTex2 = new THREE.CanvasTexture(c); glowTex2.colorSpace = THREE.SRGBColorSpace;
    const doorGlow = new THREE.Mesh(new THREE.PlaneGeometry(DOOR.w, DOOR.h), new THREE.MeshBasicMaterial({ map: glowTex2, toneMapped: true, color: 0xe9d9c2 }));
    doorGlow.position.set(DOOR.x, DOOR.bottom + DOOR.h / 2, 0.158);
    cabin.add(doorGlow);
  }
  // door frame
  {
    const ft = 0.13, fd = 0.2, top = DOOR.bottom + DOOR.h;
    addBox(ft, DOOR.h + 0.08, fd, DOOR.x - DOOR.w / 2 - ft / 2, DOOR.bottom + DOOR.h / 2, 0.19, woodDark);
    addBox(ft, DOOR.h + 0.08, fd, DOOR.x + DOOR.w / 2 + ft / 2, DOOR.bottom + DOOR.h / 2, 0.19, woodDark);
    addBox(DOOR.w + ft * 2 + 0.08, 0.15, fd + 0.04, DOOR.x, top + 0.075, 0.19, woodDark);
    addBox(DOOR.w + ft * 2 + 0.26, 0.07, 0.36, DOOR.x, DOOR.bottom - 0.01, 0.3, woodTrim);
  }
  // hinged door
  const doorPivot = new THREE.Group();
  doorPivot.position.set(DOOR.x - DOOR.w / 2 - 0.01, DOOR.bottom, 0.245);
  cabin.add(doorPivot);
  {
    const doorMat = new THREE.MeshStandardMaterial({ color: 0x173126, roughness: 0.62, metalness: 0.0, envMapIntensity: 0.45 });
    const slab = new THREE.Mesh(new RoundedBoxGeometry(DOOR.w, DOOR.h, 0.085, 2, 0.015), doorMat);
    slab.position.set(DOOR.w / 2, DOOR.h / 2, 0);
    doorPivot.add(slab);
    // recessed panel trim
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x142a1f, roughness: 0.7 });
    for (const [px, py, pw, ph] of [[DOOR.w / 2, 0.42, DOOR.w - 0.26, 0.56], [DOOR.w / 2, 0.95, DOOR.w - 0.26, 0.34]]) {
      const frame = new THREE.Group();
      const t = 0.035;
      const b1 = new THREE.Mesh(new THREE.BoxGeometry(pw, t, 0.018), trimMat); b1.position.set(0, ph / 2, 0.048);
      const b2 = b1.clone(); b2.position.y = -ph / 2;
      const b3 = new THREE.Mesh(new THREE.BoxGeometry(t, ph, 0.018), trimMat); b3.position.set(-pw / 2, 0, 0.048);
      const b4 = b3.clone(); b4.position.x = pw / 2;
      frame.add(b1, b2, b3, b4); frame.position.set(px, py, 0); doorPivot.add(frame);
    }
    // little glowing window near the top
    const winTex = makeCabinWindowTexture('lamp');
    const dw = 0.48, dh = 0.5, dwx = DOOR.w / 2, dwy = 1.72;
    const dWin = new THREE.Mesh(new THREE.PlaneGeometry(dw, dh), new THREE.MeshBasicMaterial({ map: winTex, color: 0xffe2b4, toneMapped: true }));
    dWin.position.set(dwx, dwy, 0.05); doorPivot.add(dWin);
    const wfMat = new THREE.MeshStandardMaterial({ color: 0x0e1f16, roughness: 0.6 });
    for (const [w, h, x, y] of [[dw + 0.1, 0.05, 0, dh / 2 + 0.025], [dw + 0.1, 0.05, 0, -dh / 2 - 0.025], [0.05, dh + 0.1, -dw / 2 - 0.025, 0], [0.05, dh + 0.1, dw / 2 + 0.025, 0], [0.035, dh, 0, 0], [dw, 0.035, 0, 0]]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.04), wfMat); m.position.set(dwx + x, dwy + y, 0.065); doorPivot.add(m);
    }
    const dwGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffbe72, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    dwGlow.position.set(dwx, dwy, 0.12); dwGlow.scale.set(1.1, 1.15, 1); doorPivot.add(dwGlow);

    // brass knob + plate
    const brass = new THREE.MeshStandardMaterial({ color: 0xc19a4c, metalness: 1.0, roughness: 0.28, envMapIntensity: 1.4 });
    const plate = new THREE.Mesh(new RoundedBoxGeometry(0.075, 0.24, 0.025, 2, 0.02), brass);
    plate.position.set(DOOR.w - 0.14, 1.06, 0.055); doorPivot.add(plate);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.055, 16, 12), brass);
    knob.position.set(DOOR.w - 0.14, 1.1, 0.115); doorPivot.add(knob);
    const knobStem = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.03, 0.06, 10), brass);
    knobStem.rotation.x = Math.PI / 2; knobStem.position.set(DOOR.w - 0.14, 1.1, 0.085); doorPivot.add(knobStem);

    // wreath on the door
    const wreath = new THREE.Group();
    wreath.position.set(dwx, 1.27, 0.1);
    const wGreen = new THREE.MeshStandardMaterial({ color: 0x183b27, roughness: 0.92 });
    const torus = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.075, 10, 40), wGreen);
    wreath.add(torus);
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2 + rng() * 0.25;
      const rr = 0.29 + (rng() - 0.5) * 0.1;
      const blob = new THREE.Mesh(new THREE.SphereGeometry(0.05 + rng() * 0.03, 7, 6), wGreen);
      blob.position.set(Math.cos(a) * rr, Math.sin(a) * rr, 0.035 + rng() * 0.04);
      blob.scale.set(1, 1.35, 0.7); blob.rotation.z = a;
      wreath.add(blob);
    }
    const berry = new THREE.MeshStandardMaterial({ color: 0xb01c2a, roughness: 0.3, metalness: 0.1, envMapIntensity: 0.9 });
    for (let i = 0; i < 10; i++) {
      const a = rng() * Math.PI * 2, rr = 0.26 + rng() * 0.1;
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.024 + rng() * 0.008, 8, 6), berry);
      b.position.set(Math.cos(a) * rr, Math.sin(a) * rr, 0.095); wreath.add(b);
    }
    // red bow
    const bowMat = new THREE.MeshStandardMaterial({ color: 0x9c1522, roughness: 0.42, envMapIntensity: 0.8 });
    for (const sgn of [-1, 1]) {
      const loop = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.024, 8, 16), bowMat);
      loop.position.set(sgn * 0.068, -0.32, 0.1); loop.scale.set(1, 0.72, 0.6); loop.rotation.z = sgn * 0.4;
      wreath.add(loop);
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.18, 6), bowMat);
      tail.position.set(sgn * 0.1, -0.43, 0.1); tail.rotation.z = sgn * 0.25; tail.scale.z = 0.4;
      wreath.add(tail);
    }
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), bowMat);
    knot.position.set(0, -0.32, 0.11); wreath.add(knot);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.2;
      const sm = new THREE.SpriteMaterial({ map: glowTex, color: 0xffce86, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
      const sp = new THREE.Sprite(sm);
      sp.position.set(Math.cos(a) * 0.31, Math.sin(a) * 0.31, 0.13);
      sp.scale.set(0.12, 0.12, 1);
      wreath.add(sp);
    }
    doorPivot.add(wreath);

    // doormat
    addBox(1.0, 0.025, 0.55, DOOR.x, DOOR.bottom + 0.014, 0.62, new THREE.MeshStandardMaterial({ color: 0x3a2a1c, roughness: 1 }));
  }

  /* ---------------- porch lantern + string lights ---------------- */
  const lanternLight = new THREE.PointLight(0xffb062, 11, 11, 1.8);
  lanternLight.position.set(1.08, 2.26, 1.2);
  cabin.add(lanternLight);
  {
    const lx = 1.08, ly = 2.24, lz = 1.22;
    const metal = new THREE.MeshStandardMaterial({ color: 0x171310, roughness: 0.5, metalness: 0.7 });
    // chain + top cap + base
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.34, 6), metal);
    chain.position.set(lx, ly + 0.36, lz); cabin.add(chain);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.115, 0.09, 4), metal);
    cap.position.set(lx, ly + 0.2, lz); cap.rotation.y = Math.PI / 4; cabin.add(cap);
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.035, 0.15), metal);
    base.position.set(lx, ly - 0.17, lz); cabin.add(base);
    // glass warm core
    const glass = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.27, 0.105), new THREE.MeshBasicMaterial({ color: 0xffc87c, toneMapped: false }));
    glass.position.set(lx, ly + 0.01, lz); cabin.add(glass);
    // corner posts
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.3, 0.016), metal);
      post.position.set(lx + sx * 0.06, ly + 0.01, lz + sz * 0.06); cabin.add(post);
    }
    const lg = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffb86a, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    lg.position.set(lx, ly + 0.01, lz + 0.05); lg.scale.set(1.05, 1.05, 1); cabin.add(lg);
    // small snow cap on lantern
    const sn = new THREE.Mesh(new RoundedBoxGeometry(0.26, 0.06, 0.26, 2, 0.025), snowMat);
    sn.position.set(lx, ly + 0.28, lz); cabin.add(sn);
  }
  const fairy = [];
  {
    // string of warm bulbs along the porch eave
    const n = 15;
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      const x = lerp(-1.9, 1.9, t);
      const y = 2.62 - 0.14 * Math.sin(t * Math.PI) + Math.sin(t * 7.2) * 0.035;
      const z = 2.0;
      const m = new THREE.SpriteMaterial({ map: glowTex, color: i % 3 === 0 ? 0xffd596 : 0xffb45f, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
      const sp = new THREE.Sprite(m);
      sp.position.set(x, y, z);
      const sc = 0.15 + rng() * 0.07;
      sp.scale.set(sc, sc, 1);
      cabin.add(sp);
      fairy.push({ sp, base: sc, phase: rng() * 6.28, speed: 0.8 + rng() * 1.5, baseO: 0.82 + rng() * 0.15 });
    }
  }

  const winLightL = new THREE.PointLight(0xffab5e, 4.0, 8, 1.8);
  winLightL.position.set(-2.45, 1.85, 1.0);
  scene.add(winLightL);
  const winLightR = new THREE.PointLight(0xffab5e, 4.0, 8, 1.8);
  winLightR.position.set(2.18, 1.85, 1.0);
  scene.add(winLightR);
  const doorwayLight = new THREE.PointLight(0xffc078, 0, 10, 1.8);
  doorwayLight.position.set(DOOR.x, 1.55, 0.95);
  scene.add(doorwayLight);

  /* ---------------- yard lantern post (right foreground) ---------------- */
  {
    const px = 2.35, pz = 3.6, gy = heightAt(px, pz);
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.15, 0.12), woodTrim);
    post.position.set(px, gy + 0.57, pz); scene.add(post);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.07, 0.07), woodTrim);
    arm.position.set(px - 0.15, gy + 1.12, pz); scene.add(arm);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.22, 0.15), new THREE.MeshBasicMaterial({ color: 0xffc47a, toneMapped: false }));
    lamp.position.set(px - 0.32, gy + 0.93, pz); scene.add(lamp);
    const lcap = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.1, 4), new THREE.MeshStandardMaterial({ color: 0x14110e, roughness: 0.6 }));
    lcap.position.set(px - 0.32, gy + 1.075, pz); lcap.rotation.y = Math.PI / 4; scene.add(lcap);
    const lg = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffb262, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    lg.position.set(px - 0.32, gy + 0.93, pz + 0.04); lg.scale.set(0.9, 0.9, 1); scene.add(lg);
    const snowCap = new THREE.Mesh(new RoundedBoxGeometry(0.34, 0.08, 0.34, 2, 0.035), snowMat);
    snowCap.position.set(px - 0.32, gy + 1.14, pz); scene.add(snowCap);
    const postSnow = new THREE.Mesh(new RoundedBoxGeometry(0.2, 0.07, 0.2, 2, 0.03), snowMat);
    postSnow.position.set(px, gy + 1.16, pz); scene.add(postSnow);
    const pl = new THREE.PointLight(0xffb066, 5, 6, 1.8);
    pl.position.set(px - 0.32, gy + 0.93, pz + 0.2); scene.add(pl);
  }

  /* ---------------- snow-laden pines ---------------- */
  const pineGreen = new THREE.MeshStandardMaterial({ color: 0x0f2c22, roughness: 0.95, envMapIntensity: 0.12, side: THREE.DoubleSide });
  const pineGreen2 = new THREE.MeshStandardMaterial({ color: 0x0b241d, roughness: 0.95, envMapIntensity: 0.12, side: THREE.DoubleSide });
  const snowPineMat = new THREE.MeshStandardMaterial({ color: 0xb2c3dd, roughness: 0.92, envMapIntensity: 0.3, side: THREE.DoubleSide });
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x2a1b11, roughness: 0.95 });

  // Irregular branch-tier cones: perturbed rims + drooping tips so they don't read as geometric cones.
  function makeTierGeometry(seed, jag = 1) {
    const geo = new THREE.ConeGeometry(1, 1, 20, 5, true);
    const pos = geo.attributes.position;
    const r = makeRng(seed);
    const p1 = r() * 6.28, p2 = r() * 6.28, p3 = r() * 6.28;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const rad = Math.hypot(x, z);
      if (rad < 1e-4) continue;
      const a = Math.atan2(z, x);
      const h = y + 0.5; // 0 at rim .. 1 at tip
      const k = 1 + jag * (0.15 * Math.sin(a * 5 + p1) + 0.08 * Math.sin(a * 9 + p2 + h * 2.4)) * (0.35 + 0.65 * (1 - h));
      const droop = h < 0.3 ? Math.pow(1 - h / 0.3, 1.4) * jag * 0.16 * (0.55 + 0.45 * Math.sin(a * 8 + p3)) : 0;
      pos.setXYZ(i, x * k, y - droop, z * k);
    }
    geo.computeVertexNormals();
    return geo;
  }
  const tierGeos = [makeTierGeometry(101, 1.0), makeTierGeometry(202, 1.15), makeTierGeometry(303, 0.9)];
  const snowTierGeos = [makeTierGeometry(404, 0.85), makeTierGeometry(505, 1.0), makeTierGeometry(606, 0.75)];
  function addPine(x, z, h, shade = 0) {
    const gy = heightAt(x, z) - 0.06;
    const g = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(h * 0.016 + 0.025, h * 0.028 + 0.04, h * 0.32, 8), trunkMat);
    trunk.position.y = h * 0.16; g.add(trunk);
    const tiers = 7;
    for (let i = 0; i < tiers; i++) {
      const frac = i / (tiers - 1);
      const rad = h * 0.255 * (1 - frac * 0.8) * (0.88 + rng() * 0.22);
      const ch = h * 0.3 * (1 - frac * 0.16);
      const cy = h * 0.15 + frac * h * 0.68 + ch * 0.28;
      const cone = new THREE.Mesh(tierGeos[(i + Math.floor(x * 7 + z * 3)) % 3], shade ? pineGreen2 : pineGreen);
      cone.scale.set(rad, ch, rad);
      cone.position.y = cy;
      cone.rotation.y = rng() * 6.28;
      g.add(cone);
      // snow resting on the upper part of each tier, slightly rotated / smaller so edges look patched
      const srad = rad * (0.8 - rng() * 0.12);
      const sch = ch * 0.46;
      const scone = new THREE.Mesh(snowTierGeos[(i + 1) % 3], snowPineMat);
      scone.scale.set(srad, sch, srad);
      scone.position.y = cy + ch * 0.29;
      scone.rotation.y = cone.rotation.y + 0.4 + rng() * 1.2;
      g.add(scone);
    }
    g.position.set(x, gy, z);
    scene.add(g);
  }
  const pineSpots = [
    [-9.2, -3.6, 7.0], [-6.8, -5.4, 5.8], [-11.0, 0.0, 5.4], [-5.8, -1.8, 4.4],
    [6.8, -4.6, 6.4], [9.2, -2.0, 7.2], [11.0, -6.8, 6.6], [5.6, -1.6, 4.2],
    [-13.0, -9.5, 8.2], [-1.8, -10.0, 7.4], [4.2, -9.0, 6.2], [11.2, -12.0, 8.4], [-7.4, -13.0, 7.8], [14.2, -3.6, 6.8],
    [-5.8, 4.0, 5.5], [7.8, 3.4, 5.2],
  ];
  pineSpots.forEach(([x, z, h], i) => addPine(x, z, h, i % 3 === 0));

  // far tree silhouettes (simple, cheap)
  const farConeGeo = new THREE.ConeGeometry(1, 1, 10, 1);
  for (let i = 0; i < 20; i++) {
    const x = -26 + rng() * 52, z = -19 - rng() * 15, h = 6 + rng() * 7;
    const cone = new THREE.Mesh(farConeGeo, pineGreen2);
    cone.scale.set(h * 0.22, h, h * 0.22);
    cone.position.set(x, h * 0.5 + 0.6, z);
    cone.rotation.y = rng() * 6.28;
    scene.add(cone);
  }

  /* ---------------- fence (left foreground) ---------------- */
  {
    const railMat = new THREE.MeshStandardMaterial({ color: 0x3a2a1d, roughness: 0.95 });
    const posts = [[-5.2, 6.4], [-4.45, 5.6], [-3.7, 4.8], [-2.95, 4.0]];
    posts.forEach(([px, pz], i) => {
      const gy = heightAt(px, pz);
      const h = 0.95 - i * 0.03;
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, h, 0.1), railMat);
      post.position.set(px, gy + h / 2, pz); scene.add(post);
      const cap = new THREE.Mesh(new RoundedBoxGeometry(0.17, 0.07, 0.17, 2, 0.03), snowMatDim);
      cap.position.set(px, gy + h + 0.02, pz); scene.add(cap);
      if (i < posts.length - 1) {
        const [qx, qz] = posts[i + 1];
        const gy2 = heightAt(qx, qz);
        for (const ry of [0.34, 0.68]) {
          const a = new THREE.Vector3(px, gy + ry, pz), b = new THREE.Vector3(qx, gy2 + ry, qz);
          const mid = a.clone().lerp(b, 0.5);
          const len = a.distanceTo(b);
          const rail = new THREE.Mesh(new THREE.BoxGeometry(len, 0.07, 0.045), railMat);
          rail.position.copy(mid);
          rail.lookAt(b);
          scene.add(rail);
        }
      }
    });
  }

  /* ---------------- background bokeh lights ---------------- */
  {
    for (let i = 0; i < 26; i++) {
      const warm = rng() > 0.25;
      const m = new THREE.SpriteMaterial({
        map: bokehTex, color: warm ? 0xffb866 : 0x9fc2ff, transparent: true, opacity: 0.16 + rng() * 0.24,
        blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false,
      });
      const sp = new THREE.Sprite(m);
      sp.position.set(-16 + rng() * 32, 0.6 + rng() * 2.8, -16 - rng() * 14);
      const s = 0.5 + rng() * 1.5;
      sp.scale.set(s, s, 1);
      scene.add(sp);
    }
  }

  /* ---------------- smoke, snow, foreground bokeh ---------------- */
  const smoke = createSmoke({ count: 28, origin: smokeOrigin, texture: softTex, color: 0xaebdd4 });
  scene.add(smoke.group);

  const snowfall = createFallingParticles({
    count: 3200, bounds: { minX: -11, maxX: 11, minY: 0, maxY: 11, minZ: -1.5, maxZ: 11 },
    size: 0.045, sizeVar: [0.45, 1.4], speed: [0.55, 1.35], sway: 0.32, windX: -0.07, driftZ: 0.22,
    color: 0xe2ebff, opacity: 0.86, texture: softTex, seed: 12, twinkle: 0.2, twinkleSpeed: 1.1, nearFade: [0.8, 3.2],
  });
  scene.add(snowfall.points);

  const fgBokeh = createForegroundBokeh({ count: 16, texture: softTex, color: 0xe2ebff, seed: 15, area: { x: 6.5, y: 4.2, zNear: 3.0, zFar: 8.0 } });
  scene.add(fgBokeh.group);

  /* ================================================================ */
  /* Lights                                                            */
  /* ================================================================ */
  scene.add(new THREE.HemisphereLight(0x3f5c8f, 0x0c1626, 0.85));
  const moonLight = new THREE.DirectionalLight(0xa9c6ff, 1.75);
  moonLight.position.set(6, 13, 8);
  scene.add(moonLight);
  const moonRim = new THREE.DirectionalLight(0x6f95e0, 0.6);
  moonRim.position.set(-8, 6, -10);
  scene.add(moonRim);
  // soft warm bounce onto the porch
  const porchBounce = new THREE.PointLight(0xffa257, 4.5, 7, 1.8);
  porchBounce.position.set(0, 2.2, 1.65);
  scene.add(porchBounce);

  /* ================================================================ */
  /* Camera rig + door animation                                       */
  /* ================================================================ */
  const state = {
    active: true,
    entering: false,
    enterT: 0,
    time: 0,
    pointerX: 0, pointerY: 0,
    homeZ: 11.2, homeTargetY: 2.45,
    doorOpen: 0,
  };
  let camHome = new THREE.Vector3(0.75, 1.95, 11.2);
  let lookHome = new THREE.Vector3(-0.15, 2.45, 0);
  const camDoor = new THREE.Vector3(-0.15, 1.62, 1.12);
  const lookDoor = new THREE.Vector3(-0.15, 1.62, 0.15);
  const _pos = new THREE.Vector3();
  const _look = new THREE.Vector3();

  function computeFraming() {
    const aspect = camera.aspect;
    const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const wide = aspect >= 0.9;
    const dV = (wide ? 4.15 : 4.3) / tanV + 0.35;
    const halfW = wide ? 3.95 : 2.6;
    const dH = halfW / (tanV * aspect);
    const z = Math.max(dV, dH);
    camHome.set(wide ? 0.75 : 0.35, wide ? 2.15 : 2.2, z);
    lookHome.set(-0.15, wide ? 3.0 : 3.05, 0);
    state.homeZ = z;
  }
  function resize(width, height) {
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    computeFraming();
  }

  function startEnter() {
    if (state.entering) return;
    state.entering = true;
    state.enterT = 0;
  }

  function update(time, dt, { projScale } = {}) {
    state.time = time;
    if (state.entering) state.enterT = Math.min(1, state.enterT + dt / 2.7);
    const t = state.enterT;
    const e = easeInOut(t);

    // door swings open inside the timeline
    const dOpen = smoothstep(0.22, 0.8, t);
    state.doorOpen = easeInOut(dOpen) * 1.92;
    doorPivot.rotation.y = state.doorOpen;
    doorwayLight.intensity = 11 * dOpen;

    // camera
    const motion = state.reduced ? 0.15 : 1;
    const swayX = (Math.sin(time * 0.13) * 0.2 + state.pointerX * 0.32) * motion;
    const swayY = (Math.sin(time * 0.19 + 0.5) * 0.05 - state.pointerY * 0.08) * motion;
    _pos.copy(camHome); _pos.x += swayX; _pos.y += swayY; _pos.z += Math.sin(time * 0.09) * 0.12;
    _look.copy(lookHome); _look.x += state.pointerX * 0.12 * motion; _look.y += state.pointerY * 0.06 * motion;
    if (t > 0) {
      _pos.lerp(camDoor, e);
      // gentle arc as we walk up to the door
      _pos.x += Math.sin(e * Math.PI) * 0.25;
      _look.lerp(lookDoor, e);
    }
    camera.position.copy(_pos);
    camera.lookAt(_look);

    // snow / smoke / fireflies
    snowfall.update(time, projScale, { opacity: 0.86 });
    fgBokeh.update(time, dt);
    smoke.update(time, dt);

    // flicker lights
    lanternLight.intensity = 11 * (0.92 + 0.08 * Math.sin(time * 9.2) + 0.04 * Math.sin(time * 19.7));
    porchBounce.intensity = 4.5 * (0.9 + 0.1 * Math.sin(time * 7.1));

    for (const f of fairy) {
      const tw = 0.7 + 0.3 * Math.sin(time * f.speed + f.phase);
      f.sp.material.opacity = f.baseO * tw;
      f.sp.scale.setScalar(f.base * (0.9 + 0.14 * tw));
    }
  }

  computeFraming();

  return {
    scene, camera, state, update, resize, startEnter,
    setPointer(x, y) { state.pointerX = clamp(x, -1, 1); state.pointerY = clamp(y, -1, 1); },
    bloom: { strength: 0.3, radius: 0.52, threshold: 0.86 },
  };
}
