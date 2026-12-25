import * as THREE from 'three';
import { makeRng } from './textures.js';

/**
 * GPU snowfall / floating motes.
 * Each particle falls from maxY to minY, sways sideways and wraps around.
 */
export function createFallingParticles({
  count = 1800,
  bounds = { minX: -8, maxX: 8, minY: 0, maxY: 9, minZ: -2, maxZ: 9 },
  size = 0.045,
  sizeVar = [0.5, 1.3],
  speed = [0.35, 0.85],
  sway = 0.25,
  windX = 0.0,
  driftZ = 0.15,
  color = 0xdce8ff,
  opacity = 0.85,
  texture,
  additive = false,
  seed = 1,
  twinkle = 0.25,
  twinkleSpeed = 1.2,
  rise = false,
  nearFade = [0.6, 2.2],
} = {}) {
  const rng = makeRng(seed);
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(count * 3);
  const aScale = new Float32Array(count);
  const aPhase = new Float32Array(count);
  const aSpeed = new Float32Array(count);
  const aTint = new Float32Array(count);
  const { minX, maxX, minY, maxY, minZ, maxZ } = bounds;
  for (let i = 0; i < count; i++) {
    pos[i * 3] = minX + rng() * (maxX - minX);
    pos[i * 3 + 1] = minY + rng() * (maxY - minY);
    pos[i * 3 + 2] = minZ + rng() * (maxZ - minZ);
    aScale[i] = sizeVar[0] + rng() * (sizeVar[1] - sizeVar[0]);
    aPhase[i] = rng();
    aSpeed[i] = speed[0] + rng() * (speed[1] - speed[0]);
    aTint[i] = 0.78 + rng() * 0.22;
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aScale', new THREE.BufferAttribute(aScale, 1));
  geo.setAttribute('aPhase', new THREE.BufferAttribute(aPhase, 1));
  geo.setAttribute('aSpeed', new THREE.BufferAttribute(aSpeed, 1));
  geo.setAttribute('aTint', new THREE.BufferAttribute(aTint, 1));

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: {
      uTime: { value: 0 },
      uSize: { value: size },
      uProjScale: { value: 1000 },
      uMinY: { value: minY },
      uSpanY: { value: maxY - minY },
      uSway: { value: sway },
      uWindX: { value: windX },
      uDriftZ: { value: driftZ },
      uColor: { value: new THREE.Color(color) },
      uOpacity: { value: opacity },
      uMap: { value: texture },
      uTwinkle: { value: twinkle },
      uTwinkleSpeed: { value: twinkleSpeed },
      uNearFade: { value: new THREE.Vector2(nearFade[0], nearFade[1]) },
      uRise: { value: rise ? -1 : 1 },
    },
    vertexShader: /* glsl */`
      uniform float uTime, uSize, uProjScale, uMinY, uSpanY, uSway, uWindX, uDriftZ, uTwinkle, uTwinkleSpeed, uRise;
      uniform vec2 uNearFade;
      attribute float aScale, aPhase, aSpeed, aTint;
      varying float vAlpha;
      varying float vTint;
      void main() {
        vec3 p = position;
        float travelled = mod((position.y - uMinY) + uRise * uTime * aSpeed, uSpanY);
        p.y = uMinY + travelled;
        float k = travelled / uSpanY;
        p.x += sin(uTime * 0.55 * (0.6 + aSpeed) + aPhase * 6.2831) * uSway
             + uWindX * (k - 0.5) * uSpanY
             + sin(uTime * 1.7 + aPhase * 12.0) * uSway * 0.18;
        p.z += cos(uTime * 0.42 + aPhase * 9.1) * uDriftZ;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        float dist = -mv.z;
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(aScale * uSize * uProjScale / max(dist, 0.1), 0.0, 220.0);
        float near = smoothstep(uNearFade.x, uNearFade.y, dist);
        float tw = 1.0 - uTwinkle * (0.5 + 0.5 * sin(uTime * uTwinkleSpeed + aPhase * 40.0));
        vAlpha = near * tw;
        vTint = aTint;
      }
    `,
    fragmentShader: /* glsl */`
      uniform sampler2D uMap;
      uniform vec3 uColor;
      uniform float uOpacity;
      varying float vAlpha;
      varying float vTint;
      void main() {
        vec4 t = texture2D(uMap, gl_PointCoord);
        float a = t.a * vAlpha * uOpacity;
        if (a < 0.008) discard;
        gl_FragColor = vec4(uColor * vTint, a);
      }
    `,
  });

  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  points.renderOrder = 10;

  return {
    points,
    material: mat,
    update(t, projScale, extra = {}) {
      mat.uniforms.uTime.value = t;
      if (projScale) mat.uniforms.uProjScale.value = projScale;
      if (extra.opacity !== undefined) mat.uniforms.uOpacity.value = extra.opacity;
      if (extra.size !== undefined) mat.uniforms.uSize.value = extra.size;
    },
  };
}

