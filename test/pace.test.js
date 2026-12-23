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
