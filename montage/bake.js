/**
 * Runs in a page (tools/bake-montage.mjs opens it): builds the game's own two fighters with the engine, has them fight the fight in
 * fight.js by the engine's own plays, kept out of each other by the game's own apart.js, and gives back what a small page needs to
 * draw it: simplified bodies with their bone weights, every bone forty times a second, and the pictures on them.
 */
globalThis.RESTS = new WeakMap();
const GFX = await import('madness-engine/gfx');
const { createHockeyPlayer } = await import('madness-engine/people/hockey');
const { HOCKEY_PLAYS } = await import('madness-engine/people/hockey/plays');
const { MeshoptSimplifier } = await import('meshoptimizer');
const { castById } = await import('../src/cast.js');
const { alone, girthOf, part, through, turn } = await import('../src/apart.js');
const F = await import('./fight.js');
await MeshoptSimplifier.ready;

const WHO = ['brannigan', 'halvorsen'];
const BARE = { Gloves: 'None' }, HEADED = { Helmet: 'None', Face: 'None' };

// ———— what of them is drawn, and in which ink

/** Not worth its points in a print: inside, or too small. */
const SKIP = /lining|padding|eyelets|screws|sock tape|ear plate|chin cup|tongue|soles|undershirt collar|hems|visor|edges|palm$|clear/i;
/** [ink (0 his own, 1 the dark one), how dark, 0 to 1], by a mesh's name and material. */
function inkOf(name, material) {
  if (/Iris/.test(name)) return [1, 0];
  if (/Skin|^arms/.test(name)) return [1, 0.02];
  if (/Brows/.test(name)) return [1, 1];
  if (/Groom/.test(name)) return [1, 0.72];
  if (/^(crest|letter|back number|name plate|sleeve number|helmet number)/.test(name)) return [1, 0];
  if (/stripe 2|sock stripe 1/.test(name)) return [1, 0.94];
  if (/stripe|collar$|trim|flashes|laces|steel|holders|ear guard/i.test(name)) return [1, 0.03];
  if (/jersey|socks|sock ankles|^shell/.test(name)) return [0, 0.9];
  if (/glove/.test(name)) return [0, 0.8];
  if (/undershirt/.test(name)) return [1, 0.8];
  if (/pants/.test(name)) return [1, 0.93];
  if (/skate|chinstrap/.test(name)) return [1, 0.97];
  return [1, 0.5];
}
const PRINTS = /Iris|Groom|^(crest|letter|back number|name plate|sleeve number|helmet number)/;
const KEEP = (name) => (/Brows/.test(name) ? 0.1 : /Skin/.test(name) ? 0.58 : /Iris/.test(name) ? 0.12 : /^arms/.test(name) ? 0.34 : /jersey$/.test(name) ? 0.45 : /number|crest|plate|letter|stripe|collar|cuff trim/.test(name) ? 0.8 : /Groom/.test(name) ? 0.9 : /skate/.test(name) ? 0.11 : /sock|pants/.test(name) ? 0.16 : 0.26);

// ———— the pictures on them, on one sheet: how dark (red), whether it is there (green)

