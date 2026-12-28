/**
 * Hey, Hey, Hockey Fight! at midnight. Two men in one knot, on an empty page, and the page is ice: printed in the two colors that are
 * painted under it. The fight is the drum kit. fight.js says what happens; this says where it is seen from, and what it does to the paper.
 */
import { BEAT, BEATS, BLOWS, BLUE, DOWN, DROPS, EVENTS, HELMETS, RATE, RED, accents } from './fight.js';
import { SCENES, clamp01, createMontage, ease, hash, lens, mix, pick } from './montage.js';
import { createPage } from './page.js';
import { bytesOf, createPress, unpack } from './press.js';
import { createBand, record } from './band.js';

const el = (id) => document.getElementById(id), canvas = el('page'), said = el('said'), still = new URLSearchParams(location.search).has('still');
const ICE = '#e6f1f5', INK = { red: [0.86, 0.05, 0.16], blue: [0.05, 0.27, 0.8], dark: [0.07, 0.06, 0.17], paper: [1, 1, 1] };
const css = (c) => `rgb(${c.map((v) => Math.round(v * 255)).join(' ')})`, RED_INK = css(INK.red), BLUE_INK = css(INK.blue), DARK_INK = css(INK.dark), LENGTH = BEATS * BEAT;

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

async function start() {
  const [bin, skin, sheet] = await Promise.all([load('fight.json').then(async (b) => bytesOf(JSON.parse(await b.text()))), ...['skin.webp', 'prints.png'].map((n) => load(n).then((b) => createImageBitmap(b, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })))]);
  const press = createPress({ fight: unpack(bin), skin, sheet, rate: RATE }), page = createPage(canvas, { paper: ICE, copies: 7 }), { joint } = press;

  // ———— where the fists land: in the world, once each

  const blows = BLOWS.map((b, i) => {
    const t = b.beat * BEAT, S = (b.side === 'right') !== (b.play === 'jab') ? 'R' : 'L', fist = joint(b.who, `middle1${S}`, t), jaw = joint(1 - b.who, 'jaw', t, [0, -0.02, 0.05]);
    return { ...b, i, t, S, at: fist.map((v, a) => (v + jaw[a]) / 2) };
  });
  const flowed = EVENTS.reduce((n, e) => n + e.force * 0.045, 0) + LENGTH * 0.05;
  /** How strong what `kind` set off still is, `tau` after. */
  const feel = (kind, t, tau) => EVENTS.reduce((v, e) => { const age = t - e.beat * BEAT; return e.kind === kind && age >= -1e-6 && age < tau * 8 ? Math.max(v, e.force * Math.exp(-age / tau)) : v; }, 0);

  // ———— where to look: it moves with them, a little behind

  const parts = {
    red: { at: [0, 0, 0], radius: 0.23, fov: 42 }, blue: { at: [0, 0, 0], radius: 0.23, fov: 42 }, fists: { at: [0, 0, 0], radius: 0.3, fov: 54, roll: 0.12 },
    number: { at: [0, 0, 0], radius: 0.4, fov: 40 }, skates: { at: [0, 0, 0], radius: 0.38, fov: 62, roll: -0.16 },
  };
  const center = [0, 1, 0], add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k), avg = (...l) => l[0].map((_, i) => l.reduce((n, p) => n + p[i], 0) / l.length);
  const smoothed = (m, name, t, by, wide = 0.22) => avg(...[-1, -0.5, 0, 0.5, 1].map((k) => joint(m, name, t + k * wide, by)));
  let across = [0, 0, 1], aside = [1, 0, 0], beatNow = 0, timeNow = 0, round = 0, swap = false;
  function follow(t) {
    const h = [RED, BLUE].map((m) => smoothed(m, 'hips', t)), d = add(h[1], h[0], -1), l = Math.hypot(d[0], d[2]) || 1;
    across = [d[0] / l, 0, d[2] / l]; aside = [across[2], 0, -across[0]];
    const heads = [RED, BLUE].map((m) => smoothed(m, 'head', t, [0, 0.07, 0.03])), way = (a, b, y) => [across[0] * a + aside[0] * b, y, across[2] * a + aside[2] * b];
    Object.assign(parts.red, { at: heads[0], from: way(0.42, 1, 0.05) }); Object.assign(parts.blue, { at: heads[1], from: way(-0.42, -1, 0.02) });
    Object.assign(parts.fists, { at: avg(smoothed(RED, 'handL', t), smoothed(BLUE, 'handL', t), avg(...heads)), from: way(0.15, 1, -0.45) });
    Object.assign(parts.number, { at: add(smoothed(RED, 'chest', t), [0, 0.08, 0]), from: way(-1, 0.35, 0.1) });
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
      const b = best() ?? blows[2], way = b.who === RED ? 1 : -1, w = 0.05, fist = avg(...[-1, 0, 1].map((k) => joint(b.who, `hand${b.S}`, timeNow + k * w))), jaw = smoothed(1 - b.who, 'head', Math.min(timeNow, b.t + 0.3), [0, 0.03, 0.03], 0.1);
      return { views: [{ at: add(add(add(fist, across, -0.42 * way), aside, (b.S === 'R' ? 1 : -1) * way * -0.13), [0, 0.16, 0]), look: jaw, fov: 78, roll: way * 0.1, x: tall ? 0 : way * 0.12, y: 0, k: tall ? 0.85 : 1.15 }] };
    } },
    /** The two plates apart, each man by himself on his own, and brought together by the first good one. */
    plates: { bars: 1, make: ({ beat, side, tall }) => {
      const first = blows.find((b) => b.beat >= Math.floor(beatNow / 4 + 1e-6) * 4 + 0.9)?.beat ?? 1, u = clamp01(beat / (first % 4)), apart = (1 - u ** 5) * (tall ? 0.42 : 0.46) + 0.05 * Math.exp(-Math.max(0, beat - (first % 4)) * 3) * (u >= 1);
      return { views: [0, 1].map((m) => ({ at: add(center, aside, 3.1), look: center, fov: 40, roll: 0, x: tall ? 0 : (m ? 1 : -1) * apart, y: tall ? (m ? 1 : -1) * apart : -0.03, k: tall ? 0.62 : 0.98, only: m })), blend: 'multiply', side };
    } },
    /** Three at once is a crowd on a phone: there, one. */
    three: { bars: 1, make: (o) => (o.tall ? SCENES.close : SCENES.three).make(o) },
    /** A helmet gone, straight up: from underneath, close. */
    pop: { bars: 1, make: ({ t, side, tall }) => ({ views: [{ at: add(add(center, aside, side * mix(0.95, 1.15, t)), [across[0] * 0.2, mix(-0.75, -0.55, t), across[2] * 0.2]), look: add(center, [0, 0.55, 0]), fov: 76, roll: side * mix(-0.25, 0.12, ease(t)), x: tall ? 0 : side * 0.14, y: -0.1, k: tall ? 0.9 : 1.12 }] }) },
    /** Nothing happens. The fist that is going to end it, very near, and the man it is for, far off. */
    hush: { bars: 1, make: ({ t, side, tall }) => ({ views: [{ ...part('red', t * 0.7, side, 0.66), x: tall ? 0 : side * 0.36, k: tall ? 0.95 : 1.12 }] }) },
    /** Down he goes, and the eye is where he is going. */
    down: { bars: 1, make: ({ t, tall }) => { const b = smoothed(BLUE, 'chest', timeNow, null, 0.12); return { views: [{ at: [b[0] + aside[0] * mix(0.7, 0.3, t) + across[0] * 0.5, mix(-1.25, -0.42, ease(t)), b[2] + aside[2] * mix(0.7, 0.3, t) + across[2] * 0.5], look: add(b, [0, mix(0.25, 0.5, t), 0]), fov: 82, roll: mix(-0.3, 0.55, ease(t)), x: 0, y: tall ? 0 : -0.06, k: tall ? 0.8 : 1.1 }] }; } },
    /** From straight above, six of them: a snowflake. */
    snow: { bars: 2, trippy: true, make: ({ t, side, tall }) => ({ views: [{ at: add(center, [0.01, 4, 0.02]), look: center, fov: 38, roll: side * t * 1.4, x: 0, y: tall ? 0.36 : 0.56, k: tall ? 0.24 : 0.44 }], effect: 'wheel', turn: -side * t * 0.9, blend: 'multiply' }) },
    /** Shapes of them, one inside another, let go on the beat and coming past: flat, in all the inks. */
    tunnel: { bars: 1, trippy: true, make: ({ t, beat, side, tall }) => {
      const now = Math.floor(beat * 2 + 1e-6), into = beat * 2 - now, eye = { at: add(center, aside, side * 3.2), look: center, fov: 40, roll: side * mix(-0.15, 0.25, t), x: 0, y: 0 }, first = tall ? 0.36 : 0.5;
      const flats = Array.from({ length: 7 }, (_, i) => 6 - i).map((i) => ({ ...eye, roll: eye.roll + side * 0.13 * (i + into), k: first * 1.42 ** (i + into), ago: 0.06 * (i + into), flat: [INK.red, INK.paper, INK.blue, INK.dark][(((i - now) % 4) + 4) % 4] }));
      return { views: [...flats, { ...eye, k: first }] };
    } },
  };
  /** A part near to, by hand: `near` 1 is as the montage would have it. */
  function part(name, t, m, near = 1) { const p = parts[name], fov = p.fov, d = (mix(1.35, 1.1, t) * p.radius * near) / Math.tan((fov * Math.PI) / 360), l = Math.hypot(...p.from); return { at: add(p.at, p.from, d / l), look: p.at, fov, roll: m * 0.05 }; }

  // Twenty bars to a round, and two rounds before the reel comes round again. Each scene is where it is for what happens in it.
  const REEL = [
    ['corner', 1], 'gloves', 'duel', 'hero', 'close', 'ride', 'prints', 'cutup', 'void', 'pop', 'plates', ['three', 1], ['tunnel', 1], 'hush', 'down', 'snow', 'corner',
    ['void', 1], 'gloves', 'duel', 'plates', 'cutup', 'ride', ['mirror', 1], ['tunnel', 1], ['giant', 2], 'pop', 'prints', 'close', ['snow', 1], 'hush', 'down', ['hall', 2], 'void',
  ];
  const montage = createMontage({ center, radius: 1.12, parts, reel: REEL, scenes, seed: 5, facing: (beat) => { const t = (beat % BEATS) * BEAT, a = joint(RED, 'hips', t), b = joint(BLUE, 'hips', t); return Math.atan2(b[2] - a[2], -(b[0] - a[0])); } });
  /** The paper: ice, but for a few. */
  const PAPERS = { ride: 'other', pop: BLUE_INK, down: RED_INK, tunnel: DARK_INK, giant: DARK_INK }, paperOf = (plan) => (PAPERS[plan.name] === 'other' ? ((best()?.who ?? 0) ? RED_INK : BLUE_INK) : PAPERS[plan.name] ?? (plan.name === 'void' && Math.floor(beatNow / 4) >= 8 && beatNow < 60 ? DARK_INK : ICE));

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
      const at = DROPS[m] * BEAT, w = m ? -1 : 1;
      toss(m, 'gloveL', 'handL', at, [aside[0] * 0.9 * w, 1.3, aside[2] * 0.9 * w], [5, 3, 2]); toss(m, 'gloveR', 'handR', at, [aside[0] * -0.8 * w, 1.7, aside[2] * -0.8 * w], [-4, 5, -3]);
      const b = blows.find((q) => q.who !== m && q.does === 'helmet'); toss(m, 'helmet', 'head', HELMETS[m] * BEAT, [across[0] * -0.7 * w + aside[0] * 0.5, b.play === 'uppercut' ? 3.6 : 2.7, across[2] * -0.7 * w + aside[2] * 0.5], [6, 4, 5]);
    }
    return list;
  }
  const wears = (m) => ['body', ...(beatNow < DROPS[m] - 1e-6 ? ['gloveL', 'gloveR', 'sleeved'] : ['bare']), beatNow < HELMETS[m] - 1e-6 ? 'helmet' : 'hair'];
  const inkOf = (m) => (m !== swap * 1 ? BLUE_INK : RED_INK);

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
        for (let j = 0; j < n; j++) { const a = ((j + hash(b.i * 31 + j + tick)) / n) * 2 * Math.PI, r = u * (0.13 + 0.1 * grow), l = u * b.force * much * (0.12 + 0.3 * hash(b.i * 17 + j)) * grow; stroke(g, [0, 0.33, 0.66, 1].map((k) => { const q = r + l * (mix(1 - fade, 1, k)); return [x + Math.cos(a) * q, y + Math.sin(a) * q]; }), Math.min(22 * px, u * 0.03 * b.force) * fade, j % 3 ? mine : light ? '#fff' : DARK_INK); }
      }
      // Drops: he bleeds what he is printed in.
      const drops = Math.round(14 * b.force * much);
      const away = (b.who === RED ? 1 : -1);
      for (let j = 0; j < drops; j++) {
        const h = (k) => hash(b.i * 91 + j * 7 + k), s = 1 + 2.4 * h(1), v = [across[0] * away * s * (0.4 + h(2)) + (h(3) - 0.5) * 2.2, 0.6 + 2.6 * h(4), across[2] * away * s * (0.4 + h(2)) + (h(5) - 0.5) * 2.2];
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
    round = Math.floor(total / LENGTH + 1e-9); timeNow = Math.max(0, total - round * LENGTH); beatNow = timeNow / BEAT; swap = round % 2 === 1;
    const { width: W, height: H } = canvas, tall = W < H, t = timeNow, size = Math.min(W, H);
    press.size(W, H); follow(t);
    const plan = montage.plan(round * BEATS + beatNow, { tall, accents }), paper = paperOf(plan), gear = flying(t);
    if (!amount) { plan.effect = null; plan.views = plan.views.filter((v) => !v.flat); if (plan.name === 'snow') Object.assign(plan.views[0], { y: 0, k: tall ? 0.6 : 1 }); if (plan.name === 'tunnel') plan.views[0].k = tall ? 0.6 : 0.95; }
    press.pose(t, gear);
    let last = -1; blows.forEach((b, i) => { if (b.t <= t + 1e-6) last = i; });
    const hit = blows[last] ?? { at: [0, 1.2, 0], force: 0, t: 0 }, was = blows[last - 1] ?? { at: [0, 1.2, 0] }, age = t - hit.t;
    const flow = round * flowed + t * 0.05 + EVENTS.reduce((n, e) => n + (e.beat * BEAT <= t ? e.force * 0.045 * (1 - Math.exp((e.beat * BEAT - t) / 0.12)) : 0), 0);
    const low = feel('kick', t, 0.07), sharp = feel('fist', t, 0.07), out = feel('fist', t, 0.15), tick = Math.floor(t * 12), a0 = Math.min(1.6, amount);
    const ang = hash(last * 3.7 + 9) * 2 * Math.PI, off = amount * (0.016 * out + 0.0012) + (amount > 2 ? 0.005 * (1 + Math.sin(t * 1.7)) : 0), sx = (Math.cos(ang) * off * size) / W, sy = (Math.sin(ang) * off * size) / H, zoom = a0 * (0.035 * low + 0.05 * sharp);
    const inks = { ...INK }, look = { wears, gear, inks, swap, seed: tick, boil: amount ? 1 + 0.5 * (amount > 2) : 0, zoom, unit: size / 900 * (amount ? 1 : 0.85), slip: [[sx, sy], [-sx * 0.8, -sy]],
      rings: { hit: [...hit.at, hit.force * Math.exp(-age / 0.22) * Math.min(1, a0)], was: [...was.at, 0], front: age * 4.2 + 0.02, flow, shock: 0.022 * amount } };
    let posed = 0;
    const draw = (g, view) => { const ago = view.ago ?? 0; if (ago !== posed) { press.pose(Math.max(0, t - ago), gear); posed = ago; } press.draw(view, look); g.drawImage(press.canvas, 0, 0); if (!view.flat) marks(g, view, W, H, zoom, paper); };
    const spot = (p) => { const v = plan.views[0], q = lens(v, W, H, zoom)(p); return q ? [q[0], q[1]] : [W / 2, H / 2]; }, color = paper === ICE ? '#9cc3d6' : paper === DARK_INK ? '#3a3a66' : 'rgb(255 255 255 / 0.55)';
    const mine = knocks.map((k) => ({ ...k, age: (performance.now() - k.at) / 1000 })).filter((k) => k.age < 1), thud = mine.reduce((v, k) => Math.max(v, Math.exp(-k.age / 0.07)), 0);
    page.print(plan, draw, {
      paper, mix: plan.blend && paper === ICE && plan.effect ? plan.blend : 'source-over',
      jolt: { x: a0 * 0.008 * (sharp * (tick % 2 ? 1 : -1) + thud), y: a0 * 0.012 * low, turn: a0 * 0.008 * sharp * (last % 2 ? 1 : -1) },
      under: (g) => { if (amount) blows.forEach((b, i) => { const q = t - b.t; if (q >= 0 && q < 0.9 && b.force * a0 > 0.95) crack(g, W, H, ...spot(b.at), q, b.force * Math.min(1.2, a0), i + round * 50, color); }); for (const k of mine) crack(g, W, H, k.x * W, k.y * H, k.age, 1.2, k.n, color); },
    });
  }

  const cuts = montage.cuts(BEATS).map((c) => c.beat * BEAT);
  window.film = { canvas, duration: LENGTH, cuts, reset: page.reset, seek, sound: (rate) => record(rate), set amount(v) { amount = AMOUNTS[v]; }, name: (t) => montage.plan(t / BEAT, { accents }).name };

  // ———— the page it is on

  let scale = 1;
  const fit = () => { const d = Math.min(2, devicePixelRatio || 1), box = canvas.getBoundingClientRect(), k = Math.min(1, Math.sqrt(3.2e6 / Math.max(1, box.width * d * box.height * d))) * scale; const w = Math.max(2, Math.round(box.width * d * k)), h = Math.max(2, Math.round(box.height * d * k)); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } };
  fit(); new ResizeObserver(() => { fit(); if (!playing) seek(now); }).observe(canvas);

  let playing = true, now = 0, anchor = 0, base = 0, audio = null, band = null, done = 0, loud = false;
  const wall = () => performance.now() / 1000;
  const heard = () => audio.currentTime - (audio.outputLatency || audio.baseLatency || 0);
  /** Starts the clock again from `now`: by what is heard, if anything is. */
  function set() { base = now; if (loud && playing) { band?.quiet(audio.currentTime); band = createBand(audio, audio.destination); anchor = audio.currentTime + 0.12; done = now; ahead(); } else { band?.quiet(audio.currentTime); anchor = wall(); } }
  const clock = () => (loud ? Math.max(base, base + heard() - anchor) : base + wall() - anchor);
  function ahead() {
    if (!loud || !playing || !audio) return;
    const until = base + audio.currentTime - anchor + 0.35;
    while (done < until) { const r = Math.floor(done / LENGTH + 1e-9), a = done - r * LENGTH, b = Math.min(LENGTH, a + BEAT / 2), zero = anchor - base + r * LENGTH; band.play(a / BEAT, b / BEAT, (q) => Math.max(audio.currentTime, zero + q * BEAT)); done = r * LENGTH + b; }
  }
  setInterval(ahead, 60);
  const say = () => { el('play').textContent = playing ? 'Pause' : 'Play'; el('sound').textContent = loud ? 'Sound off' : 'Sound on'; for (const b of document.querySelectorAll('[data-much]')) b.setAttribute('aria-pressed', String(AMOUNTS[b.dataset.much] === amount)); };
  function play(on) { if (on === playing) return; if (!on) now = clock(); playing = on; set(); if (audio) (on && loud ? audio.resume() : 0); say(); }
  async function sound(on) {
    now = playing ? clock() : now;
    if (on) { audio ??= new (window.AudioContext || window.webkitAudioContext)(); try { await audio.resume(); } catch { return; } }
    loud = on; set(); say();
  }
  function much(name) { amount = AMOUNTS[name]; page.reset(); say(); if (!playing) seek(now); try { localStorage.setItem('midnight-much', name); } catch {} }
  el('play').onclick = () => play(!playing); el('sound').onclick = () => sound(!loud);
  for (const b of document.querySelectorAll('[data-much]')) b.onclick = () => much(b.dataset.much);
  canvas.onpointerdown = (e) => { const r = canvas.getBoundingClientRect(); knocks = [...knocks.slice(-3), { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height, at: performance.now(), n: 200 + Math.floor(e.timeStamp) % 997 }]; if (loud && band) band.knock(audio.currentTime); };
  addEventListener('keydown', (e) => { if (e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key.toLowerCase(); if (k === ' ' && e.target.tagName !== 'BUTTON') { e.preventDefault(); play(!playing); } else if (k === 'm') sound(!loud); else if ('123'.includes(k)) much(Object.keys(AMOUNTS)[k - 1]); });
  let hid = false;
  document.addEventListener('visibilitychange', () => { if (document.hidden) { hid = playing; play(false); } else if (hid) play(true); });

  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let kept = null; try { kept = localStorage.getItem('midnight-much'); } catch {}
  amount = AMOUNTS[still ? 'lines' : calm ? 'clean' : kept] ?? 1;
  said.hidden = true; el('strip').hidden = false; say(); fit();
  if (still) { seek(0); return; }
  if (calm) playing = false;
  set(); seek(0);
  let slow = 0, before = 0, frames = 0;
  requestAnimationFrame(function loop(ms) {
    requestAnimationFrame(loop);
    if (press.lost) { said.hidden = false; said.textContent = 'The lights went out. Reload the page.'; return; }
    // (A computer that can not keep up is given fewer pixels.)
    const dt = ms - before; before = ms;
    if (playing && dt < 400) { frames++; slow += dt; if (frames === 50) { if (slow / 50 > 26 && scale > 0.45) { scale *= 0.8; fit(); } frames = slow = 0; } }
    if (playing) now = clock(); else if (!knocks.some((k) => performance.now() - k.at < 1200)) return;
    seek(now);
  });
}
start().catch((e) => { console.error(e); said.hidden = false; said.textContent = `The ice is bad tonight. ${e.message}`; });
