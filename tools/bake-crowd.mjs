// node tools/bake-crowd.mjs → src/assets/crowd.bin
import { mkdirSync, writeFileSync } from 'node:fs';
import { spectators } from './crowd-actors.mjs';
import { poseOf, reduce } from './spectators.mjs';

const figures = [], chunks = [];
let bytes = 0;
function put(array) {
  const at = bytes, pad = (4 - array.byteLength % 4) % 4;
  chunks.push(Buffer.from(array.buffer), Buffer.alloc(pad));
  bytes += array.byteLength + pad;
  return at;
}

const poses = { sit: 'sit', cheer: 'win', yell: 'yell' };
for await (const { actor, who, hair, detail } of spectators()) {
  for (const [pose, clip] of Object.entries(poses)) {
    // Sitting is a transition. Sample after the hips have settled on the seat.
    actor.livePose({ clip, t: pose === 'sit' ? 0.62 : 0.45, time: 0.5 });
    const groups = poseOf(actor, hair);
    for (const level of detail ? ['near'] : ['near', 'far', 'high']) {
      for (const [part, data] of Object.entries(reduce(groups, detail ?? level))) {
        const { pos, nor, col, idx } = data;
        if (!idx.length || pos.length / 3 > 65535) throw new RangeError(who + ' ' + pose + ' ' + part);
        const info = { who, pose, level, part, points: pos.length / 3, tris: idx.length / 3,
          pos: put(new Int16Array(pos)), nor: put(new Int8Array(nor)), col: put(new Uint8Array(col)), idx: put(new Uint16Array(idx)) };
        if (data.uv.length) info.uv = put(new Float32Array(data.uv));
        figures.push(info);
      }
    }
    console.log(who, pose, bytes);
  }
}

const head = Buffer.from(JSON.stringify(figures)), pad = Buffer.alloc((4 - head.length % 4) % 4, 32), size = Buffer.alloc(4);
size.writeUInt32LE(head.length + pad.length);
mkdirSync(new URL('../src/assets/', import.meta.url), { recursive: true });
writeFileSync(new URL('../src/assets/crowd.bin', import.meta.url), Buffer.concat([size, head, pad, ...chunks]));
