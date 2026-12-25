/**
 * "Last Christmas" — a self-contained Web Audio arrangement (key of D major, 112 BPM).
 * No audio files: every sound is synthesised live in the browser.
 *
 * Form (42 bars = 90 s, loops seamlessly):
 *   2 bars intro · 8 bars chorus ×2 · 8 bars verse · 8 bars chorus ×2
 * Each chord lasts 2 bars: D · Bm7 · Em7 · A7
 */

export const BPM = 112;
export const BEAT = 60 / BPM;
export const BAR = BEAT * 4;
export const E8 = BEAT / 2;
export const E16 = BEAT / 4;

const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

/* ------------------------------------------------------------------ */
/* Song definition                                                     */
/* ------------------------------------------------------------------ */
const CHORDS = {
  D:   { bass: 38, pad: [50, 57, 62, 66], ep: [62, 66, 69, 74], spark: 86 },
  Bm7: { bass: 35, pad: [47, 54, 57, 62], ep: [59, 62, 66, 69], spark: 83 },
  Em7: { bass: 40, pad: [52, 59, 62, 67], ep: [64, 67, 71, 74], spark: 88 },
  A7:  { bass: 33, pad: [45, 52, 55, 61], ep: [57, 61, 64, 67], spark: 85 },
};
const PROG = ['D', 'Bm7', 'Em7', 'A7'];

// Melodies in D major. Each line spans 8 beats (2 bars). [midi, startBeat, durationBeats]
const CHORUS_LINES = [
  // Last Christmas, I gave you my heart
  [[69, 0, 0.5], [69, 0.5, 0.5], [67, 1.0, 1.25], [62, 2.5, 0.5], [69, 3.0, 0.5], [69, 3.5, 0.5], [71, 4.0, 0.5], [67, 4.5, 2.0]],
  // The very next day, you gave it away
  [[64, 0, 0.5], [64, 0.5, 0.5], [69, 1.0, 0.5], [69, 1.5, 0.5], [71, 2.0, 0.75], [67, 3.0, 0.5], [67, 3.5, 0.5], [66, 4.0, 0.5], [67, 4.5, 0.5], [66, 5.0, 0.5], [64, 5.5, 1.75]],
  // This year, to save me from tears
  [[71, 0, 1.0], [69, 1.0, 1.25], [64, 2.5, 0.5], [71, 3.0, 0.75], [72, 4.0, 0.5], [71, 4.5, 0.5], [69, 5.0, 2.0]],
  // I'll give it to someone special
  [[67, 0, 0.5], [66, 0.5, 0.5], [67, 1.0, 0.5], [66, 1.5, 0.5], [66, 2.5, 0.5], [67, 3.0, 0.5], [66, 3.5, 0.5], [64, 4.0, 2.25]],
];

const VERSE_LINES = [
  // Once bitten and twice shy
  [[69, 0, 0.5], [69, 0.5, 0.5], [67, 1.0, 1.25], [62, 2.5, 0.5], [62, 3.0, 0.5], [71, 3.5, 0.5], [69, 4.0, 0.5], [67, 4.5, 2.0]],
  // I keep my distance, but you still catch my eye
  [[69, 0, 0.5], [69, 0.5, 0.5], [69, 1.0, 0.5], [69, 1.5, 0.5], [67, 2.0, 0.75], [67, 3.0, 0.5], [64, 3.5, 0.5], [64, 4.0, 0.5], [71, 4.5, 0.5], [69, 5.0, 0.5], [67, 5.5, 1.5]],
  // Tell me, baby, do you recognize me?
  [[71, 0, 0.5], [67, 0.5, 0.5], [67, 1.0, 0.75], [69, 2.0, 0.5], [71, 2.5, 0.5], [71, 3.0, 0.5], [71, 3.5, 0.5], [67, 4.25, 0.5], [67, 4.75, 0.5], [69, 5.25, 1.75]],
  // Well, it's been a year, it doesn't surprise me
  [[67, 0, 0.5], [67, 0.5, 0.5], [66, 1.0, 0.5], [67, 1.5, 0.5], [67, 2.0, 0.75], [62, 3.0, 0.5], [67, 3.5, 0.5], [67, 4.0, 0.5], [67, 4.5, 0.5], [66, 5.0, 0.5], [62, 5.5, 1.75]],
];

const ARP_INTRO = [
  [74, 78, 81, 86, 81, 78, 74, 69, 74, 78, 81, 86, 90, 86, 81, 78],
  [71, 74, 78, 83, 78, 74, 71, 66, 71, 74, 78, 83, 86, 83, 78, 74],
];