const sheet = new OffscreenCanvas(2048, 2048), pen = sheet.getContext('2d', { willReadFrequently: true });
pen.fillStyle = '#000'; pen.fillRect(0, 0, 2048, 2048);
let shelf = { x: 0, y: 0, h: 0 };
const placed = new Map();
function onSheet(map, name) {
  if (placed.has(map)) return placed.get(map);
  const img = map.image, most = /Groom/.test(name) ? 512 : /Iris/.test(name) ? 256 : /plate/.test(name) ? 640 : /crest|back/.test(name) ? 512 : 256, k = Math.min(1, most / Math.max(img.width, img.height)), w = Math.round(img.width * k), h = Math.round(img.height * k);
  if (shelf.x + w + 4 > 2048) shelf = { x: 0, y: shelf.y + shelf.h + 4, h: 0 };
  const { x, y } = shelf;
  if (y + h > 2048) throw new Error('the sheet is full');
  const c = new OffscreenCanvas(w, h), g = c.getContext('2d'); g.drawImage(img, 0, 0, w, h);
  const d = g.getImageData(0, 0, w, h), p = d.data;
  for (let i = 0; i < p.length; i += 4) {
    const luma = (0.3 * p[i] + 0.59 * p[i + 1] + 0.11 * p[i + 2]) / 255, a = p[i + 3];
    p[i] = /Groom/.test(name) ? 0 : 255 * Math.min(1, Math.max(0, /Iris/.test(name) ? 1.15 - luma * 1.6 : 1.25 - luma * 1.4)); p[i + 1] = a; p[i + 2] = 0; p[i + 3] = 255;
  }
  pen.putImageData(d, x, y);
  shelf.x += w + 4; shelf.h = Math.max(shelf.h, h);
  const at = { x: (x + 0.5) / 2048, y: (y + 0.5) / 2048, w: (w - 1) / 2048, h: (h - 1) / 2048, flip: map.flipY !== false };
  placed.set(map, at);
  return at;
}
let skinPicture = null;
function skinOf(map) {
  if (skinPicture) return;
  const N = 1536; skinPicture = new OffscreenCanvas(N, N);
  const g = skinPicture.getContext('2d'); if (map.flipY === false) { /* as it is */ } g.drawImage(map.image, 0, 0, N, N);
  const d = g.getImageData(0, 0, N, N), p = d.data;
  // (How much darker than skin is, and how red: lips and the like.)
  for (let i = 0; i < p.length; i += 4) { const luma = (0.3 * p[i] + 0.59 * p[i + 1] + 0.11 * p[i + 2]) / 255; p[i] = p[i + 1] = p[i + 2] = 255 * luma; }
  g.putImageData(d, 0, 0);
}

// ———— a body, simplified

function shrink(name, mesh, rest, bones) {
  const g = mesh.geometry, uv = g.getAttribute('uv')?.array, count = rest.position.length / 3, index = Uint32Array.from(g.index ? g.index.array : { length: count }, (v, i) => (g.index ? v : i));
  const attr = new Float32Array(count * 5);
  for (let i = 0; i < count; i++) { attr.set(rest.normal.subarray(i * 3, i * 3 + 3), i * 5); if (uv) { attr[i * 5 + 3] = uv[i * 2]; attr[i * 5 + 4] = uv[i * 2 + 1]; } }
  const textured = PRINTS.test(name) || /Skin|^arms/.test(name), want = Math.max(36, Math.min(/Groom|Skin|jersey$/.test(name) ? 20000 : 9000, Math.floor((index.length * KEEP(name)) / 3)) * 3);
  const [out] = MeshoptSimplifier.simplifyWithAttributes(index, Float32Array.from(rest.position), 3, attr, 5, [0.35, 0.35, 0.35, textured ? 1 : 0, textured ? 1 : 0], null, want, 0.05, /Brows/.test(name) ? ['Prune'] : []);
  const ids = new Map(), order = [], tris = new Uint32Array(out.length);
  for (let i = 0; i < out.length; i++) { let id = ids.get(out[i]); if (id === undefined) { id = order.length; ids.set(out[i], id); order.push(out[i]); } tris[i] = id; }
  const at = PRINTS.test(name) && mesh.material.map ? onSheet(mesh.material.map, name) : null, [ink, dark] = inkOf(name, mesh.material);
  if (/Skin|^arms/.test(name)) skinOf(mesh.material.map);
  // Which picture: 0 none, 1 the skin's, 2 the sheet (all of it there), 3 the sheet (cut out by it).
  const kind = /Skin|^arms/.test(name) ? 1 : at ? (/Iris/.test(name) ? 2 : 3) : 0, flip = mesh.material.map?.flipY !== false;
  const verts = order.map((v) => {
    let u = uv ? uv[v * 2] : 0, w = uv ? uv[v * 2 + 1] : 0;
    if (flip) w = 1 - w;
    if (at) { u = at.x + Math.min(1, Math.max(0, u)) * at.w; w = at.y + Math.min(1, Math.max(0, w)) * at.h; }
    const I = [0, 1, 2, 3].map((k) => rest.skinIndex[v * 4 + k]), W = [0, 1, 2, 3].map((k) => rest.skinWeight[v * 4 + k]);
    return { p: [...rest.position.subarray(v * 3, v * 3 + 3)], n: [...rest.normal.subarray(v * 3, v * 3 + 3)], uv: [u, w], I, W };
  });
  // What trails: the hem and the back of a sweater, and hair.
  const lag = (p) => (/jersey|hem|number|plate|crest/.test(name) ? Math.min(0.55, Math.max(0, (bones.chest - 0.02 - p[1]) * 1.5)) : /Groom/.test(name) ? Math.min(0.8, Math.max(0, (bones.eye + 0.03 - p[1]) * 7)) : 0);
  return { name, verts, tris, ink, dark, kind, lag };
}

