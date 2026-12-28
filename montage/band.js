/**
 * The band, and the fists: all of it from the night in fight.js. The organ, the fuzz and the kit are the game's own (src/music.js). Nobody
 * plays the snare: every snare is a right hand. A bout has a tune of its own, put together from what the band knows.
 */
import { BEAT } from './fight.js';
import { fighter } from './cast.js';

const NOTE = (n) => 440 * 2 ** ((n - 69) / 12), _ = null;
/** What the band knows: [root, its third] a bar; a riff and a lead are sixteen steps from the root. */
const CHANGES = [
  [[40, 3], [40, 3], [43, 4], [45, 4], [40, 3], [40, 3], [47, 3], [45, 4]], [[45, 3], [45, 3], [41, 4], [43, 4]], [[40, 3], [43, 4], [38, 4], [45, 4]],
  [[38, 3], [38, 3], [41, 4], [36, 4], [38, 3], [38, 3], [46, 4], [45, 4]], [[43, 4], [43, 4], [48, 4], [43, 4], [50, 4], [48, 4], [43, 4], [50, 4]], [[40, 3], [41, 4], [40, 3], [38, 4]],
];
const RIFFS = [
  [0, 0, _, 0, _, 3, _, 5, 0, 0, _, 0, _, 6, 5, 3], [0, 0, 0, 0, 0, 0, 3, 0, 0, 0, 0, 0, 5, 0, 3, 0], [0, _, 0, 0, 3, _, 0, 0, 5, _, 0, 0, 6, 5, 3, 0],
  [0, _, _, 0, _, _, 0, _, 3, _, 5, _, 3, _, 0, _], [0, _, 12, _, 0, 10, _, 0, _, 7, _, 0, 5, _, 7, _], [0, 0, _, 12, _, 0, 0, _, 10, _, 0, 0, _, 7, 5, 3],
];
const LEADS = [
  [12, _, _, 10, _, _, 7, _, 12, _, 15, _, 14, 12, 10, _], [7, _, 10, _, 12, _, _, _, 15, _, 14, _, 12, _, 10, _], [19, _, 17, _, 15, _, 12, _, _, _, 10, _, 12, _, _, _],
  [12, 12, _, 12, _, 15, _, 12, 10, _, 7, _, 10, _, 12, _], [0, _, 7, _, 12, _, 7, _, 15, _, 12, _, 10, _, 7, _], [24, _, _, 22, _, _, 19, _, 17, _, 15, _, 12, _, _, _],
];
/** The organist on his own, small and late, from the root of the tune two octaves up: [beat, note, how long (beats)]. */
const ALONE = [
  [[0, 0, 1.4], [1.5, 3, 0.4], [2, 7, 1.6], [4, 5, 1.4], [5.5, 3, 0.4], [6, 0, 1.6]], [[0, 7, 0.9], [1, 3, 0.9], [2, 0, 1.8], [4, 5, 0.9], [5, 3, 0.9], [6, -5, 1.8]],
  [[0, 0, 0.4], [0.5, 0, 0.4], [1, 7, 1.8], [3, 5, 0.8], [4, 3, 0.4], [4.5, 3, 0.4], [5, 0, 2.6]], [[0, 12, 1.9], [2, 10, 0.9], [3, 7, 0.9], [4, 3, 1.9], [6, 2, 0.9], [7, 0, 0.9]],
];