export const SONG = (() => {
  const events = [];
  const add = (beat, type, data = {}) => events.push({ beat, type, ...data });

  const sections = [];
  let barCursor = 0;
  const push = (kind, bars, extra = {}) => { sections.push({ kind, bars, startBar: barCursor, ...extra }); barCursor += bars; };
  push('intro', 2);
  push('chorus', 8, { cycle: 1 });
  push('chorus', 8, { cycle: 2 });
  push('verse', 8);
  push('chorus', 8, { cycle: 3 });
  push('chorus', 8, { cycle: 4 });
  const totalBars = barCursor;

  const addGroove = (barBeat, { kick = 0.95, snare = 0.95, hat = 1, openHat = false, sleigh = 0.4 }) => {
    for (const [b, v] of [[0, 0.95], [1.5, 0.55], [2.0, 0.85], [2.75, 0.5]]) add(barBeat + b, 'kick', { vel: v * kick });
    for (const [b, v] of [[1, 0.95], [3, 1.0]]) add(barBeat + b, 'snare', { vel: v * snare });
    for (let i = 0; i < 8; i++) {
      const b = i * 0.5;
      const v = (i % 2 === 0 ? 0.55 : 0.34) * hat;
      if (openHat && i === 7) add(barBeat + b, 'openhat', { vel: v * 1.35 });
      else add(barBeat + b, 'hat', { vel: v });
    }
    // a couple of ghost 16ths for groove
    add(barBeat + 1.25, 'hat', { vel: 0.16 * hat });
    add(barBeat + 2.25, 'hat', { vel: 0.18 * hat });
    if (sleigh > 0) {
      add(barBeat + 1.5, 'sleigh', { vel: 0.55 * sleigh });
      add(barBeat + 3.5, 'sleigh', { vel: 0.7 * sleigh });
    }
  };

  const addBassBar = (barBeat, root, variant = 0, scale = 1) => {
    const pats = [
      [0, 0, 0, 0, 12, 0, 0, 0],
      [0, 0, 12, 0, 0, 0, 7, 0],
    ];
    const pat = pats[variant % 2];
    for (let j = 0; j < 8; j++) {
      const vel = [1, 0.82, 0.9, 0.85, 0.98, 0.84, 0.9, 0.86][j] * scale;
      add(barBeat + j * 0.5, 'bass', { midi: root + pat[j], dur: 0.44, vel });
    }
  };

  const addEPBar = (barBeat, voicing, scale = 1) => {
    const idx = [1, 2, 3, 2];
    const vels = [0.8, 0.68, 0.85, 0.7];
    [0.5, 1.5, 2.5, 3.5].forEach((b, i) => {
      add(barBeat + b, 'ep', { midi: voicing[idx[i]], dur: 0.55, vel: vels[i] * scale });
    });
    // gentle chord swell on the downbeat
    add(barBeat, 'ep', { midi: voicing[0], dur: 0.9, vel: 0.5 * scale });
    add(barBeat, 'ep', { midi: voicing[2], dur: 0.9, vel: 0.42 * scale });
  };

  for (const sec of sections) {
    for (let b = 0; b < sec.bars; b++) {
      const barBeat = (sec.startBar + b) * 4;
      const chordName = sec.kind === 'intro'
        ? (b === 0 ? 'D' : 'Bm7')
        : PROG[Math.floor((b % 8) / 2)];
      const chord = CHORDS[chordName];

      if (sec.kind === 'intro') {
        // music-box arpeggio in 16ths
        const arp = ARP_INTRO[b];
        for (let i = 0; i < 16; i++) {
          const accent = i % 4 === 0 ? 1.0 : (i % 2 === 0 ? 0.7 : 0.58);
          add(barBeat + i * 0.25, 'bell', { midi: arp[i], dur: 0.36, vel: accent * (b === 0 ? 0.85 : 1.0), pan: (i % 2 ? 0.25 : -0.25) });
        }
        if (b === 0) {
          add(barBeat + 0, 'pad', { midis: chord.pad, dur: 4, vel: 0.55 });
          add(barBeat + 0, 'bass', { midi: chord.bass, dur: 1.8, vel: 0.78 });
          add(barBeat + 2, 'bass', { midi: chord.bass, dur: 1.8, vel: 0.72 });
          add(barBeat + 0, 'kick', { vel: 0.7 });
          add(barBeat + 2, 'kick', { vel: 0.62 });
          for (let i = 0; i < 8; i++) add(barBeat + i * 0.5, 'hat', { vel: (i % 2 === 0 ? 0.42 : 0.28) });
        } else {
          add(barBeat + 0, 'pad', { midis: chord.pad, dur: 4, vel: 0.7 });
          addBassBar(barBeat, chord.bass, 1, 0.85);
          add(barBeat + 0, 'kick', { vel: 0.85 });
          add(barBeat + 1.5, 'kick', { vel: 0.5 });
          add(barBeat + 2, 'kick', { vel: 0.75 });
          for (let i = 0; i < 8; i++) add(barBeat + i * 0.5, 'hat', { vel: (i % 2 === 0 ? 0.5 : 0.32) });
          // snare pickup into the chorus
          [0.15, 0.22, 0.3, 0.38].forEach((v, i) => add(barBeat + 3 + i * 0.25, 'snare', { vel: v }));
        }
        continue;
      }

      const isChorus = sec.kind === 'chorus';
      const phrasePos = b % 8;
      const scale = isChorus ? 1 : 0.86;

      // PAD on chord changes (every 2 bars)
      if (b % 2 === 0) add(barBeat, 'pad', { midis: chord.pad, dur: 8, vel: isChorus ? 1 : 0.88 });
      // BASS
      addBassBar(barBeat, chord.bass, b + (isChorus ? 0 : 1), 1.0);
      // EP comping
      addEPBar(barBeat, chord.ep, isChorus ? 1 : 0.82);
      // groove
      if (isChorus) {
        addGroove(barBeat, { kick: 0.95, snare: 0.95, hat: 1, openHat: b % 2 === 1, sleigh: 0.42 });
      } else {
        addGroove(barBeat, { kick: 0.82, snare: 0.82, hat: 0.9, openHat: b % 2 === 1, sleigh: 0.28 });
      }
      if (phrasePos === 0) add(barBeat, 'crash', { vel: isChorus ? 0.9 : 0.5 });
      if (phrasePos === 7) {
        // little fill into the next phrase / loop
        [0.18, 0.24, 0.3, 0.36].forEach((v, i) => add(barBeat + 3.25 + i * 0.1875, 'snare', { vel: v }));
      }
      // sparkle on second bar of each chord
      if (b % 2 === 1) {
        add(barBeat + 2.5, 'bell', { midi: chord.spark, dur: 0.7, vel: 0.32, pan: 0.3 });
      }
      // melody line: one line per 2 bars
      if (b % 2 === 0) {
        const lineIdx = Math.floor(phrasePos / 2);
        const lines = isChorus ? CHORUS_LINES : VERSE_LINES;
        for (const [midi, start, dur] of lines[lineIdx]) {
          add(barBeat + start, 'lead', { midi, dur, vel: (isChorus ? 0.95 : 0.8) });
        }
        // soft octave sparkle doubles the first note of each phrase in the last chorus
        if (isChorus && sec.cycle >= 3 && lineIdx === 0) {
          add(barBeat, 'bell', { midi: 81, dur: 0.8, vel: 0.4, pan: -0.3 });
        }
      }
    }
  }

  events.sort((a, b) => a.beat - b.beat);
  return { events, totalBars, totalBeats: totalBars * 4 };
})();

