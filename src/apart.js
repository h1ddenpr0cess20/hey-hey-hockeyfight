/**
 * Two men with hold of each other, and neither of them inside the other. The engine poses each for his own clip, aimed at the
 * other's jaw or sweater; this has the last word (the engine's `settle`), on the bones themselves: a chest is bent back off a
 * chest, arms go round what they would have gone through, legs keep out of legs, and his blades are on the ice and not under
 * it. A man is a set of capsules, measured from what he has on. No drawing, no clocks: it runs as well in node.
 */
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const size = (a) => Math.hypot(a[0], a[1], a[2]);
const mix = (a, b, t) => add(a, sub(b, a), t);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/** Where rest point `p` of bone `i` is, by the matrices `M` (3 by 4, a bone after another). */
export function through(M, i, p) { const o = i * 12; return [0, 4, 8].map((r) => M[o + r] * p[0] + M[o + r + 1] * p[1] + M[o + r + 2] * p[2] + M[o + r + 3]); }
function back(M, i, p) { const o = i * 12, d = [p[0] - M[o + 3], p[1] - M[o + 7], p[2] - M[o + 11]]; return [0, 1, 2].map((c) => M[o + c] * d[0] + M[o + 4 + c] * d[1] + M[o + 8 + c] * d[2]); }

/** The heights the trunk is measured at, from the hips (0) to the shoulders (1), and the bone each goes with. */
const ROWS = [[0.02, 'hips'], [0.24, 'spine'], [0.46, 'spine'], [0.68, 'chest'], [0.88, 'chest']];
const LIMBS = [['arm', 'fore'], ['fore', 'hand'], ['thigh', 'shin'], ['shin', 'foot']];

/**
 * How big around he is: `skeleton` ({ index, pivots, matrices }) as he stands, arms down, and `clothes`, the points of all he
 * has on as they are then (flat x, y, z). `steel` the same of his blades, and `pads` of what is on his legs alone: a goalie's
 * come up in front of him as high as his belt, and are no part of his belly.
 */
export function girthOf(skeleton, clothes, steel, pads = []) {
  const { index, pivots, matrices: M } = skeleton, id = (n) => index.get(n), at = (n) => through(M, id(n), pivots[id(n)]);
  const hips = pivots[id('hips')], arm = pivots[id('armL')], shoulder = Math.abs(arm[0]), limbs = ['L', 'R'].flatMap((S) => LIMBS.map(([a, b]) => ({ key: a, a: at(a + S), b: at(b + S), far: [] })));
  const rows = ROWS.map(([h, bone]) => ({ bone, y: hips[1] + (arm[1] - hips[1]) * h, wide: [], deep: [], behind: [] })), tall = (arm[1] - hips[1]) * 0.12;
  for (const [list, legs] of [[clothes, false], [pads, true]]) for (let i = 0; i < list.length; i += 3) {
    const p = [list[i], list[i + 1], list[i + 2]];
    let best = null, least = 1e9;
    for (const l of limbs) { if (legs && l.key !== 'thigh' && l.key !== 'shin') continue; const d = sub(l.b, l.a), t = dot(sub(p, l.a), d) / dot(d, d); if (t < 0.12 || t > 0.95) continue; const r = size(sub(p, add(l.a, d, t))); if (r < least) { least = r; best = l; } }
    if (best && least < 0.17) best.far.push(least);
    if (!legs) for (const r of rows) { const q = back(M, id(r.bone), p); if (Math.abs(q[1] - r.y) > tall || Math.abs(q[0]) > shoulder * 1.02) continue; const z = q[2] - hips[2]; if (Math.abs(q[0]) < 0.09) (z > 0 ? r.deep : r.behind).push(Math.abs(z)); r.wide.push(Math.abs(q[0])); }
  }
  const most = (list, share, or) => (list.length < 8 ? or : list.sort((a, b) => a - b)[Math.floor((list.length - 1) * share)]);
  const thick = (key, share, or) => most(limbs.filter((l) => l.key === key).flatMap((l) => l.far), share, or);
  const trunk = rows.map((r) => { const f = most(r.deep, 0.92, 0.14), b = most(r.behind, 0.92, 0.12), wide = most(r.wide, 0.96, 0.2), radius = (f + b) / 2; return { bone: r.bone, at: [0, r.y, hips[2] + (f - b) / 2], half: Math.max(0.01, wide - radius), r: radius }; });
  const blades = {};
  for (const S of ['L', 'R']) {
    const foot = id(`foot${S}`), mine = [], other = at(`foot${S === 'L' ? 'R' : 'L'}`), here = at(`foot${S}`);
    for (let i = 0; i < steel.length; i += 3) { const p = [steel[i], steel[i + 1], steel[i + 2]]; if (size(sub(p, here)) < size(sub(p, other))) mine.push(back(M, foot, p)); }
    if (!mine.length) { blades[S] = [pivots[foot]]; continue; }
    // (The four ends of it that touch: heel, toe, and halfway.)
    const low = Math.min(...mine.map((p) => p[1])), touch = mine.filter((p) => p[1] < low + 0.02).sort((a, b) => a[2] - b[2]);
    blades[S] = [0, 0.33, 0.66, 1].map((t) => touch[Math.floor((touch.length - 1) * t)]);
  }
  return { trunk, blades, head: 0.118, arm: thick('arm', 0.8, 0.08), fore: thick('fore', 0.72, 0.062), wrist: 0.036, fist: 0.05, thigh: thick('thigh', 0.8, 0.11), shin: thick('shin', 0.8, 0.075) };
}

