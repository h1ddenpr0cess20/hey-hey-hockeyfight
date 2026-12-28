import { FIGHTERS, alike } from './cast.js';

/**
 * The fight. There is a tape of pieces (two ways to start, a deck of exchanges a bar long, and an ending for each
 * man to win), baked once by bake.js, and a night of bouts dealt from them on the page, each a new one and between two new men, for as long as anybody watches.
 * RED and BLUE are only the two places in it: who is in them is dealt too.
 * The bodies, the camera, the inks, the cracks and the band all read the same dealt list. The same seed is the same night.
 */
export const BPM = 120, BEAT = 60 / BPM, RATE = 40, RED = 0, BLUE = 1;
export const hash = (n) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };

// ———— the tape

const L = 'left', R = 'right', FAR = 2.05, HELD = 0.88;
/** Every fist: [beat of the piece, whose, which of the engine's plays, which hand, how hard]. A piece begins and ends with them in hold of each other. */
const piece = (kind, bars, blows, tugs = [], more = {}) => ({ kind, bars, blows: blows.map(([beat, who, play, side, force]) => ({ beat, who, play, side, force })), tugs, ...more });
const run = (who, beats, side = R) => beats.map((b, i) => [b, who, 'flurry', (i % 2 === 0) === (side === R) ? R : L, 0.55 + 0.05 * i]);
const PIECES = [
  piece('start', 4, [[9, RED, 'jab', L, 0.45], [11, BLUE, 'jab', L, 0.5], [13, RED, 'overhand', R, 0.75], [15, BLUE, 'overhand', R, 0.75]], [[12, 0.35], [14, -0.2]], { drops: [4, 6], hold: 12 }),
  piece('trade', 1, [[1, RED, 'hook', R, 0.7], [2.5, RED, 'hook', L, 0.55], [3, BLUE, 'uppercut', R, 0.85]], [[0, 0.5], [2, 0.2]]),
  piece('trade', 1, [[1, BLUE, 'overhand', R, 0.75], [3, RED, 'overhand', R, 0.9]], [[0, -0.55], [2, 0.3]]),
  piece('trade', 1, [[1, RED, 'hook', R, 0.7], [2, BLUE, 'hook', R, 0.7], [3, RED, 'hook', L, 0.85]], [[0, 0.6], [2, 0.25]]),
  piece('flurry', 1, run(RED, [1, 1.5, 2, 2.5, 3, 3.5]), [[0, 0.4]]),
  piece('haul', 1, [], [[0, 0.9], [2, 0.5]]),
  piece('trade', 1, [[1.5, BLUE, 'hook', L, 0.6], [3, RED, 'overhand', R, 0.85]], [[0, -0.5], [2, -0.3]]),
  piece('trade', 1, [[1, BLUE, 'overhand', R, 0.75], [2.5, BLUE, 'hook', L, 0.6], [3, RED, 'uppercut', R, 0.8]], [[0, 0.6], [2, 0.3]]),
  piece('trade', 1, [[1, RED, 'hook', R, 0.7], [2, BLUE, 'hook', R, 0.7], [3, RED, 'overhand', R, 0.85]], [[0, -0.5], [2, 0.35]]),
  piece('flurry', 1, run(BLUE, [1, 1.5, 2, 2.5, 3, 3.5]), [[0, 0.5]]),
  piece('one', 1, [[2, BLUE, 'uppercut', R, 1]], [[0, -0.4]]),
  piece('trade', 1, [[1, RED, 'overhand', R, 0.75], [3, RED, 'overhand', R, 0.95]], [[0, 0.3], [2, -0.6]]),
  piece('haul', 1, [], [[0, -0.8], [2, -0.6]]),
  piece('trade', 1, [[1, BLUE, 'hook', R, 0.7], [2, BLUE, 'hook', L, 0.7], [3, BLUE, 'uppercut', R, 0.95]], [[0, 0.4], [2, 0.3]]),
  piece('trade', 1, [[1, RED, 'overhand', R, 0.75], [3, BLUE, 'uppercut', R, 0.9]], [[0, -0.6], [2, 0.4]]),
  piece('one', 1, [[2, RED, 'overhand', R, 1]], [[0, 0.5]]),
  piece('trade', 1, [[1, BLUE, 'hook', R, 0.7], [2, RED, 'hook', R, 0.75], [3, BLUE, 'overhand', R, 0.85]], [[0, 0.45], [2, -0.4]]),
  piece('flurry', 1, [...run(BLUE, [1, 1.5, 2]), [3, RED, 'overhand', R, 1]], [[0, -0.35], [2, 0.5]]),
  piece('trade', 1, [[1, BLUE, 'overhand', R, 0.75], [3, BLUE, 'overhand', R, 0.95]], [[0, 0.7], [2, 0.2]]),
  piece('trade', 1, [[1, RED, 'hook', R, 0.7], [2, RED, 'hook', L, 0.7], [3, RED, 'overhand', R, 0.95]], [[0, -0.5], [2, -0.2]]),
  piece('flurry', 1, [...run(RED, [1, 1.5, 2]), [3, BLUE, 'overhand', R, 1]], [[0, 0.35], [2, -0.5]]),
  piece('one', 1, [[3, RED, 'hook', R, 1]], [[0, 0.8], [1.5, -0.3]]),
  piece('trade', 1, [[2, BLUE, 'hook', L, 0.7], [3, BLUE, 'hook', R, 0.9]], [[0, 0.3], [1, 0.3]]),
  piece('one', 1, [[3, BLUE, 'overhand', R, 1]], [[0, -0.7], [1.5, 0.4]]),
  piece('end', 5, [[4, RED, 'overhand', R, 1.6]], [[0, 0.3]], { down: 4, winner: RED }),
  piece('start', 4, [[9, BLUE, 'jab', L, 0.45], [10.5, RED, 'jab', L, 0.5], [14, BLUE, 'hook', R, 0.75], [15, RED, 'overhand', R, 0.8]], [[12, -0.4], [13, 0.3]], { drops: [6, 5], hold: 12 }),
  piece('end', 5, [[4, BLUE, 'hook', R, 1.6]], [[0, -0.3]], { down: 4, winner: BLUE }),
];
/** The pieces one after another: `from` is the beat of the tape each starts at. */
export const TAPE = (() => { let from = 0; return PIECES.map((p, i) => { const q = { ...p, i, from, beats: p.bars * 4 }; from += q.beats; return q; }); })();
export const TAPE_BEATS = TAPE.at(-1).from + TAPE.at(-1).beats, UP = 8.2;
export const pieceAt = (beat) => TAPE.findLast((p) => p.from <= beat + 1e-6) ?? TAPE[0];
/** Every fist on the tape. */
export const BLOWS = TAPE.flatMap((p) => p.blows.map((b) => ({ ...b, beat: b.beat + p.from })));

