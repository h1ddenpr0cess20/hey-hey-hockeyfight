/**
 * A fight: two men, so many periods to win, and the clock. It goes
 *
 *   intro (they skate up, and the gloves come off) → ready → fight → ko or time → (the next period) ready …
 *
 * and the knockout that settles it leaves the loser out on his feet: `finish`, a few seconds for the winner to end it how he
 * likes (moves.js: FINISHERS), or let him go; then `end`, and `over`. What happens is told to `emit(name, data)`. Nothing here
 * draws, so it runs as well in node.
 */
import { HOCKEY_PLAYS } from 'madness-engine/people/hockey/plays';
import { NONE, RADIUS, SLIP, face, facing, slide, stepFighter } from './fighter.js';
import { finisherById } from './moves.js';
import { hold } from './plan.js';

export const PHASES = Object.freeze({ intro: 3.4, ready: 1.5, ko: 3.0, time: 2.4, finish: 4.2, over: 3.2 });
export const SLOW = Object.freeze({ scale: 0.28, time: 1.1 });
/** Chest to chest, with a fistful of each other. */
const HELD = 1;
/** How far back and how far ahead of where he stood a man on the ice reaches: his head, and his skates. */
function lying(f) { const k = f.state === 'fall' ? Math.min(1, f.since / 0.55) : f.state === 'getup' ? Math.max(0, 1 - f.since / 0.5) : f.state === 'turtle' ? 0.4 : 1; return [-0.95 * k, 0.5 * (f.state === 'fall' ? Math.min(1, f.since / 0.18) : k)]; }
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export function createMatch([a, b], { rounds = 2, time = 60, finishers = ['lights', 'lights'], cpu = [false, true], emit = () => {}, random = Math.random, gloves = true, finale = true } = {}) {
  const fighters = [a, b], other = (f) => (f === a ? b : a);
  const m = {
    /** Whether there is a clock on it. */
    timed: time > 0,
    fighters, wins: [0, 0], round: 0, phase: 'intro', t: 0, clock: time, scale: 1, slow: 0,
    roundWinner: null, winner: null, results: [], finisher: null,
    /** While they have hold of each other: { t, turn (radians a second), vx, vz, breaking: [a's, b's] }. */
    clinch: null,
  };
  const to = (phase) => { m.phase = phase; m.t = 0; };
  const decides = (w) => m.wins[w] + 1 >= rounds;

  function startRound() {
    m.round++;
    m.clinch = null; m.roundWinner = null; m.clock = time;
    for (const f of fighters) f.reset();
    const first = m.round === 1 && gloves;
    a.place(-(first ? 3.4 : 1.3), 0, Math.PI / 2); b.place(first ? 3.4 : 1.3, 0, -Math.PI / 2);
    if (first) { to('intro'); for (const f of fighters) { f.gloved = true; f.dropped = false; } emit('intro', {}); } else { for (const f of fighters) f.gloved = false; to('ready'); emit('ready', { round: m.round, last: m.wins[0] === rounds - 1 && m.wins[1] === rounds - 1 }); }
  }

  // ———— what a blow does

  function hurt(f, by, amount, legs, { heavy = false, body = false, at = 'head', art = false, board = false } = {}) {
    const from = f.health;
    // (Nobody is quite as easy to finish as he looks.)
    amount *= (by.toll ?? 1) * by.def.power / f.def.chin * (by.tired ? 0.72 : 1) * (f.health < f.maxHealth * 0.25 ? 0.86 : 1);
    f.health = Math.max(0, f.health - amount);
    f.legs -= legs * by.def.power;
    f.lastHurt = 0;
    by.stats.landed++; by.stats.damage += from - f.health;
    const heat = (heavy ? 8 : 3.4) * (art ? 0 : 1);
    by.heat = Math.min(100, by.heat + heat); f.heat = Math.min(100, f.heat + heat * 0.45);
    f.move = null; f.queued = null; f.chain = 0;
    const share = f.health / f.maxHealth;
    if (at === 'head' && heavy && f.helmet && share < 0.72 && random() < 0.75) { f.helmet = false; emit('helmet', { a: by, b: f }); }
    if (at === 'head' && (share < 0.75) && random() < (heavy ? 0.8 : 0.3)) emit('blood', { a: by, b: f, much: heavy ? 1 : 0.5 });
    return { heavy, body, amount, share, board, art };
  }
  /** Slides `f` off, away from `by`. */
  function knock(f, by, speed) { const dx = f.x - by.x, dz = f.z - by.z, l = Math.hypot(dx, dz) || 1; f.vx = dx / l * speed; f.vz = dz / l * speed; }

  function floor(f, by, how) {
    letGo();
    if (f.health <= 0) { knockout(f, by, how); return; }
    f.legs = 100;
    f.to('fall');
    emit('down', { a: by, b: f, ...how });
  }
  function knockout(f, by, how) {
    letGo();
    const w = fighters.indexOf(by), perfect = by.health >= by.maxHealth;
    emit('ko', { a: by, b: f, ...how });
    m.roundWinner = w;
    m.results.push({ winner: w, perfect, by: 'ko' });
    m.slow = SLOW.time;
    if (decides(w) && finale) { m.wins[w]++; f.to('dazed'); settle(w, perfect); } else if (decides(w)) { m.wins[w]++; f.to('fall'); m.winner = w; to('over'); emit('done', { winner: w }); } else { m.wins[w]++; f.to('fall'); to('ko'); emit('roundKo', { winner: w, perfect }); }
  }
  function settle(w, perfect) { to('finish'); emit('finish', { winner: w, loser: 1 - w, perfect, finisher: finisherById(finishers[w]) }); }

  /** Whether what `f` is throwing has got there, and what comes of it. */
  function resolve(f) {
    const g = other(f), move = f.move, d = move?.def;
    if (!move || (f.state !== 'punch' && f.state !== 'clinchPunch')) return;
    const due = d.sure ? Math.floor(move.t - d.contact) + 1 : move.t >= d.contact ? 1 : 0;
    if (move.blow >= due) {
      // (A shoulder lands as soon as it gets there.)
      if (!(d.body && !move.blow && move.t > 0.16 && gapOf(f, g) < 0.95)) return;
    }
    move.blow = Math.max(1, due);
    const gap = gapOf(f, g), held = f.state === 'clinchPunch', heavy = Boolean(d.heavy);
    if (!held && (gap > d.reach + (d.body ? 0.3 : 0.3) || !facing(f, g, d.body ? 0.1 : 0.4) || g.safe)) { emit('miss', { a: f, b: g, move: d }); if (g.state === 'dodge') g.heat = Math.min(100, g.heat + 8); return; }
    if (g.safe) return;
    move.hit = true;
    if (d.grabs) { if (g.covering > 0 && g.covering < SLIP) { slipped(g, f, move); return; } takeHold(f, g); return; }
    // Seen coming: slipped, or taken on the arms.
    const covered = g.covering > 0 && !d.sure && (held || facing(g, f, 0.1));
    if (covered && !d.throws && !d.body) {
      if (g.covering < SLIP && !held) { slipped(g, f, move); return; }
      const cost = d.damage * (heavy ? 1.1 : 0.9);
      g.wind = Math.max(0, g.wind - cost);
      g.health = Math.max(1, g.health - d.damage * 0.14); g.lastHurt = 0;
      f.stats.landed++;
      f.heat = Math.min(100, f.heat + 2); g.heat = Math.min(100, g.heat + 4);
      if (!held) knock(g, f, heavy ? 1.8 : 0.8);
      emit('block', { a: f, b: g, heavy, move: d });
      if (g.wind <= 0) { g.to('stagger'); letGo(); emit('open', { a: f, b: g }); }
      return;
    }
    const winding = g.move && !g.move.hit && g.move.t < g.move.def.contact && !g.move.def.sure;
    if (d.body) {
      const v = clamp(f.speed / 6.4, 0.6, 1.35), wall = hold(g.x + Math.sin(f.yaw) * 1.1, g.z + Math.cos(f.yaw) * 1.1, RADIUS).hit, boarded = wall?.what === 'boards';
      f.stats.checks++;
      const how = hurt(g, f, d.damage * v * (covered ? 0.45 : 1) + (boarded ? 6 : 0), d.legs * v * (covered ? 0.5 : 1.1), { heavy: true, body: true, at: 'body', board: boarded });
      knock(g, f, 4.2 * v); f.vx *= 0.35; f.vz *= 0.35;
      emit('check', { a: f, b: g, board: boarded, speed: v, ...how });
      if (g.health <= 0 || g.legs <= 0) floor(g, f, { check: true, board: boarded }); else { letGo(); g.to('checked'); }
      return;
    }
    if (d.throws) {
      hurt(g, f, d.damage, 0, { heavy: true, at: 'body' });
      knock(g, f, 1.6);
      emit('throw', { a: f, b: g });
      floor(g, f, { thrown: true });
      // (He goes down with him, and has to finish getting up from it.)
      f.move = move; f.to('punch');
      return;
    }
    const how = hurt(g, f, d.damage * (winding ? 1.25 : 1) * (move.id === 'cross' ? 1.1 : 1), d.legs * (winding ? 1.5 : 1), { heavy, art: d.sure });
    emit('hit', { a: f, b: g, move: d, counter: winding && heavy, ...how });
    if (g.health <= 0) { floor(g, f, {}); return; }
    if (g.legs <= 0) { knock(g, f, 2.2); floor(g, f, {}); return; }
    if (held) { g.to('clinchHurt'); g.hurtFor = heavy ? 0.5 : 0.26; if (heavy) { letGo(); knock(g, f, 2.2); g.to('rocked'); } return; }
    knock(g, f, heavy ? 2.6 : d.sure ? 0.5 : 1.1);
    g.knock = [-0.16, move.side === 'left' ? -0.12 : 0.12, 0];
    g.to(heavy ? 'rocked' : 'flinch');
  }
  const gapOf = (f, g) => Math.hypot(f.x - g.x, f.z - g.z);
  function slipped(g, f, move) {
    g.to('slip', { side: move.side });
    g.heat = Math.min(100, g.heat + 14); g.wind = Math.min(100, g.wind + 10);
    f.move = null; f.to('stagger');
    emit('slip', { a: f, b: g });
  }

  // ———— with a fistful of each other

  function takeHold(f, g) {
    f.move = null; g.move = null;
    f.to('clinch'); g.to('clinchHurt'); g.hurtFor = 0.42; g.wind = Math.max(0, g.wind - 9 * f.def.weight);
    const l = Math.max(2, Math.hypot(f.vx + g.vx, f.vz + g.vz));
    m.clinch = { t: 0, turn: 0, vx: (f.vx + g.vx) / l, vz: (f.vz + g.vz) / l, breaking: 0, by: f, slam: 0 };
    emit('clinch', { a: f, b: g });
  }
  function letGo() {
    if (!m.clinch) return;
    m.clinch = null;
    for (const f of fighters) if (f.state.startsWith('clinch')) { f.move = null; f.to('free'); }
  }
  const inClinch = (f) => ['clinch', 'clinchPunch', 'clinchHurt'].includes(f.state);

  function stepClinch(dt, intents) {
    const c = m.clinch, mid = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
    c.t += dt; c.slam = Math.max(0, c.slam - dt);
    let line = Math.atan2(b.x - a.x, b.z - a.z), wx = 0, wz = 0, turn = 0;
    fighters.forEach((f, i) => {
      const it = intents[i], g = other(f);
      f.clock += dt; f.since += dt; f.lastHurt += dt;
      f.wind = Math.min(100, f.wind + dt * (f.covering > 0 ? 2 : 6 * f.def.lungs)); f.legs = Math.min(100, f.legs + 9 * dt);
      const free = f.state === 'clinch', k = f.def.weight * (free ? 1 : 0.4) * (f.tired ? 0.6 : 1);
      wx += it.mx * k; wz += it.mz * k;
      // Pulled across the line between them, it is the line that turns.
      const s = Math.sin(line), o = Math.cos(line);
      turn += (it.mx * o - it.mz * s) * (i ? 1 : -1) * k;
      f.covering = free && it.block && f.wind > 1 ? f.covering + dt : 0;
      if (f.state === 'clinchPunch') {
        f.move.t += dt / f.move.length;
        if (it.light) f.queued = 'light'; else if (it.heavy) f.queued = 'heavy';
        if (f.move.t >= 1 || (f.queued && f.move.hit && f.move.t > f.move.def.contact + 0.26)) { f.move = null; f.to('clinch'); }
      } else if (f.state === 'clinchHurt') { if (f.since > f.hurtFor) f.to('clinch'); }
      if (f.state === 'clinch' && !f.covering) {
        const q = f.queued; f.queued = null;
        if (it.heavy || q === 'heavy') { f.begin('uppercut'); emit('swing', f); }
        else if (it.light || q === 'light') { f.chain++; f.begin(f.chain % 2 ? 'hook' : 'overhand'); emit('swing', f); }
        else if (it.kick && c.t > 0.35) { f.begin('takedown'); emit('swing', f); }
        else if (it.art && f.heat >= 100) { f.heat = 0; letGo(); f.begin('frenzy'); emit('frenzy', f); }
        else if (it.dodge) { f.wind = Math.max(0, f.wind - 8); letGo(); knock(g, f, 3.2); knock(f, g, 1.4); g.to('shoved'); emit('shove', { a: f, b: g }); }
      }
    });
    if (!m.clinch) return;
    const e = 1 - Math.exp(-3 * dt);
    c.vx += (clamp(wx, -1.6, 1.6) * 1.5 - c.vx) * e; c.vz += (clamp(wz, -1.6, 1.6) * 1.5 - c.vz) * e;
    c.turn += (clamp(turn, -1.6, 1.6) * 1.25 + 0.22 * Math.sin(c.t * 0.9) - c.turn) * e;
    line += c.turn * dt;
    mid.x += c.vx * dt; mid.z += c.vz * dt;
    const hx = Math.sin(line) * HELD / 2, hz = Math.cos(line) * HELD / 2;
    a.x = mid.x - hx; a.z = mid.z - hz; b.x = mid.x + hx; b.z = mid.z + hz;
    a.yaw = line; b.yaw = line + Math.PI;
    for (const f of fighters) { f.vx = c.vx; f.vz = c.vz; }
    // Somebody's back is to the boards.
    for (const f of fighters) {
      const h = hold(f.x, f.z, RADIUS);
      if (!h.hit) continue;
      const sx = h.x - f.x, sz = h.z - f.z, into = -(c.vx * h.hit.nx + c.vz * h.hit.nz), g = other(f);
      for (const q of fighters) { q.x += sx; q.z += sz; }
      if (into > 0.85 && c.slam <= 0) {
        c.slam = 1.4;
        const back = -(Math.sin(f.yaw) * h.hit.nx + Math.cos(f.yaw) * h.hit.nz) < -0.2;
        if (back) { const how = hurt(f, g, 5 + into * 2.2, 26, { at: 'body', heavy: true }); emit('slam', { a: g, b: f, at: h.hit, ...how }); if (f.health <= 0 || f.legs <= 0) { floor(f, g, { board: true }); return; } f.to('clinchHurt'); f.hurtFor = 0.45; } else emit('bump', { b: f, at: h.hit });
      }
      c.vx += h.hit.nx * into; c.vz += h.hit.nz * into;
    }
    if (c.t > 9) { emit('separate', {}); letGo(); knock(a, b, 2); knock(b, a, 2); }
  }

  // ———— the end of it

  function begin(w, id) {
    const f = fighters[w], v = other(f), fin = finisherById(id);
    m.finisher = fin;
    f.move = null;
    const dx = v.x - f.x, dz = v.z - f.z, l = Math.hypot(dx, dz) || 1;
    m.end = { w, fin, f, v, i: -1, t: 0, since: 0, stage: fin.run ? 'back' : 'close', dir: { x: dx / l, z: dz / l } };
    f.to('finish'); f.finishLook = null;
    to('end');
    emit('finisher', { winner: w, finisher: fin, a: f, b: v });
    if (fin.mercy) { f.to(f.def.taunt === 'bow' ? 'taunt' : 'win'); v.to('fall'); v.health = 0; emit('mercy', { a: f, b: v }); }
  }
  /** True when it is done. */
  function stepEnd(dt) {
    const e = m.end, { f, v, fin } = e;
    if (fin.mercy) return m.t > 1.6;
    f.clock += dt; f.since += dt; e.t += dt; e.since += dt;
    const dx = v.x - f.x, dz = v.z - f.z, gap = Math.hypot(dx, dz) || 1e-6, toward = Math.atan2(dx, dz);
    if (e.stage === 'back') {
      // Off for a run at him: back the way he came, or round the other side if there are boards there.
      if (e.t <= dt) { let best = null; for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8, x = v.x + Math.sin(a) * fin.run, z = v.z + Math.cos(a) * fin.run, h = hold(x, z, 1.2), s = (h.hit ? -5 : 0) - Math.hypot(x - f.x, z - f.z); if (!best || s > best.s) best = { s, x: h.x, z: h.z }; } e.mark = best; }
      const mx = e.mark.x - f.x, mz = e.mark.z - f.z, d = Math.hypot(mx, mz) || 1;
      f.vx += (mx / d * Math.min(6.4, 1.5 + d * 2.4) - f.vx) * Math.min(1, dt * 5); f.vz += (mz / d * Math.min(6.4, 1.5 + d * 2.4) - f.vz) * Math.min(1, dt * 5);
      slide(f, dt, 0); face(f, d > 1.4 ? Math.atan2(f.vx, f.vz) : toward, 7, dt);
      f.stride = (f.stride ?? 0) + dt * 1.1;
      f.finishLook = { state: { clip: 'skate', time: f.stride } };
      if (d < 0.5 || e.t > 3) { e.stage = 'close'; e.t = 0; emit('run', f); }
      return false;
    }
    if (e.stage === 'close') {
      const near = fin.run ? 2.4 : HELD;
      face(f, toward, 8, dt);
      const v1 = fin.run ? 7.4 : 2.6, k = Math.min(1, dt * (fin.run ? 3.5 : 7));
      f.vx += (dx / gap * v1 * Math.sign(gap - near) * Math.min(1, Math.abs(gap - near) * 5) - f.vx) * k; f.vz += (dz / gap * v1 * Math.sign(gap - near) * Math.min(1, Math.abs(gap - near) * 5) - f.vz) * k;
      slide(f, dt, 0);
      f.stride = (f.stride ?? 0) + dt * 1.2;
      f.finishLook = fin.run ? { state: { clip: 'skate', time: f.stride } } : { state: { clip: 'squareoff', time: f.clock }, foe: true };
      if (fin.run ? gap < near + 0.35 : Math.abs(gap - near) < 0.08 || e.t > 1.4) next();
      return false;
    }
    const b = fin.blows[e.i], play = HOCKEY_PLAYS[b.play];
    e.k += dt * b.pace / play.seconds;
    f.finishLook = { state: { clip: b.play, t: Math.min(1, e.k), side: b.side ?? 'right' }, foe: e.k < 0.9 };
    if (b.body && e.k < play.contact) { f.vx = dx / gap * 6.6; f.vz = dz / gap * 6.6; if (gap > 1) slide(f, dt, 0); face(f, toward, 6, dt); } else { slide(f, dt, b.body ? 1.6 : 7); if (e.k < play.contact) face(f, toward, 8, dt); }
    if (!e.struck && e.k >= play.contact) {
      e.struck = true;
      emit('finisherHit', { a: f, b: v, last: Boolean(b.last), finisher: fin, move: b.play, i: e.i });
      if (v.helmet && b.last) { v.helmet = false; emit('helmet', { a: f, b: v }); }
      if (b.last) { v.health = 0; v.to('fall'); knock(v, f, b.body ? 6 : 2.4); } else { v.to('dazed'); v.clock += 0.7; }
    }
    if (e.k >= 1) { if (b.last) { f.to('win'); return true; } next(); }
    return false;
    function next() { e.i++; e.k = 0; e.struck = false; e.stage = 'blow'; f.vx *= 0.3; f.vz *= 0.3; emit('swing', f); }
  }

  m.start = startRound;
  /** On by `dt` real seconds, each side told his `intents`. Gives back how much time went by in the fight. */
  m.update = (dt, intents) => {
    if (m.slow > 0) { m.slow -= dt; m.scale = SLOW.scale + (1 - SLOW.scale) * Math.max(0, 1 - m.slow / SLOW.time) ** 4; } else m.scale = 1;
    const g = dt * m.scale;
    // (In steps short enough that nothing is skated through.)
    const n = Math.max(1, Math.ceil(g / (1 / 60) - 1e-6));
    for (let k = 0; k < n; k++) step(g / n, k ? intents.map((i) => ({ ...NONE, mx: i.mx, mz: i.mz, block: i.block })) : intents);
    return g;
  };

  function step(dt, told) {
    m.t += dt;
    const fighting = m.phase === 'fight', intents = fighting ? told : [NONE, NONE];
    if (m.phase === 'finish') {
      const w = m.roundWinner, wants = cpu[w] ? m.t > 1.5 : m.t > 0.5 && (told[w].heavy || told[w].light || told[w].art), spares = !cpu[w] && m.t > 0.5 && told[w].kick;
      if (wants || spares) begin(w, spares ? 'mercy' : finishers[w]);
      else if (m.t > PHASES.finish) begin(w, 'mercy');
    }
    if (m.phase === 'intro') {
      // Up out of the glide, a look at each other, and off they come.
      for (const f of fighters) {
        const g = other(f), d = Math.abs(g.x - f.x), dir = Math.sign(g.x - f.x), v = clamp((d - 2.4) * 1.1, 0, 3);
        f.clock += dt; f.since += dt; f.vx = dir * v; f.vz = 0; slide(f, dt, 0); f.yaw = dir * Math.PI / 2; f.pushing = false; f.turning = 0;
        if (m.t > 1.7 && !f.dropped) { f.dropped = true; f.gloved = false; f.to('gloves'); emit('gloves', f); }
      }
    } else if (m.phase === 'end') {
      const { v } = m.end;
      if (stepEnd(dt)) { m.winner = m.end.w; to('over'); emit('done', { winner: m.winner }); }
      stepFighter(v, dt, NONE, m.end.f, emit);
      if (m.phase === 'over' || m.end.fin.mercy) stepFighter(m.end.f, dt, NONE, v, emit);
    } else if (m.clinch && inClinch(a) && inClinch(b)) {
      stepClinch(dt, intents);
    } else {
      if (m.clinch) letGo();
      stepFighter(a, dt, intents[0], b, emit); stepFighter(b, dt, intents[1], a, emit);
    }
    if (fighting) { const first = m.round % 2 ? [a, b] : [b, a]; for (const f of first) if (m.phase === 'fight') resolve(f); for (const f of fighters) { if (f.heat >= 100 && !f.ready) { f.ready = true; emit('ready100', f); } if (f.heat < 100) f.ready = false; } }
    keep();

    switch (m.phase) {
      case 'intro': if (m.t >= PHASES.intro) { for (const f of fighters) f.to('free'); to('ready'); emit('ready', { round: 1, last: false }); } break;
      case 'ready': if (m.t >= PHASES.ready) { to('fight'); emit('fight', { round: m.round }); } break;
      case 'fight':
        if (time > 0) {
          m.clock = Math.max(0, m.clock - dt);
          if (m.clock <= 0) {
            letGo();
            const share = fighters.map((f) => f.health / f.maxHealth), w = Math.abs(share[0] - share[1]) < 1e-3 ? null : share[0] > share[1] ? 0 : 1;
            for (const f of fighters) { f.move = null; if (!f.downed) f.to('free'); }
            m.roundWinner = w;
            m.results.push({ winner: w, perfect: false, by: 'time' });
            if (w !== null) m.wins[w]++;
            emit('time', { winner: w });
            // (Settled on the cards, there is nobody to finish.)
            if (w !== null && m.wins[w] >= rounds) { m.winner = w; to('over'); fighters[w].to('win'); emit('done', { winner: w }); } else to('time');
          }
        }
        break;
      case 'ko': case 'time':
        if (m.t > 1.1 && m.roundWinner !== null && fighters[m.roundWinner].state === 'free') fighters[m.roundWinner].to('win');
        if (m.t >= PHASES[m.phase]) {
          // (Draw after draw, somebody has to have it.)
          if (m.round >= rounds * 2 + 2) { m.winner = m.wins[0] === m.wins[1] ? (a.health >= b.health ? 0 : 1) : m.wins[0] > m.wins[1] ? 0 : 1; to('done'); emit('over', { winner: m.winner }); } else startRound();
        }
        break;
      case 'over':
        if (m.t > 0.9 && fighters[m.winner].state === 'free') fighters[m.winner].to('win');
        if (m.t >= PHASES.over) { to('done'); emit('over', { winner: m.winner }); } break;
      default: break;
    }
  }

  /** On the ice, off the nets, and not in each other. */
  function keep() {
    if (m.clinch) return;
    const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 1e-6, least = [a, b].some((f) => f.move?.def.body) ? 0.9 : 1;
    if (a.downed || b.downed) {
      // (A man on the ice is as long as he is tall: whoever is up keeps off all of him.)
      const low = a.downed ? a : b, tall = other(low), [back, front] = lying(low), s = Math.sin(low.yaw), c = Math.cos(low.yaw), t = clamp((tall.x - low.x) * s + (tall.z - low.z) * c, back, front);
      const ox = tall.x - low.x - s * t, oz = tall.z - low.z - c * t, l = Math.hypot(ox, oz) || 1e-6, short = 0.66 - l;
      if (short > 0) { tall.x += ox / l * short; tall.z += oz / l * short; }
    } else if (d < least && m.phase !== 'end') { const s = (least - d) / 2; a.x -= dx / d * s; a.z -= dz / d * s; b.x += dx / d * s; b.z += dz / d * s; }
    // Head and heels of him inside the boards, too.
    for (const f of fighters) if (f.downed) for (const t of lying(f)) { const x = f.x + Math.sin(f.yaw) * t, z = f.z + Math.cos(f.yaw) * t, h = hold(x, z, 0.24); f.x += h.x - x; f.z += h.z - z; }
    for (const f of fighters) {
      const h = hold(f.x, f.z, RADIUS);
      f.x = h.x; f.z = h.z;
      if (!h.hit) continue;
      const into = -(f.vx * h.hit.nx + f.vz * h.hit.nz);
      if (into > 0) {
        f.vx += h.hit.nx * into * 1.15; f.vz += h.hit.nz * into * 1.15;
        if (into > 2.6 && ['checked', 'fall', 'shoved', 'rocked'].includes(f.state) && !f.boarded) {
          f.boarded = true;
          if (m.phase === 'fight') { f.health = Math.max(1, f.health - 5); f.lastHurt = 0; }
          emit('boards', { b: f, at: h.hit, speed: into });
        } else if (into > 3) emit('bump', { b: f, at: h.hit });
      }
    }
    for (const f of fighters) if (f.state === 'free') f.boarded = false;
  }
  return m;
}
