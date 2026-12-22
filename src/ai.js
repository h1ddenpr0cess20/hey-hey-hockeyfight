/** The other man's head, when nobody is playing him: what he does about where they are, told as buttons, as a player's are. */
import { NONE } from './fighter.js';

/**
 * @param f      whom it plays
 * @param level  how good he is (save.js: DIFFICULTIES)
 */
export function createBrain(f, level, random = Math.random) {
  const rand = (a, b) => a + (b - a) * random(), s = f.def.style ?? {};
  const like = { check: 1, grab: 1, heavy: 1, cover: 1, ...s };
  let wait = 0.4, circle = random() < 0.5 ? -1 : 1, plan = 'close', planFor = 0, cover = 0, seen = null, last = null;
  return (dt, foe, m) => {
    const out = { ...NONE }, dx = foe.x - f.x, dz = foe.z - f.z, gap = Math.hypot(dx, dz) || 1e-6, ux = dx / gap, uz = dz / gap;
    wait -= dt; planFor -= dt; cover -= dt;
    const go = (x, z) => { const l = Math.hypot(x, z) || 1; out.mx = x / l; out.mz = z / l; };
    // Something coming: seen after as long as it takes him, and once each.
    const coming = foe.move && !foe.move.hit && foe.move.t < foe.move.def.contact && gap < 2.4 ? foe.move : null;
    if (coming && coming !== last && coming.t * coming.length > level.react * (coming.def.heavy ? 0.7 : 1)) {
      last = coming;
      const u = random();
      if (u < level.guard * 0.55 * like.cover) cover = coming.length * coming.def.contact + rand(0.05, 0.3);
      else if (u < level.guard * 0.75 && f.wind > 20) { const side = random() < 0.5 ? 1 : -1; go(-uz * side - ux * 0.4, ux * side - uz * 0.4); out.dodge = true; return out; }
      seen = coming;
    }
    if (cover > 0) { out.block = true; if (f.wind < 8) cover = 0; return out; }

    if (m?.clinch && f.state.startsWith('clinch')) {
      if (planFor <= 0) { planFor = rand(0.7, 1.6); circle = random() < 0.5 ? -1 : 1; plan = random() < 0.55 ? 'drive' : 'turn'; }
      if (plan === 'drive') go(ux, uz); else go(-uz * circle, ux * circle);
      if (wait > 0) return out;
      wait = rand(0.25, 0.6) / level.aggression;
      const u = random();
      if (f.heat >= 100 && u < 0.4) out.art = true;
      else if (f.wind < 14) { if (u < 0.4) out.dodge = true; else cover = 0.4; }
      else if (u < 0.12 * like.grab) out.kick = true;
      else if (u < 0.32 * like.heavy) out.heavy = true;
      else if (u < 0.9) out.light = true;
      else out.dodge = true;
      return out;
    }

    if (foe.downed) {
      // He is let up. (There is a code.)
      if (gap < 2.6) go(-ux, -uz); else if (random() < dt * 0.35 && f.heat < 100) out.taunt = true;
      return out;
    }
    if (planFor <= 0) {
      planFor = rand(1.2, 2.8);
      circle = random() < 0.5 ? -1 : 1;
      const u = random();
      plan = f.wind < 25 && u < 0.6 ? 'rest' : u < 0.17 * like.check * level.aggression ? 'charge' : u < 0.34 ? 'circle' : 'close';
      if (plan === 'charge') planFor = 3.4;
    }
    if (gap > 5) { go(ux - uz * circle * 0.15, uz + ux * circle * 0.15); if (plan === 'charge' && f.speed > 4.4 && gap < 5.6) out.heavy = true; return out; }
    if (plan === 'charge') {
      // Off round him for some speed, and back through him.
      if (f.speed < 4.4 && gap < 4.6) go(-ux * 0.9 - uz * circle * 0.6, -uz * 0.9 + ux * circle * 0.6); else { go(ux, uz); if (f.speed > 4.3 && gap < 3.6) { out.heavy = true; planFor = 0; } }
      return out;
    }
    if (plan === 'rest') { if (gap < 2.9) go(-ux - uz * circle * 0.8, -uz + ux * circle * 0.8); return out; }
    const near = plan === 'circle' ? 2.1 : 1.25;
    const pull = Math.max(-1, Math.min(1, (gap - near) * 1.6));
    go(ux * pull - uz * circle * 0.55, uz * pull + ux * circle * 0.55);
    if (Math.abs(pull) < 0.3) { out.mx *= 0.6; out.mz *= 0.6; }
    if (wait > 0 || gap > 1.9) return out;
    if (f.state === 'punch') { if (f.move.hit && f.move.id === 'jab' && random() < dt * 9 * level.aggression) out.light = true; return out; }
    if (!f.able) return out;
    wait = rand(0.35, 1.05) / level.aggression;
    if (f.wind < 14) { cover = rand(0.2, 0.5); return out; }
    const u = random(), open = ['stagger', 'rocked', 'taunt'].includes(foe.state);
    if (f.heat >= 100 && (open || u < 0.35)) out.art = true;
    else if (open) { if (u < 0.7) out.heavy = true; else out.light = true; } else if (foe.covering > 0 && u < 0.55) out.kick = true;
    else if (u < 0.2 * like.heavy) out.heavy = true;
    else if (u < 0.36 * like.grab) out.kick = true;
    else out.light = true;
    return out;
  };
}
