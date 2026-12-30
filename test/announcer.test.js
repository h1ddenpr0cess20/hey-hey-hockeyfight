import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CALLS } from '../src/calls.js';
import { createCommentary } from '../src/announcer.js';
import { CAST } from '../src/cast.js';
import { FINISHERS } from '../src/moves.js';
import { checkSave } from '../src/save.js';

function booth() {
  let t = 0;
  const heard = [];
  const desk = createCommentary(() => t, (line) => { heard.push(line); return true; }, () => 0.4);
  const fighters = CAST.slice(0, 2).map((def) => ({ def, health: 100, maxHealth: 100, state: 'free', x: 0, z: 0 }));
  const match = { phase: 'fight', timed: true, clock: 30, fighters };
  return { ...desk, match, fighters, heard, tick(at) { t = at; desk.update(match); } };
}

test('recording covers each fighter and finish, with distinct, non-overlapping cues', () => {
  const mp3 = readFileSync(new URL('../src/assets/announcer.mp3', import.meta.url));
  const lines = Object.values(CALLS).flat().sort((a, b) => a[0] - b[0]);
  assert.equal(new Set(lines.map((line) => line[2])).size, lines.length);
  let end = 0;
  for (const [start, length, text] of lines) {
    assert.ok(start >= end && length > 350 && text.length, text);
    end = start + length;
  }
  // Constant 80 kbps mono MP3 with a small allowance for frame padding.
  assert.ok(Math.abs(mp3.length / 10 - end) < 300);
  for (const f of CAST) assert.ok(CALLS[f.id]?.length, f.id);
  for (const fin of FINISHERS) assert.ok(CALLS[fin.mercy ? 'mercy' : fin.id]?.length, fin.id);
});

test('one call per exchange, with no stale hits or overlapping outcome', () => {
  const { event, tick, heard, match, fighters: [a, b] } = booth();
  event('fight', { round: 1 });
  tick(0);
  event('hit', { a, b, counter: true, move: {} });
  tick(0.25);
  event('down', { a, b });
  event('ko', { a, b });
  event('roundKo', { perfect: true });
  match.phase = 'ko';
  tick(0.4);
  assert.equal(heard.length, 1);
  tick(3);
  tick(6);
  assert.equal(heard.length, 2);
  assert.ok(CALLS.perfect.includes(heard[1]));
});

test('varies rematches, skips repeats in a bout and discards paused calls', () => {
  const { event, tick, heard, clear, match } = booth();
  match.phase = 'intro';
  for (let i = 0; i < 4; i++) { event('intro', {}); tick(i * 8); }
  assert.equal(new Set(heard).size, 4);
  event('ko', {});
  clear();
  tick(34);
  assert.equal(heard.length, 4);
  for (let i = 0; i < 6; i++) {
    event('block', {}); tick(40 + 16 * i);
    tick(48 + 16 * i); event('slip', {}); tick(48 + 16 * i);
    tick(56 + 16 * i);
  }
  assert.equal(new Set(heard).size, heard.length);
  assert.ok(heard.length >= 8);
});

test('a comeback needs a real lead change and untimed fights have no countdown', () => {
  const { event, tick, heard, match, fighters: [a, b] } = booth();
  match.timed = false; match.clock = 0;
  event('fight', { round: 2 });
  a.health = 49; tick(0);
  b.health = 51; tick(1);
  assert.equal(heard.length, 0);
  b.health = 47; tick(2);
  assert.ok(CALLS.rally.includes(heard[0]));
  tick(12);
  assert.equal(heard.length, 1);
  match.timed = true; match.clock = 5;
  tick(13); tick(17);
  assert.equal(heard.length, 2);
  assert.ok(CALLS.clock.includes(heard[1]));
});

test('old settings acquire commentary and zero stays muted', () => {
  for (const [input, expected] of [[undefined, 0.8], [NaN, 0.8], [-1, 0], [0, 0], [0.4, 0.4], [2, 1]]) {
    assert.equal(checkSave({ settings: { announcer: input } }).settings.announcer, expected);
  }
});
