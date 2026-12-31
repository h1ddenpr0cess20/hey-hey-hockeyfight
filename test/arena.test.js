import test from 'node:test';
import assert from 'node:assert/strict';
import { setPicture } from '../src/light.js';
import { createSound } from '../src/sound.js';

test('changing graphics mid-match leaves only the requested passes running', () => {
  const renderer = {};
  setPicture(renderer, 'high');
  assert.ok(renderer.picture.occlusion.strength > 0);
  setPicture(renderer, 'medium');
  assert.equal(renderer.picture.occlusion, false);
  assert.ok(renderer.picture.bloom > 0 && renderer.picture.sharpen > 0);
  assert.equal(renderer.picture.reflections, false, 'the rink handles its own reflection');
  setPicture(renderer, 'low');
  assert.equal(renderer.picture, null);
});

test('impacts stay where they happened even after the skater moves', () => {
  const sound = createSound({ music: 0.5, sfx: 1 }), events = [];
  sound.audio.hit = (material, options) => events.push({ material, ...options });
  sound.audio.whoosh = (options) => events.push({ material: 'air', ...options });
  const fighter = { x: -1, z: 3 };
  sound.swing(true, fighter);
  sound.boards(1, fighter);
  sound.gear(1, fighter);
  sound.stick(fighter);
  assert.deepEqual(events.map((e) => e.material), ['air', 'hollow', 'glass', 'plastic', 'pine', 'pine', 'pine', 'pine']);
  fighter.x = 5;
  assert.ok(events.every(({ position }) => position.x === -1 && position.z === 3));
  assert.ok(events[2].at > events[1].at, 'the glass rattles after the boards');
  assert.ok(events.at(-1).position.y < 0.1);
  assert.equal(sound.audio.ctx, null, 'no audio context before a gesture');
});

test('a punch is a hit, not a drum: no tuned impact under it', () => {
  const sound = createSound({ music: 0.5, sfx: 1 }), events = [];
  sound.audio.hit = (material, options) => events.push({ material, ...options });
  for (let i = 0; i < 6; i++) sound.punch(i % 2 === 1, { x: 0, z: 0 });
  assert.deepEqual(events, []);
});
