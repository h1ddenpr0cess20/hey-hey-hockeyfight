/**
 * One man in the fight: where he is and how fast he is sliding, what he is doing, and how much he has left. Free of anything
 * that draws: `look()` says how he should be posed now, and skater.js does it.
 */
import { HOCKEY_PLAYS } from 'madness-engine/people/hockey/plays';
import { MOVES } from './moves.js';

export const RADIUS = 0.42;
/** Within this he squares up to the other. */
export const SQUARE = 3.1;
const TOP = 7.6, PUSH = 9.5, SHUFFLE = 2.7;
/** A cover put up this soon before a punch slips it. */
export const SLIP = 0.2;

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const NONE = Object.freeze({ mx: 0, mz: 0, light: false, heavy: false, kick: false, art: false, dodge: false, taunt: false, block: false });

/** How long each thing done to him, or done by him with no fist in it, lasts. */
const LASTS = { rocked: 0.72, flinch: 0.3, checked: 1.05, fall: 1.25, down: 0.55, getup: 1.45, dodge: 0.42, slip: 0.4, taunt: 1.25, stagger: 0.6, shoved: 0.55 };

export function createFighter(def) {
  const f = {
    def, x: 0, z: 0, yaw: 0, vx: 0, vz: 0,
    maxHealth: def.health, health: def.health, wind: 100, legs: 100, heat: 0,
    state: 'free', since: 0, clock: 0,
    move: null, chain: 0, queued: null, covering: 0, side: 'right',
    helmet: true, cut: false, lastHurt: 9, stats: { thrown: 0, landed: 0, damage: 0, checks: 0 },

    to(state, more = {}) { if (state !== f.state) f.turned = true; f.state = state; f.since = 0; Object.assign(f, more); },
    place(x, z, yaw) { Object.assign(f, { x, z, yaw, vx: 0, vz: 0 }); },
    /** A new period: got his wind back, and some of what he lost of his looks stays lost. */
    reset() { Object.assign(f, { health: f.maxHealth, wind: 100, legs: 100, move: null, chain: 0, queued: null, covering: 0, lastHurt: 9 }); f.to('free'); },
    get speed() { return Math.hypot(f.vx, f.vz); },
    /** Whether he can do as he is told. */
    get able() { return f.state === 'free' || f.state === 'clinch'; },
    get downed() { return ['fall', 'down', 'getup', 'out', 'turtle'].includes(f.state); },
    /** Whether anything can touch him. */
    get safe() { return f.downed || (f.state === 'dodge' && f.since < 0.3); },
    get tired() { return f.wind < 12; },

    begin(id, more = {}) {
      const def = MOVES[id], pace = def.pace * (0.5 + 0.5 * f.def.speed) * (f.tired ? 0.78 : 1) * (more.pace ?? 1);
      f.wind = Math.max(0, f.wind - def.wind);
      f.stats.thrown++;
      if (!more.side && !def.body) f.side = id === 'jab' || id === 'cross' || def.sure ? (f.side === 'left' ? 'right' : 'left') : 'right';
      f.move = { id, def, t: 0, length: def.seconds / pace, side: more.side ?? f.side, hit: false, blow: 0, from: f.state };
      f.to(f.state === 'clinch' ? 'clinchPunch' : 'punch');
      return f.move;
    },

    /** How he stands now: the engine's clip and its place in it, `lean`, and whether his hands are on the other. */
    look() {
      const s = f.since, c = f.clock, at = (clip, seconds, from = 0, to = 1) => ({ clip, t: clamp(from + (to - from) * s / seconds, 0, 1) });
      switch (f.state) {
        case 'free': {
          if (f.covering > 0) return { state: { clip: 'cover', time: c } };
          const v = f.speed;
          // (Along the way he faces he strides; across it, or squared up, he shuffles on his edges.)
          const ahead = (f.vx * Math.sin(f.yaw) + f.vz * Math.cos(f.yaw)), aside = f.vx * Math.cos(f.yaw) - f.vz * Math.sin(f.yaw);
          if (f.squared) return { state: { clip: 'squareoff', time: c * 1.05 }, lean: [ahead * 0.045, aside * 0.06, 0], foe: true };
          if (f.braking > 0) return { state: { clip: 'stop', t: clamp(0.25 + (0.45 - f.braking) * 0.9, 0, 1) } };
          if (v > 1.2 && f.pushing) return { state: { clip: 'skate', time: f.stride }, lean: [0.05, clamp(f.turning * 0.16, -0.4, 0.4), 0] };
          return v > 0.8 ? { state: { clip: 'glide', time: c }, lean: [0.03, clamp(f.turning * 0.16, -0.4, 0.4), 0] } : { state: { clip: f.gloved ? 'ready' : 'squareoff', time: c } };
        }
        case 'punch': case 'clinchPunch': {
          const m = f.move;
          return { state: { clip: m.def.play, t: m.def.sure ? (m.t * 1) % 1 : m.t, side: m.side }, foe: true };
        }
        case 'clinch': return { state: { clip: f.covering > 0 ? 'cover' : 'clinch', time: c }, foe: true };
        case 'flinch': return { state: at('rocked', LASTS.flinch, 0.06, 0.42), lean: f.knock };
        case 'rocked': case 'stagger': return { state: at('rocked', LASTS[f.state]) };
        case 'checked': case 'shoved': return { state: at('checked', LASTS[f.state], 0.04) };
        case 'fall': return { state: at('fall', LASTS.fall) };
        case 'down': case 'out': return { state: { clip: 'down', time: c } };
        case 'turtle': return { state: { clip: 'turtle', time: c } };
        case 'getup': return { state: at('getup', LASTS.getup) };
        case 'dodge': { const k = Math.sin(Math.PI * clamp(s / LASTS.dodge, 0, 1)), [a, b] = f.dodging; return { state: { clip: 'squareoff', time: c }, lean: [a * 0.45 * k, b * 0.7 * k, 0.12 * k], foe: true }; }
        case 'slip': { const k = Math.sin(Math.PI * clamp(s / LASTS.slip, 0, 1)); return { state: { clip: 'squareoff', time: c }, lean: [0.35 * k, (f.side === 'left' ? 1 : -1) * 0.55 * k, 0.1 * k], foe: true }; }
        case 'taunt': return { state: at(f.def.taunt ?? 'yell', LASTS.taunt) };
        case 'dazed': return { state: { clip: 'rocked', t: 0.3 + 0.13 * Math.sin(c * 1.9) }, lean: [0.12 + 0.1 * Math.sin(c * 1.3), 0.12 * Math.sin(c * 1.7 + 1), 0.05] };
        case 'win': return { state: { clip: f.def.win ?? 'win', time: s } };
        case 'gloves': return { state: s < 0.5 ? { clip: 'ready', time: c } : { clip: 'squareoff', time: c } };
        case 'finish': return f.finishLook ?? { state: { clip: 'squareoff', time: c } };
        default: return { state: { clip: 'squareoff', time: c } };
      }
    },
  };
  return f;
}