/* ------------------------------------------------------------------ */
/* Graph & helpers                                                     */
/* ------------------------------------------------------------------ */
function makeNoiseBuffer(ctx, seconds = 2) {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  let seed = 1234567;
  for (let i = 0; i < len; i++) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    d[i] = (seed / 2147483648) - 1;
  }
  return buf;
}

function makeImpulse(ctx, seconds = 2.6, decay = 2.6) {
  const sr = ctx.sampleRate;
  const len = Math.floor(sr * seconds);
  const buf = ctx.createBuffer(2, len, sr);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const t = i / len;
      const white = Math.random() * 2 - 1;
      // one-pole lowpass to keep the tail warm rather than hissy
      last = last * 0.62 + white * 0.38;
      const early = i < sr * 0.08 ? 1 : 0;
      d[i] = last * Math.pow(1 - t, decay) * (0.85 + 0.15 * early);
    }
  }
  return buf;
}

function makeCrackleBuffer(ctx, seconds = 3) {
  const sr = ctx.sampleRate;
  const len = Math.floor(sr * seconds);
  const buf = ctx.createBuffer(1, len, sr);
  const d = buf.getChannelData(0);
  let seed = 987654321;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  // low rumble + random crackles
  let lp = 0;
  for (let i = 0; i < len; i++) {
    lp = lp * 0.995 + (rnd() * 2 - 1) * 0.005;
    d[i] = lp * 0.8;
  }
  const pops = Math.floor(seconds * 14);
  for (let p = 0; p < pops; p++) {
    const start = Math.floor(rnd() * (len - 600));
    const len2 = 40 + Math.floor(rnd() * 420);
    const amp = 0.15 + rnd() * 0.65;
    for (let i = 0; i < len2; i++) {
      const env = Math.exp(-i / (len2 * 0.24));
      d[start + i] += (rnd() * 2 - 1) * amp * env;
    }
  }
  return buf;
}

