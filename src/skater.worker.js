/**
 * One skater, in a thread of his own. The engine's hockey player is a quarter of a million points posed on the CPU, and takes
 * seconds to build: here neither ever holds up the game. The body is made and moved in here, and what changed is posted to
 * skater.js, which draws it.
 *
 * The engine paints on canvases and decodes images as a page does, so the two things it asks of a page are stood in for.
 */
import { blobOf } from './blob-of.js';
import { paintGem } from './crests.js';

const canvas = () => new OffscreenCanvas(1, 1);
globalThis.document = { createElement: canvas };
globalThis.Image = function Image() {
  const c = canvas();
  c.decode = async () => {
    const bitmap = await createImageBitmap(await blobOf(c.src));
    c.width = bitmap.width; c.height = bitmap.height;
    c.getContext('2d').drawImage(bitmap, 0, 0);
  };
  return c;
};

const { expressionOf } = await import('madness-engine/people/human/face');
const GFX = await import('madness-engine/gfx');
const { createHockeyPlayer } = await import('madness-engine/people/hockey');
const { createReferee } = await import('madness-engine/people/referee');
const { createHockeyStick, createGoalieStick } = await import('madness-engine/props/hockey');
const { alone, girthOf, part } = await import('./apart.js');

let player = null, rival = null, stick = null, version = 0;
const known = new Map(), sent = new Map(), spare = [];
let mouth = null, expression = 'neutral';
let ids = 0, layout = [], whole = null, girth = null;

/** What a material is, as plain data; its pictures go once each. */
async function material(m) {
  const out = { type: m.type, id: m.id, set: {} };
  for (const [k, v] of Object.entries(m)) {
    if (k === 'id' || k === 'version' || k === 'userData' || k === 'type' || k.startsWith('_') || typeof v === 'function') continue;
    if (v?.isColor) out.set[k] = { color: [v.r, v.g, v.b] };
    else if (v?.isVector2) out.set[k] = { pair: [v.x, v.y] };
    else if (v instanceof GFX.Texture) out.set[k] = { texture: await texture(v) };
    else if (v === null || typeof v !== 'object' || Array.isArray(v)) out.set[k] = v;
  }
  return out;
}
async function texture(t) {
  const known = sent.get(t.id);
  if (known) return { id: t.id };
  sent.set(t.id, t);
  const { wrapS, wrapT, magFilter, minFilter, anisotropy, flipY, generateMipmaps, colorSpace, mipmaps, format } = t;
  const image = t.image?.data ? { data: t.image.data, width: t.image.width, height: t.image.height } : await createImageBitmap(t.image);
  return { id: t.id, image, repeat: [t.repeat.x, t.repeat.y], set: { wrapS, wrapT, magFilter, minFilter, anisotropy, flipY, generateMipmaps, colorSpace, mipmaps, ...(format && { format }) } };
}

/** What has come on, gone or shown since the last time: posted in full, once. */
async function sync(op, more = {}) {
  const add = [], now = new Set();
  layout = [];
  const all = [];
  player.group.traverse((o) => {
    if (o.isMesh && o.name === 'mouth') mouth = o;
    if (o.isMesh && (o.visible || o === mouth)) all.push(o);
  });
  for (const mesh of all) {
    const on = stick && isIn(mesh, stick.group);
    // (A picture repainted is a new mesh as far as the page knows.)
    const key = `${mesh.uuid ?? mesh.id}:${mesh.material.map?.id ?? 0}`;
    let id = known.get(key);
    if (id === undefined) {
      id = ids++;
      known.set(key, id);
      const g = mesh.geometry, read = (name) => g.getAttribute(name)?.array.slice() ?? null;
      if (whole.crest === 'Gem' && /^(crest|decal [LR]|mask emblem)$/.test(mesh.name)) {
        paintGem(mesh.material.map.image, player.colors);
      }
      const mine = on ? relative(mesh, stick.group) : null;
      add.push({ id, name: mesh.name, stick: Boolean(on), at: mine, castShadow: mesh.castShadow, receiveShadow: mesh.receiveShadow, renderOrder: mesh.renderOrder, material: await material(mesh.material), position: read('position'), normal: read('normal'), uv: read('uv'), color: read('color'), index: g.index?.array.slice() ?? null });
    }
    now.add(id);
    if (!on) layout.push(mesh);
  }
  const remove = [];
  for (const [key, id] of known) if (!now.has(id)) { remove.push(id); known.delete(key); }
  version++;
  postMessage({ op, version, add, remove, order: layout.map((m) => known.get(`${m.uuid ?? m.id}:${m.material.map?.id ?? 0}`)), ...more });
}
const isIn = (o, group) => { for (let p = o; p; p = p.parent) if (p === group) return true; return false; };
function relative(o, group) { group.updateWorldMatrix(true, true); return new GFX.Matrix4().copy(group.matrixWorld).invert().multiply(o.matrixWorld).elements.slice(); }

/** Stands `group` at [x, z, yaw, how far it leans ahead, how far to its left]: over on his skates, all of him. */
function place(group, [x, z, yaw, ahead = 0, aside = 0]) { group.position.set(x, 0, z); group.rotation.set(ahead, yaw, -aside, 'YXZ'); }

