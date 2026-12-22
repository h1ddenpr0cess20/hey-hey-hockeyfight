/**
 * The sheet: ice with what is under it and on it, boards, glass, nets, benches and boxes. What stands on the ice is built
 * twice, once the right way up and once hanging under it, and the ice is let show it through: a reflection, without
 * drawing anything to a picture first.
 */
import { createHockeyStick, createPuck } from 'madness-engine/props/hockey';
import { RINK, along, round } from './plan.js';
import { AD, ADS, paintAd, paintCenterIce } from './ads.js';
import { ICE_ORDER } from './skater.js';

const HX = RINK.length / 2, HZ = RINK.width / 2;
const RED = '#c0182b', BLUE = '#1748a0', PALE = '#9fd2ea';

/** A geometry from lists of numbers. */
export function geometry(GFX, { p, n, u = null, i, c = null }) {
  const g = new GFX.BufferGeometry();
  g.setAttribute('position', new GFX.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new GFX.Float32BufferAttribute(n, 3));
  if (u) g.setAttribute('uv', new GFX.Float32BufferAttribute(u, 2));
  if (c) g.setAttribute('color', new GFX.Float32BufferAttribute(c, 3));
  g.setIndex(new GFX.BufferAttribute(new Uint32Array(i), 1));
  return g;
}
/**
 * A strip along `path` between two rails, each [how far in from the path, how high]: seen from the side that `left` to
 * `right` turns toward (`up`: from above). Texture runs once across it, and `per` meters to a turn along it.
 */
export function strip(GFX, path, a, b, { per = 1, from = path[0].s, up = false } = {}) {
  const p = [], n = [], u = [], i = [];
  const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, ni = dy / l, ny = -dx / l;
  path.forEach((q, k) => {
    for (const [r, v] of [[a, 0], [b, 1]]) { p.push(q.x + q.nx * r[0], r[1], q.z + q.nz * r[0]); n.push(q.nx * ni, ny, q.nz * ni); u.push((q.s - from) / per, v); }
    if (k) { const o = 2 * (k - 1); i.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
  });
  if (up) for (let k = 0; k < i.length; k += 3) { [i[k + 1], i[k + 2]] = [i[k + 2], i[k + 1]]; for (let j = 0; j < 3; j++) n[3 * i[k + j] + 1] = 1; }
  return geometry(GFX, { p, n, u, i });
}

export function texture(GFX, canvas, { repeat = false, linear = false } = {}) {
  const t = new GFX.CanvasTexture(canvas);
  if (!linear) t.colorSpace = GFX.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = GFX.RepeatWrapping;
  return t;
}
const canvasOf = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
let seed = 7;
const rand = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * seed / 2147483647; };

/** Six meters of skated ice: the cuts skates leave, going nowhere in particular, and the snow between them. Tiles. */
function skated(size = 2048) {
  const c = canvasOf(size), g = c.getContext('2d');
  g.fillStyle = '#e6eef3'; g.fillRect(0, 0, size, size);
  const wrapped = (draw) => { for (const x of [-size, 0, size]) for (const y of [-size, 0, size]) { g.save(); g.translate(x, y); draw(); g.restore(); } };
  for (let i = 0; i < 60; i++) {
    const x = rand(0, size), y = rand(0, size), r = rand(90, 420), a = rand(0.02, 0.07), w = rand() < 0.6;
    wrapped(() => { const s = g.createRadialGradient(x, y, 0, x, y, r); s.addColorStop(0, w ? `rgba(255,255,255,${a * 3})` : `rgba(150,180,200,${a})`); s.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = s; g.fillRect(x - r, y - r, 2 * r, 2 * r); });
  }
  for (let i = 0; i < 620; i++) {
    const x = rand(0, size), y = rand(0, size), turn = rand(0, 7), len = rand(60, 760) ** 1, bend = rand(-0.9, 0.9), w = rand(0.6, 1.9), light = rand() < 0.62;
    const ex = Math.cos(turn) * len, ey = Math.sin(turn) * len, mx = ex / 2 - ey * bend * 0.4, my = ey / 2 + ex * bend * 0.4, twice = rand() < 0.35;
    wrapped(() => {
      g.lineWidth = w; g.lineCap = 'round';
      g.strokeStyle = light ? `rgba(255,255,255,${0.35 + 0.5 * ((i * 7) % 10) / 10})` : `rgba(120,150,172,${0.1 + 0.2 * ((i * 3) % 10) / 10})`;
      for (const o of twice ? [0, 11] : [0]) { g.beginPath(); g.moveTo(x + o, y); g.quadraticCurveTo(x + mx + o, y + my, x + ex + o, y + ey); g.stroke(); }
    });
  }
  return c;
}

