// Bakes the crowd: the engine's humans, dressed and posed (sitting, up and cheering), melted down to a few hundred
// triangles each, near and far.  node tools/bake-crowd.mjs  →  src/assets/crowd.bin
import { mkdirSync, writeFileSync } from 'node:fs';
import * as GFX from 'madness-engine/gfx';
import { createHuman } from 'madness-engine/people/human';
import { createHockeyPlayer } from 'madness-engine/people/hockey';

const WHO = {
  man: { sex: 'male', hair: 'crew', beard: 'full', outfit: ['socks', 'hoodie', 'jeans', 'sneakers'] },
  capped: { sex: 'male', hair: null, beard: null, outfit: ['socks', 'sweater', 'trousers', 'sneakers', 'cap'] },
  woman: { sex: 'female', hair: 'shoulder', outfit: ['bra', 'socks', 'sweater', 'jeans', 'boots', 'beanie'] },
};
const POSES = { sit: { clip: 'sit', t: 0.3, time: 0.4 }, cheer: { clip: 'win', t: 0.45, time: 0.5 }, yell: { clip: 'yell', t: 0.4, time: 0.6 } };
/** The bench: the team, melted less (they are the nearest of anyone). */
const PLAYER = { sit: { clip: 'sit', t: 0.3, time: 0.4 }, cheer: { clip: 'win', t: 0.45, time: 0.5 } };
const LEVELS = { near: 0.06, far: 0.12, high: 0.2 };
/** Whatever is worn on top is in the fan's own colors: left white, to be tinted. */
const TOP = /hoodie|sweater|cap|beanie/, SKIP = /edges|lashes|teeth|gums|tongue|briefs|bra$|brows/;

const figures = [], chunks = [];
let bytes = 0;
const put = (array) => { const b = Buffer.from(array.buffer, array.byteOffset, array.byteLength); const at = bytes; chunks.push(b); bytes += b.length; const pad = (4 - bytes % 4) % 4; if (pad) { chunks.push(Buffer.alloc(pad)); bytes += pad; } return at; };

for (const [who, options] of [...Object.entries(WHO), ['player', null]]) {
  const human = options ? createHuman(GFX, { detail: 0.7, ...options }) : await createHockeyPlayer(GFX, { gear: { Face: 'None' } });
  for (const [pose, state] of Object.entries(options ? POSES : PLAYER)) {
    human.pose(state);
    human.group.updateMatrixWorld(true);
    // Every triangle, in the world, with its color and which part it is.
    const tris = { top: [], rest: [] };
    human.group.traverse((o) => {
      if (!o.isMesh || !o.visible) return;
      const P = o.geometry.getAttribute('position'), index = o.geometry.index?.array, mats = [o.material].flat(), groups = o.geometry.groups.length ? o.geometry.groups : [{ start: 0, count: index?.length ?? P.count, materialIndex: 0 }];
      const v = new GFX.Vector3(), at = (i) => { v.set(P.getX(i), P.getY(i), P.getZ(i)).applyMatrix4(o.matrixWorld); return [v.x, v.y, v.z]; };
      for (const g of groups) {
        const m = mats[g.materialIndex] ?? mats[0], name = `${o.name} ${m.name}`;
        if (SKIP.test(name)) continue;
        if (!options && pose === 'sit' && process.env.NAMES) console.log(name, m.color.getHexString(), Boolean(m.map));
        const top = (options ? TOP.test(o.name) : /^(jersey Jersey|wool Socks|shell Gloss Helmet|nylon Pants|leather Gloves)$/.test(m.name)), c = !options && /Stripe/.test(m.name) ? new GFX.Color('#ffffff') : m.color;
        for (let i = g.start; i < g.start + g.count; i += 3) tris[top ? 'top' : 'rest'].push([[0, 1, 2].map((k) => at(index ? index[i + k] : i + k)), [c.r, c.g, c.b]]);
      }
    });
    for (const [level, size] of Object.entries(options ? LEVELS : { near: 0.036 })) for (const part of ['top', 'rest']) {
      // Points that share a cell become one, at their middle: finer about the head and hands' heights than the legs.
      const cells = new Map(), out = new Map();
      const cell = (p) => {
        const s = p[1] > (pose === 'sit' ? 1.05 : 1.4) ? size * 0.72 : size, key = p.map((x) => Math.floor(x / s)).join() + s;
        let c = cells.get(key);
        if (!c) cells.set(key, c = { id: cells.size, n: 0, p: [0, 0, 0], q: [0, 0, 0], c: [0, 0, 0] });
        return c;
      };
      for (const [pts, color] of tris[part]) {
        const e = pts[1].map((x, k) => x - pts[0][k]), f = pts[2].map((x, k) => x - pts[0][k]), n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
        const a = Math.hypot(...n), cs = pts.map((p) => { const c = cell(p); c.n++; for (let k = 0; k < 3; k++) { c.p[k] += p[k]; c.q[k] += n[k]; c.c[k] += color[k]; } return c; });
        if (cs[0] === cs[1] || cs[1] === cs[2] || cs[0] === cs[2] || a < 1e-12) continue;
        const ids = cs.map((c) => c.id), key = [...ids].sort((x, y) => x - y).join();
        const had = out.get(key);
        if (!had || had.a < a) out.set(key, { ids, cs, a });
      }
      const used = new Map(), list = [], idx = [];
      for (const { ids, cs } of out.values()) for (let k = 0; k < 3; k++) { if (!used.has(ids[k])) { used.set(ids[k], list.length); list.push(cs[k]); } idx.push(used.get(ids[k])); }
      const pos = new Int16Array(list.length * 3), nor = new Int8Array(list.length * 3), col = new Uint8Array(list.length * 3);
      list.forEach((c, i) => {
        const l = Math.hypot(...c.q) || 1;
        for (let k = 0; k < 3; k++) { pos[3 * i + k] = Math.round(c.p[k] / c.n * 8000); nor[3 * i + k] = Math.round(c.q[k] / l * 127); col[3 * i + k] = part === 'top' ? 255 : Math.round(Math.sqrt(c.c[k] / c.n) * 255); }
      });
      figures.push({ who, pose, level, part, points: list.length, tris: idx.length / 3, pos: put(pos), nor: put(nor), col: put(col), idx: put(new Uint16Array(idx)) });
      console.log(who, pose, level, part, list.length, idx.length / 3);
    }
  }
}
const head = Buffer.from(JSON.stringify(figures)), pad = Buffer.alloc((4 - (head.length + 4) % 4) % 4, 32), size = Buffer.alloc(4);
size.writeUInt32LE(head.length + pad.length);
mkdirSync(new URL('../src/assets/', import.meta.url), { recursive: true });
writeFileSync(new URL('../src/assets/crowd.bin', import.meta.url), Buffer.concat([size, head, pad, ...chunks]));
console.log('bytes', bytes);
