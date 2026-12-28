import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bytesOf, unpack } from '../montage/press.js';

const fight = unpack(bytesOf(JSON.parse(readFileSync(new URL('../montage/data/fight.json', import.meta.url), 'utf8'))));

test('the montage: no normal in fight.json has wrapped round to point backward', () => {
  for (const m of fight.men) for (const [name, s] of Object.entries(m.sets)) assert.ok(!fight.view(Int8Array, s.N).includes(-128), `${m.id} ${name}`);
});
test('the montage: every triangle has its points, and every point its bones', () => {
  for (const m of fight.men) for (const [name, s] of Object.entries(m.sets)) {
    const points = s.P.n / 4;
    assert.ok(fight.view(s.wide ? Uint32Array : Uint16Array, s.T).every((v) => v < points), `${m.id} ${name}: points`);
    assert.ok(fight.view(Uint8Array, s.I).every((i) => i < fight.bones.length), `${m.id} ${name}: bones`);
  }
});