/** Slides him `dt` on: his own push, what the ice takes, and no more. */
export function slide(f, dt, drag = 0.55) {
  const k = Math.exp(-drag * dt);
  f.vx *= k; f.vz *= k;
  f.x += f.vx * dt; f.z += f.vz * dt;
}

/** Turns toward `yaw`, no quicker than `rate`. */
export function face(f, yaw, rate, dt) {
  const d = wrap(yaw - f.yaw), step = clamp(d, -rate * dt, rate * dt);
  f.yaw = wrap(f.yaw + step);
  f.turning = (f.turning ?? 0) + (step / Math.max(dt, 1e-4) - (f.turning ?? 0)) * Math.min(1, dt * 8);
}

/** One man, `dt` on, told `intent`, with `foe` before him. `emit(name, data)` hears what comes of it. */
export function stepFighter(f, dt, intent, foe, emit) {
  f.clock += dt; f.since += dt; f.lastHurt += dt;
  const dx = foe.x - f.x, dz = foe.z - f.z, gap = Math.hypot(dx, dz) || 1e-6, toward = Math.atan2(dx, dz), S = f.def.speed;
  f.legs = Math.min(100, f.legs + 13 * dt);
  const resting = f.state === 'free' || f.state === 'dodge' || f.downed;
  f.wind = Math.min(100, f.wind + dt * (f.covering > 0 ? 3 : resting ? 17 * f.def.lungs : 5));
  const push = Math.hypot(intent.mx, intent.mz), px = push > 1 ? intent.mx / push : intent.mx, pz = push > 1 ? intent.mz / push : intent.mz;
  f.braking = Math.max(0, (f.braking ?? 0) - dt);

  switch (f.state) {
    case 'free': {
      f.squared = gap < SQUARE && !foe.downed && !(f.speed > 4.2 && !facing(f, foe, 0.2));
      const cover = intent.block && f.wind > 1;
      f.covering = cover ? f.covering + dt : 0;
      f.pushing = push > 0.15 && !cover;
      if (f.squared) {
        // Squared up: circling and closing on his edges, always to the other.
        face(f, toward, 9, dt);
        const top = SHUFFLE * S * (cover ? 0.5 : 1), k = 1 - Math.exp(-(f.speed > top * 1.3 ? 2.2 : 7) * dt);
        f.vx += (px * top - f.vx) * k; f.vz += (pz * top - f.vz) * k;
        slide(f, dt, 0);
      } else {
        const v = f.speed, along = v > 0.1 ? (f.vx * px + f.vz * pz) / v : 1;
        if (push > 0.15) {
          if (v > 3.4 && along < -0.35) { if (f.braking <= 0) emit('stop', f); f.braking = 0.45; }
          const grip = f.braking > 0 ? 13 : PUSH;
          f.vx += px * grip * S * dt; f.vz += pz * grip * S * dt;
          // Edges bite across the way he faces, so a turn is a curve and not a drift.
          const top = TOP * S * Math.max(0.35, push), now = f.speed;
          if (now > top) { const k = Math.exp(-3.5 * dt); f.vx *= k + (1 - k) * top / now; f.vz *= k + (1 - k) * top / now; }
          const l = Math.hypot(px, pz) || 1, sx = -pz / l, sz = px / l, side = f.vx * sx + f.vz * sz, kill = 1 - Math.exp(-3.2 * dt);
          f.vx -= sx * side * kill; f.vz -= sz * side * kill;
          face(f, f.braking > 0 ? Math.atan2(f.vx, f.vz) : Math.atan2(px, pz), 6.5, dt);
        } else face(f, v > 1 ? Math.atan2(f.vx, f.vz) : toward, 4, dt);
        slide(f, dt, push > 0.15 ? 0.25 : 0.7);
        f.stride = (f.stride ?? 0) + dt * clamp(f.speed / 6.4, 0.55, 1.25);
      }
      act(f, intent, foe, gap, emit);
      break;
    }
    case 'dodge': {
      const [, , vx, vz] = f.dodging, k = f.since < 0.22 ? 1 : 0.35;
      f.vx = vx * k; f.vz = vz * k;
      slide(f, dt, 0); face(f, toward, 9, dt);
      if (f.since > LASTS.dodge) { f.to('free'); act(f, intent, foe, gap, emit); }
      break;
    }
    case 'slip': face(f, toward, 9, dt); slide(f, dt, 5); if (f.since > LASTS.slip) f.to('free'); else if (f.since > 0.12 && (intent.light || intent.heavy || intent.kick)) { f.to('free'); act(f, intent, foe, gap, emit); } break;
    case 'taunt': face(f, toward, 5, dt); slide(f, dt, 1.4); if (f.since > LASTS.taunt) { f.to('free'); f.heat = Math.min(100, f.heat + 14); emit('taunted', f); } break;
    case 'punch': {
      const m = f.move, d = m.def;
      m.t += dt / m.length;
      if (!d.body) face(f, toward, m.t < d.contact ? 7 : 1.5, dt);
      if (m.t < d.contact || d.sure) {
        // Into it: as much of a step as puts the fist where it is going, and no more than he has in him.
        const want = gap - d.reach, most = d.lunge / (d.contact * m.length);
        if (d.body) { if (gap > 0.9) face(f, toward, 3.2, dt); const v = Math.max(f.speed, 5.2); f.vx = Math.sin(f.yaw) * v; f.vz = Math.cos(f.yaw) * v; }
        else { const v = clamp(want / Math.max(0.05, (d.contact - (m.t % 1)) * m.length), -1.5, most); const k = 1 - Math.exp(-14 * dt); f.vx += (dx / gap * v - f.vx) * k; f.vz += (dz / gap * v - f.vz) * k; }
        slide(f, dt, 0);
      } else slide(f, dt, d.body ? 1.6 : 6);
      if (intent.light) f.queued = 'light'; else if (intent.heavy) f.queued = 'heavy'; else if (intent.kick) f.queued = 'kick';
      if (d.sure) { if (m.t >= d.blows) end(f); break; }
      if (m.t >= 1 || (f.queued && m.hit && m.t > d.contact + 0.24)) {
        const next = f.queued, landed = m.hit, id = m.id;
        end(f);
        if (next) { f.chain = landed && (id === 'jab' || id === 'cross') ? f.chain + 1 : 0; act(f, { ...NONE, [next]: true }, foe, gap, emit); }
      }
      break;
    }
    case 'flinch': case 'rocked': case 'stagger': case 'checked': case 'shoved':
      slide(f, dt, f.state === 'checked' || f.state === 'shoved' ? 1.5 : 3.2);
      if (f.state !== 'checked') face(f, toward, 3, dt);
      if (f.since > LASTS[f.state]) f.to('free');
      break;
    case 'fall': slide(f, dt, 1.3); if (f.since > LASTS.fall) f.to(f.health > 0 ? 'down' : 'out'); break;
    case 'down': slide(f, dt, 2.4); if (f.since > LASTS.down) f.to('getup'); break;
    case 'getup': slide(f, dt, 4); face(f, toward, 1.6, dt); if (f.since > LASTS.getup) { f.legs = 100; f.to('free'); } break;
    case 'out': case 'turtle': slide(f, dt, 2); break;
    case 'dazed': slide(f, dt, 2.5); face(f, toward, 1.5, dt); break;
    case 'win': case 'gloves': slide(f, dt, 1.2); face(f, toward, 3, dt); break;
    default: break;
  }
  if (f.state !== 'free' && f.state !== 'clinch') f.covering = 0;
  if (f.state !== 'free') { f.pushing = false; f.squared = false; }
}
function end(f) { f.move = null; f.queued = null; f.to('free'); }