export function createRink(GFX, scene) {
  const root = new GFX.Group(), mirror = new GFX.Group();
  mirror.scale.y = -1;
  scene.add(root, mirror);
  /** Puts `mesh` up, and its reflection. */
  const both = (mesh, { order = 0, reflect = true } = {}) => {
    mesh.renderOrder = order;
    root.add(mesh);
    if (reflect) { const m = new GFX.Mesh(mesh.geometry, mesh.material); m.position.copy(mesh.position); m.quaternion.copy(mesh.quaternion); m.renderOrder = ICE_ORDER - 10 + order; mirror.add(m); mesh.userData.twin = m; }
    return mesh;
  };
  const std = (color, o = {}) => new GFX.MeshStandardMaterial({ color: new GFX.Color(color), roughness: 0.5, ...o });

  // ———— the ice
  const path = round(0, 0.45), all = path.at(-1).s;
  const cuts = texture(GFX, skated(), { repeat: true });
  const iceMaterial = std('#ffffff', { name: 'ice', map: cuts, roughness: 0.2, metalness: 0, transparent: true, opacity: 0.86, envMapIntensity: 0.55 });
  {
    const p = [0, 0, 0], n = [0, 1, 0], u = [0, 0], i = [];
    path.forEach((q, k) => { p.push(q.x, 0, q.z); n.push(0, 1, 0); u.push(q.x / 6, q.z / 6); if (k) i.push(0, k + 1, k); });
    const flip = (() => { const a = path[0], b = path[1]; return a.x * b.z - a.z * b.x > 0; })();
    if (!flip) for (let k = 0; k < i.length; k += 3) [i[k + 1], i[k + 2]] = [i[k + 2], i[k + 1]];
    const ice = new GFX.Mesh(geometry(GFX, { p, n, u, i }), iceMaterial);
    ice.receiveShadow = true;
    ice.renderOrder = ICE_ORDER;
    root.add(ice);
  }
  // ———— what is painted under it: shapes, not a picture, so an edge is an edge from an inch away
  const paint = new Map(), lines = (color) => { if (!paint.has(color)) paint.set(color, { p: [], n: [], i: [], u: [] }); return paint.get(color); };
  const quad = (color, x0, z0, x1, z1) => { const s = lines(color), o = s.p.length / 3; s.p.push(x0, 0, z0, x0, 0, z1, x1, 0, z1, x1, 0, z0); for (let k = 0; k < 4; k++) s.n.push(0, 1, 0); s.i.push(o, o + 1, o + 2, o, o + 2, o + 3); };
  const slant = (color, x0, z0, x1, z1, w) => { const s = lines(color), o = s.p.length / 3, l = Math.hypot(x1 - x0, z1 - z0), a = -(z1 - z0) / l * w / 2, b = (x1 - x0) / l * w / 2; s.p.push(x0 - a, 0, z0 - b, x0 + a, 0, z0 + b, x1 + a, 0, z1 + b, x1 - a, 0, z1 - b); for (let k = 0; k < 4; k++) s.n.push(0, 1, 0); s.i.push(o, o + 1, o + 2, o, o + 2, o + 3); };
  const ring = (color, x, z, r0, r1, from = 0, to = Math.PI * 2) => {
    const s = lines(color), N = Math.max(10, Math.round((to - from) * r1 * 14)), o = s.p.length / 3;
    for (let k = 0; k <= N; k++) { const a = from + (to - from) * k / N, c = Math.cos(a), d = Math.sin(a); s.p.push(x + c * r0, 0, z + d * r0, x + c * r1, 0, z + d * r1); s.n.push(0, 1, 0, 0, 1, 0); if (k) { const q = o + 2 * (k - 1); s.i.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); } }
  };
  /** How far across the ice is at `x`: the lines stop at the boards. */
  const across = (x) => { const q = Math.abs(x) - (HX - RINK.corner); return q <= 0 ? HZ : HZ - RINK.corner + Math.sqrt(RINK.corner ** 2 - q * q); };
  for (const m of [-1, 1]) {
    const gl = m * RINK.goalLine, half = across(gl);
    // The crease, its blue under its red.
    const w = 1.22, deep = 1.37, arc = Math.acos(w / RINK.crease);
    const c = lines(PALE), o = c.p.length / 3, N = 24;
    c.p.push(gl, 0, 0); c.n.push(0, 1, 0);
    const edge = [[gl, -w], [gl - m * deep, -w], ...Array.from({ length: N + 1 }, (_, k) => { const z = -w + 2 * w * k / N; return [gl - m * Math.sqrt(RINK.crease ** 2 - z * z), z]; }), [gl - m * deep, w], [gl, w]];
    edge.forEach(([x, z], k) => { c.p.push(x, 0, z); c.n.push(0, 1, 0); if (k) c.i.push(o, ...(m > 0 ? [o + k + 1, o + k] : [o + k, o + k + 1])); });
    for (const z of [-w, w]) quad(RED, Math.min(gl, gl - m * deep), z - 0.025, Math.max(gl, gl - m * deep), z + 0.025);
    ring(RED, gl, 0, RINK.crease - 0.05, RINK.crease, m > 0 ? Math.PI - (Math.PI / 2 - arc) : -(Math.PI / 2 - arc), m > 0 ? Math.PI + (Math.PI / 2 - arc) : Math.PI / 2 - arc);
    quad(RED, gl - 0.025, -half, gl + 0.025, half);
    for (const z of [-1, 1]) slant(RED, gl, z * 3.35, m * (HX - 0.02), z * 4.27, 0.05);
    quad(BLUE, m * RINK.blueLine - 0.15, -HZ, m * RINK.blueLine + 0.15, HZ);
  }
  quad(RED, -0.15, -HZ, 0.15, -RINK.circle * 0.995); quad(RED, -0.15, RINK.circle * 0.995, 0.15, HZ);
  for (let z = -HZ + 0.3; z < HZ; z += 0.6) if (Math.abs(z) > RINK.circle) quad('#ffffff', -0.065, z - 0.065, 0.065, z + 0.065);
  for (const [x, z, circled] of RINK.spots) {
    const middle = x === 0;
    if (!middle) { ring(RED, x, z, 0, 0.305); }
    if (circled) ring(middle ? BLUE : RED, x, z, RINK.circle - 0.05, RINK.circle);
    if (circled && !middle) {
      for (const a of [-1, 1]) {
        for (const b of [-1, 1]) {
          // The L's by the spot, and the two marks outside the circle.
          quad(RED, x + a * 0.61, z + b * 0.23, x + a * 1.83, z + b * 0.28);
          quad(RED, x + a * 0.61, z + b * 0.28, x + a * 0.66, z + b * 1.19);
          quad(RED, x + a * 0.845, z + b * (RINK.circle - 0.08), x + a * 0.895, z + b * (RINK.circle + 0.6));
        }
      }
    }
  }
  // The scorer's half circle.
  ring(RED, 0, -HZ, 3.0, 3.05, 0, Math.PI);
  let level = 0;
  for (const [color, s] of [...paint].sort(([a], [b]) => [PALE, BLUE, RED, '#ffffff'].indexOf(a) - [PALE, BLUE, RED, '#ffffff'].indexOf(b))) {
    level++;
    // (Face up, whichever way round each was drawn.)
    for (let k = 0; k < s.i.length; k += 3) {
      const [a, b, c] = [0, 1, 2].map((e) => s.i[k + e] * 3), P = s.p;
      if ((P[b + 2] - P[a + 2]) * (P[c] - P[a]) - (P[b] - P[a]) * (P[c + 2] - P[a + 2]) < 0) [s.i[k + 1], s.i[k + 2]] = [s.i[k + 2], s.i[k + 1]];
    }
    s.u = s.p.filter((_, k) => k % 3 !== 1).map((v) => v / 6);
    // (Under ice, paint is paler than it is in the can, and the cuts run over it.)
    const m = new GFX.Mesh(geometry(GFX, s), std(color, { name: 'paint', map: cuts, roughness: 0.22, transparent: true, opacity: color === PALE ? 0.5 : 0.76, depthWrite: false, envMapIntensity: 0.5 }));
    m.position.y = 0.0012 * level;
    m.receiveShadow = true;
    m.renderOrder = ICE_ORDER + level;
    root.add(m);
  }
  const logo = new GFX.Mesh(new GFX.CircleGeometry(4.0, 96), new GFX.MeshStandardMaterial({ name: 'center ice', map: texture(GFX, paintCenterIce()), roughness: 0.22, transparent: true, opacity: 0.74, depthWrite: false, envMapIntensity: 0.5 }));
  logo.rotation.x = -Math.PI / 2;
  logo.position.y = 0.002;
  logo.receiveShadow = true;
  logo.renderOrder = ICE_ORDER + 5;
  root.add(logo);

  // ———— the boards
  const H = RINK.boards, white = std('#f4f6f8', { name: 'boards', roughness: 0.28 }), kick = std('#f2c21a', { name: 'kickplate', roughness: 0.4 }), rail = std('#1748a0', { name: 'rail', roughness: 0.35 });
  const wall = (a, b, m, o) => { const s = both(new GFX.Mesh(strip(GFX, path, a, b), m), o); s.receiveShadow = true; return s; };
  wall([0.012, 0], [0.012, RINK.kick], kick);
  wall([0.012, RINK.kick], [0, RINK.kick + 0.012], kick);
  wall([0, RINK.kick], [0, H - 0.03], white);
  wall([0.03, H - 0.03], [0.03, H + 0.03], rail);
  wall([0, H - 0.03], [0.03, H - 0.03], rail);
  wall([0.03, H + 0.03], [-0.14, H + 0.03], rail);
  // The seams between the panels, eight feet apart.
  {
    const p = [], n = [], i = [];
    for (let s = 1.2; s < all; s += 2.44) {
      const a = along(path, s), b = along(path, s + 0.007), o = p.length / 3;
      for (const q of [a, b]) for (const y of [RINK.kick, H - 0.03]) { p.push(q.x + q.nx * 0.003, y, q.z + q.nz * 0.003); n.push(q.nx, 0, q.nz); }
      i.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
    }
    both(new GFX.Mesh(geometry(GFX, { p, n, i }), std('#9aa3ab', { name: 'seams' })));
  }
  // The lines go up the boards, and the ads between them.
  const stretch = (from, to) => { const out = [{ ...along(path, from), s: from }]; for (const turn of [0, all]) for (const q of path.slice(0, -1)) if (q.s + turn > from + 0.01 && q.s + turn < to - 0.01) out.push({ ...q, s: q.s + turn }); return [...out, { ...along(path, to), s: to }]; };
  /** How far round `x` is, on the straight at z's `side`. */
  const sAt = (x, side) => { const q = path.filter((o) => o.nz === -side).reduce((best, o) => (Math.abs(o.x - x) < Math.abs(best.x - x) ? o : best)); return q.s + side * (x - q.x); };
  const marks = [];
  for (const side of [-1, 1]) for (const [x, color] of [[0, RED], [-RINK.blueLine, BLUE], [RINK.blueLine, BLUE]]) {
    const s = sAt(x, side);
    marks.push(((s % all) + all) % all);
    const a = along(path, s - 0.15), b = along(path, s + 0.15), P = [a, b].flatMap((q) => [0.004, RINK.kick + 0.012, 0.004, H - 0.03].reduce((o, v, k, L) => (k % 2 ? [...o, q.x + q.nx * L[k - 1], v, q.z + q.nz * L[k - 1]] : o), []));
    const g = geometry(GFX, { p: P, n: [a, a, b, b].flatMap((q) => [q.nx, 0, q.nz]), i: [0, 1, 2, 1, 3, 2] });
    both(new GFX.Mesh(g, std(color, { name: 'line', roughness: 0.3 })));
  }
  {
    // As many as fit between each line and the next, evenly.
    const slots = [], ends = marks.sort((x, y) => x - y).map((m) => m + 0.15);
    ends.forEach((from, k) => {
      const to = (ends[k + 1] ?? ends[0] + all) - 0.3, n = Math.floor((to - from) / (AD.meters + 0.35)), gap = (to - from - n * AD.meters) / (n + 1);
      for (let j = 0; j < n; j++) slots.push(from + gap + j * (AD.meters + gap));
    });
    const tall = AD.meters * AD.h / AD.w, low = (RINK.kick + H - 0.02) / 2 - tall / 2;
    slots.forEach((s, k) => {
      const ad = ADS[(k * 5) % ADS.length];
      ad.map ??= texture(GFX, paintAd(ad), { repeat: true });
      ad.material ??= std('#ffffff', { name: `ad ${ad.id}`, map: ad.map, roughness: 0.3 });
      const m = both(new GFX.Mesh(strip(GFX, stretch(s, s + AD.meters), [0.004, low], [0.004, low + tall], { per: -AD.meters }), ad.material));
      m.receiveShadow = true;
    });
  }

  // ———— the glass: lower along the sides than round the ends, none at the benches
  const glassMaterial = new GFX.MeshStandardMaterial({ name: 'glass', color: new GFX.Color('#cfe6ea'), roughness: 0.06, metalness: 0, transparent: true, opacity: 0.09, depthWrite: false, side: GFX.DoubleSide, envMapIntensity: 1.6 });
  const metal = std('#aeb6bd', { name: 'stanchions', roughness: 0.35, metalness: 0.7 });
  const open = (q) => q.nz === -1 && RINK.benches.some(([a, b]) => q.x > a && q.x < b);
  const topOf = (q) => H + (Math.abs(q.x) > HX - RINK.corner ? RINK.endGlass : RINK.glass);
  const edging = new GFX.MeshBasicMaterial({ name: 'glass edge', color: new GFX.Color('#bfe8e2'), side: GFX.DoubleSide });
  /** Six panes at a time, so what is between the camera and the ice can be left out. */
  const panes = [];
  for (let start = 0; start < all - 0.05; start += 7.32) {
    const p = [], n = [], u = [], i = [], posts = [], top = [];
    for (let s = start; s < Math.min(start + 7.3, all - 0.05); s += 1.22) {
      const a = along(path, s), b = along(path, Math.min(all, s + 1.22)), mid = along(path, s + 0.61);
      if (open(mid)) continue;
      const h = topOf(mid), o = p.length / 3;
      for (const q of [a, b]) for (const y of [H + 0.03, h]) { p.push(q.x - q.nx * 0.05, y, q.z - q.nz * 0.05); n.push(q.nx, 0, q.nz); u.push(q === a ? 0 : 1, y); }
      i.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
      posts.push([a, h]);
      top.push([a, b, h]);
      if (open(along(path, s - 0.61)) || open(along(path, s + 1.83))) posts.push([b, h]);
    }
    if (!top.length) continue;
    const parts = [both(new GFX.Mesh(geometry(GFX, { p, n, u, i }), glassMaterial), { order: 6 })];
    // The posts between the panes, and the bright edge along the top of each.
    const q = [], m = [], j = [];
    const box = (c, along2, w, d, y0, y1) => {
      const t = [-c.nz, c.nx], P = [[-w, -d], [w, -d], [w, d], [-w, d]].map(([a, b]) => [c.x - c.nx * 0.05 + t[0] * a + c.nx * b, c.z - c.nz * 0.05 + t[1] * a + c.nz * b]);
      for (let k = 0; k < 4; k++) { const A = P[k], B = P[(k + 1) % 4], o = q.length / 3, nx = B[1] - A[1], nz = -(B[0] - A[0]), l = Math.hypot(nx, nz); q.push(A[0], y0, A[1], A[0], y1, A[1], B[0], y0, B[1], B[0], y1, B[1]); for (let e = 0; e < 4; e++) m.push(nx / l, 0, nz / l); j.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
    };
    for (const [c, h] of posts) box(c, null, 0.017, 0.014, H, h);
    parts.push(both(new GFX.Mesh(geometry(GFX, { p: q, n: m, i: j }), metal)));
    const e = [], f = [], r = [];
    for (const [a, b, h] of top) { const o = e.length / 3; for (const c of [a, b]) for (const d of [-0.045, -0.057]) { e.push(c.x + c.nx * d, h, c.z + c.nz * d); f.push(0, 1, 0); } r.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
    parts.push(both(new GFX.Mesh(geometry(GFX, { p: e, n: f, i: r }), edging), { reflect: false }));
    panes.push({ at: along(path, Math.min(all, start + 3.66)), parts });
  }
  // The net over the ends, that keeps the puck out of row ten.
  {
    const c = canvasOf(256), g = c.getContext('2d');
    g.strokeStyle = 'rgba(225,232,240,0.6)'; g.lineWidth = 2.6;
    for (let k = 0; k <= 4; k++) { g.beginPath(); g.moveTo(k * 64, 0); g.lineTo(k * 64, 256); g.moveTo(0, k * 64); g.lineTo(256, k * 64); g.stroke(); }
    const net = new GFX.MeshBasicMaterial({ name: 'netting', map: texture(GFX, c, { repeat: true }), transparent: true, opacity: 0.32, depthWrite: false, side: GFX.DoubleSide });
    for (const from of [all * 0.25, all * 0.75]) {
      const half = Math.PI / 2 * RINK.corner + HZ - RINK.corner, m = new GFX.Mesh(strip(GFX, stretch(from - half, from + half), [-0.06, H + RINK.endGlass], [-0.06, 9], { per: 0.36 }), net);
      const u = m.geometry.getAttribute('uv');
      for (let k = 0; k < u.count; k++) u.setY(k, u.getY(k) * 15);
      m.renderOrder = 7;
      root.add(m);
    }
  }

  // ———— the nets
  const post = std('#c8142a', { name: 'goal posts', roughness: 0.3 }), twine = (() => {
    const c = canvasOf(256), g = c.getContext('2d');
    g.strokeStyle = 'rgba(255,255,255,0.95)'; g.lineWidth = 7;
    for (let k = -4; k <= 8; k++) { g.beginPath(); g.moveTo(k * 64, 0); g.lineTo(k * 64 + 128, 256); g.moveTo(k * 64 + 128, 0); g.lineTo(k * 64, 256); g.stroke(); }
    return new GFX.MeshStandardMaterial({ name: 'twine', map: texture(GFX, c, { repeat: true }), roughness: 0.9, transparent: true, alphaTest: 0.35, side: GFX.DoubleSide });
  })();
  const pipe = (a, b, r) => {
    const A = new GFX.Vector3(...a), B = new GFX.Vector3(...b), g = new GFX.CylinderGeometry(r, r, A.distanceTo(B), 12), m = new GFX.Mesh(g, post);
    m.position.copy(A).add(B).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new GFX.Vector3(0, 1, 0), B.sub(A).normalize());
    return m;
  };
  const reflected = (o) => { const twin = new GFX.Group(); twin.position.copy(o.position); twin.quaternion.copy(o.quaternion); o.traverse((c) => { if (c.isMesh) { const m = new GFX.Mesh(c.geometry, c.material); m.position.copy(c.position); m.quaternion.copy(c.quaternion); m.renderOrder = ICE_ORDER - 10; twin.add(m); } }); mirror.add(twin); };
  for (const side of [-1, 1]) {
    // (Built opening toward −x, for the net at +x.)
    const goal = new GFX.Group(), w = 0.915, h = 1.22, r = 0.03, top = 0.5, deep = 1.02;
    goal.add(pipe([0, 0, -w - r], [0, h + r, -w - r], r), pipe([0, 0, w + r], [0, h + r, w + r], r), pipe([0, h + r, -w - 2 * r], [0, h + r, w + 2 * r], r));
    goal.add(pipe([0, 0.03, -w - r], [deep, 0.03, -w * 0.86], 0.024), pipe([0, 0.03, w + r], [deep, 0.03, w * 0.86], 0.024), pipe([deep, 0.03, -w * 0.87], [deep, 0.03, w * 0.87], 0.024));
    goal.add(pipe([0, h + r, -w - r], [top, h, -w * 0.88], 0.018), pipe([0, h + r, w + r], [top, h, w * 0.88], 0.018), pipe([top, h, -w * 0.89], [top, h, w * 0.89], 0.018), pipe([0.62, 0.03, 0], [0.42, h, 0], 0.018));
    const net = { p: [], n: [], u: [], i: [] }, sheet = (P) => {
      const o = net.p.length / 3, e = P[1].map((v, k) => v - P[0][k]), f = P[3].map((v, k) => v - P[0][k]), n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], l = Math.hypot(...n);
      P.forEach((q, k) => { net.p.push(...q); net.n.push(...n.map((v) => v / l)); net.u.push((k === 1 || k === 2 ? Math.hypot(...e) : 0) / 0.16, (k > 1 ? Math.hypot(...f) : 0) / 0.16); });
      net.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
    };
    // The back hangs in, a little slack, in three falls.
    const fall = [[top, h], [0.6, 0.86], [0.76, 0.42], [deep, 0.03]];
    for (let k = 0; k < 3; k++) { const [x0, y0] = fall[k], [x1, y1] = fall[k + 1]; sheet([[x0, y0, -w * 0.88], [x0, y0, w * 0.88], [x1, y1, w * 0.87], [x1, y1, -w * 0.87]]); for (const s of [-1, 1]) sheet([[0, h * (1 - k / 3), s * (w + r)], [x0, y0, s * w * 0.88], [x1, y1, s * w * 0.87], [0, h * (1 - (k + 1) / 3), s * (w + r)]]); }
    sheet([[0, h + r, -w], [0, h + r, w], [top, h, w * 0.88], [top, h, -w * 0.88]]);
    const mesh = new GFX.Mesh(geometry(GFX, net), twine);
    goal.add(mesh);
    goal.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    goal.position.set(side * RINK.goalLine, 0, 0);
    goal.rotation.y = side > 0 ? 0 : Math.PI;
    root.add(goal);
    reflected(goal);
  }

  // ———— behind the boards: a bench each, and the boxes
  const wood = std('#8a6a44', { name: 'bench', roughness: 0.7 }), dark = std('#20242b', { name: 'rubber floor', roughness: 0.9 }), shellMat = std('#dfe4e8', { name: 'box wall', roughness: 0.5 });
  const slab = (x0, y0, z0, x1, y1, z1, m) => { const s = new GFX.Mesh(new GFX.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), m); s.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); s.receiveShadow = true; root.add(s); return s; };
  for (const [list, side] of [[RINK.benches, 1], [RINK.boxes, -1]]) for (const [a, b] of list) {
    const z = (d) => side * (HZ + d), span = (d0, d1) => [Math.min(z(d0), z(d1)), Math.max(z(d0), z(d1))], [f0, f1] = span(0.15, 1.75), [b0, b1] = span(0.75, 1.1), [w0, w1] = span(1.7, 1.78);
    slab(a, 0, f0, b, 0.22, f1, dark);
    slab(a + 0.1, 0.62, b0, b - 0.1, 0.68, b1, wood);
    slab(a, 0.2, w0, b, 1.25, w1, shellMat);
    for (const x of [a, b]) slab(x - 0.03, 0.2, f0, x + 0.03, 1.25, f1, shellMat);
  }
  // Sticks leaning on each bench's boards, and pucks along the rail.
  const props = [];
  for (const [a, b] of RINK.benches) for (let k = 0; k < 4; k++) {
    const s = createHockeyStick(GFX, { shoots: k % 2 ? 'left' : 'right' }).group;
    s.position.set(a + (b - a) * (0.08 + 0.28 * k), 1.12, HZ + 0.22 + 0.03 * (k % 2));
    s.rotation.set(0.16, (k % 2 ? 1 : -1) * 0.4, (k % 2 ? 1 : -1) * 0.1);
    root.add(s); props.push(s);
    const puck = createPuck(GFX).group;
    puck.position.set(a + (b - a) * (0.16 + 0.24 * k), H + 0.045, HZ + 0.06);
    root.add(puck);
  }

  return {
    root, mirror, path, iceMaterial,
    /** How much of what stands on the ice shows in it, from how steeply it is looked at (radians down): more, the flatter. */
    /** Once a frame, for where the camera is: the panes it is behind are not drawn. */
    watch(eye) { for (const { at, parts } of panes) { const seen = (eye.x - at.x) * at.nx + (eye.z - at.z) * at.nz > 0.35; for (const m of parts) { m.visible = seen; if (m.userData.twin) m.userData.twin.visible = seen; } } },
    look(pitch) { iceMaterial.opacity = 0.97 - 0.2 * Math.exp(-Math.max(0, pitch) * 2.4); },
    reflect(on) { mirror.visible = on; },
  };
}
