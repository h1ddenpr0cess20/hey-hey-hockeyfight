import test from 'node:test';
import assert from 'node:assert/strict';
import { girthOf, part, settle, through, tidy } from '../src/apart.js';

/** A man of nothing but bones, arms down, `z` out in front of where he stands. */
const PIVOTS = {
  hips: [0, 0.95, 0], spine: [0, 1.1, 0], chest: [0, 1.25, 0], neck: [0, 1.5, 0], head: [0, 1.58, 0], eyeL: [0.03, 1.68, 0.08],
  ...Object.fromEntries([['L', 1], ['R', -1]].flatMap(([S, m]) => [
    [`arm${S}`, [m * 0.2, 1.43, 0]], [`fore${S}`, [m * 0.3, 1.18, 0]], [`hand${S}`, [m * 0.36, 0.95, 0]], [`middle1${S}`, [m * 0.38, 0.86, 0]],
    [`thigh${S}`, [m * 0.1, 0.92, 0]], [`shin${S}`, [m * 0.12, 0.52, 0]], [`foot${S}`, [m * 0.13, 0.12, 0]],
  ])),
};
const FROM = { spine: 'hips', chest: 'spine', neck: 'chest', head: 'neck', eyeL: 'head', ...Object.fromEntries(['L', 'R'].flatMap((S) => [[`arm${S}`, 'chest'], [`fore${S}`, `arm${S}`], [`hand${S}`, `fore${S}`], [`middle1${S}`, `hand${S}`], [`thigh${S}`, 'hips'], [`shin${S}`, `thigh${S}`], [`foot${S}`, `shin${S}`]])) };
function man() {
  const names = Object.keys(PIVOTS), index = new Map(names.map((n, i) => [n, i])), matrices = new Float32Array(names.length * 12);
  names.forEach((_, i) => matrices.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0], i * 12));
  return { names, index, matrices, pivots: names.map((n) => PIVOTS[n]), parents: names.map((n) => (FROM[n] ? index.get(FROM[n]) : -1)) };
}
const GIRTH = {
  trunk: ['hips', 'spine', 'chest'].map((bone, i) => ({ bone, at: [0, [0.98, 1.15, 1.35][i], 0], half: 0.08, r: 0.14 })),
  blades: { L: [[0.13, 0, -0.1], [0.13, 0, 0.15]], R: [[-0.13, 0, -0.1], [-0.13, 0, 0.15]] },
  head: 0.118, arm: 0.07, fore: 0.055, wrist: 0.036, fist: 0.05, thigh: 0.1, shin: 0.07,
};
const joint = (s, n) => through(s.matrices, s.index.get(n), PIVOTS[n]);
const apart = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
/** Two of them face to face, `gap` between: a point of either's space in the other's. */
const facing = (gap) => (p) => [-p[0], p[1], gap - p[2]];
const pair = (gap) => { const T = facing(gap), a = { skeleton: man(), girth: GIRTH, T }, b = { skeleton: man(), girth: GIRTH, T }; return [a, b, T]; };

test('two who are clear of each other are left as they stood', () => {
  const [a, b] = pair(1.4), was = a.skeleton.matrices.slice();
  part(a, b);
  a.skeleton.matrices.forEach((v, i) => assert.ok(Math.abs(v - was[i]) < 1e-6));
});

test('two who are in each other come apart, and no bone of theirs is any longer', () => {
  // (Bent at the waist, the both of them, till their heads are one.)
  const [a, b, T] = pair(0.48), heads = () => apart(joint(a.skeleton, 'head'), T(joint(b.skeleton, 'head')));
  for (const f of [a, b]) settle(f.skeleton, GIRTH, { bend: [0.45, 0] });
  const was = heads();
  assert.ok(was < 0.12, `they met: ${was}`);
  part(a, b);
  assert.ok(heads() > 0.21, `${was} to ${heads()}`);
  for (const f of [a, b]) for (const [n, from] of Object.entries(FROM)) assert.ok(Math.abs(apart(joint(f.skeleton, n), joint(f.skeleton, from)) - apart(PIVOTS[n], PIVOTS[from])) < 1e-4, n);
  assert.ok([...a.skeleton.matrices, ...b.skeleton.matrices].every(Number.isFinite));
});

test('a fist through his own chest is brought out of it', () => {
  const s = man();
  // (His right forearm swung across, elbow and all, into the middle of him.)
  for (const n of ['armR', 'foreR', 'handR', 'middle1R']) { s.matrices[s.index.get(n) * 12 + 3] = 0.3; s.matrices[s.index.get(n) * 12 + 7] = 0.25; }
  const deep = () => Math.hypot(joint(s, 'middle1R')[0], joint(s, 'middle1R')[2]), was = deep();
  tidy(s, GIRTH);
  assert.ok(deep() > was, `${was} to ${deep()}`);
});

test('a skate is not under the ice', () => {
  const s = man();
  for (let i = 7; i < s.matrices.length; i += 12) s.matrices[i] -= 0.1;
  settle(s, GIRTH, { up: [0, 1, 0, 0] });
  for (const S of ['L', 'R']) for (const p of GIRTH.blades[S]) assert.ok(through(s.matrices, s.index.get(`foot${S}`), p)[1] > -0.005);
});

test('how big around he is, from what he has on', () => {
  const s = man(), clothes = [], steel = [];
  for (let y = 0.9; y < 1.45; y += 0.02) for (let k = 0; k < 24; k++) clothes.push(Math.sin(k / 24 * 2 * Math.PI) * 0.17, y, Math.cos(k / 24 * 2 * Math.PI) * 0.13);
  for (const m of [-1, 1]) for (let z = -0.1; z < 0.16; z += 0.02) steel.push(m * 0.13, 0, z);
  const g = girthOf(s, new Float32Array(clothes), new Float32Array(steel));
  for (const r of g.trunk) assert.ok(r.r > 0.1 && r.r < 0.16, `${r.bone}: ${r.r}`);
  assert.ok(Math.abs(g.blades.L[0][0] - 0.13) < 1e-6 && Math.abs(g.blades.R[0][0] + 0.13) < 1e-6);
});

test('a goalie’s leg pads, up in front of his belt, are on his legs and not his belly', () => {
  const s = man(), clothes = [], pads = [];
  for (let y = 0.9; y < 1.45; y += 0.02) for (let k = 0; k < 24; k++) clothes.push(Math.sin(k / 24 * 2 * Math.PI) * 0.17, y, Math.cos(k / 24 * 2 * Math.PI) * 0.13);
  for (const m of [-1, 1]) for (let y = 0.15; y < 1.15; y += 0.01) for (const x of [0.05, 0.1, 0.15]) pads.push(m * x, y, y > 0.9 ? 0.5 : 0.14);
  const bare = girthOf(s, new Float32Array(clothes), []), g = girthOf(s, new Float32Array(clothes), [], new Float32Array(pads));
  assert.deepEqual(g.trunk, bare.trunk);
  assert.ok(g.shin > 0.12, `his shin: ${g.shin}`);
});