const smooth = (a, b, t) => { const k = Math.min(1, Math.max(0, (t - a) / (b - a))); return k * k * (3 - 2 * k); };
const TUGS = TAPE.flatMap((p) => p.tugs.map(([b, by]) => [b + p.from, by]));
/** The line between them at a beat of the tape: which way it lies, and how long it is. */
export function line(beat) {
  let yaw = 0.35 + beat * 0.012;
  for (const [b, by] of TUGS) if (beat > b - 0.08) yaw += by * (1 - Math.exp(-(beat - b + 0.08) * 2.6));
  const p = pieceAt(beat), q = beat - p.from; let gap = HELD;
  if (p.kind === 'start') { gap = FAR - 1.02 * smooth(6.5, 9, q); gap += (HELD - gap) * smooth(11.2, 12.2, q); }
  if (p.kind === 'end') gap += 0.5 * smooth(p.down, p.down + 2, q) + (FAR - HELD - 0.5) * smooth(p.down + 4, p.beats - 1.5, q);
  return { yaw, gap };
}

// ———— the night

/** One in `list`, by `n`, leaving out what `no` says if anything else is left. */
function deal(list, n, no = () => false) { const left = list.filter((v) => !no(v)), from = left.length ? left : list; return from[Math.floor(hash(n) * from.length) % from.length]; }
const STARTS = TAPE.filter((p) => p.kind === 'start'), ENDS = TAPE.filter((p) => p.kind === 'end'), DECK = TAPE.filter((p) => !['start', 'end'].includes(p.kind));
const OPENERS = ['corner', 'void', 'pan', 'duel'], CLOSERS = ['snow', 'hall', 'corner', 'prints', 'void', 'giant', 'wheel', 'pan'];
const SHOWS = {
  trade: ['hero', 'close', 'ride', 'prints', 'cutup', 'cutup', 'plates', 'three', 'mirror', 'ride', 'duel', 'snow'],
  flurry: ['tunnel', 'tunnel', 'cutup', 'mirror', 'three', 'ride', 'giant', 'snow'],
  haul: ['void', 'corner', 'giant', 'pan', 'wheel', 'hall', 'snow'],
  one: ['ride', 'plates', 'hero', 'pop', 'giant', 'close'],
};
const BIG = new Set(['hero', 'close', 'ride', 'three', 'giant', 'pop', 'hush', 'mirror']), LITTLE = new Set(['corner', 'void', 'pan', 'snow', 'wheel', 'prints']);

