import test from 'node:test';
import assert from 'node:assert/strict';
import * as GFX from 'madness-engine/gfx';

/** A worker that does nothing but remember what it was asked. */
class Idle { constructor() { this.asked = []; } postMessage(m) { this.asked.push(m); } terminate() {} }
const made = [];
globalThis.Worker = class extends Idle { constructor() { super(); made.push(this); } };
const { createSkater, link, pairOf, unlink } = await import('../src/skater.js');

function man() {
  const s = createSkater(GFX, {}), w = made.at(-1);
  s.skeleton = { pivots: [] };
  const poses = () => w.asked.filter((m) => m.op === 'pose');
  /** His thread is done with the last pose it was asked for. */
  const answer = () => { const m = poses().at(-1); w.onmessage({ data: { op: 'posed', version: 0, points: new ArrayBuffer(4), matrices: new Float32Array(12), root: m?.root ?? [0, 0, 0, 0, 0], pair: m?.pair?.turn ?? 0, body: [0, 1], stick: null } }); };
  answer();
  return { s, poses, answer };
}
const at = (x) => [x, 0, 0, 0, 0];

test('two posed together are shown together', () => {
  const a = man(), b = man();
  link(a.s, b.s);
  const pair = pairOf();
  a.s.pose({}, at(1), { pair }); b.s.pose({}, at(2), { pair, first: false });
  a.answer();
  assert.notEqual(a.s.stood.root[0], 1);
  b.answer();
  assert.deepEqual([a.s.stood.root[0], b.s.stood.root[0]], [1, 2]);
});

test('a man left waiting for the other half when a fight ends is not stuck there for the next one', () => {
  const a = man(), b = man(), c = man();
  link(a.s, b.s);
  const pair = pairOf();
  a.s.pose({}, at(1), { pair }); b.s.pose({}, at(2), { pair, first: false });
  a.answer();
  unlink(a.s, b.s);
  b.answer();
  link(a.s, c.s);
  a.s.pose({}, at(5)); a.answer();
  assert.equal(a.s.stood.root[0], 5);
});

test('the half of a pose that comes in after the next fight has begun is nobody’s to wait for', () => {
  const a = man(), b = man(), c = man();
  link(a.s, b.s);
  const pair = pairOf();
  a.s.pose({}, at(1), { pair }); b.s.pose({}, at(2), { pair, first: false });
  unlink(a.s, b.s); link(a.s, c.s);
  a.answer();
  a.s.pose({}, at(5)); a.answer();
  assert.equal(a.s.stood.root[0], 5);
});
