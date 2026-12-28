/**
 * The band, and the fists: all of it from fight.js. The organ, the fuzz and the kit are the game's own (src/music.js), playing its
 * first-period riff slower; what is new is that nobody plays the snare. Every snare is a right hand.
 */
import { BEAT, BEATS, BLOWS, DROPS, DOWN, HOLD, KICKS, TUGS, heatAt } from './fight.js';

const NOTE = (n) => 440 * 2 ** ((n - 69) / 12), _ = null;
const ROOTS = [40, 40, 43, 45, 40, 40, 47, 45], THIRD = [3, 3, 4, 4, 3, 3, 4, 4], RIFF = [0, 0, _, 0, _, 3, _, 5, 0, 0, _, 0, _, 6, 5, 3];
const LEAD = [[12, _, _, 10, _, _, 7, _, 12, _, 15, _, 14, 12, 10, _], [7, _, 10, _, 12, _, _, _, 15, _, 14, _, 12, _, 10, _]];
/** The organist on his own, small and late: [beat, note, how long (beats)]. */
const ALONE = [
  [0, 64, 1.4], [1.5, 67, 0.4], [2, 71, 1.6], [4, 69, 1.4], [5.5, 67, 0.4], [6, 64, 1.6],
  [32, 52, 3.8], [32, 59, 3.8], [33, 67, 0.9], [34, 71, 1.8], [36, 48, 3.6], [36, 55, 3.6], [37, 64, 0.9], [38, 67, 1.6],
  [64, 71, 0.9], [65, 67, 0.9], [66, 64, 1.8], [68, 69, 0.9], [69, 67, 0.9], [70, 59, 1.8], [72, 64, 1.4], [73.5, 67, 0.4], [74, 71, 1.4], [76, 52, 3.2], [76, 59, 3.2],
];