/** The set of a man's meshes that are worn only while `when`: [when, meshes]. */
function meshesOf(p) {
  const list = [];
  p.group.traverse((o) => { if (o.isMesh && o.visible && !SKIP.test(o.name) && !SKIP.test(o.material.name ?? '')) list.push(o); });
  return list;
}

// ———— how each of them stands

const PLAY = (n) => HOCKEY_PLAYS[n];
/** A play at the pace it is thrown at here, in seconds. */
const PACE = { overhand: 1.05, hook: 1.25, uppercut: 1.05, jab: 1.15, flurry: 1.28 }, GRAB = 1.2;
/** What he is doing at `beat`: a clip, its place in it, and the number of the thing (it changes when he goes on to another). */
function doing(who, beat) {
  const t = beat * F.BEAT;
  if (who === F.BLUE && beat >= F.DOWN) {
    if (beat < F.DOWN + 2.7) return { id: 'fall', clip: 'fall', t: Math.min(1, 0.04 + (t - F.DOWN * F.BEAT) / 1.35), down: true, mix: 0.05 };
    if (beat < F.UP) return { id: 'down', clip: 'down', t: ((t / 3) % 1), down: true, mix: 0.2 };
    if (beat < F.UP + 4) return { id: 'getup', clip: 'getup', t: Math.min(1, (t - F.UP * F.BEAT) / 2), down: beat < F.UP + 3, mix: 0.2 };
    return { id: 'square', clip: 'squareoff', t: (beat / 4) % 1, aim: false, mix: 0.4 };
  }
  if (who === F.RED && beat > F.DOWN + 3 && beat < F.DOWN + 7) return { id: 'yell', clip: 'yell', t: (beat - F.DOWN - 3) / 4, mix: 0.25 };
  // (Just before the last one he takes hold, and waits.)
  let best = null;
  F.BLOWS.forEach((b, i) => {
    if (b.who !== who) return;
    const p = PLAY(b.play), long = p.seconds / PACE[b.play], start = b.beat * F.BEAT - p.contact * long, k = (t - start) / long;
    // (A new one is begun as soon as its wind-up is due; the old one is let go.)
    if (k >= 0 && k <= 1 && (!best || start > best.start)) best = { id: `blow${i}`, clip: b.play, t: k, side: b.side, aim: true, start, mix: 0.07 };
  });
  if (best) return best;
  const grab = PLAY('grab'), long = grab.seconds / GRAB, k = (t - (F.HOLD * F.BEAT - grab.contact * long)) / long;
  if (k >= 0 && k <= 1) return { id: 'grab', clip: 'grab', t: k, aim: true, mix: 0.1 };
  const hurt = F.BLOWS.filter((b) => b.who !== who && b.beat <= beat && beat - b.beat < 0.8 + 0.6 * (b.force > 0.95)).at(-1);
  if (hurt) return { id: `hurt${hurt.beat}`, clip: 'rocked', t: Math.min(1, 0.06 + ((beat - hurt.beat) * F.BEAT) / 0.8), aim: true, mix: 0.05 };
  if (beat < F.DROPS[who]) return { id: 'square', clip: 'squareoff', t: (beat / 4) % 1, mix: 0.25 };
  if (beat >= F.HOLD && beat < F.DOWN + 3) return { id: 'clinch', clip: 'clinch', t: (beat / 4) % 1, aim: true, mix: 0.14 };
  return { id: 'square', clip: 'squareoff', t: (beat / 4) % 1, mix: 0.25 };
}
/** What the blows have done to his head and his back: turns that die away. */
function knocked(who, beat) {
  let head = [0, 0, 0], bend = [0, 0];
  for (const b of F.BLOWS) {
    const age = (beat - b.beat) * F.BEAT;
    if (b.who === who || age < 0 || age > 1.2) continue;
    const k = b.force * (Math.exp(-age / 0.16) * Math.min(1, age / 0.03)) * (1 - 0.35 * Math.sin(age * 20)), m = b.side === 'right' ? 1 : -1;
    const up = b.play === 'uppercut' ? 1 : 0.25;
    head = [head[0] - k * 0.5 * up, head[1] + k * 0.62 * m * (1 - 0.6 * (up === 1)), head[2] + k * 0.2 * m];
    bend = [bend[0] - k * 0.2, bend[1] + k * 0.16 * m];
  }
  const cap = (v, n) => Math.max(-n, Math.min(n, v));
  return { head: head.map((v) => cap(v, 0.75)), bend: bend.map((v) => cap(v, 0.34)) };
}