function buildGraph(ctx) {
  const g = {};
  g.master = ctx.createGain();
  g.master.gain.value = 1.0;
  g.master.connect(ctx.destination);

  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -15;
  comp.knee.value = 16;
  comp.ratio.value = 3.6;
  comp.attack.value = 0.005;
  comp.release.value = 0.22;
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass'; hp.frequency.value = 30; hp.Q.value = 0.5;
  g.hp = hp; g.comp = comp;
  hp.connect(comp); comp.connect(g.master);

  g.dry = ctx.createGain(); g.dry.gain.value = 0.92; g.dry.connect(hp);

  // reverb
  const conv = ctx.createConvolver();
  conv.buffer = makeImpulse(ctx, 2.7, 2.5);
  g.revIn = ctx.createGain(); g.revIn.gain.value = 1;
  const revOut = ctx.createGain(); revOut.gain.value = 0.5;
  g.revIn.connect(conv); conv.connect(revOut); revOut.connect(hp);

  // tempo-synced delay (dotted 8th)
  g.dlyIn = ctx.createGain(); g.dlyIn.gain.value = 1;
  const delay = ctx.createDelay(2.0);
  delay.delayTime.value = BEAT * 0.75;
  const fb = ctx.createGain(); fb.gain.value = 0.3;
  const dlyLp = ctx.createBiquadFilter(); dlyLp.type = 'lowpass'; dlyLp.frequency.value = 2700;
  g.dlyIn.connect(delay); delay.connect(dlyLp); dlyLp.connect(fb); fb.connect(delay);
  const dlyOut = ctx.createGain(); dlyOut.gain.value = 0.36;
  dlyLp.connect(dlyOut); dlyOut.connect(hp);

  // ambience bus (bypasses the music compressor so it never pumps)
  g.amb = ctx.createGain(); g.amb.gain.value = 1; g.amb.connect(g.master);
  g.windGain = ctx.createGain(); g.windGain.gain.value = 0; g.windGain.connect(g.amb);
  g.fireGain = ctx.createGain(); g.fireGain.gain.value = 0; g.fireGain.connect(g.amb);

  g.noise = makeNoiseBuffer(ctx, 2.0);
  g.crackle = makeCrackleBuffer(ctx, 3.0);
  g.musicBus = g.dry;
  return g;
}

function buildAmbience(ctx, g) {
  // wind: looped noise, band-passed, slow swell
  const windSrc = ctx.createBufferSource();
  windSrc.buffer = g.noise; windSrc.loop = true;
  const windBp = ctx.createBiquadFilter(); windBp.type = 'bandpass'; windBp.frequency.value = 420; windBp.Q.value = 0.55;
  const windLp = ctx.createBiquadFilter(); windLp.type = 'lowpass'; windLp.frequency.value = 1100;
  g.windGain.gain.value = 0.0;
  windSrc.connect(windBp); windBp.connect(windLp); windLp.connect(g.windGain);
  const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07;
  const lfoGain = ctx.createGain(); lfoGain.gain.value = 110;
  lfo.connect(lfoGain); lfoGain.connect(windBp.frequency);
  const ampLfo = ctx.createOscillator(); ampLfo.frequency.value = 0.11;
  const ampLfoGain = ctx.createGain(); ampLfoGain.gain.value = 0.035;
  ampLfo.connect(ampLfoGain); ampLfoGain.connect(g.windGain.gain);
  windSrc.start(); lfo.start(); ampLfo.start();
  g.windBase = 0.07; g.windLfoPeak = 0.035;
  g.windBase = 0.05; // intrinsic value; LFO adds ±0.035

  // fire: crackle loop
  const fireSrc = ctx.createBufferSource();
  fireSrc.buffer = g.crackle; fireSrc.loop = true;
  const fireBp = ctx.createBiquadFilter(); fireBp.type = 'bandpass'; fireBp.frequency.value = 760; fireBp.Q.value = 0.45;
  const fireHp = ctx.createBiquadFilter(); fireHp.type = 'highpass'; fireHp.frequency.value = 180;
  fireSrc.connect(fireHp); fireHp.connect(fireBp); fireBp.connect(g.fireGain);
  fireSrc.start();
  g.fireBase = 0;
}

function route(ctx, source, g, { dry = 1, rev = 0, dly = 0, pan = 0 } = {}) {
  let src = source;
  if (pan && typeof ctx.createStereoPanner === 'function') {
    const p = ctx.createStereoPanner(); p.pan.value = clamp(pan, -1, 1);
    src.connect(p); src = p;
  }
  if (dry > 0) {
    if (dry === 1) src.connect(g.dry);
    else { const d = ctx.createGain(); d.gain.value = dry; src.connect(d); d.connect(g.dry); }
  }
  if (rev > 0) { const r = ctx.createGain(); r.gain.value = rev; src.connect(r); r.connect(g.revIn); }
  if (dly > 0) { const d = ctx.createGain(); d.gain.value = dly; src.connect(d); d.connect(g.dlyIn); }
}