/** Whether `f` looks at `foe`, to within `by` radians or so (as a cosine). */
export const facing = (f, foe, cos = 0.35) => { const dx = foe.x - f.x, dz = foe.z - f.z, l = Math.hypot(dx, dz) || 1; return (dx * Math.sin(f.yaw) + dz * Math.cos(f.yaw)) / l > cos; };

/** Does as he is told, if he is free to. */
function act(f, intent, foe, gap, emit) {
  if (f.state !== 'free') return;
  if (intent.art && f.heat >= 100 && gap < 3.2) { f.heat = 0; f.begin('frenzy'); emit('frenzy', f); return; }
  if (intent.dodge && f.wind > 6) {
    const l = Math.hypot(intent.mx, intent.mz), V = 5.6 * f.def.speed;
    const [ux, uz] = l > 0.2 ? [intent.mx / l, intent.mz / l] : [-Math.sin(f.yaw), -Math.cos(f.yaw)];
    if (f.squared || l <= 0.2) {
      f.dodging = [ux * Math.sin(f.yaw) + uz * Math.cos(f.yaw), ux * Math.cos(f.yaw) - uz * Math.sin(f.yaw), ux * V, uz * V];
      f.wind -= 9; f.to('dodge'); emit('dodge', f);
    } else { const v = Math.max(f.speed + 2.4, 6.4) * f.def.speed; f.vx = ux * v; f.vz = uz * v; f.wind -= 9; emit('burst', f); }
    return;
  }
  if (intent.heavy) {
    // At speed it is a body check; standing, a haymaker.
    if (f.speed > 3.9 && gap < 7) { f.begin(f.def.hip ? 'hipcheck' : 'check'); emit('charge', f); return; }
    f.begin('haymaker'); emit('swing', f); return;
  }
  if (intent.kick) { f.begin('grab'); emit('reach', f); return; }
  if (intent.light) { const last = f.chain % 3 === 2; f.begin(last ? 'cross' : 'jab'); emit('swing', f); return; }
  if (intent.taunt) { f.to('taunt'); emit('taunt', f); }
}