/** Everybody once, in pairs that can be told apart, and nobody from the pair before straight away: round `r` of the night. */
function pairs(s, before) {
  for (let turn = 0; ; turn++) {
    const all = FIGHTERS.map((f, i) => [hash(s + turn * 13.7 + i * 2.39), f.id]).sort((a, b) => a[0] - b[0]).map(([, id]) => id), two = Array.from({ length: all.length >> 1 }, (_, i) => [all[i * 2], all[i * 2 + 1]]);
    if (!two.some(([a, b]) => alike(a, b)) && !two[0].some((id) => before?.includes(id))) return two;
  }
}
/** How many bouts back it can be asked about. */
const KEPT = 24;
export function createNight(seed) {
  const bouts = []; let round = [], made = 0; let lastPieces = [], lastShows = [];
  function make() {
    const n = made, before = bouts[n - 1], s = (seed % 997) * 3.17 + n * 41.3, h = (k) => hash(s + k * 1.618), from = before ? before.from + before.beats : 0;
    const start = deal(STARTS, s + 1), end = deal(ENDS, s + 2), many = 5 + Math.floor(h(3) * 6), rest = many > 5 ? 2 + Math.floor(h(4) * (many - 4)) : -1, list = [start];
    // Dealt with no piece twice in a bout, nor soon after the last; and one place in a longer one to get their breath.
    for (let i = 0; i < many; i++) { const fits = DECK.filter((q) => (i === rest) === (q.kind === 'haul') && !list.includes(q)), p = deal(fits, s + 20 + i * 1.37, (q) => lastPieces.includes(q.i) || (q.kind !== 'trade' && q.kind === list.at(-1).kind)); list.push(p); lastPieces = [...lastPieces, p.i].slice(-13); }
    list.push(end);
    const segs = []; let at = from;
    for (const p of list) {
      const prev = segs.at(-1) ?? before?.segs.at(-1), spin = prev ? prev.spin + line(prev.piece.from + prev.piece.beats - 1e-5).yaw - line(p.from).yaw : hash(s) * 6;
      // (The tape runs on from the one before, if these two are neighbors on it: nothing to join.)
      segs.push({ piece: p, from: at, spin, prev: prev && prev.piece.i !== p.i - 1 ? { piece: prev.piece, spin: prev.spin } : null }); at += p.beats;
    }
    const beats = at - from, winner = end.winner, down = segs.at(-1).from + end.down;
    // Hats: a hard one may take it; the last one does, if it is still on.
    const helmets = [null, null], blows = segs.flatMap((g) => g.piece.blows.map((b) => ({ ...b, beat: b.beat + g.from })));
    blows.forEach((b, i) => {
      b.id = n * 64 + i; b.does = null; const him = 1 - b.who;
      if (b.beat === down) b.does = 'down';
      if (!helmets[him] && b.play !== 'flurry' && (b.does || (b.force >= 0.75 && b.beat - from > 16 && h(50 + i) < 0.4))) { helmets[him] = { beat: b.beat, play: b.play }; b.does ??= 'helmet'; if (b.does === 'helmet') b.force = Math.max(1, b.force); }
    });
    const drops = start.drops.map((b) => b + from);
    const heat = segs.flatMap((g, i) => (g.piece.kind === 'start' ? [[0, 0], [8, 0.35], [12, 0.75]] : g.piece.kind === 'end' ? [[0, 0], [end.down, 1], [end.down + 2, 0.1], [end.down + 8, 0]] : [[0, g.piece.kind === 'haul' ? 0.15 : i < 3 && h(5) < 0.5 ? 0.85 : 1]]).map(([b, v]) => [b + g.from, v]));
    const heatAt = (beat) => heat.findLast(([b]) => b <= beat + 1e-6)?.[1] ?? 0;
    // The kick drum, a pattern to a bar.
    const kicks = segs.flatMap((g) => {
      if (g.piece.kind === 'start') return [0, 4, 6, 8, 10, 10.5, 12, 14, 14.5].map((b) => b + g.from);
      if (g.piece.kind === 'end') return [0, end.down, end.down + 12].map((b) => b + g.from);
      return (g.piece.kind === 'haul' ? [0, 2] : deal([[0, 2], [0, 1.5, 2], [0, 2, 3.5], [0, 0.5, 2], [0, 1, 2, 3]], s + g.from)).map((b) => b + g.from);
    }).filter((b) => !blows.some((q) => q.beat === b));
    const tugs = segs.flatMap((g) => (g.piece.kind === 'haul' ? g.piece.tugs.map(([b]) => b + g.from) : g.piece.hold ? [g.piece.hold + g.from] : []));
    const events = [...blows.map((b) => ({ ...b, kind: 'fist' })), ...kicks.map((beat) => ({ beat, kind: 'kick', force: 0.35 + 0.35 * heatAt(beat) })), ...drops.map((beat, who) => ({ beat, who, kind: 'glove', force: 0.5 }))].sort((a, b) => a.beat - b.beat);

    // Where it is seen from: what goes with what is happening, not lately seen, and not the size of the one before.
    const shows = [], bars = beats / 4, kindOf = (bar) => segs.findLast((g) => g.from <= from + bar * 4).piece.kind, downBar = (down - from) / 4;
    const show = (bar, name, long) => { shows.push({ name, bars: long, from: from / 4 + bar, scene: n * 40 + shows.length, seed: Math.floor(h(200 + bar) * 900), paper: h(300 + bar) }); lastShows = [...lastShows, name].slice(-6); return bar + long; };
    const clash = (name) => lastShows.includes(name) || (BIG.has(name) && BIG.has(lastShows.at(-1))) || (LITTLE.has(name) && LITTLE.has(lastShows.at(-1)));
    let bar = show(0, deal(OPENERS, s + 91, (v) => lastShows.includes(v)), 1);
    while (bar < bars) {
      const of = (list) => deal(list, s + 100 + bar * 2.71, clash), popped = helmets.some((q) => q && q.beat !== down && Math.floor((q.beat - from) / 4) === bar);
      if (bar === 1) bar = show(bar, h(6) < 0.7 ? 'gloves' : of(['close', 'duel', 'hero']), 1);
      else if (bar < 4) bar = show(bar, of(['duel', 'hero', 'close', 'plates', 'prints', 'cutup']), 1);
      else if (bar === downBar - 1) bar = show(bar, h(7) < 0.75 ? 'hush' : 'void', 1);
      else if (bar === downBar) bar = show(bar, 'down', 1);
      else if (bar > downBar) bar = show(bar, of(CLOSERS), Math.min(bars - bar, h(8) < 0.6 ? 2 : 1));
      else if (popped && !lastShows.slice(-3).includes('pop') && h(110 + bar) < 0.8) bar = show(bar, 'pop', 1);
      else { const name = of(SHOWS[kindOf(bar)]); bar = show(bar, name, ['void', 'giant', 'snow', 'hall'].includes(name) && bar + 1 < downBar - 1 && h(120 + bar) < 0.4 ? 2 : 1); }
    }
    const flowFrom = before ? before.flowFrom + before.events.reduce((v, e) => v + e.force * 0.045, 0) : 0;
    if (n % (FIGHTERS.length >> 1) === 0) round = pairs(s + 700, before?.cast);
    bouts[n] = { n, cast: [...round[n % round.length]], from, beats, segs, blows, events, kicks, tugs, drops, helmets, down, winner, loser: 1 - winner, heatAt, shows, flowFrom, tune: Math.floor(h(10) * 1e6) }; made++; delete bouts[n - KEPT];
  }
  const night = {
    bout(n) { while (made <= n) make(); return bouts[Math.max(n, made - KEPT, 0)]; },
    /** The bout at a beat of the night. */
    at(beat) { let n = made - 1; while (n < 0 || bouts[n].from + bouts[n].beats <= beat + 1e-6) { make(); n = made - 1; } while (bouts[n - 1] && bouts[n].from > beat + 1e-6) n--; return bouts[n]; },
    /** The scene at a bar of the night. */
    show(bar) { const b = night.at(bar * 4); return b.shows.findLast((s) => s.from <= bar + 1e-6); },
    /** Where on the tape a second of the night is: { t, spin }, and while two pieces are joined { was: { t, spin }, k: how much of the new one }. */
    where(t) {
      const beat = Math.max(0, t / BEAT), g = night.at(beat).segs.findLast((s) => s.from <= beat + 1e-6), into = beat - g.from, spot = { t: (g.piece.from + into) * BEAT, spin: g.spin };
      if (g.prev && into < 0.5) { const p = g.prev; spot.was = { t: (p.piece.from + p.piece.beats + into) * BEAT, spin: p.spin }; spot.k = smooth(-0.02, 0.5, into); }
      return spot;
    },
    /** The beats in a bar of the night a cut may fall on: where the fists are. */
    accents(bar) { const b = night.at(bar * 4), all = [...new Set(b.blows.map((q) => q.beat - bar * 4))].filter((q) => q > 0 && q < 4 && Number.isInteger(q)); return all.length ? all : [2]; },
  };
  return night;
}