/* ------------------------------------------------------------------ */
/* Instruments                                                         */
/* ------------------------------------------------------------------ */
function envGain(param, t, { a = 0.008, peak = 0.2, decay = 0.15, sustain = 0.6, dur = 0.3, r = 0.1 }) {
  const hold = Math.max(dur, a + decay);
  param.setValueAtTime(0.0001, t);
  param.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a);
  param.exponentialRampToValueAtTime(Math.max(0.0002, peak * sustain), t + a + decay);
  param.setValueAtTime(Math.max(0.0002, peak * sustain), t + hold);
  param.exponentialRampToValueAtTime(0.0001, t + hold + r);
  return hold + r;
}

function playBass(ctx, g, t, { midi, dur, vel = 1 }) {
  const f = mtof(midi);
  const durS = Math.max(0.12, dur * BEAT);
  const osc = ctx.createOscillator(); osc.type = 'sawtooth'; osc.frequency.value = f;
  const sub = ctx.createOscillator(); sub.type = 'triangle'; sub.frequency.value = f;
  const subG = ctx.createGain(); subG.gain.value = 1.25;
  const filt = ctx.createBiquadFilter(); filt.type = 'lowpass'; filt.Q.value = 3.2;
  filt.frequency.setValueAtTime(950 * (0.7 + 0.3 * vel), t);
  filt.frequency.exponentialRampToValueAtTime(240, t + 0.18);
  const amp = ctx.createGain();
  const end = envGain(amp.gain, t, { a: 0.006, peak: 0.215 * vel, decay: 0.12, sustain: 0.66, dur: durS * 0.9, r: 0.05 });
  osc.connect(filt); subG.connect(filt); sub.connect(subG); filt.connect(amp);
  route(ctx, amp, g, { dry: 1, rev: 0.03 });
  osc.start(t); sub.start(t);
  osc.stop(end + 0.05); sub.stop(end + 0.05);
}

function playPad(ctx, g, t, { midis, dur, vel = 1 }) {
  const durS = dur * BEAT;
  const a = 0.32, r = 0.55;
  const filt = ctx.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = 880; filt.Q.value = 0.6;
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0.0001, t);
  amp.gain.linearRampToValueAtTime(0.055 * vel, t + a);
  amp.gain.setValueAtTime(0.055 * vel, t + durS - 0.05);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + durS + r);
  filt.connect(amp);
  route(ctx, amp, g, { dry: 0.95, rev: 0.3 });
  const stopAt = t + durS + r + 0.1;
  for (let n = 0; n < midis.length; n++) {
    const f = mtof(midis[n]);
    for (const [type, det, gain, pan] of [['sawtooth', -6, 0.34, -0.55], ['sawtooth', 7, 0.34, 0.55], ['triangle', 0, 0.55, 0]]) {
      const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = det;
      const og = ctx.createGain(); og.gain.value = gain * (n === midis.length - 1 ? 0.82 : 1);
      o.connect(og);
      if (pan && typeof ctx.createStereoPanner === 'function') {
        const p = ctx.createStereoPanner(); p.pan.value = pan; og.connect(p); p.connect(filt);
      } else og.connect(filt);
      o.start(t); o.stop(stopAt);
    }
  }
}

function playEP(ctx, g, t, { midi, dur, vel = 1, pan = 0.12 }) {
  const f = mtof(midi);
  const durS = Math.max(0.22, dur * BEAT);
  const carrier = ctx.createOscillator(); carrier.type = 'sine'; carrier.frequency.value = f;
  const mod = ctx.createOscillator(); mod.type = 'sine'; mod.frequency.value = f * 2.0;
  const modGain = ctx.createGain();
  modGain.gain.setValueAtTime(f * 2.4, t);
  modGain.gain.exponentialRampToValueAtTime(f * 0.22, t + 0.22);
  mod.connect(modGain); modGain.connect(carrier.frequency);
  const tine = ctx.createOscillator(); tine.type = 'sine'; tine.frequency.value = f * 4.0;
  const tineG = ctx.createGain();
  tineG.gain.setValueAtTime(0.0001, t);
  tineG.gain.exponentialRampToValueAtTime(0.35 * vel, t + 0.004);
  tineG.gain.exponentialRampToValueAtTime(0.0001, t + 0.13);
  const tineOut = ctx.createGain(); tineOut.gain.value = 0.09;
  tine.connect(tineG); tineG.connect(tineOut);
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0.0001, t);
  amp.gain.exponentialRampToValueAtTime(0.125 * vel, t + 0.005);
  amp.gain.exponentialRampToValueAtTime(0.055 * vel, t + 0.16);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + durS + 0.32);
  carrier.connect(amp); tineOut.connect(amp);
  route(ctx, amp, g, { dry: 1, rev: 0.24, dly: 0.05, pan });
  const stopAt = t + durS + 0.45;
  carrier.start(t); mod.start(t); tine.start(t);
  carrier.stop(stopAt); mod.stop(stopAt); tine.stop(stopAt);
}