/** `s`'s capsules, { a, b, ra, rb, part }, in the space `T` (a function of a point) takes his own to. */
function capsules(s, girth, T = (p) => p, spare = 0) {
  const { index, pivots, matrices: M } = s, id = (n) => index.get(n), at = (n, p = pivots[id(n)]) => T(through(M, id(n), p)), out = [];
  for (const r of girth.trunk) out.push({ part: 'trunk', a: at(r.bone, [-r.half, r.at[1], r.at[2]]), b: at(r.bone, [r.half, r.at[1], r.at[2]]), ra: r.r + spare, rb: r.r + spare });
  const head = pivots[id('head')], eye = pivots[id('eyeL')] ?? add(head, [0, 0.08, 0.08]);
  out.push({ part: 'head', a: at('head', [0, eye[1] - 0.045, eye[2] - 0.062]), b: at('head', [0, eye[1] + 0.035, eye[2] - 0.095]), ra: girth.head * 0.88 + spare, rb: girth.head + spare });
  for (const S of ['L', 'R']) {
    const [A, F, H] = ['arm', 'fore', 'hand'].map((n) => at(n + S)), K = at(`middle1${S}`, pivots[id(`middle1${S}`)] ?? pivots[id(`hand${S}`)]);
    out.push({ part: `arm${S}`, a: A, b: F, ra: girth.arm, rb: girth.arm * 0.95 }, { part: `fore${S}`, a: F, b: H, ra: girth.fore, rb: girth.wrist * 1.2 }, { part: `fore${S}`, a: H, b: K, ra: girth.wrist, rb: girth.fist });
    const [T1, S1, F1] = ['thigh', 'shin', 'foot'].map((n) => at(n + S));
    out.push({ part: `leg${S}`, a: T1, b: S1, ra: girth.thigh, rb: girth.thigh * 0.85 }, { part: `leg${S}`, a: S1, b: F1, ra: girth.shin, rb: girth.shin * 0.9 }, { part: `leg${S}`, a: F1, b: at(`foot${S}`, girth.blades[S].at(-1)), ra: 0.055, rb: 0.045 });
  }
  return out;
}

/** The nearest `a`–`b` and `c`–`d` come: how far along each. */
function nearest(a, b, c, d) {
  const u = sub(b, a), v = sub(d, c), w = sub(a, c), A = dot(u, u), B = dot(u, v), C = dot(v, v), D = dot(u, w), E = dot(v, w), n = A * C - B * B;
  let s = n > 1e-9 ? clamp((B * E - C * D) / n, 0, 1) : 0.5, t = C > 1e-9 ? (B * s + E) / C : 0;
  t = clamp(t, 0, 1); s = A > 1e-9 ? clamp((B * t - D) / A, 0, 1) : 0;
  return [s, t];
}
/** How far capsule `p` is into `q`, where on `p`, and the way out; null if it is not. */
function into(p, q) {
  const [s, t] = nearest(p.a, p.b, q.a, q.b), x = mix(p.a, p.b, s), y = mix(q.a, q.b, t), d = sub(x, y), l = size(d), deep = p.ra + (p.rb - p.ra) * s + q.ra + (q.rb - q.ra) * t - l;
  return deep > 0 ? { deep, s, at: x, way: l > 1e-5 ? d.map((v) => v / l) : [0, 0, -1] } : null;
}

