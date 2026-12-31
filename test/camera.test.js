import test from 'node:test';
import assert from 'node:assert/strict';
import { createCamera, FIGHT_VIEW } from '../src/camera.js';

test('crossing skaters do not make the camera reverse at every frame', () => {
  const view = FIGHT_VIEW.createView();
  const camera = createCamera({ view, target: { x: 0, y: 0, z: 0 } });
  const frame = (x, z, jump = false) => camera.frame({ x: -x, z: -z }, { x, z }, 1 / 60, { jump });
  frame(1, 0, true);
  for (let i = 0; i < 10; i++) frame(0, 0.01);
  assert.equal(view.aim.yaw, 0);
  for (let i = 0; i < 12; i++) {
    const before = view.aim.yaw;
    frame(i % 2 ? -0.02 : 0.02, 1);
    assert.ok(view.aim.yaw < before && view.aim.yaw > before - 0.04);
  }
  frame(1, 0, true);
  assert.ok(Math.abs(view.aim.yaw) < 1e-9);
});