function playBell(ctx, g, t, { midi, dur = 0.4, vel = 1, pan = 0, decay = null }) {
  const f = mtof(midi);
  const durS = decay || Math.max(0.3, dur * BEAT + 0.35);
  const carrier = ctx.createOscillator(); carrier.type = 'sine'; carrier.frequency.value = f;
  const mod = ctx.createOscillator(); mod.type = 'sine'; mod.frequency.value = f * 3.01;
  const modGain = ctx.createGain();
  modGain.gain.setValueAtTime(f * 1.7, t);
  modGain.gain.exponentialRampToValueAtTime(f * 0.05, t + 0.32);
  mod.connect(modGain); modGain.connect(carrier.frequency);
  const partial = ctx.createOscillator(); partial.type = 'sine'; partial.frequency.value = f * 2.0;
  const pG = ctx.createGain(); pG.gain.value = 0.22;
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0.0001, t);
  amp.gain.exponentialRampToValueAtTime(0.13 * vel, t + 0.004);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + durS);
  carrier.connect(amp); partial.connect(pG); pG.connect(amp);
  route(ctx, amp, g, { dry: 0.92, rev: 0.4, dly: 0.3, pan });
  carrier.start(t); mod.start(t); partial.start(t);
  carrier.stop(t + durS + 0.05); mod.stop(t + durS + 0.05); partial.stop(t + durS + 0.05);
}

function playLead(ctx, g, t, { midi, dur, vel = 1 }) {
  const f = mtof(midi);
  const durS = Math.max(0.2, dur * BEAT * 0.94);
  const end = t + durS + 0.22;
  // glassy bell attack
  {
    const carrier = ctx.createOscillator(); carrier.type = 'sine'; carrier.frequency.value = f;
    const mod = ctx.createOscillator(); mod.type = 'sine'; mod.frequency.value = f * 2.0;
    const modGain = ctx.createGain();
    modGain.gain.setValueAtTime(f * 1.4, t);
    modGain.gain.exponentialRampToValueAtTime(f * 0.04, t + 0.26);
    mod.connect(modGain); modGain.connect(carrier.frequency);
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0.0001, t);
    amp.gain.exponentialRampToValueAtTime(0.14 * vel, t + 0.006);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + Math.min(0.9, 0.4 + durS * 0.7));
    carrier.connect(amp);
    route(ctx, amp, g, { dry: 0.9, rev: 0.3, dly: 0.24 });
    carrier.start(t); mod.start(t);
    carrier.stop(t + 1.1); mod.stop(t + 1.1);
  }
  // warm synth body with a touch of vibrato
  {
    const o1 = ctx.createOscillator(); o1.type = 'sawtooth'; o1.frequency.value = f;
    const o2 = ctx.createOscillator(); o2.type = 'triangle'; o2.frequency.value = f; o2.detune.value = 5;
    const o3 = ctx.createOscillator(); o3.type = 'sine'; o3.frequency.value = f * 2; o3.detune.value = -4;
    const o3g = ctx.createGain(); o3g.gain.value = 0.28;
    const lfo = ctx.createOscillator(); lfo.frequency.value = 5.1;
    const lfoG = ctx.createGain(); lfoG.gain.value = f * 0.0032;
    lfo.connect(lfoG); lfoG.connect(o1.frequency); lfoG.connect(o2.frequency);
    const filt = ctx.createBiquadFilter(); filt.type = 'lowpass'; filt.Q.value = 1.2;
    filt.frequency.setValueAtTime(2300, t);
    filt.frequency.exponentialRampToValueAtTime(1500, t + Math.max(0.25, durS));
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0.0001, t);
    amp.gain.exponentialRampToValueAtTime(0.07 * vel, t + 0.025);
    amp.gain.exponentialRampToValueAtTime(0.052 * vel, t + Math.max(0.08, durS * 0.6));
    amp.gain.setValueAtTime(0.052 * vel, t + durS);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + durS + 0.2);
    o1.connect(filt); o2.connect(filt); o3.connect(o3g); o3g.connect(filt); filt.connect(amp);
    route(ctx, amp, g, { dry: 0.95, rev: 0.3, dly: 0.2 });
    for (const o of [o1, o2, o3, lfo]) { o.start(t); o.stop(end + 0.05); }
  }
}