/** What `skeleton`'s bones carry: for each, itself and all that hang from it. */
const families = new WeakMap();
function family(skeleton, name) {
  let all = families.get(skeleton);
  if (!all) families.set(skeleton, all = new Map());
  if (!all.has(name)) { const root = skeleton.index.get(name), list = [root]; for (let i = root + 1; i < skeleton.parents.length; i++) if (list.includes(skeleton.parents[i])) list.push(i); all.set(name, list); }
  return all.get(name);
}
/** Turns `name` and all it carries by the rotation vector `w`, about the point `o`. */
export function turn(skeleton, name, o, w) {
  const angle = size(w);
  if (angle < 1e-6) return;
  const [x, y, z] = w.map((v) => v / angle), c = Math.cos(angle), s = Math.sin(angle), k = 1 - c;
  const R = [c + x * x * k, x * y * k - z * s, x * z * k + y * s, y * x * k + z * s, c + y * y * k, y * z * k - x * s, z * x * k - y * s, z * y * k + x * s, c + z * z * k], M = skeleton.matrices;
  for (const b of family(skeleton, name)) {
    const q = b * 12;
    M[q + 3] -= o[0]; M[q + 7] -= o[1]; M[q + 11] -= o[2];
    for (let j = 0; j < 4; j++) { const [a, d, e] = [M[q + j], M[q + 4 + j], M[q + 8 + j]]; M[q + j] = R[0] * a + R[1] * d + R[2] * e; M[q + 4 + j] = R[3] * a + R[4] * d + R[5] * e; M[q + 8 + j] = R[6] * a + R[7] * d + R[8] * e; }
    M[q + 3] += o[0]; M[q + 7] += o[1]; M[q + 11] += o[2];
  }
}
/** The turn about `o` that takes `p` `deep` further along `way`, or as near as a turn comes to it, `most` radians at most. */
function shove(o, p, way, deep, most) {
  const arm = sub(p, o), l2 = dot(arm, arm);
  if (l2 < 1e-5) return [0, 0, 0];
  const w = cross(arm, way).map((v) => v * deep / l2), n = size(w), gain = dot(cross(w, arm), way) / deep, k = Math.min(2.2, 1 / Math.max(0.25, gain));
  return w.map((v) => v * k * Math.min(1, most / Math.max(1e-9, n * k)));
}

/**
 * @param {object} me My skeleton, its matrices worked out; they are changed in place.
 * @param {object} girth girthOf me.
 * @param {object} o `bend` [ahead, to his left] from the waist, in radians; `foe` { skeleton, girth, T: his space to mine };
 *   `down`: he is on the ice or on his way there, so only his arms give; `up` [x, y, z, w]: how high a point of mine is over the ice (y = dot + w).
 */
