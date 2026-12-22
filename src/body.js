/** Between a fighter (fighter.js) and his body (skater.js): poses it as he stands, and leaves what a man on skates leaves. */
const MIX = 0.11;
export function createBody(GFX, { fighter: f, entry, fx, sound }) {
  const { skater } = entry, v = new GFX.Vector3(), feet = { L: null, R: null };
  let clock = 0, mix = 1, over = MIX, clip = null, cut = false, lean = [0, 0], went = 0, beat = 0, open = 0, drip = 0;
  skater.shed = (why, things) => {
    for (const t of things) {
      const r = (k) => (Math.random() - 0.5) * k;
      if (why === 'helmet') { const w = body.blow ?? [0, 0]; fx.toss(t, [w[0] * 2.2 + r(1), 2.6 + r(1), w[1] * 2.2 + r(1)], [r(14), r(14), r(14)], { bounce: 0.45, kind: 'helmet' }); }
      else if (t.kind === 'stick') { const s = Math.sin(f.yaw), c = Math.cos(f.yaw); fx.toss(t, [-s * 0.6 + c * r(1.6), 0.6, -c * 0.6 - s * r(1.6)], [r(2.4), r(3), r(2.4)], { bounce: 0.2, grip: 0.05 }); }
      else { const s = Math.sin(f.yaw), c = Math.cos(f.yaw), side = Math.sign((t.group.position.x - f.x) * c - (t.group.position.z - f.z) * s) || 1; fx.toss(t, [c * side * (0.9 + Math.random()) + s * r(1), 1.3 + Math.random(), -s * side * (0.9 + Math.random()) + c * r(1)], [r(16), r(16), r(16)]); }
    }
  };
  const body = {
    fighter: f, entry, skater,
    /** The way the last blow to him went: where his helmet and his blood go. */
    blow: null,
    /** He is cut: `much` more of it to come. */
    bleed(where, much) { skater.bleed(where, 0.55 + 0.45 * much); open = Math.min(1, open + 0.3 * much); },
    head: (out) => skater.point('head', [0, 0.04, 0.1], out),
    update(dt, other, { real = dt, pair = null, first = true } = {}) {
      const look = f.look();
      clock += dt;
      // (Skating, he goes from one thing to another within the one state: from a stride to a glide to a stop.)
      if (f.turned || look.state.clip !== clip) { over = f.turned ? MIX : 0.24; f.turned = false; clip = look.state.clip; cut = true; mix = 0; }
      const [a, b] = look.lean ?? [0, 0], k = 1 - Math.exp(-14 * dt);
      lean = [lean[0] + (a - lean[0]) * k, lean[1] + (b - lean[1]) * k];
      // A little of a lean is all of him, over on his edges; the rest is from the waist.
      const edges = lean.map((v) => Math.min(0.13, Math.max(-0.13, v)));
      mix = Math.min(1, mix + dt / over);
      skater.pose(mix < 1 ? { ...look.state, from: 'frozen', mix } : look.state, [f.x, f.z, f.yaw, ...edges], { pair, first, foe: other?.skater, aim: Boolean(look.foe) && !other.fighter.downed && Math.hypot(other.fighter.x - f.x, other.fighter.z - f.z) < 1.7, down: f.downed, clock, cut, bend: [lean[0] - edges[0], lean[1] - edges[1]] });
      cut = false;
      // What his steel leaves on the ice, and the sound of it.
      const speed = Math.hypot(f.vx, f.vz);
      went += speed * dt;
      if (went > 0.3 && !['fall', 'down', 'out', 'getup'].includes(f.state)) { went = 0; if (skater.stood) for (const S of ['L', 'R']) { skater.point(`foot${S}`, [0, 0, 0], v); const p = feet[S]; if (p && v.y < 0.24) { const dx = v.x - p[0], dz = v.z - p[1], l = Math.hypot(dx, dz); if (l > 0.08 && l < 0.9) fx.cut((v.x + p[0]) / 2, (v.z + p[1]) / 2, Math.atan2(dx, dz), l * 1.5); } feet[S] = [v.x, v.z]; } }
      const step = Math.floor((f.stride ?? 0) / 0.6);
      if (step !== beat) { beat = step; if (f.pushing && speed > 1.5) sound.stride(Math.min(1.3, speed / 5)); }
      if (skater.stood && !f.gloved) for (const S of ['L', 'R']) { skater.point(`foot${S}`, [0, -0.05, 0.05], v); if (v.y < 0.3) fx.kick(v.x, v.z, f.vx, f.vz); }
      open = Math.max(0, open - real * 0.03);
      drip -= dt * open * 2.4;
      if (drip < 0 && open > 0.05 && skater.stood) { drip = 0.5 + Math.random(); fx.drip(skater.point('head', [0.02, -0.02, 0.11], v)); }
    },
    /** The fight is over with: what he lost in it he gets back before the next. */
    done() { skater.shed = null; entry.dirty = true; },
  };
  return body;
}