function playKick(ctx, g, t, vel = 1) {
  const o = ctx.createOscillator(); o.type = 'sine';
  o.frequency.setValueAtTime(150, t);
  o.frequency.exponentialRampToValueAtTime(46, t + 0.11);
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0.0001, t);
  amp.gain.exponentialRampToValueAtTime(0.62 * vel, t + 0.004);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
  o.connect(amp); amp.connect(g.dry);
  o.start(t); o.stop(t + 0.38);
  // beater click
  const n = ctx.createBufferSource(); n.buffer = g.noise;
  const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1600;
  const cg = ctx.createGain();
  cg.gain.setValueAtTime(0.085 * vel, t); cg.gain.exponentialRampToValueAtTime(0.0001, t + 0.02);
  n.connect(hp); hp.connect(cg); cg.connect(g.dry);
  n.start(t); n.stop(t + 0.03);
}

function playSnare(ctx, g, t, vel = 1) {
  const n = ctx.createBufferSource(); n.buffer = g.noise;
  const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 420;
  const bp = ctx.createBiquadFilter(); bp.type = 'peaking'; bp.frequency.value = 1900; bp.Q.value = 0.8; bp.gain.value = 4;
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0.0001, t);
  amp.gain.exponentialRampToValueAtTime(0.25 * vel, t + 0.003);
  amp.gain.setValueAtTime(0.18 * vel, t + 0.055);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + 0.21);
  n.connect(hp); hp.connect(bp); bp.connect(amp);
  route(ctx, amp, g, { dry: 1, rev: 0.75 });
  n.start(t); n.stop(t + 0.25);
  const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.setValueAtTime(190, t); o.frequency.exponentialRampToValueAtTime(140, t + 0.08);
  const og = ctx.createGain();
  og.gain.setValueAtTime(0.0001, t); og.gain.exponentialRampToValueAtTime(0.1 * vel, t + 0.003); og.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
  o.connect(og); og.connect(g.dry);
  o.start(t); o.stop(t + 0.12);
}

function playHat(ctx, g, t, vel = 1, open = false) {
  const n = ctx.createBufferSource(); n.buffer = g.noise;
  const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 7800;
  const dec = open ? 0.22 : 0.034;
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0.0001, t);
  amp.gain.exponentialRampToValueAtTime((open ? 0.085 : 0.07) * vel, t + 0.002);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dec);
  n.connect(hp); hp.connect(amp);
  route(ctx, amp, g, { dry: 1, pan: 0.22, rev: 0.08 });
  n.start(t); n.stop(t + dec + 0.03);
}

function playCrash(ctx, g, t, vel = 1) {
  const n = ctx.createBufferSource(); n.buffer = g.noise; n.loop = true;
  const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 4800;
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0.0001, t);
  amp.gain.exponentialRampToValueAtTime(0.105 * vel, t + 0.004);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);
  n.connect(hp); hp.connect(amp);
  route(ctx, amp, g, { dry: 0.75, rev: 0.25, pan: -0.18 });
  n.start(t); n.stop(t + 1.7);
}

function playSleigh(ctx, g, t, vel = 1) {
  const n = ctx.createBufferSource(); n.buffer = g.noise;
  const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 5200; bp.Q.value = 1.2;
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0.0001, t);
  for (let k = 0; k < 3; k++) {
    const tt = t + k * 0.042;
    amp.gain.setValueAtTime(0.0001, tt);
    amp.gain.exponentialRampToValueAtTime((0.05 - k * 0.01) * vel, tt + 0.004);
    amp.gain.exponentialRampToValueAtTime(0.0001, tt + 0.036);
  }
  n.connect(bp); bp.connect(amp);
  route(ctx, amp, g, { dry: 0.9, rev: 0.3, pan: -0.3 });
  n.start(t); n.stop(t + 0.17);
}

function triggerEvent(ev, t, ctx, g) {
  switch (ev.type) {
    case 'kick': playKick(ctx, g, t, ev.vel); break;
    case 'snare': playSnare(ctx, g, t, ev.vel); break;
    case 'hat': playHat(ctx, g, t, ev.vel, false); break;
    case 'openhat': playHat(ctx, g, t, ev.vel, true); break;
    case 'crash': playCrash(ctx, g, t, ev.vel); break;
    case 'sleigh': playSleigh(ctx, g, t, ev.vel); break;
    case 'bass': playBass(ctx, g, t, ev); break;
    case 'pad': playPad(ctx, g, t, ev); break;
    case 'ep': playEP(ctx, g, t, ev); break;
    case 'bell': playBell(ctx, g, t, ev); break;
    case 'lead': playLead(ctx, g, t, ev); break;
    default: break;
  }
}

function playChime(ctx, g, t) {
  const notes = [86, 90, 93, 98, 102];
  notes.forEach((m, i) => playBell(ctx, g, t + i * 0.075, { midi: m, vel: 0.7 - i * 0.06, decay: 1.5 - i * 0.12, pan: (i % 2 ? 0.3 : -0.3) }));
  // shimmer
  const n = ctx.createBufferSource(); n.buffer = g.noise;
  const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 7000; bp.Q.value = 0.8;
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0.0001, t); amp.gain.exponentialRampToValueAtTime(0.035, t + 0.15); amp.gain.exponentialRampToValueAtTime(0.0001, t + 1.3);
  n.connect(bp); bp.connect(amp); amp.connect(g.dry);
  n.start(t); n.stop(t + 1.4);
}

