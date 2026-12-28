/**
 * The fight, as a list of what happens and when, in beats. This is the one clock: the bodies are baked to it (bake.js), and the
 * camera, the inks, the cracks and the band all read it on the page. Twenty bars, and then again.
 */
export const BPM = 120, BEAT = 60 / BPM, BARS = 20, BEATS = BARS * 4, RATE = 40;
export const RED = 0, BLUE = 1;

const L = 'left', R = 'right';
/** Every fist: [beat, whose, which of the engine's plays, which hand, how hard]. */
export const BLOWS = [
  [9, RED, 'jab', L, 0.45], [11, BLUE, 'jab', L, 0.5],
  [13, RED, 'overhand', R, 0.75], [15, BLUE, 'overhand', R, 0.75],
  [17, RED, 'hook', R, 0.7], [18.5, RED, 'hook', L, 0.55], [19, BLUE, 'uppercut', R, 0.85],
  [21, BLUE, 'overhand', R, 0.75], [23, RED, 'overhand', R, 1, 'helmet'],
  [25, RED, 'hook', R, 0.7], [26, BLUE, 'hook', R, 0.7], [27, RED, 'hook', L, 0.85],
  [28.5, RED, 'flurry', L, 0.5], [29, RED, 'flurry', R, 0.6], [29.5, RED, 'flurry', L, 0.6], [30, RED, 'flurry', R, 0.7], [30.5, RED, 'flurry', L, 0.75], [31, RED, 'flurry', R, 0.9],
  [40, BLUE, 'uppercut', R, 1, 'helmet'],
  [41.5, BLUE, 'hook', L, 0.55], [43, RED, 'overhand', R, 0.8],
  [45, BLUE, 'overhand', R, 0.75], [46.5, BLUE, 'hook', L, 0.6], [47, RED, 'uppercut', R, 0.8],
  [49, RED, 'hook', R, 0.7], [50, BLUE, 'hook', R, 0.7], [51, RED, 'overhand', R, 0.85],
  [52, BLUE, 'flurry', R, 0.6], [52.5, BLUE, 'flurry', L, 0.6], [53, BLUE, 'flurry', R, 0.7], [53.5, BLUE, 'flurry', L, 0.65], [54, BLUE, 'flurry', R, 0.8], [54.5, BLUE, 'flurry', L, 0.75], [55, BLUE, 'flurry', R, 0.95],
  [60, RED, 'overhand', R, 1.6, 'down'],
].map(([beat, who, play, side, force, does = null]) => Object.freeze({ beat, who, play, side, force, does }));

/** Gloves off: [beat, whose]. */
export const DROPS = [4, 6];
/** When either loses his helmet: Red's goes at 40, Blue's at 23. */
export const HELMETS = [40, 23];
export const DOWN = 60, UP = 68.2, HOLD = 12;

/** Hauling each other about: [beat, how far round (radians)], each on the kick. */
export const TUGS = [[12, 0.35], [14, -0.2], [16, 0.5], [18, 0.2], [20, -0.55], [22, 0.3], [24, 0.6], [26, 0.25], [28, 0.4], [32, 0.9], [36, 0.55], [42, -0.5], [44, 0.6], [46, 0.3], [48, -0.5], [50, 0.35], [52, 0.5], [56, 0.3]];

/** The kick drum under it all: the beats it falls on. */
export const KICKS = [
  0, 4, 6, 8, 10, 10.5, 12, 14, 14.5, 16, 18, 20, 21.5, 22, 24, 25.5, 26, 28, 30,
  32, 36, 40, 42, 42.5, 44, 46, 48, 49.5, 50, 52, 53, 54, 55, 60, 72, 76,
];
/** How big the band is: [from this beat, 0 to 1]. */
export const HEAT = [[0, 0], [8, 0.35], [12, 0.75], [24, 1], [32, 0.15], [40, 1], [56, 0], [60, 1], [62, 0.1], [72, 0]];
export const heatAt = (beat) => HEAT.filter(([b]) => b <= beat + 1e-6).at(-1)[1];

/** Everything that shakes the page, in order: { beat, force, kind: 'fist' | 'kick' | 'glove' }. */
export const EVENTS = [
  ...BLOWS.map((b) => ({ ...b, kind: 'fist' })),
  ...KICKS.filter((b) => !BLOWS.some((h) => h.beat === b)).map((beat) => ({ beat, kind: 'kick', force: 0.35 + 0.35 * heatAt(beat) })),
  ...DROPS.map((beat, who) => ({ beat, who, kind: 'glove', force: 0.5 })),
].sort((a, b) => a.beat - b.beat);
/** The beats in `bar` a cut may fall on: where the fists are. */
export function accents(bar) {
  const from = (((bar % BARS) + BARS) % BARS) * 4, all = [...new Set(BLOWS.map((b) => b.beat - from).filter((b) => b > 0 && b < 4))];
  // (No two closer than half a beat, nor a run of them on end: it would be a flicker.)
  const out = all.filter((b) => Number.isInteger(b));
  return out.length ? out : [2];
}

const smooth = (a, b, t) => { const k = Math.min(1, Math.max(0, (t - a) / (b - a))); return k * k * (3 - 2 * k); };
/** The line between them at `beat`: which way it lies, and how long it is. */
export function line(beat) {
  let yaw = 0.35 + beat * 0.012;
  for (const [b, by] of TUGS) if (beat > b - 0.08) yaw += by * (1 - Math.exp(-(beat - b + 0.08) * 2.6));
  // (Round to where it began, while one of them is on his back.)
  const whole = 0.35 + BEATS * 0.012 + TUGS.reduce((n, [, by]) => n + by, 0), turn = Math.round((whole - 0.35) / (2 * Math.PI)) * 2 * Math.PI + 0.35 - whole;
  yaw += turn * smooth(61, 79, beat);
  let gap = 2.05 - 1.02 * smooth(6.5, 9, beat);
  const held = 0.88;
  gap += (held - gap) * smooth(11.2, 12.2, beat);
  gap += 0.5 * smooth(60, 62, beat) + (2.05 - held - 0.5) * smooth(64, 75, beat);
  return { yaw, gap };
}
