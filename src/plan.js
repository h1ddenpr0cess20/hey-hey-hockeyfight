/**
 * The rink on paper: how big it is, where everything painted on it goes, and where its boards are. x runs along it, goal to
 * goal; z across; meters. Nothing here draws, so the fight can be fought without a page (tools/sim.mjs, the tests).
 */
export const RINK = Object.freeze({
  length: 60.96, width: 25.9, corner: 8.53,
  boards: 1.07, glass: 1.83, endGlass: 2.44, kick: 0.2,
  goalLine: 27.13, blueLine: 7.62, crease: 1.83,
  /** The nine spots: [x, z, whether there is a circle round it]. */
  spots: [[0, 0, true], ...[-1, 1].flatMap((x) => [-1, 1].flatMap((z) => [[x * 6.1, z * 6.71, false], [x * 21.03, z * 6.71, true]]))],
  circle: 4.57,
  /** Behind the boards at +z: a bench each side of the middle; at −z, the boxes. */
  benches: [[-9.6, -1.6], [1.6, 9.6]], boxes: [[-6.2, -2.4], [2.4, 6.2]],
});

const HX = RINK.length / 2, HZ = RINK.width / 2;

/** How far inside the boards (x, z) is, and the way straight in from the nearest of them: { depth, nx, nz }. */
export function boardsAt(x, z) {
  const qx = Math.abs(x) - (HX - RINK.corner), qz = Math.abs(z) - (HZ - RINK.corner), sx = Math.sign(x) || 1, sz = Math.sign(z) || 1;
  if (qx > 0 && qz > 0) { const l = Math.hypot(qx, qz) || 1; return { depth: RINK.corner - l, nx: -sx * qx / l, nz: -sz * qz / l }; }
  return qx > qz ? { depth: RINK.corner - qx, nx: -sx, nz: 0 } : { depth: RINK.corner - qz, nx: 0, nz: -sz };
}

/** The two nets, as things to skate into: a circle each. */
export const NETS = Object.freeze([-1, 1].map((m) => Object.freeze({ x: m * (RINK.goalLine + 0.5), z: 0, r: 0.95 })));

/** Keeps one of radius `r` at (x, z) on the ice and out of the nets: where he is held to, and what stopped him, if anything did. */
export function hold(x, z, r) {
  let hit = null;
  const w = boardsAt(x, z);
  if (w.depth < r) { x += w.nx * (r - w.depth); z += w.nz * (r - w.depth); hit = { nx: w.nx, nz: w.nz, what: 'boards' }; }
  for (const n of NETS) {
    const dx = x - n.x, dz = z - n.z, d = Math.hypot(dx, dz) || 1e-6, gap = n.r + r * 0.6;
    if (d < gap) { x = n.x + dx / d * gap; z = n.z + dz / d * gap; hit ??= { nx: dx / d, nz: dz / d, what: 'net' }; }
  }
  return { x, z, hit };
}

/**
 * The way round the boards, `out` meters outside them, in steps of about `step`: [{ x, z, nx, nz, s }, ...], closed (the last
 * is the first again), (nx, nz) the way in and `s` how far round. It starts at the middle of the +z side and goes toward +x.
 */
export function round(out = 0, step = 0.5) {
  const pts = [], R = RINK.corner + out, ax = HX - RINK.corner, az = HZ - RINK.corner;
  const straight = (x0, z0, x1, z1, nx, nz) => { const l = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(l / step)); for (let i = 0; i < n; i++) pts.push({ x: x0 + (x1 - x0) * i / n, z: z0 + (z1 - z0) * i / n, nx, nz }); };
  const bend = (cx, cz, from) => { const n = Math.max(4, Math.round(R * Math.PI / 2 / step)); for (let i = 0; i < n; i++) { const a = from - Math.PI / 2 * i / n; pts.push({ x: cx + R * Math.cos(a), z: cz + R * Math.sin(a), nx: -Math.cos(a), nz: -Math.sin(a) }); } };
  straight(0, HZ + out, ax, HZ + out, 0, -1);
  bend(ax, az, Math.PI / 2);
  straight(HX + out, az, HX + out, -az, -1, 0);
  bend(ax, -az, 0);
  straight(ax, -HZ - out, -ax, -HZ - out, 0, 1);
  bend(-ax, -az, -Math.PI / 2);
  straight(-HX - out, -az, -HX - out, az, 1, 0);
  bend(-ax, az, Math.PI);
  straight(-ax, HZ + out, 0, HZ + out, 0, -1);
  pts.push({ ...pts[0] });
  let s = 0;
  pts.forEach((p, i) => { if (i) s += Math.hypot(p.x - pts[i - 1].x, p.z - pts[i - 1].z); p.s = s; });
  return pts;
}
/** Where on `path` (from `round`) `s` meters round it is. */
export function along(path, s) {
  const all = path.at(-1).s;
  s = ((s % all) + all) % all;
  let lo = 0, hi = path.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (path[m].s <= s) lo = m; else hi = m; }
  const a = path[lo], b = path[hi], k = (s - a.s) / (b.s - a.s || 1), m = (u, v) => u + (v - u) * k;
  const l = Math.hypot(m(a.nx, b.nx), m(a.nz, b.nz)) || 1;
  return { x: m(a.x, b.x), z: m(a.z, b.z), nx: m(a.nx, b.nx) / l, nz: m(a.nz, b.nz) / l, s };
}
