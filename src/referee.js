/** The referee: keeps out of it, on the far side from the camera, until there is something to signal. */
import { hold } from './plan.js';

export function createReferee({ skater }) {
  let x = 0, z = -6, vx = 0, vz = 0, yaw = 0, clock = 0, stride = 0, call = null, mix = 1, cut = false;
  const ref = {
    place(px, pz) { x = px; z = pz; vx = vz = 0; },
    signal(clip, seconds = 2.4, times = 1) { call = { clip, t: 0, seconds, times }; cut = true; mix = 0; },
    get at() { return [x, z]; },
    /** Watches (mx, mz), staying `off` from it, the side of it away from `eye`. */
    update(dt, mx, mz, eye, off = 4) {
      clock += dt;
      const ex = mx - eye.x, ez = mz - eye.z, l = Math.hypot(ex, ez) || 1;
      // (A little to one side, so he is seen past them.)
      let tx = mx + (ex / l * 0.8 - ez / l * 0.6) * off, tz = mz + (ez / l * 0.8 + ex / l * 0.6) * off;
      const h = hold(tx, tz, 0.9); tx = h.x; tz = h.z;
      const dx = tx - x, dz = tz - z, d = Math.hypot(dx, dz), v = d < 0.7 ? 0 : Math.min(5.5, d * 1.3), k = 1 - Math.exp(-2.6 * dt);
      vx += ((d ? dx / d * v : 0) - vx) * k; vz += ((d ? dz / d * v : 0) - vz) * k;
      // Never through the middle of it.
      const rx = x - mx, rz = z - mz, r = Math.hypot(rx, rz) || 1;
      if (r < 2.6) { vx += rx / r * (2.6 - r) * 14 * dt; vz += rz / r * (2.6 - r) * 14 * dt; }
      x += vx * dt; z += vz * dt;
      const speed = Math.hypot(vx, vz), want = speed > 1.6 && !call ? Math.atan2(vx, vz) : Math.atan2(mx - x, mz - z), t = Math.atan2(Math.sin(want - yaw), Math.cos(want - yaw));
      yaw += Math.max(-5 * dt, Math.min(5 * dt, t));
      stride += dt * Math.max(0.5, speed / 6);
      let state = speed > 1.6 ? { clip: 'skate', time: stride } : { clip: 'glide', time: clock };
      if (call) { call.t += dt / call.seconds; if (call.t >= call.times) { call = null; cut = true; mix = 0; } else state = { clip: call.clip, t: call.t % 1 }; }
      mix = Math.min(1, mix + dt / 0.2);
      skater.pose(mix < 1 ? { ...state, from: 'frozen', mix } : state, [x, z, yaw, 0, 0], { cut });
      cut = false;
    },
  };
  return ref;
}
