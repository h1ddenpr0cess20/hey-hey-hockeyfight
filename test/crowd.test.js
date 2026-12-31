import test from 'node:test';
import assert from 'node:assert/strict';
import * as GFX from 'madness-engine/gfx';
import { crowdView } from '../src/crowd-view.js';
import { readFileSync } from 'node:fs';

const data = readFileSync(new URL('../src/assets/crowd.bin', import.meta.url));
const start = data.readUInt32LE() + 4, pieces = JSON.parse(data.toString('utf8', 4, start));
const meshes = new Map(pieces.map((m) => [[m.who, m.pose, m.level, m.part].join(' '), m]));

test('each crowd pose has a complete outfit at three decreasing levels of detail', () => {
  for (const who of ['varsity', 'henley', 'knit']) for (const pose of ['sit', 'cheer', 'yell']) {
    const counts = ['near', 'far', 'high'].map((level) => {
      const name = [who, pose, level].join(' ');
      return meshes.get(name + ' top').tris + meshes.get(name + ' rest').tris;
    });
    assert.ok(counts[0] > counts[1] && counts[1] > counts[2] && counts[2] > 0);
  }
});

test('the crowd buffer contains valid triangles and normals', () => {
  assert.equal(meshes.size, pieces.length);
  for (const [key, m] of meshes) {
    assert.ok(m.points > 0 && m.tris > 0, key);
    const at = data.byteOffset + start;
    const indices = new Uint16Array(data.buffer, at + m.idx, m.tris * 3);
    assert.ok(indices.every((i) => i < m.points), key);
    const normals = new Int8Array(data.buffer, at + m.nor, m.points * 3);
    for (let i = 0; i < normals.length; i += 3) {
      const length = Math.hypot(normals[i], normals[i + 1], normals[i + 2]);
      assert.ok(Math.abs(length - 127) < 2, key);
    }
  }
});

test('each bench pose carries its own UV-mapped club patch, sweater and gear', () => {
  for (const pose of ['sit', 'cheer', 'yell']) {
    const name = 'player ' + pose + ' near ';
    for (const part of ['top', 'gear', 'rest', 'crest']) assert.ok(meshes.has(name + part));
    const patch = meshes.get(name + 'crest');
    assert.ok(Number.isInteger(patch.uv));
    const uv = new Float32Array(data.buffer, data.byteOffset + start + patch.uv, patch.points * 2);
    assert.ok(uv.every(Number.isFinite));
    assert.ok(Math.min(...uv) < 0.1 && Math.max(...uv) > 0.9);
  }
});

test('crowd clipping includes every point of both poses, even at the top of a cheer', () => {
  for (const m of pieces) {
    if (!['varsity', 'henley', 'knit'].includes(m.who)) continue;
    const pos = new Int16Array(data.buffer, data.byteOffset + start + m.pos, m.points * 3);
    const sit = m.pose === 'sit';
    for (let i = 0; i < pos.length; i += 3) {
      const r = Math.hypot(pos[i] / 8000, pos[i + 1] / 8000 - (sit ? 0.65 : 1), pos[i + 2] / 8000);
      assert.ok(r * 1.035 + (sit ? 0.012 : 0.075) < (sit ? 1 : 1.55));
    }
  }
});

test('trim only offscreen tails, with seated fans in the opposite order', () => {
  const view = crowdView(GFX), camera = new GFX.PerspectiveCamera(90, 1, 0.1, 100);
  const fans = [0, 11, 30, 32, 0, 40].map(x => ({ at: [x, 0, -10], size: 1 }));
  camera.updateMatrixWorld();
  view.aim(camera);
  assert.equal(view.count(fans, 3, true), 2);
  assert.equal(view.count(fans, 3, false), 2);
  assert.equal(view.count(fans, 0, true), 0);
  assert.equal(view.count(fans, 6, false), 0);
  camera.position.x = 30;
  camera.updateMatrixWorld();
  view.aim(camera);
  assert.equal(view.count(fans, 3, true), 3);
  assert.equal(view.count(fans, 3, false), 3);
});