export function settle(me, girth, { bend = null, foe = null, up = null, down = false } = {}) {
  const at = (n) => through(me.matrices, me.index.get(n), me.pivots[me.index.get(n)]);
  if (bend && (bend[0] || bend[1])) { turn(me, 'spine', at('spine'), [bend[0] * 0.65, 0, -bend[1] * 0.65]); turn(me, 'chest', at('chest'), [bend[0] * 0.35, 0, -bend[1] * 0.35]); }
  if (foe) {
    const his = capsules(foe.skeleton, foe.girth, foe.T, 0.012), solid = his.filter((c) => c.part === 'trunk' || c.part === 'head' || (down && c.part.startsWith('leg'))), arms = his.filter((c) => /^(arm|fore)/.test(c.part)), legs = his.filter((c) => c.part.startsWith('leg') || foe.down);
    // The trunk and the head: back off him, from the waist. (He is doing the same.)
    let given = 0;
    for (let round = 0; round < 7 && given < 0.6 && !down; round++) {
      let worst = null;
      for (const p of capsules(me, girth)) if (p.part === 'trunk' || p.part === 'head') for (const q of solid) { const hit = into(p, q); if (hit && hit.deep > (worst?.deep ?? 0.002)) worst = hit; }
      if (!worst) break;
      const w = shove(at('spine'), worst.at, worst.way, worst.deep * 0.75, 0.16);
      given += size(w);
      turn(me, 'spine', at('spine'), w);
    }
    // The legs, from the hip.
    for (const S of down ? [] : ['L', 'R']) for (let round = 0; round < 6; round++) {
      let worst = null;
      for (const p of capsules(me, girth)) if (p.part === `leg${S}`) for (const q of legs) { const hit = into(p, q); if (hit && hit.deep > (worst?.deep ?? 0.003)) worst = hit; }
      if (!worst) break;
      turn(me, `thigh${S}`, at(`thigh${S}`), shove(at(`thigh${S}`), worst.at, worst.way, worst.deep * 0.75, 0.14));
    }
    // The arms: out of him, out of his, and not into me on the way.
    for (const S of ['L', 'R']) for (let round = 0; round < 14; round++) {
      const all = capsules(me, girth), mine = all.filter((c) => c.part === 'trunk' || c.part === 'head'), own = [`arm${S}`, `fore${S}`];
      let moved = 0;
      for (const [part, bone] of [[own[0], `arm${S}`], [own[1], `fore${S}`]]) {
        let worst = null;
        for (const p of round || part === own[0] ? all : capsules(me, girth)) {
          if (p.part !== part) continue;
          for (const [list, share] of [[solid, 1.03], [arms, 0.8], [part === own[1] ? mine : [], 0.8]]) for (const q of list) {
            const hit = into(p, q);
            // (The forearm starts at an elbow, which is the upper arm's to move.)
            if (hit && (part === own[0] ? hit.s > 0.35 : hit.s > 0.12 || p.a !== all.find((c) => c.part === part)?.a) && hit.deep * share > (worst?.deep ?? 0.002)) worst = { ...hit, deep: hit.deep * share };
          }
        }
        if (!worst) continue;
        moved = Math.max(moved, worst.deep);
        // Some of it from the shoulder, so the elbow gives as well.
        if (part === own[1]) { turn(me, `arm${S}`, at(`arm${S}`), shove(at(`arm${S}`), worst.at, worst.way, worst.deep * 0.45, 0.2)); turn(me, bone, at(bone), shove(at(bone), add(worst.at, worst.way, worst.deep * 0.45), worst.way, worst.deep * 0.55, 0.3)); } else turn(me, bone, at(bone), shove(at(bone), worst.at, worst.way, worst.deep, 0.25));
      }
      if (moved < 0.003) break;
    }
  }
  if (up) {
    let low = Infinity;
    for (const S of ['L', 'R']) for (const p of girth.blades[S]) { const q = through(me.matrices, me.index.get(`foot${S}`), p); low = Math.min(low, q[0] * up[0] + q[1] * up[1] + q[2] * up[2] + up[3]); }
    if (low < 0) for (let b = 0; b < me.names.length; b++) for (let a = 0; a < 3; a++) me.matrices[b * 12 + 4 * a + 3] -= low * up[a] / (up[0] ** 2 + up[1] ** 2 + up[2] ** 2);
  }
}

/** His hands and forearms, out of what he has on himself: his sweater, his chin, his own thighs. */
export function tidy(me, girth) {
  const at = (n) => through(me.matrices, me.index.get(n), me.pivots[me.index.get(n)]);
  for (const S of ['L', 'R']) for (let round = 0; round < 10; round++) {
    const all = capsules(me, girth), body = capsules(me, girth, undefined, 0.012).filter((c) => c.part === 'trunk' || c.part === 'head' || c.part.startsWith('leg')), arm = all.filter((c) => c.part === `fore${S}`);
    let worst = null;
    arm.forEach((p, k) => { for (const q of body) { const hit = into(p, q); if (hit && (k || hit.s > 0.3) && hit.deep > (worst?.deep ?? 0.003)) worst = hit; } });
    if (!worst) break;
    turn(me, `arm${S}`, at(`arm${S}`), shove(at(`arm${S}`), worst.at, worst.way, worst.deep * 0.4, 0.2));
    turn(me, `fore${S}`, at(`fore${S}`), shove(at(`fore${S}`), add(worst.at, worst.way, worst.deep * 0.4), worst.way, worst.deep * 0.65, 0.3));
  }
}

