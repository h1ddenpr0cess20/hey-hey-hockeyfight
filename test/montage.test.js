import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CAST } from '../src/cast.js';
import { FIGHTERS, alike } from '../montage/cast.js';
import { BEAT, TAPE, createNight } from '../montage/fight.js';
import { fromPlanes, toPlanes, unpack } from '../montage/lump.js';

const file = (name) => unpack(JSON.parse(readFileSync(new URL(`../montage/data/${name}.json`, import.meta.url), 'utf8')));
const fight = await file('fight'), bodies = await Promise.all(FIGHTERS.map((f) => file(f.id)));

test('the montage: everybody in the game is in it', () => assert.deepEqual(FIGHTERS.map((f) => f.id).sort(), CAST.map((c) => c.id).sort()));
test('the montage: no normal of anybody has wrapped round to point backward', () => {
  for (const m of bodies) for (const [name, s] of Object.entries(m.sets)) assert.ok(!m.view(Int8Array, s.N).includes(-128), `${m.id} ${name}`);
});
test('the montage: every triangle has its points, and every point its bones', () => {
  for (const m of bodies) for (const [name, s] of Object.entries(m.sets)) {
    const points = s.P.n / 4;
    assert.ok(m.view(s.wide ? Uint32Array : Uint16Array, s.T).every((v) => v < points), `${m.id} ${name}: points`);
    assert.ok(m.view(Uint8Array, s.I).every((i) => i < fight.bones.length), `${m.id} ${name}: bones`);
  }
});
test('the montage: the bones are for the whole tape, and unpack to what was packed', () => {
  const last = TAPE.at(-1);
  assert.equal(fight.frames, Math.round((last.from + last.beats) * BEAT * 40));
  assert.equal(fight.anim.n, fight.frames * 2 * fight.bones.length * 7 * 2);
  const some = Int16Array.from({ length: 60 }, (_, i) => Math.round(Math.sin(i * 7) * 32767));
  assert.deepEqual(fromPlanes(toPlanes(some, 10), 10), some);
});

test('the montage: hair goes with the head, as it does in the game: none of it trails', () => {
  for (const m of bodies) { const K = m.view(Uint8Array, m.sets.hair.K); for (let i = 3; i < K.length; i += 4) assert.equal(K[i], 0, m.id); }
});

const spelled = (b) => b.segs.map((s) => s.piece.i).join() + b.shows.map((s) => s.name).join();
test('the montage: a night does not come round again, and one seed is one night', () => {
  const night = createNight(3), same = createNight(3), seen = new Set();
  for (let n = 0; n < 300; n++) {
    const b = night.bout(n), s = spelled(b); assert.ok(!seen.has(s), `bout ${n} again`); seen.add(s);
    assert.equal(spelled(same.bout(n)), s); assert.deepEqual(same.bout(n).cast, b.cast);
    const pieces = b.segs.map((q) => q.piece.i); assert.equal(new Set(pieces).size, pieces.length, `bout ${n} has an exchange twice`);
  }
  assert.notEqual(spelled(createNight(4).bout(0)), spelled(createNight(3).bout(0)));
});
test('the montage: everybody fights once before anybody fights again, two that can be told apart, and never straight after', () => {
  for (let seed = 0; seed < 20; seed++) {
    const night = createNight(seed); let before = [];
    for (let r = 0; r < 5; r++) {
      const round = [];
      for (let n = 0; n < 6; n++) { const { cast } = night.bout(r * 6 + n); assert.ok(!alike(...cast), cast.join()); assert.ok(!cast.some((id) => before.includes(id))); before = cast; round.push(...cast); }
      assert.equal(new Set(round).size, 12);
    }
  }
});
test('the montage: every bar has a scene, every bout one knockdown, and the bouts join up', () => {
  const night = createNight(11); let end = 0;
  for (let n = 0; n < 60; n++) {
    const b = night.bout(n); assert.equal(b.from, end); end = b.from + b.beats;
    assert.equal(b.shows.reduce((v, s) => v + s.bars, 0) * 4, b.beats);
    assert.equal(b.blows.filter((q) => q.does === 'down').length, 1); assert.equal(night.show(b.down / 4).name, 'down');
    for (let q = b.from; q < end; q += 0.5) assert.equal(night.at(q), b);
  }
});
