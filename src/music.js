/**
 * The music, written for the game and played by the browser: a barn organist who knows five good songs and a garage band that
 * knows one. Each piece is chords and riffs in sixteenths, looked up a bar at a time and scheduled a little ahead. The band
 * comes in with the fight: drums first, then the bass, the guitars, and the organ over the top of it all.
 */
import { NOTE } from 'madness-engine/audio';

const _ = null;
/** Roots as MIDI notes, a bar each; a riff is sixteen steps from the root. */
export const PIECES = Object.freeze({
  menu: { bpm: 108, swing: 0.16, bars: [48, 48, 53, 48, 55, 53, 48, 55], third: [4, 4, 4, 4, 4, 4, 4, 4], organ: 'stomp', kit: 'shuffle', guitar: 0,
    lead: [[0, _, 4, _, 7, _, 9, 7, _, _, 4, _, 7, _, _, _], [12, _, 9, _, 7, _, 4, _, 2, _, 4, _, 0, _, _, _]] },
  first: { bpm: 144, swing: 0, bars: [40, 40, 43, 45, 40, 40, 47, 45], third: [3, 3, 4, 4, 3, 3, 4, 4], organ: 'stabs', kit: 'rock', guitar: 1, riff: [0, 0, _, 0, _, 3, _, 5, 0, 0, _, 0, _, 6, 5, 3], lead: [[12, _, _, 10, _, _, 7, _, 12, _, 15, _, 14, 12, 10, _], [7, _, 10, _, 12, _, _, _, 15, _, 14, _, 12, _, 10, _]] },
  second: { bpm: 152, swing: 0, bars: [45, 45, 48, 43, 45, 45, 50, 52], third: [3, 3, 4, 4, 3, 3, 4, 4], organ: 'stabs', kit: 'punk', guitar: 1, riff: [0, 0, 0, 0, 0, 0, 3, 0, 0, 0, 0, 0, 5, 0, 3, 0], lead: [[0, _, 3, _, 5, _, 7, _, 5, _, 3, _, 0, _, _, _], [12, _, 12, _, 10, _, 7, _, 5, _, 7, _, 10, _, _, _]] },
  third: { bpm: 160, swing: 0, bars: [38, 38, 41, 43, 38, 38, 46, 45], third: [3, 3, 4, 4, 3, 3, 4, 4], organ: 'stabs', kit: 'rock', guitar: 1, riff: [0, _, 0, 0, 3, _, 0, 0, 5, _, 0, 0, 6, 5, 3, 0], lead: [[12, _, 12, 15, _, 12, _, 10, 12, _, _, 17, _, 15, 12, _], [19, _, 17, _, 15, _, 12, _, 10, _, 12, _, 15, _, _, _]] },
});
const KITS = {
  rock: { kick: '1000001010100000', snare: '0000100000001000', hat: '1010101010101010' },
  punk: { kick: '1001001010010010', snare: '0010001000100010', hat: '1111111111111111' },
  shuffle: { kick: '1000000010100000', snare: '0000100000001001', hat: '1001100110011001' },
};
/** What the organ plays when something happens, in eighths, the band or no band: made up, all of them. */
export const RIFFS = Object.freeze({
  rally: [[60, 0], [64, 1], [67, 2], [72, 3], [67, 4.5], [72, 5]],
  win: [[67, 0], [67, 0.5], [72, 1], [76, 2], [74, 3], [76, 3.5], [79, 4], [84, 5.5]],
  lose: [[67, 0], [66, 1], [65, 2], [64, 3], [60, 4.5]],
  period: [[60, 0], [67, 0.5], [64, 1], [72, 1.5], [67, 2], [76, 2.5], [72, 3]],
});