export function createBand(ctx, out) {
  const bus = ctx.createGain(), fuzz = ctx.createWaveShaper(), tone = ctx.createBiquadFilter(), fuzzOut = ctx.createGain(), hall = ctx.createDelay(1), wet = ctx.createGain(), back = ctx.createGain(), glue = ctx.createDynamicsCompressor(), soft = ctx.createWaveShaper(), level = ctx.createGain();
  bus.connect(glue).connect(level).connect(soft).connect(out);
  // (Whatever comes, it bends before it breaks: never over 0.9.)
  level.gain.value = 0.36; soft.curve = Float32Array.from({ length: 2049 }, (q, i) => 0.9 * Math.tanh((i / 1024 - 1) * 1.9)); soft.oversample = '2x';
  glue.threshold.value = -14; glue.ratio.value = 5; glue.attack.value = 0.004; glue.release.value = 0.16;
  fuzz.curve = Float32Array.from({ length: 1025 }, (q, i) => Math.tanh((i / 512 - 1) * 7)); fuzz.oversample = '2x';
  tone.type = 'lowpass'; tone.frequency.value = 2300; fuzzOut.gain.value = 0.15; fuzz.connect(tone).connect(fuzzOut).connect(bus);
  // (A barn answers back.)
  hall.delayTime.value = 0.19; wet.gain.value = 0.26; back.gain.value = 0.4; hall.connect(back).connect(hall); hall.connect(wet).connect(bus);
  // (The same noise every time: a small shift register.)
  const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = noise.getChannelData(0); let x = 0x2545f491;
  for (let i = 0; i < d.length; i++) { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; d[i] = x / 2147483648; }

  const env = (t, a, hold, r, g) => { const n = ctx.createGain(); n.gain.setValueAtTime(0.0001, t); n.gain.linearRampToValueAtTime(g, t + a); n.gain.setValueAtTime(g, t + Math.max(a, hold)); n.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(a, hold) + r); return n; };
  function organ(note, t, length, gain) {
    const n = env(t, 0.008, length, 0.09, gain), lfo = ctx.createOscillator(), depth = ctx.createGain();
    lfo.frequency.value = 5.6; depth.gain.value = 4; lfo.connect(depth); lfo.start(t); lfo.stop(t + length + 0.2);
    for (const [h, g] of [[0.5, 0.5], [1, 1], [1.5, 0.45], [2, 0.6], [3, 0.3], [4, 0.2]]) { const o = ctx.createOscillator(), a = ctx.createGain(); o.frequency.value = NOTE(note) * h; depth.connect(o.detune); a.gain.value = g * 0.4; o.connect(a).connect(n); o.start(t); o.stop(t + length + 0.2); }
    n.connect(bus); n.connect(hall);
  }
  function guitar(root, t, length, gain) { const n = env(t, 0.003, length, 0.04, gain); for (const [k, det] of [[0, -5], [0, 6], [7, -3], [12, 4]]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = NOTE(root + k); o.detune.value = det; o.connect(n); o.start(t); o.stop(t + length + 0.1); } n.connect(fuzz); }
  function bass(note, t, length, gain) { const n = env(t, 0.004, length, 0.06, gain), f = ctx.createBiquadFilter(), o = ctx.createOscillator(); f.type = 'lowpass'; f.frequency.setValueAtTime(1000, t); f.frequency.exponentialRampToValueAtTime(220, t + length); o.type = 'sawtooth'; o.frequency.value = NOTE(note - 12); o.connect(f).connect(n).connect(bus); o.start(t); o.stop(t + length + 0.1); }
  function hiss(t, length, type, freq, gain, { q = 0.7, sweep = null, room = false } = {}) { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), n = env(t, 0.001, 0.004, length, gain); s.buffer = noise; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(freq, t); if (sweep) f.frequency.exponentialRampToValueAtTime(sweep, t + length); s.connect(f).connect(n).connect(bus); if (room) n.connect(hall); s.start(t, (t * 7.3) % 1.4); s.stop(t + length + 0.05); }
  function thump(t, from, to, length, gain, type = 'sine', room = false) { const o = ctx.createOscillator(), n = env(t, 0.001, 0.02, length, gain); o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + length * 0.6); o.connect(n).connect(bus); if (room) n.connect(hall); o.start(t); o.stop(t + length + 0.1); }

  /** Knuckles, what is behind them, and the snare they stand in for. */
  function fist(b, t) {
    const k = Math.min(1.25, b.force);
    hiss(t, 0.035, 'highpass', 1900, 0.42 * k); hiss(t, 0.1, 'lowpass', 1700, 0.62 * k, { sweep: 260 }); thump(t, 150, 46, 0.2, 0.62 * k);
    hiss(t, 0.16, 'highpass', 1500, 0.26 * k, { room: true }); thump(t, 240, 150, 0.09, 0.16 * k, 'triangle');
    // (The swing, before it.)
    if (b.play !== 'flurry') hiss(Math.max(ctx.currentTime, t - 0.17), 0.17, 'bandpass', 420, 0.13 * k, { q: 1.1, sweep: 1300 });
    if (b.does === 'helmet') for (let i = 0; i < 5; i++) thump(t + 0.02 + i * i * 0.05, 1250 - i * 90, 900, 0.07, 0.17 / (1 + i * 0.6), 'triangle', true);
    // The house: "ohhh".
    if (k > 0.95) { hiss(t + 0.03, 0.8, 'bandpass', 420, 0.2 * k, { q: 1.1, sweep: 250 }); hiss(t + 0.06, 1, 'bandpass', 850, 0.12 * k, { q: 1.8, sweep: 520 }); }
    if (b.does === 'down') {
      thump(t, 78, 30, 0.8, 0.9); hiss(t, 1.6, 'highpass', 4200, 0.2);
      for (const [f, g] of [[116.5, 0.1], [174.6, 0.08], [233, 0.07], [293.7, 0.05], [58.3, 0.1]]) { const n = env(t + 0.02, 0.03, 1.5, 0.5, g); for (const det of [0, 9]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = det; o.connect(n); o.start(t); o.stop(t + 2.3); } n.connect(bus); n.connect(hall); }
    }
  }
  const at = (list, a, b, f) => { for (const e of list) { const q = Array.isArray(e) ? e[0] : (e.beat ?? e); if (q >= a - 1e-6 && q < b - 1e-6) f(e, q); } };
  return {
    /** Everything from beat `a` to `b` of the fight (both within the one round); `when(beat)` is its time. */
    play(a, b, when) {
      at(BLOWS, a, b, (e, q) => fist(e, when(q)));
      at(KICKS, a, b, (e, q) => thump(when(q), 150, 42, 0.24, 0.3 + 0.36 * heatAt(q)));
      at(DROPS, a, b, (e, q) => { for (const k of [0, 0.09]) { hiss(when(q) + k, 0.08, 'lowpass', 900, 0.3, { sweep: 240, room: true }); thump(when(q) + k, 130, 70, 0.1, 0.24); } });
      at([HOLD, ...TUGS.map(([q]) => q).filter((q) => q >= 32 && q < 40)], a, b, (e, q) => { for (let i = 0; i < 3; i++) hiss(when(q) + i * 0.045, 0.08, 'bandpass', 600 + i * 190, 0.13, { q: 0.9 }); });
      at(ALONE, a, b, ([, n, l], q) => organ(n, when(q), l * BEAT, n < 60 ? 0.08 : 0.12));
      for (let s = Math.ceil(a * 4 - 1e-6); s < b * 4 - 1e-6; s++) {
        const beat = s / 4, t = when(beat), heat = heatAt(beat), bar = Math.floor(s / 16), i = s % 16, r = ROOTS[bar % 8], len = BEAT / 4;
        if (heat > 0.3 && i % 2 === 0) hiss(t, 0.035, 'highpass', 7500, (i % 4 ? 0.045 : 0.075) * heat);
        const n = RIFF[i];
        if (heat > 0.3 && n !== null) { bass(r + n, t, len * 0.9, 0.24); if (heat > 0.5) guitar(r + n, t, len * (RIFF[(i + 1) % 16] === null ? 1.8 : 0.75), 0.15 * heat); }
        if (heat > 0.9 && (i === 0 || i === 6 || i === 12)) for (const k of [0, THIRD[bar % 8], 7]) organ(r + 24 + k, t, len * 1.5, 0.032);
        const l = LEAD[bar % 2][i];
        if (heat > 0.9 && l !== null && beat < DOWN && bar % 4 > 1) organ(r + 24 + l, t, len * 1.6, 0.05);
      }
    },
    /** Somebody on the glass. */
    knock(t) { thump(t, 92, 38, 0.42, 0.8); hiss(t, 0.2, 'lowpass', 750, 0.6, { sweep: 140 }); for (let i = 0; i < 7; i++) hiss(t + 0.03 + i * 0.036, 0.05, 'bandpass', 2000 + ((i * 577) % 1500), 0.18 * (1 - i / 9), { q: 5 }); },
    quiet(t) { bus.gain.setTargetAtTime(0.0001, t, 0.02); },
  };
}
/** So many seconds of it at `rate`, for a film. */
export async function record(rate, seconds = BEATS * BEAT) {
  const ctx = new OfflineAudioContext(2, Math.ceil(seconds * rate), rate);
  createBand(ctx, ctx.destination).play(0, Math.min(BEATS, seconds / BEAT), (q) => q * BEAT);
  const b = await ctx.startRendering();
  return [b.getChannelData(0), b.getChannelData(1)];
}
