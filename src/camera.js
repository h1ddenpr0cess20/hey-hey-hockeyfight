/**
 * The camera: at the side of them, the way a fight is watched, near when they are close and up in the seats when they are
 * not. It keeps the side it is on, and lets them turn a good way before it goes round after them, so a man's own right hand
 * stays where he left it. The player turns, tilts and zooms it over that; C puts it back.
 */
import { defineView } from 'madness-engine/view';
import { LENS } from 'madness-engine/stage';
import { boardsAt } from './plan.js';

export const FIGHT_VIEW = defineView({ home: { yaw: 0, pitch: 0.15, zoom: 0.4 }, limits: { pitch: [0.02, 1.4], zoom: [0.08, 4] } });
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export function createCamera(stage) {
  const view = stage.view;
  let base = 0, wide = 0, swing = 0, side = 1;
  const cam = {
    yaw: 0, pitch: 0, zoom: 1,
    reset() { cam.yaw = 0; cam.pitch = 0; cam.zoom = 1; },
    steer({ turn, tilt, zoom }) { cam.yaw += turn; cam.pitch = clamp(cam.pitch + tilt, -0.2, 1.1); cam.zoom = clamp(cam.zoom * zoom, 0.45, 2.4); },
    /** Frames `a` and `b`. `close` 0..1 draws in; `jump` cuts to it, with `a` on the left. */
    frame(a, b, dt, { jump = false, close = 0 } = {}) {
      const dx = b.x - a.x, dz = b.z - a.z, sep = Math.hypot(dx, dz), line = Math.atan2(dx, dz);
      // Square to them, from the side with more ice on it to stand on if it is choosing afresh.
      if (jump) { base = line - Math.PI / 2; swing = 0; side = 1; }
      else if (sep > 0.25) {
        // Keep the same side through small reversals when one skater passes
        // behind the other. Still turn if they stay lined up with the camera.
        const square = line - Math.PI / 2;
        if (side * Math.cos(square - base) < -0.045) side = -side;
        const want = side === 1 ? square : square + Math.PI;
        const off = wrap(want - base), slack = 0.24, over = Math.sign(off) * Math.max(0, Math.abs(off) - slack);
        base += clamp(over * 3.4, -2.2, 2.2) * dt;
      }
      wide += (clamp((sep - 3) / 9, 0, 1) - wide) * (jump ? 1 : 1 - Math.exp(-2.2 * dt));
      const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2;
      const distance = Math.max(3.9, sep * (1.08 - 0.2 * wide) + 2.7) * (1 - 0.16 * close) * cam.zoom;
      // By the boards it swings round as far as it must, and no further, to have its feet on the ice.
      let best = Infinity, to = 0;
      for (let k = -7; k <= 7; k++) { const o = k * 0.12, w = base + cam.yaw + o, cost = Math.max(0, 0.5 - boardsAt(mx + Math.sin(w) * distance, mz + Math.cos(w) * distance).depth) + Math.abs(o) * 1.1 + Math.abs(o - swing) * 0.35; if (cost < best) { best = cost; to = o; } }
      swing += (to - swing) * (jump ? 1 : 1 - Math.exp(-2.8 * dt));
      const yaw = base + cam.yaw + swing;
      // Through the glass is a fine seat; the third row is not: past the boards it goes up as it goes out.
      const out = Math.max(0, 0.6 - boardsAt(mx + Math.sin(yaw) * distance, mz + Math.cos(yaw) * distance).depth);
      const pitch = 0.15 + 0.3 * wide + Math.min(0.3, out * 0.07) + cam.pitch - 0.06 * close;
      view.aim.yaw = view.aim.yaw + wrap(yaw - view.aim.yaw);
      view.aim.pitch = clamp(pitch, 0.02, 1.35);
      view.aim.zoom = distance / LENS.distance;
      view.step(dt, jump);
      const k = jump ? 1 : 1 - Math.exp(-6.5 * dt), high = 1.08 - 0.25 * wide + 0.06 * close;
      stage.target.x += (mx - stage.target.x) * k; stage.target.y += (high - stage.target.y) * k; stage.target.z += (mz - stage.target.z) * k;
    },
    /** A shot of its own: looking at (x, y, z) from `yaw`, `pitch` and `distance` away. */
    shot(x, y, z, yaw, pitch, distance, dt, jump = false) {
      view.aim.yaw = jump ? yaw : view.aim.yaw + wrap(yaw - view.aim.yaw); view.aim.pitch = pitch; view.aim.zoom = distance / LENS.distance;
      view.step(dt, jump);
      const k = jump ? 1 : 1 - Math.exp(-5 * dt);
      stage.target.x += (x - stage.target.x) * k; stage.target.y += (y - stage.target.y) * k; stage.target.z += (z - stage.target.z) * k;
      base = yaw - cam.yaw;
    },
  };
  return cam;
}