/* ------------------------------------------------------------------ */
/* Live engine                                                         */
/* ------------------------------------------------------------------ */
export function createAudioEngine() {
  let ctx = null;
  let g = null;
  let muted = false;
  let musicOn = false;
  let ambStarted = false;
  let sceneName = 'exterior';
  let timer = null;
  let loop = 0;
  let idx = 0;
  let startTime = 0;
  let ambDucked = false;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return ctx;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC({ latencyHint: 'playback' });
    } catch (e) {
      try { ctx = new AC(); } catch (e2) { return null; }
    }
    g = buildGraph(ctx);
    buildAmbience(ctx, g);
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function rampAmb(windBase, fireBase, tc = 1.2) {
    if (!ctx) return;
    const now = ctx.currentTime;
    g.windBase = windBase;
    g.fireBase = fireBase;
    g.windGain.gain.setTargetAtTime(windBase, now, tc);
    g.fireGain.gain.setTargetAtTime(fireBase, now, tc);
  }

  /** Call synchronously from the first user gesture. */
  function onFirstGesture() {
    if (!ensure()) return;
    if (!ambStarted) {
      ambStarted = true;
      rampAmb(sceneName === 'exterior' ? 0.095 : 0.045, sceneName === 'exterior' ? 0 : 0.065, 0.8);
    }
  }

  /** Switch ambience between outside and inside. */
  function setScene(name) {
    sceneName = name;
    if (!ctx) return;
    if (name === 'interior') {
      rampAmb(musicOn ? 0.014 : 0.045, musicOn ? 0.03 : 0.065, 1.1);
    } else {
      rampAmb(0.095, 0, 1.0);
    }
  }

  function scheduler() {
    if (!ctx || !g || !musicOn) return;
    const now = ctx.currentTime;
    const horizon = now + 0.28;
    let guard = 0;
    while (guard++ < 400) {
      const ev = SONG.events[idx];
      const t = startTime + (loop * SONG.totalBeats + ev.beat) * BEAT;
      if (t > horizon) break;
      if (t >= now - 0.08) {
        try { triggerEvent(ev, t, ctx, g); } catch (e) { /* keep playing */ }
      }
      idx++;
      if (idx >= SONG.events.length) { idx = 0; loop++; }
    }
  }

  function startMusic() {
    if (!ensure()) return;
    if (musicOn) return;
    musicOn = true;
    idx = 0; loop = 0;
    startTime = ctx.currentTime + 0.12;
    if (!ambStarted) { ambStarted = true; }
    rampAmb(0.014, 0.03, 1.0);
    ambDucked = true;
    scheduler();
    if (timer) clearInterval(timer);
    timer = setInterval(scheduler, 40);
  }

  function toggleMute() {
    muted = !muted;
    if (ctx && g) {
      const now = ctx.currentTime;
      g.master.gain.cancelScheduledValues(now);
      g.master.gain.setTargetAtTime(muted ? 0.0001 : 1.0, now, 0.06);
      if (!muted && ctx.state === 'suspended') ctx.resume().catch(() => {});
    }
    return muted;
  }

  function chime() {
    if (!ensure()) return;
    playChime(ctx, g, ctx.currentTime + 0.02);
  }

  /** Offline render for level checks in tests. */
  async function renderOfflineTest(bars = 8, sr = 44100, types = null) {
    const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    const beats = bars * 4;
    const secs = beats * BEAT + 1.5;
    const off = new OAC(2, Math.ceil(secs * sr), sr);
    const gg = buildGraph(off);
    const t0 = 0.05;
    for (const ev of SONG.events) {
      if (ev.beat >= beats - 0.001) break;
      if (types && !types.includes(ev.type)) continue;
      triggerEvent(ev, t0 + ev.beat * BEAT, off, gg);
    }
    const buf = await off.startRendering();
    let peak = 0, sum = 0, n = 0;
    let peakAt = 0;
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < d.length; i++) {
        const a = Math.abs(d[i]);
        if (a > peak) { peak = a; peakAt = i / sr; }
        sum += d[i] * d[i]; n++;
      }
    }
    return { peak: +peak.toFixed(3), peakAt: +peakAt.toFixed(2), rms: +Math.sqrt(sum / n).toFixed(4), seconds: secs, events: SONG.events.filter((e) => e.beat < beats && (!types || types.includes(e.type))).length };
  }

  return {
    onFirstGesture, setScene, startMusic, toggleMute, chime, renderOfflineTest, ensure,
    get isMuted() { return muted; },
    get isMusicOn() { return musicOn; },
  };
}