/** The other man, as far as fists need him: his skeleton as he last stood, and where he was. */
function stand(foe) {
  if (!rival) {
    const s = player.skeleton, group = new GFX.Group(), body = new GFX.Group();
    group.add(body);
    rival = { group, body, skeleton: Object.assign(Object.create(Object.getPrototypeOf(s)), { names: s.names, index: s.index, parents: s.parents, matrices: new Float32Array(s.matrices.length) }) };
  }
  rival.skeleton.pivots = foe.pivots;
  rival.skeleton.matrices.set(foe.matrices);
  place(rival.group, foe.root);
  rival.body.position.y = foe.body[0];
  rival.body.scale.setScalar(foe.body[1]);
  rival.group.updateMatrixWorld(true);
  return rival;
}

/** Where on the skin's picture points of the face are, so a cut can be painted there: each run of them is one trickle. */
function face() {
  let skin = null;
  player.group.traverse((o) => { if (o.isMesh && /^body\s+\/\s+Skin/.test(o.name)) skin = o; });
  if (!skin) return null;
  player.pose({ clip: 'idle', t: 0, time: 0 });
  const k = player.skeleton, P = skin.geometry.getAttribute('position'), U = skin.geometry.getAttribute('uv');
  const eye = k.pivots[k.index.get('eyeL')], [ex, ey, ez] = eye;
  const at = (x, y) => {
    // The frontmost point of the face at this height and this far aside.
    let best = -1, score = 1e9;
    const q = k.point('head', [x, y, ez]);
    for (let i = 0; i < P.count; i++) {
      const dx = P.getX(i) - q[0], dy = P.getY(i) - q[1], dz = P.getZ(i) - q[2];
      if (dz < -0.03) continue;
      const s = dx * dx + dy * dy - dz * 0.0006;
      if (s < score) { score = s; best = i; }
    }
    return [U.getX(best), U.getY(best)];
  };
  const run = (list) => list.map(([x, y]) => at(x, ey + y));
  return {
    nose: run([[0.009, -0.046], [0.01, -0.052], [0.011, -0.058], [0.012, -0.066], [0.013, -0.075], [0.014, -0.085], [0.013, -0.095], [0.012, -0.106]]),
    brow: run([[ex + 0.008, 0.026], [ex + 0.014, 0.02], [ex + 0.022, 0.01], [ex + 0.024, -0.004], [ex + 0.022, -0.02], [ex + 0.018, -0.036], [ex + 0.014, -0.052], [ex + 0.01, -0.068]]),
    cheek: run([[-ex - 0.006, -0.026], [-ex - 0.01, -0.032], [-ex - 0.013, -0.042], [-ex - 0.012, -0.054], [-ex - 0.008, -0.068]]),
    lip: run([[-0.016, -0.076], [-0.018, -0.084], [-0.019, -0.094], [-0.017, -0.106]]),
  };
}

/** How big around he is, in what he has on. */
function measure() {
  player.pose({ clip: 'idle', t: 0, time: 0 });
  const clothes = [], steel = [], pads = [];
  player.group.traverse((o) => { const list = !o.isMesh ? null : /^(jersey|pants|undershirt)$/.test(o.name) ? clothes : /^socks$|leg pad|knee/.test(o.name) ? pads : o.name === 'skate steel' ? steel : null; if (list) { const p = o.geometry.getAttribute('position').array; for (let i = 0; i < p.length; i++) list.push(p[i]); } });
  return girthOf(player.skeleton, clothes, steel, pads);
}

function takeStick() {
  if (!whole.twig || stick) return;
  const goalie = whole.design.gear?.Kit === 'Goalie';
  stick = (goalie ? createGoalieStick : createHockeyStick)(GFX, { ...(!goalie && { length: player.stickLength }), ...whole.twig });
  player.hold(stick);
}

/**
 * He is a big download, and every skater asks for it at once: a small cache (a private window's) can drop one of them, and a
 * poor connection anything. So again, a little later each time.
 */
async function make(create, tries = 4) {
  for (let n = 1; ; n++) {
    try { return await create(); } catch (err) { if (n >= tries || !/fetch|import|load/i.test(err.message)) throw err; await new Promise((r) => setTimeout(r, 400 * n)); }
  }
}
async function build({ who, design, twig }) {
  player = await make(() => (who === 'referee' ? createReferee(GFX, { sport: 'hockey', ...design }) : createHockeyPlayer(GFX, design)));
  const marks = who === 'referee' ? null : face();
  girth = measure();
  if (twig) takeStick();
  player.pose({ clip: who === 'referee' ? 'idle' : 'ready', time: 0 });
  await sync('built', { clips: player.clips, face: marks, skeleton: { names: player.skeleton.names, pivots: player.skeleton.pivots }, height: player.height, girth });
}

/** What takes a point of `from`'s space to `to`'s. */
function between(from, to) { const M = new GFX.Matrix4().copy(to.matrixWorld).invert().multiply(from.matrixWorld).elements; return (p) => [0, 1, 2].map((r) => M[r] * p[0] + M[4 + r] * p[1] + M[8 + r] * p[2] + M[12 + r]); }
const over = ({ matrixWorld: { elements: M } }) => [M[1], M[5], M[9], M[13]];

