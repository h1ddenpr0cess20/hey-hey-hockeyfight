import test from 'node:test';
import assert from 'node:assert/strict';
import { createPace } from '../src/pace.js';

/** The gaps between frames drawn on a screen of `hz`, once it has been watched a while. */
function gaps(hz, wobble = 0) {
  const pace = createPace(), drawn = [];
  for (let i = 0; i < hz * 4; i++) { const now = i * 1000 / hz + (i % 3 - 1) * wobble; if (pace.due(now) && i > hz) drawn.push(now); }
  return drawn.slice(1).map((t, i) => t - drawn[i]);
}

test('frames are evenly spaced whatever the screen, and near sixty a second', () => {
  for (const [hz, fps] of [[30, 30], [60, 60], [75, 75], [90, 90], [120, 60], [144, 72], [165, 55], [240, 60]]) {
    for (const wobble of [0, 0.3]) for (const g of gaps(hz, wobble)) assert.ok(Math.abs(g - 1000 / fps) <= 2 * wobble + 0.01, `${hz} Hz: a gap of ${g} ms`);
  }
});

test('a missed refresh is spread over three frames without losing time', () => {
  const p = createPace();
  const steps = [0, 16, 32, 64, 80, 96, 112].map(t => p.delta(t));
  assert.equal(steps[0], 0);
  assert.ok(Math.max(...steps) < 0.022);
  assert.ok(Math.abs(steps.reduce((a, b) => a + b) - 0.112) < 1e-9);
  assert.equal(steps.at(-1), 0.016);
});

test('slow frames still advance the match and a hidden tab never catches up', () => {
  const p = createPace();
  p.delta(0);
  assert.equal(p.delta(350), 0.1);
  assert.equal(p.delta(700), 0.1);
  assert.equal(p.delta(716), 0.016);
  p.reset();
  assert.equal(p.delta(30000), 0);
  assert.equal(p.delta(30016), 0.016);
});