/** `pace()`: how many times faster than written it goes. */
export function createBand(ctx, out, night, pace = () => 1) {
  const master = ctx.createGain();
  const bus = ctx.createGain(), fuzz = ctx.createWaveShaper(), tone = ctx.createBiquadFilter(), fuzzOut = ctx.createGain(), hall = ctx.createDelay(1), wet = ctx.createGain(), back = ctx.createGain(), glue = ctx.createDynamicsCompressor(), soft = ctx.createWaveShaper(), level = ctx.createGain();
  bus.connect(glue).connect(level).connect(soft).connect(master).connect(out);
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
  function fist(b, t, hat) {
    const k = Math.min(1.25, b.force);
    hiss(t, 0.035, 'highpass', 1900, 0.42 * k); hiss(t, 0.1, 'lowpass', 1700, 0.62 * k, { sweep: 260 }); thump(t, 150, 46, 0.2, 0.62 * k);
    hiss(t, 0.16, 'highpass', 1500, 0.26 * k, { room: true }); thump(t, 240, 150, 0.09, 0.16 * k, 'triangle');
    // (The swing, before it.)
    if (b.play !== 'flurry') hiss(Math.max(ctx.currentTime, t - 0.17), 0.17, 'bandpass', 420, 0.13 * k, { q: 1.1, sweep: 1300 });
    if (hat) for (let i = 0; i < 5; i++) thump(t + 0.02 + i * i * 0.05, 1250 - i * 90, 900, 0.07, 0.17 / (1 + i * 0.6), 'triangle', true);
    // The house: "ohhh".
    if (k > 0.95) { hiss(t + 0.03, 0.8, 'bandpass', 420, 0.2 * k, { q: 1.1, sweep: 250 }); hiss(t + 0.06, 1, 'bandpass', 850, 0.12 * k, { q: 1.8, sweep: 520 }); }
    if (b.does === 'down') {
      thump(t, 78, 30, 0.8, 0.9); hiss(t, 1.6, 'highpass', 4200, 0.2);
      for (const [f, g] of [[116.5, 0.1], [174.6, 0.08], [233, 0.07], [293.7, 0.05], [58.3, 0.1]]) { const n = env(t + 0.02, 0.03, 1.5, 0.5, g); for (const det of [0, 9]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = det; o.connect(n); o.start(t); o.stop(t + 2.3); } n.connect(bus); n.connect(hall); }
    }
  }
  const at = (list, a, b, f) => { for (const e of list) { const q = Array.isArray(e) ? e[0] : (e.beat ?? e); if (q >= a - 1e-6 && q < b - 1e-6) f(e, q); } };
  const tunes = new Map();
  /** What bout `b` is played to. */
  function tuneOf(b) {
    if (tunes.has(b.n)) return tunes.get(b.n);
    const n = b.tune, tune = { key: (n % 6) - 2, changes: CHANGES[n % 7 % 6], riff: RIFFS[(n >> 3) % 6], leads: [LEADS[(n >> 5) % 6], LEADS[(n >> 7) % 6]], opens: ALONE[(n >> 9) % 4], shuts: ALONE[(n >> 11) % 4] };
    // (What the organist plays alone, by the beat of the night: as they square off, over a haul, and to the man on the ice.)
    const [root, third] = tune.changes[0], low = root + tune.key + 24, notes = tune.opens.map(([q, k, l]) => [b.from + q, low + k, l]);
    for (const g of b.segs) if (g.piece.kind === 'haul') { const [r, t] = tune.changes[((g.from - b.from) / 4) % tune.changes.length], o = r + tune.key + 12; notes.push([g.from, o, 3.8], [g.from, o + 7, 3.8], [g.from + 1, o + 12 + t, 0.9], [g.from + 2, o + 19, 1.7]); }
    notes.push(...tune.shuts.map(([q, k, l]) => [b.down + 5 + q, low + k, l]), [b.down + 13, low - 12, 2.6], [b.down + 13, low - 12 + 7, 2.6], [b.down + 13, low + third, 2.6]);
    tunes.set(b.n, Object.assign(tune, { notes })); if (tunes.size > 4) tunes.delete(tunes.keys().next().value);
    return tune;
  }
  return {
    /** Everything from beat `a` to `b` of the night; `when(beat)` is its time. */
    play(a, b, when) {
      const B = night.at(a), quick = pace();
      if (B.from + B.beats < b - 1e-6) { const m = B.from + B.beats; this.play(a, m, when); this.play(m, b, when); return; }
      const { key, changes, riff, leads, notes } = tuneOf(B);
      at(B.blows, a, b, (e, q) => fist(e, when(q), e.does && B.helmets[1 - e.who]?.beat === q && !fighter(B.cast[1 - e.who]).bare));
      at(B.kicks, a, b, (e, q) => thump(when(q), 150, 42, 0.24, 0.3 + 0.36 * B.heatAt(q)));
      at(B.drops, a, b, (e, q) => { for (const k of [0, 0.09]) { hiss(when(q) + k, 0.08, 'lowpass', 900, 0.3, { sweep: 240, room: true }); thump(when(q) + k, 130, 70, 0.1, 0.24); } });
      at(B.tugs, a, b, (e, q) => { for (let i = 0; i < 3; i++) hiss(when(q) + i * 0.045, 0.08, 'bandpass', 600 + i * 190, 0.13, { q: 0.9 }); });
      at(notes, a, b, ([, n, l], q) => organ(n, when(q), (l * BEAT) / quick, n < 60 ? 0.08 : 0.12));
      for (let s = Math.ceil(a * 4 - 1e-6); s < b * 4 - 1e-6; s++) {
        const beat = s / 4, t = when(beat), heat = B.heatAt(beat), bar = Math.floor((beat - B.from) / 4 + 1e-6), i = Math.round((beat - B.from) * 4) % 16, [root, third] = changes[bar % changes.length], r = root + key, len = BEAT / 4 / quick;
        if (heat > 0.3 && i % 2 === 0) hiss(t, 0.035, 'highpass', 7500, (i % 4 ? 0.045 : 0.075) * heat);
        const n = riff[i];
        if (heat > 0.3 && n !== null) { bass(r + n, t, len * 0.9, 0.24); if (heat > 0.5) guitar(r + n, t, len * (riff[(i + 1) % 16] === null ? 1.8 : 0.75), 0.15 * heat); }
        if (heat > 0.9 && (i === 0 || i === 6 || i === 12)) for (const k of [0, third, 7]) organ(r + 24 + k, t, len * 1.5, 0.032);
        const l = leads[bar % 2][i];
        if (heat > 0.9 && l !== null && beat < B.down && bar % 4 > 1) organ(r + 24 + l, t, len * 1.6, 0.05);
      }
    },
    /** Somebody on the glass. */
    knock(t) { thump(t, 92, 38, 0.42, 0.8); hiss(t, 0.2, 'lowpass', 750, 0.6, { sweep: 140 }); for (let i = 0; i < 7; i++) hiss(t + 0.03 + i * 0.036, 0.05, 'bandpass', 2000 + ((i * 577) % 1500), 0.18 * (1 - i / 9), { q: 5 }); },
    quiet(t) { bus.gain.setTargetAtTime(0.0001, t, 0.02); setTimeout(() => master.disconnect(), 400); },
    volume(v) { master.gain.setTargetAtTime(v * v, ctx.currentTime, 0.02); },
  };
}
/** So many seconds of a night at `rate`, for a film. */
export async function record(rate, night, seconds) {
  const ctx = new OfflineAudioContext(2, Math.ceil(seconds * rate), rate), band = createBand(ctx, ctx.destination, night), beats = seconds / BEAT;
  for (let q = 0; q < beats; q += 4) band.play(q, Math.min(beats, q + 4), (b) => b * BEAT);
  const b = await ctx.startRendering();
  return [b.getChannelData(0), b.getChannelData(1)];
}