// The other man's thread, for as long as they are fighting: each tells the other how he means to stand, and both then work out
// how the two of them can.
let line = null;
const heard = new Map(), waiting = new Map();
function link({ port }) {
  line = port;
  heard.clear();
  port.onmessage = ({ data }) => { const f = waiting.get(data.turn); if (f) { waiting.delete(data.turn); f(data); } else heard.set(data.turn, data); };
}
/** What he said on `turn`; null if nothing has come of it in a while. */
const hear = (turn) => new Promise((done) => {
  for (const t of heard.keys()) if (t < turn) heard.delete(t);
  if (heard.has(turn)) { done(heard.get(turn)); heard.delete(turn); return; }
  waiting.set(turn, done);
  setTimeout(() => { if (waiting.delete(turn)) done(null); }, 400);
});
const ENOUGH = Symbol('as far as the bones');

/** What was last done to keep him out of things (apart.js), and when. */
let was = null, then = 0;
// The engine holds a face until it changes. Only change it on the way into a new expression.
const emotions = {
  squareoff: 'anger', clinch: 'strain', rocked: 'pain', checked: 'surprise', fall: 'pain', down: 'tired', getup: 'strain',
  bow: 'pride', wave: 'smirk', dance: 'joy', win: 'joy', yell: 'rage',
};
async function pose({ state, freeze, root, bend, aim, down, clock, foe, pair, back }) {
  if (back) spare.push(back);
  if (freeze) player.freeze();
  const next = emotions[state.clip] ?? 'neutral';
  if (next !== expression) {
    player.face(expressionOf(next, 0.8));
    expression = next;
  }
  place(player.group, root);
  player.group.updateMatrixWorld(true);
  const frame = player.group.children[0], asked = { ...state, ...(foe && aim && { foe: stand(foe) }) };
  // (Frozen, that is in the pose he goes from.)
  const dt = clock - then, mine = { bend, down, bare: !stick, girth, was: dt > 0.25 || dt < 0 ? null : was, dt };
  then = clock;
  let him = null;
  if (pair && line) {
    // How he would stand if he were alone: the bones, and nothing skinned to them.
    let bones = null;
    try { player.pose({ ...asked, settle(k) { bones = k.matrices.slice(); throw ENOUGH; } }); } catch (err) { if (err !== ENOUGH) throw err; }
    line.postMessage({ turn: pair.turn, matrices: bones, root, body: [frame.position.y, frame.scale.x], ...mine, pivots: player.skeleton.pivots });
    him = await hear(pair.turn);
  }
  player.pose({ ...asked, settle(k) {
    if (!girth) return;
    const one = { ...mine, skeleton: k, up: over(frame) };
    if (!him) alone(one);
    else {
      const other = stand(him), two = { ...him, skeleton: other.skeleton, up: over(other.body), T: between(frame, other.body) };
      one.T = between(other.body, frame);
      if (pair.first) part(one, two); else part(two, one);
    }
    was = one.now;
  } });
  // The engine only builds the teeth and tongue the first time the jaw opens.
  if (!mouth && player.group.children[0].children.some((o) => o.name === 'mouth')) await sync('changed');
  let size = 0;
  for (const m of layout) size += m.geometry.getAttribute('position').array.length * 2;
  let out = spare.pop();
  while (out && out.byteLength !== size * 4) out = spare.pop();
  out ??= new ArrayBuffer(size * 4);
  const all = new Float32Array(out);
  let o = 0;
  for (const m of layout) {
    for (const name of ['position', 'normal']) { const a = m.geometry.getAttribute(name).array; all.set(a, o); o += a.length; }
  }
  const body = player.group.children[0], held = player.stick;
  postMessage({ op: 'posed', version, mouth: !!mouth?.visible, points: out, matrices: player.skeleton.matrices.slice(), root, pair: pair?.turn ?? 0, body: [body.position.y, body.scale.x], stick: held && held.group.visible ? held.group.matrix.elements.slice() : null }, [out]);
}

/** As he was built, gloves and stick and all: for the next fight. */
const jobs = {
  async build(job) { whole = job; await build(job); },
  pose, link,
  /** Off with the gloves (and a goalie's mask), and the stick let go of. */
  async drop() { player.dropGloves(); stick = null; await sync('changed', { why: 'drop' }); },
  /** The helmet's gone. */
  async helmet() { player.setGear({ Helmet: 'None', Face: 'None' }); await sync('changed', { why: 'helmet' }); },
  async fresh() {
    player.customize({ gear: { ...player.gear, ...player.defaults.gear, ...whole.design.gear } });
    takeStick();
    await sync('changed', { why: 'fresh' });
  },
};
// One thing at a time, in the order it was asked for.
let queue = Promise.resolve();
onmessage = ({ data }) => { queue = queue.then(() => jobs[data.op](data)).catch((err) => postMessage({ op: 'failed', message: `${data.op}: ${err.stack ?? err}` })); };
postMessage({ op: 'awake' });
