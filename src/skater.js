/**
 * A skater as the page has him: his meshes, and a wire to the worker that builds and moves him (skater.worker.js). He is
 * posed with the last thing asked for whenever his thread is free, so a slow computer sees him move in bigger steps and
 * the game itself never waits. Where he is on the ice does not wait for a pose, though: he is moved there every frame.
 * Each mesh is also hung, on the same points, in `mirror`: the skater upside down under the ice.
 */

/** What comes off with the gloves (and not the bare arms it was over). */
const HANDS = /glove|catcher|blocker|mask|cage|throat/;
/** What a helmet is made of, by the engine's names for it. */
const HELMET = /^(shell|chin|ear |visor|cage|face|screws|decal|emblem|helmet|number (on|front|back|side))/;

/** Where the ice is drawn in the order of see-through things: what is under it goes before, what is on it after. */
export const ICE_ORDER = -50;

let turns = 0;
export function createSkater(GFX, { who = 'player', design = {}, crest = null, twig = null }) {
  const worker = new Worker(new URL('./skater.worker.js', import.meta.url), { type: 'module' });
  const group = new GFX.Group(), body = new GFX.Group(), mirror = new GFX.Group(), under = new GFX.Group(), wood = new GFX.Group(), glint = new GFX.Group();
  group.add(body); mirror.add(under); body.add(wood); under.add(glint);
  mirror.scale.y = -1;
  for (const g of [wood, glint]) g.matrixAutoUpdate = false;
  const textures = new Map(), materials = new Map(), meshes = new Map();
  let order = [], version = -1, busy = true, back = null, want = null, freeze = false, using = null, mate = null, since = 0, heldAt = 0, settle = null, fail = null, face = null, skin = null, clean = null, asked = null, stands = null, spot = 0, sentAt = 0, shownAt = -1;
  const v = new GFX.Vector3(), tilt = new GFX.Euler();

  function texture({ id, image, set, repeat }) {
    if (textures.has(id)) return textures.get(id);
    let t;
    if (image.data) t = new GFX.DataTexture(image.data, image.width, image.height, set.format);
    else {
      // (On a canvas: a bitmap is not turned over on its way to the GPU, as everything else is.)
      const c = document.createElement('canvas');
      c.width = image.width; c.height = image.height;
      c.getContext('2d').drawImage(image, 0, 0);
      image.close();
      t = new GFX.Texture(c);
    }
    Object.assign(t, set);
    t.repeat.set(...repeat);
    t.needsUpdate = true;
    textures.set(id, t);
    return t;
  }
  function material({ id, type, set }) {
    // (Its pictures first: one is sent only the once, whether or not the material is new.)
    const values = Object.entries(set).map(([k, x]) => [k, x?.texture ? texture(x.texture) : x]);
    if (materials.has(id)) { const m = materials.get(id); for (const [k, x] of values) if (x?.color) m[k].setRGB(...x.color); return m; }
    const m = new GFX[type]();
    for (const [k, x] of values) {
      if (x?.color) m[k].setRGB(...x.color);
      else if (x?.pair) m[k].set(...x.pair);
      else m[k] = x;
    }
    materials.set(id, m);
    return m;
  }

  /** Puts on what has come on and takes off what has gone; what has gone is handed to `shed`, as it last was in the world. */
  function change({ add, remove, order: next, version: now, why }) {
    const off = [];
    for (const id of remove) {
      const m = meshes.get(id);
      if (!m) continue;
      meshes.delete(id);
      m.mesh.parent.remove(m.mesh);
      m.twin.parent.remove(m.twin);
      off.push(m);
    }
    for (const a of add) {
      const g = new GFX.BufferGeometry();
      for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3]]) if (a[name]) g.setAttribute(name, new GFX.BufferAttribute(a[name], size));
      if (a.index) g.setIndex(new GFX.BufferAttribute(a.index, 1));
      g.boundingSphere = new GFX.Sphere(new GFX.Vector3(0, 1, 0), 3);
      const look = material(a.material), mesh = new GFX.Mesh(g, look), twin = new GFX.Mesh(g, look);
      for (const m of [mesh, twin]) { m.name = a.name; m.renderOrder = a.renderOrder; }
      Object.assign(mesh, { castShadow: a.castShadow, receiveShadow: a.receiveShadow });
      twin.renderOrder = ICE_ORDER - 10 + a.renderOrder;
      if (a.at) for (const m of [mesh, twin]) { m.matrixAutoUpdate = false; m.matrix.fromArray(a.at); }
      (a.stick ? wood : body).add(mesh);
      (a.stick ? glint : under).add(twin);
      meshes.set(a.id, { mesh, twin, stick: a.stick });
      if (/^body\s+\/\s+Skin/.test(a.name)) skin = look;
    }
    order = next.map((id) => meshes.get(id));
    version = now;
    // (A helmet off takes the hair flattened under it as well: that is not something to find on the ice.)
    const gone = why === 'drop' ? off.filter((m) => m.stick || HANDS.test(m.mesh.name)) : why === 'helmet' ? off.filter((m) => HELMET.test(m.mesh.name)) : [];
    for (const m of off) if (!gone.includes(m)) m.mesh.geometry.dispose();
    if (gone.length) { const things = shedding(gone); if (api.shed) api.shed(why, things); for (const m of gone) m.mesh.geometry.dispose(); }
  }

  /** What came off, in lumps: whatever lies together is one thing (a glove, a helmet, a stick), about its own middle, in the world. */
  function shedding(off) {
    const lumps = [];
    group.updateMatrixWorld(true);
    const box = new GFX.Box3();
    const placed = off.map(({ mesh, stick }) => {
      const M = new GFX.Matrix4().copy(group.matrixWorld).multiply(body.matrix);
      if (stick) M.multiply(wood.matrix).multiply(mesh.matrix);
      const P = mesh.geometry.getAttribute('position'), N = mesh.geometry.getAttribute('normal'), p = new Float32Array(P.count * 3), n = new Float32Array(P.count * 3);
      const turn = new GFX.Matrix3().setFromMatrix4(M);
      box.makeEmpty();
      for (let i = 0; i < P.count; i++) {
        v.set(P.getX(i), P.getY(i), P.getZ(i)).applyMatrix4(M); p.set([v.x, v.y, v.z], 3 * i); box.expandByPoint(v);
        v.set(N.getX(i), N.getY(i), N.getZ(i)).applyMatrix3(turn).normalize(); n.set([v.x, v.y, v.z], 3 * i);
      }
      return { mesh, stick, p, n, mid: box.getCenter(new GFX.Vector3()) };
    });
    // The stick, what was on each hand, and what was on his head.
    const hands = ['handL', 'handR'].map((b) => api.point(b, [0, 0, 0], new GFX.Vector3()));
    for (const it of placed) {
      const [l, r] = hands.map((h) => h.distanceTo(it.mid)), where = it.stick ? 'stick' : Math.min(l, r) > 0.34 ? 'head' : l < r ? 'L' : 'R';
      let lump = lumps.find((q) => q.where === where);
      if (!lump) lumps.push(lump = { where, stick: it.stick, parts: [] });
      lump.parts.push(it);
    }
    return lumps.map((l) => {
      box.makeEmpty();
      for (const { p } of l.parts) for (let i = 0; i < p.length; i += 3) box.expandByPoint(v.set(p[i], p[i + 1], p[i + 2]));
      const mid = box.getCenter(new GFX.Vector3()), g = new GFX.Group(), points = [];
      for (const { mesh, p, n } of l.parts) {
        for (let i = 0; i < p.length; i += 3) { p[i] -= mid.x; p[i + 1] -= mid.y; p[i + 2] -= mid.z; }
        for (let i = 0; i < p.length; i += 3 * Math.max(1, Math.floor(p.length / 900))) points.push([p[i], p[i + 1], p[i + 2]]);
        const geometry = new GFX.BufferGeometry();
        geometry.setAttribute('position', new GFX.BufferAttribute(p, 3));
        geometry.setAttribute('normal', new GFX.BufferAttribute(n, 3));
        if (mesh.geometry.getAttribute('uv')) geometry.setAttribute('uv', mesh.geometry.getAttribute('uv'));
        if (mesh.geometry.index) geometry.setIndex(mesh.geometry.index);
        const m = new GFX.Mesh(geometry, mesh.material);
        m.castShadow = mesh.castShadow; m.receiveShadow = true;
        g.add(m);
      }
      g.position.copy(mid);
      return { kind: l.stick ? 'stick' : 'gear', group: g, points };
    });
  }

  function place(g, [x, z, yaw, ahead = 0, aside = 0]) { g.position.set(x, 0, z); g.rotation.set(ahead, yaw, -aside, 'YXZ'); }

  /** Further than this between one frame and the next (meters) and he was put there: he did not skate it. */
  const PUT = 1;
  /** Shown only once he is posed where he was last put, so that he is never seen for a frame where he stood before (the referee at center ice, as he comes on). */
  let wanted = false;
  function seen() { group.visible = mirror.visible = wanted && shownAt === spot; }
  function move(root) {
    stands = root;
    for (const g of [group, mirror]) place(g, root);
    if (api.stood) api.stood.root = root;
  }

  /** One of two: neither is shown till both can be, or they would be a frame apart. */
  function posed(d) {
    busy = false;
    // (One from before they were put together is nobody's half.)
    if (!d.pair || !mate || d.pair <= since) { shown(d); return; }
    api.held = d; heldAt = performance.now();
    if (mate.held) { mate.settle(); api.settle(); }
  }
  function shown(d) {
    if (d.version === version) {
      const all = new Float32Array(d.points);
      let o = 0;
      for (const { mesh, twin } of order) {
        if (mesh.name === 'mouth') mesh.visible = twin.visible = d.mouth;
        for (const name of ['position', 'normal']) {
          const a = mesh.geometry.getAttribute(name), n = a.count * 3;
          a.array = all.subarray(o, o + n);
          a.needsUpdate = true;
          o += n;
        }
      }
      back = using;
      using = d.points;
    } else back = d.points;
    for (const g of [body, under]) { g.position.y = d.body[0]; g.scale.setScalar(d.body[1]); }
    for (const g of [wood, glint]) { g.visible = Boolean(d.stick); if (d.stick) { g.matrix.fromArray(d.stick); g.matrixWorldNeedsUpdate = true; } }
    api.stood = { matrices: d.matrices, root: d.root, body: d.body, pivots: api.skeleton.pivots, girth: api.girth };
    // (He has gone on since this was asked for. Put somewhere else since, he goes there with the first pose from there.)
    if (sentAt === spot) move(asked ?? d.root); else move(shownAt === sentAt ? stands : d.root);
    shownAt = sentAt;
    seen();
    send();
  }
  function send() {
    if (busy || !want || api.held) return;
    if (want.pair) {
      // (Both together, or not at all.)
      if (!mate) { want.pair = null; } else if (!mate.free(want.pair)) return; else if (!want.pair.going) { want.pair.going = true; mate.send(); }
    }
    busy = true; sentAt = spot;
    worker.postMessage({ op: 'pose', ...want, pair: want.pair && { turn: want.pair.turn, first: want.first }, freeze, back }, back ? [back] : []);
    want = null; freeze = false; back = null;
  }

  worker.onmessage = ({ data }) => {
    if (data.op === 'awake') worker.postMessage({ op: 'build', who, design, crest, twig });
    else if (data.op === 'built') { ({ face } = data); Object.assign(api, { skeleton: data.skeleton, height: data.height, girth: data.girth, clips: data.clips }); change(data); busy = false; settle(api); }
    else if (data.op === 'changed') change(data);
    else if (data.op === 'posed') posed(data);
    else if (data.op === 'failed') { console.error(`hockeyfight: a skater fell over: ${data.message}`); busy = false; mate?.settle(); fail(new Error(data.message)); }
  };
  worker.onerror = (e) => fail(new Error(e.message || 'the skater\'s thread would not start'));

  /** Dabs of blood down one of the face's runs, on the skin's own picture. */
  function bleed(where, much = 1) {
    const run = face?.[where];
    if (!run || !skin?.map?.image?.getContext) return;
    const c = skin.map.image, g = c.getContext('2d');
    if (!clean) { clean = document.createElement('canvas'); clean.width = c.width; clean.height = c.height; clean.getContext('2d').drawImage(c, 0, 0); }
    const w = c.width, h = c.height, far = Math.max(1, Math.round(run.length * much)), scale = w / 2048;
    g.save();
    g.lineCap = g.lineJoin = 'round';
    for (const [width, color, alpha] of [[17, '#5e0508', 0.3], [10, '#7c060a', 0.75], [5, '#a30b10', 0.8]]) {
      g.strokeStyle = g.fillStyle = color; g.globalAlpha = alpha;
      for (let i = 0; i < far; i++) {
        const [x, y] = [run[i][0] * w, (1 - run[i][1]) * h], r = width * scale * (0.65 + 0.5 * Math.abs(Math.sin(i * 2.4 + where.length)));
        g.beginPath(); g.arc(x, y, r / 2, 0, Math.PI * 2); g.fill();
        if (!i) continue;
        const [a, b] = [run[i - 1][0] * w, (1 - run[i - 1][1]) * h];
        // (Across a seam of the picture there is no line to draw.)
        if (Math.hypot(a - x, b - y) < 70 * scale) { g.lineWidth = r; g.beginPath(); g.moveTo(a, b); g.lineTo(x, y); g.stroke(); }
      }
    }
    g.restore();
    skin.map.needsUpdate = true;
  }

  const api = {
    send,
    /** Whether he has nothing to do but his half of `pair`. */
    free: (pair) => pair.going || (!busy && !api.held && want?.pair === pair),
    /** Shows what he was keeping back for the other's half, if anything: he is not to wait for it any more. */
    settle() { const d = api.held; api.held = null; if (d) shown(d); },
    group, mirror, down: false, stood: null, held: null, shed: null,
    /** Asks for a pose: `state` as the engine's, `root` where he is ([x, z, yaw, lean ahead, lean to his left]), `bend` the same two from the waist, `foe` whom he is up against (a skater), to be kept out of, `aim`: his fists go to him; `down`: he is on the ice, or going there; `pair`: his half of a pose for two (pairOf). `cut`: what comes next is mixed from how he is now. */
    pose(state, root, { foe = null, pair = null, first = true, aim = false, cut = false, bend = null, down = false, clock = 0 } = {}) {
      freeze ||= cut;
      // (Whatever became of the other half, nobody stands about for it.)
      if (api.held && performance.now() - heldAt > 700) api.settle();
      api.down = down;
      if (!asked || Math.hypot(root[0] - asked[0], root[1] - asked[1]) > PUT) { spot++; seen(); }
      asked = root;
      if (shownAt === spot) move(asked);
      want = { state, root, bend, aim, down, clock, pair, first, foe: foe?.stood ?? null };
      send();
    },
    /** Where a point of bone `name` is in the world: `by` meters from its joint, in the bone's own way. */
    point(name, by = [0, 0, 0], out = new GFX.Vector3()) {
      const s = api.stood, i = api.skeleton.names.indexOf(name);
      if (!s || i < 0) return out.set(group.position.x, 1.5, group.position.z);
      const o = i * 12, M = s.matrices, p = api.skeleton.pivots[i].map((x, a) => x + by[a]);
      out.set(...[0, 4, 8].map((r) => M[o + r] * p[0] + M[o + r + 1] * p[1] + M[o + r + 2] * p[2] + M[o + r + 3])).multiplyScalar(s.body[1]);
      out.y += s.body[0];
      return out.applyEuler(tilt.set(s.root[3] ?? 0, s.root[2], -(s.root[4] ?? 0), 'YXZ')).add(v.set(s.root[0], 0, s.root[1]));
    },
    /** Whom he is fighting: their threads talk to each other from here on. */
    link(other, port) { mate = other; since = turns; api.settle(); if (port) worker.postMessage({ op: 'link', port }, [port]); },
    drop() { worker.postMessage({ op: 'drop' }); },
    helmet() { worker.postMessage({ op: 'helmet' }); },
    /** Everything back on, for the next fight. */
    fresh() { api.clean(); worker.postMessage({ op: 'fresh' }); },
    bleed,
    /** Mopped up. */
    clean() { if (clean && skin?.map?.image) { const g = skin.map.image.getContext('2d'); g.clearRect(0, 0, clean.width, clean.height); g.drawImage(clean, 0, 0); skin.map.needsUpdate = true; } },
    show(on) { wanted = on; seen(); },
    dispose() {
      worker.terminate();
      for (const g of [group, mirror]) g.parent?.remove(g);
      for (const { mesh } of meshes.values()) mesh.geometry.dispose();
      for (const m of materials.values()) m.dispose();
      for (const t of textures.values()) t.dispose();
    },
  };
  api.ready = new Promise((resolve, reject) => { settle = resolve; fail = reject; });
  return api;
}

/** Lets two skaters pose together. */
export function link(a, b) { const { port1, port2 } = new MessageChannel(); a.link(b, port1); b.link(a, port2); }
export function unlink(a, b) { for (const s of [a, b]) s.link(null); }
/** One pose for the two of them: hand it to both, the one of them as `first`. */
export const pairOf = () => ({ turn: ++turns, going: false });
