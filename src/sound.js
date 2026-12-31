/** Engine-synthesized rink effects and score, with recorded play-by-play. */
import { createAnnouncer } from './announcer.js';
import { createAudio } from 'madness-engine/audio';
import { createScore } from './music.js';

const rand = (a, b) => a + Math.random() * (b - a);

// Keep the number of synthesized takes bounded. The listener follows the broadcast camera.
const hits = {
  light: ['body', 0.5, 0.28, 0.46],
  heavy: ['body', 1, 0.48, 0.66],
  boards: ['hollow', 1, 1.7, 0.78],
  glass: ['glass', 0.75, 1.2, 0.22],
  guard: ['leather', 0.75, 0.3, 0.45],
  shell: ['plastic', 0.75, 0.32, 0.55],
  stick: ['pine', 0.75, 0.7, 0.4],
};
const point = (f, y) => f && { x: f.x, y, z: f.z };

export function createSound(settings) {
  let wanted = null, playing = null, score = null, heat = 0, crowd = null, level = 0.1;
  const audio = createAudio({ storageKey: 'hey-hey-hockeyfight.muted', glue: true, space: 'hall', volume: { music: settings.music, sfx: settings.sfx }, onWake: () => { begin(); if (wanted) play(wanted); } });
  const announcer = createAnnouncer(audio, settings.announcer);
  function hit(key, fighter, level = 1, y = 1.3, at = 0) {
    const [material, hard, size, gain] = hits[key];
    audio.hit(material, { hard, size, reach: 5, gain: gain * level, position: point(fighter, y), at });
  }
  function swing(heavy, fighter) {
    audio.whoosh({ speed: heavy ? 1 : 0.5, body: 0.23, gain: heavy ? 0.36 : 0.22, position: point(fighter, 1.35), size: 5 });
  }
  // Make one set at a time between frames, after the first gesture.
  audio.onWake(() => {
    const warm = [...Object.keys(hits).map((key) => () => hit(key)), () => swing(false), () => swing(true)];
    const next = () => {
      audio.prepare(warm.shift());
      if (warm.length) setTimeout(next, 50);
    };
    setTimeout(next, 50);
  });
  /** The crowd: the noise of ten thousand people is noise, with the vowels of it moving about. */
  function begin() {
    const { ctx, noise, sfx } = audio, out = ctx.createGain();
    out.gain.value = 0.0001; out.connect(sfx);
    const voices = [[320, 0.8, 1], [620, 1.6, 0.8], [1150, 2.2, 0.42], [2500, 1.2, 0.12]].map(([freq, q, g], i) => { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), n = ctx.createGain(), l = ctx.createOscillator(), d = ctx.createGain(); s.buffer = noise; s.loop = true; s.playbackRate.value = 0.8 + i * 0.13; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q; n.gain.value = g; l.frequency.value = 0.13 + i * 0.09; d.gain.value = g * 0.3; l.connect(d).connect(n.gain); l.start(); s.connect(f).connect(n).connect(out); s.start(0, i * 0.4); return { f, freq }; });
    crowd = { out, voices };
  }
  function play(id) { wanted = id; if (!audio.ctx) return; score ??= createScore(audio.ctx, audio.music, audio.noise); if (playing === id && score.playing) return; score.start(id); score.heat(heat); playing = id; }
  const { burst, tone, jingle } = audio;
  const glide = (param, v, k = 0.2) => param.setTargetAtTime(v, audio.ctx.currentTime, k);

  const s = {
    audio, announcer, wake: () => audio.wake(), music: play,
    heat(v) { heat = v; score?.heat(v); },
    stopMusic(fade) { wanted = playing = null; score?.stop(fade); },
    riff(id, delay) { if (audio.ctx) { score ??= createScore(audio.ctx, audio.music, audio.noise); score.riff(id, delay); } },
    setVolume: (which, v) => audio.setVolume(which, v),
    toggleMute() { audio.setMuted(!audio.muted); announcer.muteChanged(); },
    /** How loud they are, 0..1; higher in the throat, the louder. */
    crowd(v) { level = v; if (crowd) { glide(crowd.out.gain, 0.02 + 0.3 * v * v + 0.05 * v, 0.35); for (const c of crowd.voices) glide(c.f.frequency, c.freq * (0.85 + 0.45 * v), 0.4); } },
    /** All at once: "ohhh", for a big one. */
    ooh(much = 1) { burst({ length: 0.9 + 0.5 * much, type: 'bandpass', freq: 420, q: 1.1, gain: 0.32 * much, sweep: 250 }); burst({ at: 0.05, length: 1.1, type: 'bandpass', freq: 850, q: 1.8, gain: 0.2 * much, sweep: 520 }); },
    roar() { burst({ length: 3.2, type: 'bandpass', freq: 700, q: 0.5, gain: 0.5, sweep: 480 }); burst({ at: 0.1, length: 2.6, type: 'bandpass', freq: 1700, q: 0.8, gain: 0.2, sweep: 1200 }); for (let i = 0; i < 5; i++) tone({ at: rand(0.1, 1.5), freq: rand(1700, 2300), to: rand(2300, 2900), length: 0.35, type: 'sine', gain: 0.025 }); },
    boo() { burst({ length: 2.2, type: 'bandpass', freq: 240, q: 2.4, gain: 0.5, sweep: 170 }); },
    /** Two stamps and a clap, all of them together. (Any barn's.) */
    stomp() { for (const [at, clap] of [[0, 0], [0.36, 0], [0.72, 1]]) { if (clap) for (let i = 0; i < 4; i++) burst({ at: at + rand(0, 0.03), length: 0.07, type: 'bandpass', freq: rand(1100, 1900), q: 1.4, gain: 0.12 }); else { tone({ at, freq: 74, to: 46, length: 0.2, type: 'sine', gain: 0.3 }); burst({ at, length: 0.12, type: 'lowpass', freq: 380, gain: 0.22 }); } } },

    swing,
    /** A blow landing: the smack of it, and the dull give of the body behind it. Noise only, never a pitch, so that it is a hit and not a drum. */
    punch(heavy) {
      // Up front, over the crowd and the rink. Most of it is the thud, so that it lands with weight and not just a click.
      const k = rand(0.85, 1.1) * (heavy ? 7 : 4.5);
      // The smack: short and bright, a little higher or lower each time, and the knuckles right behind it.
      burst({ length: heavy ? rand(0.018, 0.026) : rand(0.012, 0.018), type: 'bandpass', freq: rand(1500, 2600), q: rand(0.6, 0.9), gain: (heavy ? 0.3 : 0.24) * k });
      burst({ at: rand(0.002, 0.006), length: 0.01, type: 'highpass', freq: rand(3500, 5000), gain: (heavy ? 0.1 : 0.07) * k });
      // The thud: muffled, with no pitch to it. A heavy one goes deeper and lasts longer.
      burst({ at: 0.003, length: heavy ? rand(0.11, 0.15) : rand(0.07, 0.1), type: 'lowpass', freq: heavy ? rand(320, 420) : rand(450, 600), q: 0.5, gain: (heavy ? 1.5 : 1.1) * k, sweep: heavy ? 140 : 220 });
      burst({ at: 0.005, length: heavy ? rand(0.09, 0.12) : rand(0.05, 0.07), type: 'lowpass', freq: heavy ? rand(160, 210) : rand(220, 280), q: 0.4, gain: (heavy ? 2.4 : 1.2) * k });
    },
    block(fighter) { hit('guard', fighter); tone({ freq: 120, to: 70, length: 0.09, type: 'sine', gain: 0.18 }); },
    slip() { burst({ length: 0.2, type: 'bandpass', freq: 1300, q: 1.6, gain: 0.26, sweep: 380 }); jingle([79, 86], { step: 0.05, type: 'triangle', length: 0.18, gain: 0.07 }); },
    grab() { for (let i = 0; i < 3; i++) burst({ at: i * 0.045, length: 0.08, type: 'bandpass', freq: rand(500, 1100), q: 0.9, gain: 0.24 }); },
    rip() { for (let i = 0; i < 9; i++) burst({ at: i * 0.018, length: 0.03, type: 'highpass', freq: rand(1500, 3200), gain: 0.2 }); },
    /** Someone into the boards: the wood, the glass over it, and the rattle after. */
    boards(k = 1, fighter) {
      hit('boards', fighter, k, 0.9);
      hit('glass', fighter, k, 1.8, 0.035);
      tone({ freq: 92, to: 38, length: 0.42, type: 'sine', gain: 0.62 * k });
    },
    body() { tone({ freq: 105, to: 44, length: 0.24, type: 'sine', gain: 0.75 }); burst({ length: 0.13, type: 'lowpass', freq: 950, gain: 0.7, sweep: 200 }); burst({ at: 0.02, length: 0.06, type: 'bandpass', freq: 1700, q: 1.2, gain: 0.3 }); },
    fall() { tone({ freq: 78, to: 34, length: 0.3, type: 'sine', gain: 0.6 }); burst({ length: 0.16, type: 'lowpass', freq: 620, gain: 0.42 }); burst({ at: 0.1, length: 0.7, type: 'highpass', freq: 3000, gain: 0.1, sweep: 1500 }); },
    gear(v = 1, fighter) { hit('shell', fighter, v, 0.1); },
    /** A stick on the ice: hollow, and it goes on about it. */
    stick(fighter) { for (let i = 0; i < 4; i++) hit('stick', fighter, 1 - i * 0.24, 0.04, 0.32 + i * 0.095 * (1 - i * 0.09)); },
    /** One stride: the edge biting, and letting go. */
    stride(k = 1) { burst({ length: 0.2, type: 'bandpass', freq: rand(2300, 3000), q: 0.8, gain: 0.075 * k, sweep: 4600 }); burst({ length: 0.07, type: 'lowpass', freq: 500, gain: 0.07 * k }); },
    stop(k = 1) { burst({ length: 0.42, type: 'highpass', freq: 2400, gain: 0.3 * k, sweep: 1100 }); burst({ length: 0.3, type: 'bandpass', freq: 1500, q: 0.6, gain: 0.22 * k, sweep: 700 }); },
    whistle() { for (const at of [0, 0.02]) tone({ at, freq: 2350 + at * 5000, to: 2400, length: 0.55, type: 'square', gain: 0.045, vibrato: 34 }); burst({ length: 0.5, type: 'bandpass', freq: 2500, q: 6, gain: 0.14 }); },
    /** The horn, for a man going down: brass, and a great deal of it. */
    horn(length = 2.4) { for (const [f, g] of [[116.5, 0.17], [174.6, 0.14], [233, 0.12], [293.7, 0.08], [58.3, 0.16]]) { tone({ freq: f, to: f * 0.995, length, type: 'sawtooth', gain: g, attack: 0.03 }); tone({ freq: f * 1.006, to: f, length, type: 'sawtooth', gain: g * 0.7, attack: 0.03 }); } },
    ready() { jingle([72, 76, 79, 84], { step: 0.05, type: 'square', length: 0.12, gain: 0.05 }); },
    taunt() { tone({ freq: rand(170, 210), to: 130, length: 0.42, type: 'sawtooth', gain: 0.09, vibrato: 7 }); tone({ at: 0.18, freq: rand(210, 250), to: 150, length: 0.4, type: 'sawtooth', gain: 0.07, vibrato: 7 }); },
    squelch() { burst({ length: 0.16, type: 'lowpass', freq: 1300, gain: 0.7, sweep: 160 }); tone({ freq: 230, to: 70, length: 0.15, type: 'sine', gain: 0.5 }); burst({ at: 0.1, length: 0.12, type: 'bandpass', freq: 700, q: 3, gain: 0.25, sweep: 1700 }); },
    tooth() { for (let i = 0; i < 4; i++) tone({ at: 0.3 + i * 0.09, freq: 2900 + i * 130, length: 0.03, type: 'sine', gain: 0.1 * (1 - i * 0.2) }); },

    move() { tone({ freq: 520, to: 420, length: 0.035, type: 'triangle', gain: 0.12 }); },
    select() { burst({ length: 0.05, type: 'lowpass', freq: 1300, gain: 0.35 }); tone({ freq: 210, to: 120, length: 0.1, type: 'triangle', gain: 0.28 }); },
    back() { tone({ freq: 300, to: 180, length: 0.09, type: 'triangle', gain: 0.18 }); },
    buy() { jingle([67, 72, 76, 79], { step: 0.07, type: 'square', length: 0.12, gain: 0.06 }); },
    nope() { tone({ freq: 130, length: 0.18, type: 'square', gain: 0.09 }); },
  };
  return s;
}