const stands = ({ group }, [x, z, yaw]) => { group.position.set(x, 0, z); group.rotation.set(0, yaw, 0, 'YXZ'); group.updateMatrixWorld(true); };
const between = (from, to) => { const M = new GFX.Matrix4().copy(to.matrixWorld).invert().multiply(from.matrixWorld).elements; return (p) => [0, 1, 2].map((r) => M[r] * p[0] + M[4 + r] * p[1] + M[8 + r] * p[2] + M[12 + r]); };
const over = ({ matrixWorld: { elements: M } }) => [M[1], M[5], M[9], M[13]];
const ENOUGH = Symbol('as far as the bones');
const f32 = (a) => [...a];

async function make(id, gear) { const c = castById(id); return createHockeyPlayer(GFX, { ...c.design, gear: { ...c.design.gear, Face: 'None', ...gear } }); }
function measure(p) {
  p.pose({ clip: 'idle', t: 0, time: 0 });
  const clothes = [], steel = [];
  p.group.traverse((o) => { const list = !o.isMesh ? null : /^(jersey|pants|undershirt)$/.test(o.name) ? clothes : o.name === 'skate steel' ? steel : null; if (list) for (const v of o.geometry.getAttribute('position').array) list.push(v); });
  return girthOf(p.skeleton, clothes, steel);
}

