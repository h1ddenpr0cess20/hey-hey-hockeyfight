import test from 'node:test';
import assert from 'node:assert/strict';
import { createMix } from '../src/mix.js';

// Inspect connections and timing without opening an audio device.
function setup() {
  const node = () => ({
    gain: {
      events: [],
      setTargetAtTime(value, time) { this.events.push([value, time]); },
      cancelScheduledValues(time) { this.events = this.events.filter(([, t]) => t < time); },
    },
    frequency: {}, Q: {},
    connect(dest) { this.next = dest; return dest; },
  });
  const audio = {
    onWake(fn) { this.wake = fn; },
    setVolume(which, value) { this[which].gain.value = value; },
    now() { return this.time; },
    ctx: { createGain: node, createBiquadFilter: node },
    music: node(), sfx: node(), time: 0,
  };
  return { audio, mix: createMix(audio, { music: 0.55 }) };
}

test('music and effects faders leave dry commentary on the master', () => {
  const { audio, mix } = setup();
  mix.release();
  mix.setVolume('music', 0);
  audio.wake();
  mix.setVolume('sfx', 0);
  assert.equal(mix.score.gain.value, 0);
  assert.equal(audio.sfx.gain.value, 0);
  assert.equal(mix.voice.next.next, audio.music);
  assert.equal(mix.crowd.next.next.next, audio.sfx);
  assert.deepEqual(audio.music.gain.events, []);
  mix.setVolume('music', 0.6);
  assert.equal(mix.score.gain.events[0][0], 0.6);
});

test('a knockout cannot cancel a longer call, and pausing clears all pending fades', () => {
  const { audio, mix } = setup();
  audio.wake();
  const music = mix.score.next.next, knockout = music.next, crowd = mix.crowd.next.next;
  mix.speaking(2);
  audio.time = 0.2;
  mix.knockout();
  for (const channel of [music, crowd]) {
    assert.ok(channel.gain.events[0][0] < 1);
    assert.deepEqual(channel.gain.events.at(-1), [1, 2]);
  }
  assert.ok(knockout.gain.events.at(-1)[1] < 2);
  audio.time = 0.3;
  mix.release();
  for (const channel of [music, crowd, knockout]) assert.deepEqual(channel.gain.events.at(-1), [1, 0.3]);
});