export function createScore(ctx, out, noise) {
  const bus = ctx.createGain(), fuzz = ctx.createWaveShaper(), tone = ctx.createBiquadFilter(), fuzzOut = ctx.createGain(), hall = ctx.createDelay(1), wet = ctx.createGain(), back = ctx.createGain();
  bus.connect(out);
  fuzz.curve = Float32Array.from({ length: 1025 }, (_, i) => Math.tanh((i / 512 - 1) * 7)); fuzz.oversample = '2x';
  tone.type = 'lowpass'; tone.frequency.value = 2600; fuzzOut.gain.value = 0.16;
  fuzz.connect(tone).connect(fuzzOut).connect(bus);
  // (A barn answers back.)
  hall.delayTime.value = 0.19; wet.gain.value = 0.2; back.gain.value = 0.34;
  hall.connect(back).connect(hall); hall.connect(wet).connect(bus);
  let piece = null, at = 0, step = 0, bar = 0, heat = 0, timer = null;

  const env = (t, a, hold, r, g) => { const n = ctx.createGain(); n.gain.setValueAtTime(0.0001, t); n.gain.linearRampToValueAtTime(g, t + a); n.gain.setValueAtTime(g, t + hold); n.gain.exponentialRampToValueAtTime(0.0001, t + hold + r); return n; };
  /** The organ: drawbars, a key click, and a leslie that never quite keeps still. */
  function organ(note, t, length, gain) {
    const n = env(t, 0.006, length, 0.05, gain), lfo = ctx.createOscillator(), depth = ctx.createGain();
    lfo.frequency.value = 6.3; depth.gain.value = 3.2; lfo.connect(depth); lfo.start(t); lfo.stop(t + length + 0.1);
    for (const [h, g] of [[0.5, 0.5], [1, 1], [1.5, 0.45], [2, 0.6], [3, 0.3], [4, 0.28], [6, 0.12]]) { const o = ctx.createOscillator(), a = ctx.createGain(); o.frequency.value = NOTE(note) * h; depth.connect(o.detune); a.gain.value = g * 0.4; o.connect(a).connect(n); o.start(t); o.stop(t + length + 0.1); }
    n.connect(bus); n.connect(hall);
  }
  function guitar(root, t, length, gain) { const n = env(t, 0.003, length, 0.03, gain); for (const [k, d] of [[0, -5], [0, 6], [7, -3], [12, 4]]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = NOTE(root + k); o.detune.value = d; o.connect(n); o.start(t); o.stop(t + length + 0.05); } n.connect(fuzz); }
  function bass(note, t, length, gain) { const n = env(t, 0.004, length, 0.05, gain), f = ctx.createBiquadFilter(), o = ctx.createOscillator(); f.type = 'lowpass'; f.frequency.setValueAtTime(1100, t); f.frequency.exponentialRampToValueAtTime(240, t + length); o.type = 'sawtooth'; o.frequency.value = NOTE(note - 12); o.connect(f).connect(n).connect(bus); o.start(t); o.stop(t + length + 0.1); }
  function hiss(t, length, type, freq, gain) { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), n = env(t, 0.001, 0.004, length, gain); s.buffer = noise; f.type = type; f.frequency.value = freq; s.connect(f).connect(n).connect(bus); s.start(t, Math.random()); s.stop(t + length + 0.05); return n; }
  const kick = (t, g) => { const o = ctx.createOscillator(), n = env(t, 0.001, 0.02, 0.2, g); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12); o.connect(n).connect(bus); o.start(t); o.stop(t + 0.3); };
  const snare = (t, g) => { hiss(t, 0.16, 'highpass', 1500, g).connect(hall); const o = ctx.createOscillator(), n = env(t, 0.001, 0.02, 0.09, g * 0.7); o.type = 'triangle'; o.frequency.setValueAtTime(240, t); o.frequency.exponentialRampToValueAtTime(150, t + 0.08); o.connect(n).connect(bus); o.start(t); o.stop(t + 0.2); };

  function beat(p, i, t, len) {
    const b = bar % p.bars.length, root = p.bars[b], kit = KITS[p.kit], menu = !p.guitar, phrase = Math.floor(bar / 4) % 4, fill = b === 7 && i > 11;
    if (kit.kick[i] === '1') kick(t, menu ? 0.4 : 0.62);
    if (kit.snare[i] === '1' || (fill && heat > 0.3)) snare(t, (menu ? 0.16 : 0.3) * (fill ? 0.6 + i * 0.03 : 1));
    if (kit.hat[i] === '1') hiss(t, 0.035, 'highpass', 7500, (i % 4 ? 0.035 : 0.06) * (menu ? 0.8 : 1.2));
    if (i === 0 && b % 4 === 0 && !menu) hiss(t, 1.1, 'highpass', 5200, 0.12);
    if (menu) { if (i % 8 === 0) bass(root + (i ? 7 : 0), t, len * 3, 0.26); if (i % 8 === 4) for (const k of [0, p.third[b], 7]) organ(root + 12 + k, t, len * 1.4, 0.05); } else if (heat > 0.12) { const n = p.riff[i]; if (n !== null) bass(root + n, t, len * 0.9, 0.3); }
    if (p.guitar && heat > 0.3) { const n = p.riff[i]; if (n !== null) guitar(root + n, t, len * (p.riff[(i + 1) % 16] === null ? 1.8 : 0.72), 0.2); }
    if (p.organ === 'stabs' && heat > 0.5 && (i === 0 || i === 6 || i === 12)) for (const k of [0, p.third[b], 7]) organ(root + 24 + k, t, len * 1.5, 0.045);
    if ((menu && phrase !== 3) || (heat > 0.68 && phrase % 2)) { const n = p.lead[bar % 2][i]; if (n !== null) organ(root + (menu ? 24 : 36) + n - (root > 47 && !menu ? 12 : 0), t, len * 1.5, menu ? 0.085 : 0.07); }
  }
  function ahead() {
    const p = piece;
    if (!p) return;
    // (A tab that was away picks up from now, not from where it left off.)
    if (at < ctx.currentTime - 0.2) at = ctx.currentTime + 0.05;
    while (at < ctx.currentTime + 0.22) { const len = 60 / p.bpm / 4; beat(p, step, at + (step % 2 ? len * p.swing * 2 : 0), len); at += len; if (++step === 16) { step = 0; bar++; } }
  }
  return {
    get playing() { return piece; },
    start(id) { piece = PIECES[id]; step = 0; bar = 0; at = ctx.currentTime + 0.08; bus.gain.cancelScheduledValues(ctx.currentTime); bus.gain.setTargetAtTime(1, ctx.currentTime, 0.03); timer ??= setInterval(ahead, 60); },
    stop(fade = 0.25) { piece = null; bus.gain.setTargetAtTime(0.0001, ctx.currentTime, fade / 3); clearInterval(timer); timer = null; },
    heat(v) { heat = v; },
    /** The organist, on his own. */
    riff(id, delay = 0) { bus.gain.cancelScheduledValues(ctx.currentTime); bus.gain.setTargetAtTime(1, ctx.currentTime, 0.02); const L = 0.17, t = ctx.currentTime + 0.05 + delay; for (const [n, k] of RIFFS[id]) { organ(n, t + k * L, L * 0.85, 0.13); organ(n - 12, t + k * L, L * 0.85, 0.07); } },
  };
}