globalThis.bake = async () => {
  const men = [], log = [];
  for (const id of WHO) {
    const p = await make(id, {}), girth = measure(p), k = p.skeleton, s = p.group.children[0].scale.x, bones = { chest: k.pivots[k.index.get('chest')][1], eye: k.pivots[k.index.get('eyeL')][1] };
    const sets = {}, take = (key, test) => { sets[key] = meshesOf(p).filter((o) => test.test(o.name)).map((o) => shrink(o.name, o, RESTS.get(o.geometry.getAttribute('position').array), bones)); };
    const HELM = /^(shell|chinstrap|ear guard|helmet number)/;
    p.pose({ clip: 'idle', t: 0, time: 0 });
    take('gloveL', /^left glove/); take('gloveR', /^right glove/); take('sleeved', /^arms/); take('helmet', HELM);
    p.setGear({ ...BARE, ...HEADED }); p.pose({ clip: 'idle', t: 0, time: 0 });
    take('bare', /^arms/); take('hair', /Groom/); take('body', /^(?!arms|hair|left glove|right glove|shell|chinstrap|ear guard|helmet number)/);
    men.push({ id, p, girth, scale: s, sets, was: null, id_: null, mixed: 1, over: 0.1, lift: p.group.children[0].position.y });
    log.push(`${id}: ${Object.entries(sets).map(([n, l]) => `${n} ${l.reduce((c, m) => c + m.tris.length / 3, 0)}t/${l.reduce((c, m) => c + m.verts.length, 0)}v`).join(', ')}`);
  }
  // ———— the fight, a frame at a time
  const frames = Math.round(F.BEATS * F.BEAT * F.RATE), names = men[0].p.skeleton.names, B = names.length, out = new Float32Array(frames * 2 * B * 7), dt = 1 / F.RATE, reach = [];
  let squash = 0;
  const run = 8;
  // (A few frames of the end first, so that it joins up.)
  for (let n = -run; n < frames; n++) {
    const beat = ((n + frames) % frames) / F.RATE / F.BEAT, { yaw, gap } = F.line(beat), sx = Math.sin(yaw), cz = Math.cos(yaw);
    men.forEach((m, i) => stands(m.p, [(i ? 1 : -1) * sx * gap / 2, (i ? 1 : -1) * cz * gap / 2, i ? yaw + Math.PI : yaw]));
    const asked = men.map((m, i) => {
      const d = doing(i, beat), k = knocked(i, beat);
      if (d.id !== m.id_) { if (m.id_ !== null) { m.p.freeze(); m.mixed = 0; m.over = d.mix ?? 0.1; } m.id_ = d.id; }
      m.mixed = Math.min(1, m.mixed + dt / m.over);
      const foe = men[1 - i].p;
      return { d, k, state: { clip: d.clip, t: d.t, time: beat * F.BEAT, ...(d.side && { side: d.side }), ...(d.aim && { foe: { skeleton: men[1 - i].copy ?? foe.skeleton, group: foe.group } }), ...(m.mixed < 1 && { from: 'frozen', mix: m.mixed }) } };
    });
    // How each would stand alone, bones only.
    const bare = men.map((m, i) => { let M = null; try { m.p.pose({ ...asked[i].state, settle(k) { M = k.matrices.slice(); throw ENOUGH; } }); } catch (e) { if (e !== ENOUGH) throw e; } return M; });
    const ghosts = men.map((m, i) => Object.assign(Object.create(Object.getPrototypeOf(m.p.skeleton)), { names: m.p.skeleton.names, index: m.p.skeleton.index, parents: m.p.skeleton.parents, pivots: m.p.skeleton.pivots, matrices: bare[i].slice() }));
    const body = men.map((m) => m.p.group.children[0]);
    const both = men.map((m, i) => ({ skeleton: ghosts[i], girth: m.girth, bend: asked[i].k.bend, down: Boolean(asked[i].d.down), bare: beat > F.DROPS[i], up: over(body[i]), T: between(body[1 - i], body[i]), was: m.was, dt }));
    if (gap < 1.5) part(both[0], both[1]); else both.forEach((f) => alone(f));
    men.forEach((m, i) => {
      m.was = both[i].now; m.copy = ghosts[i];
      const k = ghosts[i];
      // (Struck, his head goes with it, after all else is settled.)
      const w = asked[i].k.head;
      if (w[0] || w[1]) { const nk = k.index.get('neck'); turn(k, 'neck', through(k.matrices, nk, k.pivots[nk]), w); }
      // Keeps the pose as it was left, to be mixed from.
      m.p.pose({ ...asked[i].state, settle(s) { s.matrices.set(k.matrices); } });
      if (n < 0) return;
      const W = body[i].matrixWorld.elements;
      for (let b = 0; b < B; b++) {
        const o = b * 12, M = k.matrices, [x, y, z] = through(M, b, k.pivots[b]), at = [0, 1, 2].map((r) => W[r] * x + W[4 + r] * y + W[8 + r] * z + W[12 + r]);
        const c = [0, 1, 2].map((j) => { const v = [M[o + j], M[o + 4 + j], M[o + 8 + j]], l = Math.hypot(...v); if (n % 40 === 0) squash = Math.max(squash, Math.abs(l - 1)); return v.map((q) => q / l); });
        // (The bone's turn, then his own: a uniform scale is left out of both.)
        const R = new GFX.Matrix4().set(c[0][0], c[1][0], c[2][0], 0, c[0][1], c[1][1], c[2][1], 0, c[0][2], c[1][2], c[2][2], 0, 0, 0, 0, 1);
        const G = new GFX.Matrix4().copy(body[i].matrixWorld); for (const e of [0, 1, 2, 4, 5, 6, 8, 9, 10]) G.elements[e] /= m.scale; G.elements[12] = G.elements[13] = G.elements[14] = 0;
        const q = new GFX.Quaternion().setFromRotationMatrix(G.multiply(R));
        out.set([q.x, q.y, q.z, q.w, ...at], (n * 2 * B + i * B + b) * 7);
      }
    });
    if (n >= 0) for (const b of F.BLOWS) if (Math.abs(b.beat - beat) < 1e-4) {
      const me = men[b.who], him = men[1 - b.who], S = (b.side === 'right') !== (b.play === 'jab') ? 'R' : 'L', at = (m, bone, d = [0, 0, 0]) => { const i = m.copy.index.get(bone), v = new GFX.Vector3(...through(m.copy.matrices, i, m.copy.pivots[i].map((x, a) => x + d[a]))); return v.applyMatrix4(m.p.group.children[0].matrixWorld); };
      const fist = at(me, `middle1${S}`), jaw = at(him, 'jaw', [0, -0.03, 0.06]);
      reach.push(`${b.beat} ${['red', 'blue'][b.who]} ${b.play} ${b.side}: ${(fist.distanceTo(jaw) * 100).toFixed(0)} cm`);
    }
    if (n % 80 === 0) console.log(`frame ${n} of ${frames}`);
  }
  return pack(men, out, frames, B, names, { log, reach, squash });
};

