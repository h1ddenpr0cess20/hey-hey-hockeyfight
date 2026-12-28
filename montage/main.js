/**
 * Hey, Hey, Hockey Fight! at midnight. Two men in one knot, on an empty page, and the page is ice: printed in the two colors they play in.
 * The fight is the drum kit. fight.js deals what happens, two new fighters to a bout, for as long as it is left on; this says where it is
 * seen from, and what it does to the paper.
 */
import { BEAT, BLUE, RATE, RED, createNight } from './fight.js';
import { FIGHTERS, alike, fighter } from './cast.js';
import { SCENES, clamp01, createMontage, ease, hash, lens, mix } from './montage.js';
import { createPage } from './page.js';
import { createPress } from './press.js';
import { unpack } from './lump.js';
import { createBand, record } from './band.js';

const el = (id) => document.getElementById(id), canvas = el('page'), said = el('said'), asks = new URLSearchParams(location.search), still = asks.has('still');
const ICE = '#e6f1f5', DARK = [0.07, 0.06, 0.17], WHITE = [1, 1, 1], css = (c) => `rgb(${c.map((v) => Math.round(v * 255)).join(' ')})`, DARK_INK = css(DARK), FILM = 120;

// ———— what is loaded

const got = {};
function tell() { const mb = Object.values(got).reduce((a, b) => a + b, 0) / 1e6; said.textContent = `Flooding the ice: ${mb.toFixed(1)} MB in`; }
async function load(name) {
  const r = await fetch(new URL(`./data/${name}`, import.meta.url));
  if (!r.ok) throw new Error(`${name} did not come (${r.status})`);
  const parts = [], reader = r.body.getReader();
  for (;;) { const { done, value } = await reader.read(); if (done) break; parts.push(value); got[name] = (got[name] ?? 0) + value.length; tell(); }
  return new Blob(parts);
}

const json = async (name) => unpack(JSON.parse(await (await load(name)).text())), picture = (blob) => createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
/** A fighter, and the pictures on him. */
async function body(id) { const m = await json(`${id}.json`); return [m, await picture(new Blob([m.view(Uint8Array, m.sheet)], { type: 'image/png' }))]; }

