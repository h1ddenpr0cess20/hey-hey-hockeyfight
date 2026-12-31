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

test('he is moved over the ice every frame, whether or not his thread is done', () => {
  const a = man();
  a.s.pose({}, at(1)); a.answer();
  for (const x of [1.1, 1.2, 1.3]) { a.s.pose({}, at(x)); assert.equal(a.s.group.position.x, x); assert.equal(a.s.mirror.position.x, x); }
  // (The pose asked for at 1.1 is not where he is by now.)
  a.answer();
  assert.equal(a.s.group.position.x, 1.3);
  assert.equal(a.s.stood.root[0], 1.3);
});

test('put somewhere else, he stays as he was till he has a pose from there', () => {
  const a = man();
  a.s.pose({}, at(1)); a.answer();
  a.s.pose({}, at(1.1));
  a.s.pose({}, at(6));
  assert.equal(a.s.group.position.x, 1.1);
  a.answer();
  assert.equal(a.s.group.position.x, 1.1);
  // However long that pose is in coming, he is where he has got to since.
  for (const x of [6.8, 7.6]) a.s.pose({}, at(x));
  a.answer();
  assert.equal(a.s.group.position.x, 7.6);
});

test('the skater and reflection share vertex colors and follow the jaw together', async () => {
  const s = createSkater(GFX, {}), worker = made.at(-1);
  const color = new Float32Array([0.7, 0.4, 0.1, 0.6, 0.3, 0.2, 0.1, 0.1, 0.1]);
  const mouth = {
    id: 1, name: 'mouth', position: new Float32Array(9), normal: new Float32Array(9), color,
    material: { id: 1, type: 'MeshStandardMaterial', set: { vertexColors: true } }, renderOrder: 0,
  };
  worker.onmessage({ data: { op: 'built', version: 1, skeleton: { pivots: [] }, add: [mouth], order: [1], remove: [] } });
  await s.ready;
  for (const open of [true, false, true]) {
    worker.onmessage({ data: { op: 'posed', version: 1, points: new ArrayBuffer(18 * 4), root: at(0), body: [0, 1], mouth: open } });
    for (const group of [s.group, s.mirror]) {
      const mesh = group.getObjectByName('mouth');
      assert.equal(mesh.visible, open);
      assert.equal(mesh.geometry.getAttribute('color').itemSize, 3);
      assert.deepEqual(mesh.geometry.getAttribute('color').array, color);
    }
  }
  s.dispose();
});

test('a practice sweater changes colors without losing the custom crest', async () => {
  const { createRoster } = await import('../src/roster.js');
  const { castById, PRACTICE } = await import('../src/cast.js');
  const roster = createRoster(GFX, new GFX.Group());
  for (const practice of [true, false]) {
    const pending = roster.get(castById('rivers'), practice), worker = made.at(-1);
    worker.onmessage({ data: { op: 'awake' } });
    const build = worker.asked.at(-1);
    assert.equal(build.crest, 'Gem');
    assert.equal(build.design.colors.Jersey === PRACTICE.Jersey, practice);
    assert.equal(build.design.number, 38);
    worker.onmessage({ data: { op: 'built', version: 1, add: [], order: [], remove: [] } });
    roster.release(await pending);
  }
});

test('while paired poses are in flight, both skaters and both reflections track the latest turn', () => {
  const a = man(), b = man();
  link(a.s, b.s);
  const frame = (x) => {
    const pair = pairOf();
    a.s.pose({}, [x, x, x], { pair });
    b.s.pose({}, [-x, -x, -x], { pair, first: false });
  };
  frame(0.1); a.answer(); b.answer();
  frame(0.2); a.answer();
  frame(0.3); frame(0.4); b.answer();
  for (const [skater, x] of [[a.s, 0.4], [b.s, -0.4]]) {
    for (const g of [skater.group, skater.mirror]) {
      assert.deepEqual([g.position.x, g.position.z, g.rotation.y], [x, x, x]);
    }
    assert.deepEqual(skater.stood.root, [x, x, x]);
  }
});

test('put somewhere new, he is not seen where he stood until his first pose from there', () => {
  const r = man();
  r.s.show(true);
  r.s.pose({}, at(0)); r.answer();
  assert.equal(r.s.group.visible, true);
  r.s.pose({}, at(7));
  assert.equal(r.s.group.visible, false, 'not shown at center ice while he is posed at his place');
  assert.equal(r.s.mirror.visible, false);
  r.answer();
  assert.equal(r.s.group.visible, true);
  assert.equal(r.s.group.position.x, 7);
  r.s.show(false);
  assert.equal(r.s.group.visible, false);
});