/** All of it as one lump of bytes: a line of JSON saying what is where, then the numbers. */
async function pack(men, out, frames, B, names, notes) {
  const chunks = []; let size = 0;
  const put = (array) => { while (size % 4) { chunks.push(new Uint8Array(1)); size++; } const at = size, by = new Uint8Array(array.buffer, array.byteOffset, array.byteLength); chunks.push(by.slice()); size += by.length; return { at, n: array.length }; };
  // Turns in 15 bits, places in quarter millimeters.
  const anim = new Int16Array(out.length);
  for (let i = 0; i < out.length; i += 7) { for (let j = 0; j < 4; j++) anim[i + j] = Math.round(out[i + j] * 32767); for (let j = 4; j < 7; j++) anim[i + j] = Math.round(out[i + j] * 4000); }
  const head = { frames, bones: names, anim: put(anim), men: [] };
  for (const m of men) {
    const k = m.p.skeleton, sets = {};
    for (const [key, list] of Object.entries(m.sets)) {
      const n = list.reduce((c, q) => c + q.verts.length, 0), t = list.reduce((c, q) => c + q.tris.length, 0), P = new Int16Array(n * 4), N = new Int8Array(n * 4), U = new Uint16Array(n * 2), I = new Uint8Array(n * 4), W = new Uint8Array(n * 4), K = new Uint8Array(n * 4), T = n > 65535 ? new Uint32Array(t) : new Uint16Array(t);
      let v0 = 0, t0 = 0;
      for (const q of list) {
        q.verts.forEach((v, i) => {
          const o = v0 + i, sum = v.W.reduce((a, b) => a + b, 0) || 1;
          P.set([...v.p.map((x) => Math.round(x * m.scale * 12000)), 0], o * 4); N.set([...v.n.map((x) => Math.max(-127, Math.min(127, Math.round(x * 127)))), 0], o * 4); U.set(v.uv.map((x) => Math.round(Math.min(1, Math.max(0, x)) * 65535)), o * 2); I.set(v.I, o * 4);
          const w = v.W.map((x) => Math.round((x / sum) * 255)); w[0] += 255 - w.reduce((a, b) => a + b, 0); W.set(w, o * 4);
          K.set([q.ink * 255, Math.round(q.dark * 255), q.kind, Math.round(q.lag(v.p) * 255)], o * 4);
        });
        for (let i = 0; i < q.tris.length; i++) T[t0 + i] = q.tris[i] + v0;
        v0 += q.verts.length; t0 += q.tris.length;
      }
      sets[key] = { P: put(P), N: put(N), U: put(U), I: put(I), W: put(W), K: put(K), T: put(T), wide: n > 65535 };
    }
    head.men.push({ id: m.id, sets, pivots: k.pivots.map((p) => p.map((x) => +(x * m.scale).toFixed(5))) });
  }
  const json = new TextEncoder().encode(JSON.stringify(head)), lead = new Uint8Array(4 + json.length + ((4 - (json.length % 4)) % 4)).fill(32);
  new DataView(lead.buffer).setUint32(0, lead.length - 4, true); lead.set(json, 4);
  const all = new Uint8Array(lead.length + size); all.set(lead); let o = lead.length; for (const c of chunks) { all.set(c, o); o += c.length; }
  const b64 = async (blob) => { const u = new Uint8Array(await blob.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); };
  return { files: { 'fight.json': await b64(new Blob([all])), 'prints.png': await b64(await sheet.convertToBlob({ type: 'image/png' })), 'skin.webp': await b64(await skinPicture.convertToBlob({ type: 'image/webp', quality: 0.82 })) }, ...notes };
}
globalThis.ready = true;