async function start() {
  // (A film or a still is of the same night every time; anybody watching gets one of their own.)
  const seed = asks.has('seed') ? Number(asks.get('seed')) || 0 : still ? 7 : crypto.getRandomValues(new Uint32Array(1))[0] % 1e6, night = createNight(seed), page = createPage(canvas, { paper: ICE, copies: 7 });
  const bodies = new Map(), firsts = still ? FIGHTERS.map((f) => f.id) : night.bout(0).cast;
  const [fight, skin] = await Promise.all([json('fight.json'), load('skin.webp').then(picture), ...firsts.map(async (id) => bodies.set(id, await body(id)))]);
  let press = null;
  /** The press; and again, if the graphics card went away and came back. */
  function setUp() { press = createPress({ fight, skin, rate: RATE, where: night.where }); for (const [m, sheet] of bodies.values()) press.add(m, sheet); on = ''; }
  const joint = (...a) => press.joint(...a);

  // ———— who is on

  let bout = night.bout(0), on = '', blows = [], ink = [WHITE, WHITE];
  /** The bout at a second of the night, its two men on the press, and where every fist of it lands. */
  function step(t) {
    const b = night.at(t / BEAT);
    // (Somebody who has not come yet has his place taken by somebody who has.)
    if (b !== bout || !on) b.cast.forEach((id, i) => { if (!bodies.has(id)) b.cast[i] = [...bodies.keys()].find((v) => v !== b.cast[1 - i] && !alike(v, b.cast[1 - i])) ?? bout.cast.find((v) => v !== b.cast[1 - i]); });
    bout = b;
    const now = `${b.n} ${b.cast}`;
    if (now === on) return;
    on = now; press.cast(b.cast); ink = b.cast.map((id) => fighter(id).ink);
    blows = b.blows.map((q) => {
      const at = q.beat * BEAT, S = (q.side === 'right') !== (q.play === 'jab') ? 'R' : 'L', fist = joint(q.who, `middle1${S}`, at), jaw = joint(1 - q.who, 'jaw', at, [0, -0.02, 0.05]);
      return { ...q, t: at, S, at: fist.map((v, a) => (v + jaw[a]) / 2) };
    });
    on_.forEach((f) => f());
  }
  const on_ = [];
  setUp();
  /** How strong what `kind` set off still is, `tau` after. */
  const feel = (kind, t, tau) => bout.events.reduce((v, e) => { const age = t - e.beat * BEAT; return e.kind === kind && age >= -1e-6 && age < tau * 8 ? Math.max(v, e.force * Math.exp(-age / tau)) : v; }, 0);

  // ———— where to look: it moves with them, a little behind

  const parts = {
    red: { at: [0, 0, 0], radius: 0.23, fov: 42 }, blue: { at: [0, 0, 0], radius: 0.23, fov: 42 }, fists: { at: [0, 0, 0], radius: 0.3, fov: 54, roll: 0.12 },
    number: { at: [0, 0, 0], radius: 0.4, fov: 40 }, skates: { at: [0, 0, 0], radius: 0.38, fov: 62, roll: -0.16 },
  };
  const center = [0, 1, 0], add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k), avg = (...l) => l[0].map((_, i) => l.reduce((n, p) => n + p[i], 0) / l.length);
  const smoothed = (m, name, t, by, wide = 0.22) => avg(...[-1, -0.5, 0, 0.5, 1].map((k) => joint(m, name, t + k * wide, by)));
  let across = [0, 0, 1], aside = [1, 0, 0], beatNow = 0, timeNow = 0;
  function follow(t) {
    const h = [RED, BLUE].map((m) => smoothed(m, 'hips', t)), d = add(h[1], h[0], -1), l = Math.hypot(d[0], d[2]) || 1;
    across = [d[0] / l, 0, d[2] / l]; aside = [across[2], 0, -across[0]];
    const heads = [RED, BLUE].map((m) => smoothed(m, 'head', t, [0, 0.07, 0.03])), way = (a, b, y) => [across[0] * a + aside[0] * b, y, across[2] * a + aside[2] * b];
    Object.assign(parts.red, { at: heads[0], from: way(0.42, 1, 0.05) }); Object.assign(parts.blue, { at: heads[1], from: way(-0.42, -1, 0.02) });
    Object.assign(parts.fists, { at: avg(smoothed(RED, 'handL', t), smoothed(BLUE, 'handL', t), avg(...heads)), from: way(0.15, 1, -0.45) });
    const m = bout.n % 2; Object.assign(parts.number, { at: add(smoothed(m, 'chest', t), [0, 0.08, 0]), from: way(m ? 1 : -1, 0.35, 0.1) });
    Object.assign(parts.skates, { at: add(avg(...[RED, BLUE].flatMap((m) => ['footL', 'footR'].map((b) => smoothed(m, b, t)))), [0, 0.06, 0]), from: way(0.5, 1, -0.35) });
    const mid = avg(...h, ...heads); center[0] = mid[0]; center[2] = mid[2]; center[1] = mix(mid[1], 1, 0.45) - 0.1;
  }

  // ———— scenes only these two could have

  /** The hardest fist of the bar we are in. */
  const best = () => { const bar = Math.floor(beatNow / 4 + 1e-6); return blows.filter((b) => Math.floor(b.beat / 4) === bar).sort((a, b) => b.force - a.force)[0]; };
  const scenes = {
    ...SCENES,
    /** Gloves off, from under them: they fall past the eye. */
    gloves: { bars: 1, make: ({ t, side, tall }) => ({ views: [{ at: add(add(center, aside, side * mix(1.1, 0.8, t)), [0, -1.12, 0]), look: add(center, [0, 0.12, 0]), fov: 88, roll: side * mix(0.3, 0.12, t), x: tall ? 0 : side * 0.12, y: -0.05, k: tall ? 0.44 : 1.05 }] }) },
    /** Flat on, the two of them at arm's length and a page of nothing between their outlines. */
    duel: { bars: 1, make: ({ t, side, tall }) => ({ views: [{ at: add(center, aside, side * 3.4), look: center, fov: 36, roll: 0, x: side * mix(-0.1, 0.1, t), y: -0.04, k: tall ? 0.62 : 0.92 }] }) },
    /** On the end of the arm: the eye is behind the fist, all the way in. */
    ride: { bars: 1, make: ({ tall }) => {
      const b = best() ?? blows.find((q) => q.beat >= beatNow) ?? blows.at(-1), way = b.who === RED ? 1 : -1, w = 0.05, fist = avg(...[-1, 0, 1].map((k) => joint(b.who, `hand${b.S}`, timeNow + k * w))), jaw = smoothed(1 - b.who, 'head', Math.min(timeNow, b.t + 0.3), [0, 0.03, 0.03], 0.1);
      return { views: [{ at: add(add(add(fist, across, -0.42 * way), aside, (b.S === 'R' ? 1 : -1) * way * -0.13), [0, 0.16, 0]), look: jaw, fov: 78, roll: way * 0.1, x: tall ? 0 : way * 0.12, y: 0, k: tall ? 0.85 : 1.15 }] };
    } },
    /** The two plates apart, each man by himself on his own, and brought together by the first good one. */
    plates: { bars: 1, make: ({ beat, side, tall }) => {
      const first = blows.find((b) => b.beat >= Math.floor(beatNow / 4 + 1e-6) * 4 + 0.9)?.beat ?? Math.floor(beatNow / 4 + 1e-6) * 4 + 1, u = clamp01(beat / (first - Math.floor(beatNow / 4 + 1e-6) * 4)), apart = (1 - u ** 5) * (tall ? 0.42 : 0.46) + 0.05 * Math.exp(-Math.max(0, beat - (first - Math.floor(beatNow / 4 + 1e-6) * 4)) * 3) * (u >= 1);
      return { views: [0, 1].map((m) => ({ at: add(center, aside, 3.1), look: center, fov: 40, roll: 0, x: tall ? 0 : (m ? 1 : -1) * apart, y: tall ? (m ? 1 : -1) * apart : -0.03, k: tall ? 0.62 : 0.98, only: m })), blend: 'multiply', side };
    } },
    /** Three at once is a crowd on a phone: there, one. */
    three: { bars: 1, make: (o) => (o.tall ? SCENES.close : SCENES.three).make(o) },
    /** A helmet gone, straight up: from underneath, close. */
    pop: { bars: 1, make: ({ t, side, tall }) => ({ views: [{ at: add(add(center, aside, side * mix(0.95, 1.15, t)), [across[0] * 0.2, mix(-0.75, -0.55, t), across[2] * 0.2]), look: add(center, [0, 0.55, 0]), fov: 76, roll: side * mix(-0.25, 0.12, ease(t)), x: tall ? 0 : side * 0.14, y: -0.1, k: tall ? 0.9 : 1.12 }] }) },
    /** Nothing happens. The fist that is going to end it, very near, and the man it is for, far off. */
    hush: { bars: 1, make: ({ t, side, tall }) => ({ views: [{ ...part(bout.winner === RED ? 'red' : 'blue', t * 0.7, side, 0.66), x: tall ? 0 : side * 0.36, k: tall ? 0.95 : 1.12 }] }) },
    /** Down he goes, and the eye is where he is going. */
    down: { bars: 1, make: ({ t, tall }) => { const b = smoothed(bout.loser, 'chest', timeNow, null, 0.12); return { views: [{ at: [b[0] + aside[0] * mix(0.7, 0.3, t) + across[0] * 0.5, mix(-1.25, -0.42, ease(t)), b[2] + aside[2] * mix(0.7, 0.3, t) + across[2] * 0.5], look: add(b, [0, mix(0.25, 0.5, t), 0]), fov: 82, roll: mix(-0.3, 0.55, ease(t)), x: 0, y: tall ? 0 : -0.06, k: tall ? 0.8 : 1.1 }] }; } },
    /** From straight above, six of them: a snowflake. */
    snow: { bars: 2, trippy: true, make: ({ t, side, tall }) => ({ views: [{ at: add(center, [0.01, 4, 0.02]), look: center, fov: 38, roll: side * t * 1.4, x: 0, y: tall ? 0.36 : 0.56, k: tall ? 0.24 : 0.44 }], effect: 'wheel', turn: -side * t * 0.9, blend: 'multiply' }) },
    /** Shapes of them, one inside another, let go on the beat and coming past: flat, in all the inks. */
    tunnel: { bars: 1, trippy: true, make: ({ t, beat, side, tall }) => {
      const now = Math.floor(beat * 2 + 1e-6), into = beat * 2 - now, eye = { at: add(center, aside, side * 3.2), look: center, fov: 40, roll: side * mix(-0.15, 0.25, t), x: 0, y: 0 }, first = tall ? 0.36 : 0.5;
      const flats = Array.from({ length: 7 }, (_, i) => 6 - i).map((i) => ({ ...eye, roll: eye.roll + side * 0.13 * (i + into), k: first * 1.42 ** (i + into), ago: 0.06 * (i + into), flat: [ink[RED], WHITE, ink[BLUE], DARK][(((i - now) % 4) + 4) % 4] }));
      return { views: [...flats, { ...eye, k: first }] };
    } },
  };
  /** A part near to, by hand: `near` 1 is as the montage would have it. */
  function part(name, t, m, near = 1) { const p = parts[name], fov = p.fov, d = (mix(1.35, 1.1, t) * p.radius * near) / Math.tan((fov * Math.PI) / 360), l = Math.hypot(...p.from); return { at: add(p.at, p.from, d / l), look: p.at, fov, roll: m * 0.05 }; }

  /** Left to itself it is directed; or somebody may have one camera, and keep it. */
  let camera = '';
  const show = (bar) => { const s = night.show(bar); if (!camera) return s; const from = Math.max(s.from, bar - (bar % 2)), bars = 2; return { ...s, name: camera, from, bars, scene: 1e6 + from, seed: Math.floor(hash(from + 3) * 900) }; };
  const montage = createMontage({ center, radius: 1.12, parts, show, scenes, facing: (beat) => { const a = joint(RED, 'hips', beat * BEAT), b = joint(BLUE, 'hips', beat * BEAT); return Math.atan2(b[2] - a[2], -(b[0] - a[0])); } });
  /** The paper: ice, but for a few. (What is printed over itself has to be on ice.) */
  function paperOf(plan) {
    const p = night.show(Math.floor(beatNow / 4 + 1e-6)).paper, one = css(ink[p * 40 < 20 ? 0 : 1]);
    if (['prints', 'plates', 'snow', 'gloves', 'duel'].includes(plan.name)) return ICE;
    if (plan.name === 'down') return css(ink[bout.winner]);
    if (plan.name === 'ride') return css(ink[1 - (best()?.who ?? 0)]);
    if (plan.name === 'pop') return one;
    if (['tunnel', 'giant'].includes(plan.name)) return p < 0.75 ? DARK_INK : one;
    return p % 0.5 < 0.32 ? ICE : p % 0.5 < 0.42 ? DARK_INK : one;
  }

  // ———— how much

  const AMOUNTS = { clean: 0, lines: 1, fried: 2.3 };
  let amount = 1, knocks = [];

  /** What is in the air at `t`: where it was when it came off, thrown, and turning. There is no ice for it to land on. */
  function flying(t) {
    const list = [];
    const toss = (man, set, bone, at, v, spin) => {
      const age = t - at;
      if (age < 0 || age > 2.4) return;
      const [x, y, z] = joint(man, bone, at, [0, bone === 'head' ? 0.12 : -0.05, 0]), a = age * Math.hypot(...spin), [ux, uy, uz] = spin.map((s) => s / Math.hypot(...spin)), c = Math.cos(a), s = Math.sin(a), k = 1 - c;
      const R = [c + ux * ux * k, uy * ux * k + uz * s, uz * ux * k - uy * s, ux * uy * k - uz * s, c + uy * uy * k, uz * uy * k + ux * s, ux * uz * k + uy * s, uy * uz * k - ux * s, c + uz * uz * k];
      const p = [x + v[0] * age, y + v[1] * age - 4.4 * age * age, z + v[2] * age];
      list.push({ man, set, at, fly: [R[0], R[1], R[2], 0, R[3], R[4], R[5], 0, R[6], R[7], R[8], 0, p[0] - R[0] * x - R[3] * y - R[6] * z, p[1] - R[1] * x - R[4] * y - R[7] * z, p[2] - R[2] * x - R[5] * y - R[8] * z, 1] });
    };
    for (const m of [RED, BLUE]) {
      const at = bout.drops[m] * BEAT, w = m ? -1 : 1;
      toss(m, 'gloveL', 'handL', at, [aside[0] * 0.9 * w, 1.3, aside[2] * 0.9 * w], [5, 3, 2]); toss(m, 'gloveR', 'handR', at, [aside[0] * -0.8 * w, 1.7, aside[2] * -0.8 * w], [-4, 5, -3]);
      const b = bout.helmets[m]; if (b && !fighter(bout.cast[m]).bare) toss(m, 'helmet', 'head', b.beat * BEAT, [across[0] * -0.7 * w + aside[0] * 0.5, b.play === 'uppercut' ? 3.6 : 2.7, across[2] * -0.7 * w + aside[2] * 0.5], [6, 4, 5]);
    }
    return list;
  }
  const wears = (m) => ['body', ...(beatNow < bout.drops[m] - 1e-6 ? ['gloveL', 'gloveR', 'sleeved'] : ['bare']), !fighter(bout.cast[m]).bare && beatNow < (bout.helmets[m]?.beat ?? Infinity) - 1e-6 ? 'helmet' : 'hair'];
  const inkOf = (m) => css(ink[m]);

  /** A stroke with points at both ends, `w` wide in the middle. */
  function stroke(g, pts, w, color) {
    if (pts.length < 2) return;
    const L = [], R = [];
    pts.forEach(([x, y], i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, h = (w / 2) * Math.sin((Math.PI * (i + 0.15)) / (pts.length - 0.7)); L.push([x - (dy / l) * h, y + (dx / l) * h]); R.push([x + (dy / l) * h, y - (dx / l) * h]); });
    g.beginPath(); [...L, ...R.reverse()].forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fillStyle = color; g.fill();
  }
  /** What a fist does to the air: drawn in his own ink, over the two of them. */
  function marks(g, view, W, H, zoom, paper) {
    if (!amount) return;
    const to = lens(view, W, H, zoom), px = Math.min(W, H) / 900, tick = Math.floor(timeNow * 12), much = Math.min(1.5, amount), light = paper !== ICE;
    for (const b of blows) {
      const age = timeNow - b.t;
      if (age < -0.12 || age > 1) continue;
      if (view.only !== undefined && view.only !== b.who) continue;
      const mine = paper === inkOf(b.who) ? '#fff' : inkOf(b.who), his = paper === inkOf(1 - b.who) ? '#fff' : inkOf(1 - b.who);
      // The way the fist came.
      if (age < 0.1) for (let j = 0; j < 4; j++) {
        const end = Math.min(timeNow, b.t + 0.02), from = end - 0.11 * (1 - 0.16 * j), pts = [];
        if (age > 0.02 + j * 0.02) continue;
        for (let k = 0; k <= 8; k++) { const p = to(joint(b.who, `middle1${b.S}`, mix(from, end, k / 8), [0, (j - 1.5) * 0.035, 0])); if (p) pts.push(p); }
        if (pts.length > 4) stroke(g, pts, Math.min(26 * px, pts[4][2] * 0.022 * (1 - 0.12 * j)), mine);
      }
      if (age < 0) continue;
      const at = to(b.at); if (!at) continue;
      const [x, y, u] = at;
      if (age < 0.22) {
        // Spikes, off it.
        const n = 9 + Math.round(b.force * 7), grow = 1 - Math.exp(-age / 0.03), fade = 1 - age / 0.22;
        for (let j = 0; j < n; j++) { const a = ((j + hash(b.id * 31 + j + tick)) / n) * 2 * Math.PI, r = u * (0.13 + 0.1 * grow), l = u * b.force * much * (0.12 + 0.3 * hash(b.id * 17 + j)) * grow; stroke(g, [0, 0.33, 0.66, 1].map((k) => { const q = r + l * (mix(1 - fade, 1, k)); return [x + Math.cos(a) * q, y + Math.sin(a) * q]; }), Math.min(22 * px, u * 0.03 * b.force) * fade, j % 3 ? mine : light ? '#fff' : DARK_INK); }
      }
      // Drops: he bleeds what he is printed in.
      const drops = Math.round(14 * b.force * much);
      const away = (b.who === RED ? 1 : -1);
      for (let j = 0; j < drops; j++) {
        const h = (k) => hash(b.id * 91 + j * 7 + k), s = 1 + 2.4 * h(1), v = [across[0] * away * s * (0.4 + h(2)) + (h(3) - 0.5) * 2.2, 0.6 + 2.6 * h(4), across[2] * away * s * (0.4 + h(2)) + (h(5) - 0.5) * 2.2];
        const p = (q) => to([b.at[0] + v[0] * q, b.at[1] + v[1] * q - 3.4 * q * q, b.at[2] + v[2] * q]), a = p(age), z = p(Math.max(0, age - 0.035));
        if (!a || !z) continue;
        const r = a[2] * (0.004 + 0.011 * h(6) ** 2) * (1 - age) ** 0.6;
        if (r < 0.4 || r > 40 * px) continue;
        g.lineCap = 'round'; g.lineWidth = 2 * r; g.strokeStyle = his; g.beginPath(); g.moveTo(z[0], z[1]); g.lineTo(a[0] + 0.01, a[1]); g.stroke();
      }
    }
  }
  /** The ice, cracked from (x, y), and closing again. */
  function crack(g, W, H, x, y, age, force, n, color) {
    const far = Math.hypot(W, H), grow = 1 - Math.exp(-age / 0.045), heal = clamp01((age - 0.12) / (0.35 + 0.3 * force)) ** 1.6;
    if (heal >= 1) return;
    const many = Math.round(6 + 5 * force);
    for (let j = 0; j < many; j++) {
      const a0 = ((j + 0.7 * hash(n * 13 + j)) / many) * 2 * Math.PI, pts = []; let a = a0, r = far * 0.05, px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
      const limit = far * grow * (0.5 + 0.5 * hash(n + j * 3)) * Math.min(1, force);
      for (let k = 0; k < 16 && r < limit; k++) { if (r > far * heal) pts.push([px, py]); const step = far * (0.03 + 0.05 * hash(n * 7 + j * 19 + k)); a = a0 + (hash(n * 3 + j * 11 + k) - 0.5) * 1.1; px += Math.cos(a) * step; py += Math.sin(a) * step; r += step; if (k === 4 || k === 8) { const c = a + (hash(j + k) > 0.5 ? 0.8 : -0.8), s = far * 0.07 * (1 - heal); if (r > far * heal) stroke(g, [[px, py], [px + Math.cos(c) * s, py + Math.sin(c) * s], [px + Math.cos(c + 0.3) * s * 1.7, py + Math.sin(c + 0.3) * s * 1.7]], far * 0.0028, color); } }
      stroke(g, pts, far * (0.0035 + 0.004 * hash(j + n)) * Math.min(1.3, force) * (1 - heal * 0.6), color);
    }
  }

  // ———— a moment, drawn

  function seek(total) {
    timeNow = Math.max(0, total); beatNow = timeNow / BEAT; step(timeNow);
    const { width: W, height: H } = canvas, tall = W < H, t = timeNow, size = Math.min(W, H);
    press.size(W, H); follow(t);
    const plan = montage.plan(beatNow, { tall, accents: night.accents }), paper = paperOf(plan), gear = flying(t);
    if (!amount) { plan.effect = null; plan.views = plan.views.filter((v) => !v.flat); if (plan.name === 'snow') Object.assign(plan.views[0], { y: 0, k: tall ? 0.6 : 1 }); if (plan.name === 'tunnel') plan.views[0].k = tall ? 0.6 : 0.95; }
    press.pose(t, gear);
    let last = -1; blows.forEach((b, i) => { if (b.t <= t + 1e-6) last = i; });
    const hit = blows[last] ?? { at: [0, 1.2, 0], force: 0, t: 0 }, was = blows[last - 1] ?? { at: [0, 1.2, 0] }, age = t - hit.t;
    const flow = bout.flowFrom + t * 0.05 + bout.events.reduce((n, e) => n + (e.beat * BEAT <= t ? e.force * 0.045 * (1 - Math.exp((e.beat * BEAT - t) / 0.12)) : 0), 0);
    const low = feel('kick', t, 0.07), sharp = feel('fist', t, 0.07), out = feel('fist', t, 0.15), tick = Math.floor(t * 12), a0 = Math.min(1.6, amount);
    const ang = hash(last * 3.7 + 9) * 2 * Math.PI, off = amount * (0.016 * out + 0.0012) + (amount > 2 ? 0.005 * (1 + Math.sin(t * 1.7)) : 0), sx = (Math.cos(ang) * off * size) / W, sy = (Math.sin(ang) * off * size) / H, zoom = a0 * (0.035 * low + 0.05 * sharp);
    const inks = { red: ink[RED], blue: ink[BLUE], dark: DARK, paper: WHITE }, look = { wears, gear, inks, seed: tick, boil: amount ? 1 + 0.5 * (amount > 2) : 0, zoom, unit: size / 900 * (amount ? 1 : 0.85), slip: [[sx, sy], [-sx * 0.8, -sy]],
      rings: { hit: [...hit.at, hit.force * Math.exp(-age / 0.22) * Math.min(1, a0)], was: [...was.at, 0], front: age * 4.2 + 0.02, flow, shock: 0.022 * amount } };
    let posed = 0;
    const draw = (g, view) => { const ago = view.ago ?? 0; if (ago !== posed) { press.pose(Math.max(0, t - ago), gear); posed = ago; } press.draw(view, look); g.drawImage(press.canvas, 0, 0); if (!view.flat) marks(g, view, W, H, zoom, paper); };
    const spot = (p) => { const v = plan.views[0], q = lens(v, W, H, zoom)(p); return q ? [q[0], q[1]] : [W / 2, H / 2]; }, color = paper === ICE ? '#9cc3d6' : paper === DARK_INK ? '#3a3a66' : 'rgb(255 255 255 / 0.55)';
    const mine = knocks.map((k) => ({ ...k, age: (performance.now() - k.at) / 1000 })).filter((k) => k.age < 1), thud = mine.reduce((v, k) => Math.max(v, Math.exp(-k.age / 0.07)), 0);
    page.print(plan, draw, {
      paper, mix: plan.blend && paper === ICE && plan.effect ? plan.blend : 'source-over',
      jolt: { x: a0 * 0.008 * (sharp * (tick % 2 ? 1 : -1) + thud), y: a0 * 0.012 * low, turn: a0 * 0.008 * sharp * (last % 2 ? 1 : -1) },
      under: (g) => { if (amount) blows.forEach((b) => { const q = t - b.t; if (q >= 0 && q < 0.9 && b.force * a0 > 0.95) crack(g, W, H, ...spot(b.at), q, b.force * Math.min(1.2, a0), b.id, color); }); for (const k of mine) crack(g, W, H, k.x * W, k.y * H, k.age, 1.2, k.n, color); },
    });
  }

  const cuts = []; for (let n = 0; night.bout(n).from * BEAT < FILM; n++) cuts.push(...night.bout(n).shows.map((q) => q.from * 4 * BEAT).filter((t) => t < FILM));
  window.film = { canvas, duration: FILM, cuts, night, reset: page.reset, seek, sound: (rate) => record(rate, night, FILM), set amount(v) { amount = AMOUNTS[v]; }, set camera(v) { camera = v; }, name: (t) => show(Math.floor(t / BEAT / 4 + 1e-6)).name };

  // ———— the page it is on

  let scale = 1;
  const fit = () => { const d = Math.min(2, devicePixelRatio || 1), box = canvas.getBoundingClientRect(), k = Math.min(1, Math.sqrt(3.2e6 / Math.max(1, box.width * d * box.height * d))) * scale; const w = Math.max(2, Math.round(box.width * d * k)), h = Math.max(2, Math.round(box.height * d * k)); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } };
  fit(); new ResizeObserver(() => { fit(); if (!playing) seek(now); }).observe(canvas);

  const keep = (k, v) => { try { localStorage.setItem(`midnight-${k}`, v); } catch {} }, kept = (k) => { try { return localStorage.getItem(`midnight-${k}`); } catch { return null; } };
  let playing = true, now = 0, anchor = 0, base = 0, audio = null, band = null, done = 0, loud = false, pace = 1;
  const wall = () => performance.now() / 1000, heard = () => audio.currentTime - (audio.outputLatency || audio.baseLatency || 0), volume = () => el('volume').value / 100;
  /** Starts the clock again from `now`: by what is heard, if anything is. */
  function set() { base = now; if (audio) band?.quiet(audio.currentTime); if (loud && playing) { band = createBand(audio, audio.destination, night, () => pace); band.volume(volume()); anchor = audio.currentTime + 0.12; done = Math.ceil((now / BEAT) * 4 - 1e-6) / 4; ahead(); } else { band = null; anchor = wall(); } }
  const clock = () => (loud ? Math.max(base, base + (heard() - anchor) * pace) : base + (wall() - anchor) * pace);
  /** The music for the next third of a second. (`done` is in beats.) */
  function ahead() {
    if (!loud || !playing || !band) return;
    if (audio.state !== 'running') { audio.resume().catch(() => {}); return; }
    const until = (base + (audio.currentTime + 0.35 - anchor) * pace) / BEAT;
    // (Somebody was away: what was missed is missed.)
    if (until - done > 8) done = Math.floor(until);
    while (done < until) { band.play(done, done + 0.5, (q) => Math.max(audio.currentTime, anchor + (q * BEAT - base) / pace)); done += 0.5; }
  }
  setInterval(ahead, 60);
  const say = () => { el('play').textContent = playing ? 'Pause' : 'Play'; el('sound').textContent = loud ? 'Sound off' : 'Sound on'; };
  function play(yes) { if (yes === playing) return; if (!yes) now = clock(); playing = yes; set(); say(); }
  async function sound(yes) {
    now = playing ? clock() : now;
    if (yes) { audio ??= new (window.AudioContext || window.webkitAudioContext)(); try { await audio.resume(); } catch { return; } if (playing) now = clock(); }
    loud = yes; set(); say();
  }
  /** To a second of the night, now. */
  function go(t) { now = t; page.reset(); set(); if (!playing) seek(now); }
  const next = () => go((bout.from + bout.beats) * BEAT), back = () => go(night.bout(Math.max(0, bout.n - (now - bout.from * BEAT < 3 ? 1 : 0))).from * BEAT);

  // Who is on: said here as they come, and here is where to send somebody else on, now, in the middle of it.
  const corners = [el('left'), el('right')];
  for (const c of corners) for (const f of FIGHTERS) c.append(new Option(f.name, f.id));
  on_.push(() => { corners.forEach((c, i) => { c.value = bout.cast[i]; for (const o of c.options) o.disabled = o.value === bout.cast[1 - i]; }); el('strip').style.setProperty('--red', css(ink[RED])); el('strip').style.setProperty('--blue', css(ink[BLUE])); });
  const coming = new Map();
  /** A fighter's file, once. */
  const fetched = (id) => { if (bodies.has(id)) return Promise.resolve(); if (!coming.has(id)) coming.set(id, body(id).then((b) => { bodies.set(id, b); press.add(...b); }).finally(() => coming.delete(id))); return coming.get(id); };
  corners.forEach((c, i) => { c.onchange = async () => { const id = c.value, here = bout; try { await fetched(id); } catch { c.value = bout.cast[i]; return; } if (here === bout && here.cast[1 - i] !== id) here.cast[i] = id; on = ''; if (!playing) seek(now); }; });
  // (The rest of them, in the order they are wanted.)
  (async () => { for (const id of new Set([1, 2, 3, 4, 5].flatMap((n) => night.bout(n).cast).concat(FIGHTERS.map((f) => f.id)))) for (let turn = 0; turn < 3; turn++) try { await fetched(id); break; } catch { await new Promise((f) => setTimeout(f, 2000 * (turn + 1))); } })();

  function live(yes) { document.body.classList.toggle('live', yes); fit(); }
  el('play').onclick = () => play(!playing); el('sound').onclick = () => sound(!loud); el('next').onclick = next; el('back').onclick = back; el('live').onclick = () => live(true);
  el('volume').oninput = () => { band?.volume(volume()); keep('volume', el('volume').value); if (!loud && volume()) sound(true); };
  el('tempo').oninput = () => { now = playing ? clock() : now; pace = el('tempo').value / 120; set(); };
  el('camera').onchange = () => { camera = el('camera').value; page.reset(); if (!playing) seek(now); };
  el('ink').onchange = () => { amount = AMOUNTS[el('ink').value]; keep('ink', el('ink').value); page.reset(); if (!playing) seek(now); };
  canvas.onpointerdown = (e) => { const r = canvas.getBoundingClientRect(); if (document.body.classList.contains('live')) live(false); knocks = [...knocks.slice(-3), { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height, at: performance.now(), n: 200 + Math.floor(e.timeStamp) % 997 }]; if (loud && band) band.knock(audio.currentTime); };
  addEventListener('keydown', (e) => { if (e.ctrlKey || e.metaKey || e.altKey || /SELECT|INPUT/.test(e.target.tagName)) return; const k = e.key.toLowerCase(); if (k === ' ' && e.target.tagName !== 'BUTTON') { e.preventDefault(); play(!playing); } else if (k === 'm') sound(!loud); else if (k === 'n' || k === 'arrowright') next(); else if (k === 'arrowleft') back(); else if (k === 's') live(!document.body.classList.contains('live')); else if (k === 'escape') live(false); });
  // (Out of sight it waits, unless it is somebody's stream.)
  let hid = false;
  document.addEventListener('visibilitychange', () => { if (document.body.classList.contains('live')) return; if (document.hidden) { hid = playing; play(false); } else if (hid) play(true); });

  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, much = still ? 'lines' : calm ? 'clean' : kept('ink') in AMOUNTS ? kept('ink') : 'lines';
  amount = AMOUNTS[much]; el('ink').value = much; el('volume').value = kept('volume') ?? 80;
  said.hidden = true; el('strip').hidden = still; say(); fit();
  if (still) { seek(0); return; }
  if (calm) playing = false;
  if (asks.has('stream')) { live(true); sound(true); }
  set(); seek(0);
  let slow = 0, before = 0, frames = 0, tried = 0;
  requestAnimationFrame(function loop(ms) {
    requestAnimationFrame(loop);
    // (The graphics card may go away. The press is built again until it stays.)
    if (press.lost) { if (ms - tried > 2000) { tried = ms; try { setUp(); page.reset(); } catch (e) { console.warn(e); } } if (press.lost) return; }
    // (A computer that can not keep up is given fewer pixels.)
    const dt = ms - before; before = ms;
    if (playing && dt < 400) { frames++; slow += dt; if (frames === 50) { if (slow / 50 > 26 && scale > 0.45) { scale *= 0.8; fit(); } frames = slow = 0; } }
    if (playing) now = clock(); else if (!knocks.some((k) => performance.now() - k.at < 1200)) return;
    seek(now);
  });
}
start().catch((e) => { console.error(e); said.hidden = false; said.textContent = `The ice is bad tonight. ${e.message}`; });