// What was done to him last time is where the next begins: or the way out of a tangle is one side this frame and the other
// side the next, and his hands jump between them. Each is how far one bone was turned, in the space of the one it hangs from.
const GIVES = ['spine', 'armL', 'foreL', 'armR', 'foreR', 'thighL', 'thighR'];
const rotation = (M, b) => { const o = b * 12; return [M[o], M[o + 1], M[o + 2], M[o + 4], M[o + 5], M[o + 6], M[o + 8], M[o + 9], M[o + 10]]; };
const times = (A, B) => [0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => A[r * 3] * B[c] + A[r * 3 + 1] * B[3 + c] + A[r * 3 + 2] * B[6 + c]));
const flip = (A) => [A[0], A[3], A[6], A[1], A[4], A[7], A[2], A[5], A[8]];
const by = (A, v) => [0, 3, 6].map((r) => A[r] * v[0] + A[r + 1] * v[1] + A[r + 2] * v[2]);
/** A rotation as the vector it goes about, as long as its angle. */
function vector(R) {
  const v = [R[7] - R[5], R[2] - R[6], R[3] - R[1]], s = size(v) / 2, a = Math.atan2(s, (R[0] + R[4] + R[8] - 1) / 2);
  return s < 1e-6 ? [0, 0, 0] : v.map((x) => x * a / (2 * s));
}
const hangs = (M, me, n) => times(flip(rotation(M, me.parents[me.index.get(n)])), rotation(M, me.index.get(n)));
/** How each of his bones was turned to get from `before` (matrices) to where he is. */
const given = (me, before) => new Map(GIVES.map((n) => [n, vector(times(hangs(me.matrices, me, n), flip(hangs(before, me, n))))]));
/** Turns him so. */
function give(me, turns) { for (const n of GIVES) { const w = turns.get(n), b = me.index.get(n); if (w && (w[0] || w[1] || w[2])) turn(me, n, through(me.matrices, b, me.pivots[b]), by(rotation(me.matrices, me.parents[b]), w)); } }
const EASE = 9, QUICK = 16;
/** `work` done on `all` of them, each { skeleton, was, dt }: from where it left them last time (`was`, theirs to keep), and no quicker than an arm goes. */
function steadily(all, work) {
  const asked = all.map((f) => f.skeleton.matrices.slice());
  for (const f of all) if (f.was) { const k = Math.exp(-EASE * f.dt); give(f.skeleton, new Map([...f.was].map(([n, w]) => [n, w.map((v) => v * k)]))); }
  work();
  all.forEach((f, i) => {
    const now = given(f.skeleton, asked[i]);
    if (f.was) {
      let fast = false;
      for (const [n, w] of now) { const p = f.was.get(n) ?? [0, 0, 0], d = sub(w, p), l = size(d), most = QUICK * f.dt; if (l > most) { fast = true; now.set(n, add(p, d, most / l)); } }
      if (fast) { f.skeleton.matrices.set(asked[i]); give(f.skeleton, now); }
    }
    f.now = now;
  });
}

/** One man on his own: { skeleton, girth, bend, bare, up, was, dt }, as part's are. */
export function alone(f) {
  settle(f.skeleton, f.girth, { bend: f.bend });
  steadily([f], () => { if (f.bare) tidy(f.skeleton, f.girth); });
  settle(f.skeleton, f.girth, { up: f.up });
}

/**
 * Both of them at once, `a` and `b`, each { skeleton, girth, bend, down, bare, up, T, was, dt }: `T` the other's space to his,
 * `bare` that he has nothing in his hands, `was` what `now` was left as last time (null for a new start) and `dt` how long ago
 * that is. In turns, till neither has anything of his in the other. Whoever works it out from the same two poses comes to the
 * same two poses.
 */
export function part(a, b) {
  for (const f of [a, b]) settle(f.skeleton, f.girth, { bend: f.bend });
  steadily([a, b], () => {
    for (const f of [a, b]) if (f.bare) tidy(f.skeleton, f.girth);
    for (let round = 0; round < 3; round++) for (const [f, g] of round % 2 ? [[b, a], [a, b]] : [[a, b], [b, a]]) settle(f.skeleton, f.girth, { down: f.down, foe: { skeleton: g.skeleton, girth: g.girth, down: g.down, T: f.T } });
  });
  for (const f of [a, b]) settle(f.skeleton, f.girth, { up: f.up });
}