/** Large soft foreground snowflakes — out-of-focus bokeh drifting slowly. */
export function createForegroundBokeh({ count = 18, texture, color = 0xdfe9ff, seed = 5, area = { x: 7, y: 5, zNear: 4.0, zFar: 8.5 } } = {}) {
  const rng = makeRng(seed);
  const group = new THREE.Group();
  const flakes = [];
  for (let i = 0; i < count; i++) {
    const mat = new THREE.SpriteMaterial({
      map: texture, color, transparent: true, opacity: 0.1 + rng() * 0.16,
      depthWrite: false, blending: THREE.NormalBlending, toneMapped: false,
    });
    const sp = new THREE.Sprite(mat);
    const s = 0.12 + rng() * 0.34;
    sp.scale.setScalar(s);
    const f = {
      sp,
      x: (rng() * 2 - 1) * area.x,
      y: (rng() * 2 - 1) * area.y,
      z: area.zNear + rng() * (area.zFar - area.zNear),
      vy: 0.1 + rng() * 0.22,
      vx: (rng() - 0.5) * 0.14,
      phase: rng() * 6.28,
      baseO: mat.opacity,
    };
    sp.position.set(f.x, f.y, -f.z);
    group.add(sp);
    flakes.push(f);
  }
  return {
    group,
    update(t, dt) {
      for (const f of flakes) {
        f.y -= f.vy * dt;
        f.x += (f.vx + Math.sin(t * 0.35 + f.phase) * 0.06) * dt;
        if (f.y < -area.y - 0.5) { f.y = area.y + 0.5; f.x = (rng() * 2 - 1) * area.x; }
        if (f.x > area.x + 0.5) f.x = -area.x - 0.5;
        if (f.x < -area.x - 0.5) f.x = area.x + 0.5;
        f.sp.position.set(f.x, f.y, -f.z);
        f.sp.material.opacity = f.baseO * (0.75 + 0.25 * Math.sin(t * 0.7 + f.phase));
      }
    },
  };
}

/** Chimney smoke: soft sprites rising and dissolving. */
export function createSmoke({ count = 26, origin = new THREE.Vector3(), texture, color = 0x9aa8bd } = {}) {
  const rng = makeRng(31);
  const group = new THREE.Group();
  const puffs = [];
  for (let i = 0; i < count; i++) {
    const mat = new THREE.SpriteMaterial({ map: texture, color, transparent: true, opacity: 0, depthWrite: false, toneMapped: true });
    const sp = new THREE.Sprite(mat);
    group.add(sp);
    puffs.push({ sp, age: rng(), life: 7 + rng() * 4.5, drift: 0.35 + rng() * 0.5, rise: 0.32 + rng() * 0.3, sway: rng() * 6.28, size: 0.5 + rng() * 0.45 });
  }
  return {
    group,
    update(t, dt) {
      for (const p of puffs) {
        p.age += dt / p.life;
        if (p.age > 1) { p.age -= 1; p.sway = rng() * 6.28; }
        const k = p.age;
        const s = p.size * (0.55 + k * 2.4);
        p.sp.scale.set(s, s, 1);
        p.sp.position.set(
          origin.x + p.drift * k * 2.4 + Math.sin(t * 0.5 + p.sway) * 0.24 * k,
          origin.y + p.rise * k * 4.5,
          origin.z - 0.4 * k + Math.cos(t * 0.4 + p.sway) * 0.2 * k,
        );
        const fadeIn = THREE.MathUtils.smoothstep(k, 0, 0.12);
        const fadeOut = 1 - THREE.MathUtils.smoothstep(k, 0.45, 1);
        p.sp.material.opacity = 0.24 * fadeIn * fadeOut;
      }
    },
  };
}

/** Additive drifting golden motes (used inside the room once the tree is lit). */
export function createMotes({ count = 70, bounds = { minX: -3.2, maxX: 3.6, minY: 0.4, maxY: 3.3, minZ: -2.2, maxZ: 2.6 }, texture, seed = 14 } = {}) {
  return createFallingParticles({
    count, bounds, size: 0.035, sizeVar: [0.4, 1.1], speed: [0.012, 0.04], sway: 0.28, windX: 0.02, driftZ: 0.18,
    color: 0xffc678, opacity: 0.0, texture, additive: true, seed, twinkle: 0.75, twinkleSpeed: 0.9, rise: true, nearFade: [0.4, 1.2],
  });
}
