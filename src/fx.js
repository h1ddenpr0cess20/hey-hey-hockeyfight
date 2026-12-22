/**
 * What comes off a hockey fight: blood in the air and where it lands, snow off the steel, the marks it leaves, gloves and
 * sticks and helmets going every way over the ice until they stop, a tooth or two, and an octopus.
 */
import { ICE_ORDER } from './skater.js';
import { boardsAt } from './plan.js';

const G = 9.81;
const rand = (a = 0, b = 1) => a + (b - a) * Math.random();
const canvasOf = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

/** A splat: a few blots and what they threw. */
function splat(kind) {
  const c = canvasOf(256), g = c.getContext('2d');
  g.translate(128, 128);
  const blot = (x, y, r) => { g.beginPath(); for (let i = 0; i <= 22; i++) { const a = i / 22 * Math.PI * 2, q = r * (1 + 0.16 * Math.sin(a * 3 + r) + 0.1 * Math.sin(a * 7 + x)); g[i ? 'lineTo' : 'moveTo'](x + q * Math.cos(a), y + q * Math.sin(a)); } g.fill(); };
  g.fillStyle = '#fff';
  if (kind === 2) for (let i = 0; i < 16; i++) blot(rand(-100, 100), rand(-100, 100), rand(3, 13));
  else {
    blot(0, 0, kind ? 34 : 56);
    for (let i = 0; i < 26; i++) { const a = rand(0, 7), d = rand(50, 116), r = rand(2, 11) * (1.2 - d / 130); blot(d * Math.cos(a), d * Math.sin(a), r); if (i % 3 === 0) { g.lineWidth = r * 0.8; g.strokeStyle = '#fff'; g.beginPath(); g.moveTo(30 * Math.cos(a), 30 * Math.sin(a)); g.lineTo(d * Math.cos(a), d * Math.sin(a)); g.stroke(); } }
  }
  return c;
}

export function createFx(GFX, scene, { mirror = null } = {}) {
  const root = new GFX.Group();
  scene.add(root);
  const reflections = new GFX.Group();
  (mirror ?? root).add(reflections);
  const up = new GFX.Vector3(), Q = new GFX.Quaternion();

  // ———— drops and flakes
  /** So many small things in the air at once, each { x, y, z, vx, vy, vz, r, life }. */
  function airborne(geometry, material, most, { drag = 0, land = null } = {}) {
    const mesh = new GFX.InstancedMesh(geometry, material, most), list = [];
    mesh.frustumCulled = false; mesh.renderOrder = 4;
    root.add(mesh);
    return {
      list,
      add(p) { if (list.length >= most) list.shift(); list.push({ age: 0, ...p }); },
      update(dt) {
        const k = Math.exp(-drag * dt);
        for (let i = list.length - 1; i >= 0; i--) {
          const p = list[i];
          p.age += dt; p.vy -= G * dt * (p.g ?? 1); p.vx *= k; p.vy *= drag ? k : 1; p.vz *= k;
          p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
          if (p.y <= 0 || p.age > p.life) { if (p.y <= 0) land?.(p); list.splice(i, 1); }
        }
        mesh.count = 0;
        for (const p of list) mesh.add(p.x, p.y, p.z, 0, p.r * (p.fade ? 1 - p.age / p.life : 1));
        mesh.visible = mesh.count > 0;
        mesh.instancePlace.needsUpdate = mesh.instanceLook.needsUpdate = true;
      },
      clear() { list.length = 0; },
    };
  }

  // ———— marks on the ice
  /** A square of ice, `wide` by one. */
  function patch(wide = 1) {
    const flat = new GFX.PlaneGeometry(1, 1), p = flat.getAttribute('position'), n = flat.getAttribute('normal'); for (let i = 0; i < p.count; i++) { p.setXYZ(i, p.getX(i) * wide, 0, -p.getY(i)); n.setXYZ(i, 0, 1, 0); }
    return flat;
  }
  const flat = patch();
  /** As many marks as `most`, the oldest going as new ones come. */
  function marks(canvas, most, { color, opacity, order, y, geometry = flat, roughness = 0.15 }) {
    const map = new GFX.CanvasTexture(canvas);
    map.anisotropy = 8;
    const mesh = new GFX.InstancedMesh(geometry, new GFX.MeshStandardMaterial({ name: 'marks', map, color: new GFX.Color(color), transparent: true, opacity, depthWrite: false, roughness }), most);
    mesh.frustumCulled = false; mesh.renderOrder = ICE_ORDER + order; mesh.receiveShadow = true;
    root.add(mesh);
    let next = 0;
    return {
      put(x, z, yaw, scale, shade = 1) { mesh.setInstance(next, x, y, z, yaw, scale, [shade, shade, shade]); next = (next + 1) % most; mesh.count = Math.min(most, Math.max(mesh.count, next || most)); mesh.instancePlace.needsUpdate = mesh.instanceLook.needsUpdate = true; mesh.visible = true; },
      clear() { mesh.count = 0; next = 0; mesh.visible = false; },
    };
  }
  const splats = [0, 1, 2].map((k) => marks(splat(k), 110, { color: '#8e0a10', opacity: 0.88, order: 9, y: 0.0075 + k * 0.0004 }));
  const cutCanvas = canvasOf(32, 256);
  { const g = cutCanvas.getContext('2d'), s = g.createLinearGradient(0, 0, 0, 256); s.addColorStop(0, 'rgba(255,255,255,0)'); s.addColorStop(0.2, 'rgba(255,255,255,1)'); s.addColorStop(0.8, 'rgba(255,255,255,1)'); s.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = s; g.fillRect(9, 0, 5, 256); g.globalAlpha = 0.5; g.fillRect(14, 0, 9, 256); }
  const cuts = marks(cutCanvas, 900, { color: '#ffffff', opacity: 0.6, order: 7, y: 0.0062, geometry: patch(0.055), roughness: 0.7 });
  const snowCanvas = canvasOf(128);
  { const g = snowCanvas.getContext('2d'); for (let i = 0; i < 260; i++) { const a = rand(0, 7), d = Math.abs(rand(-1, 1) * rand()) * 60; g.fillStyle = `rgba(255,255,255,${rand(0.2, 0.9)})`; g.beginPath(); g.arc(64 + d * Math.cos(a), 64 + d * Math.sin(a), rand(0.6, 3), 0, 7); g.fill(); } }
  const drift = marks(snowCanvas, 60, { color: '#ffffff', opacity: 0.9, order: 8, y: 0.007, roughness: 0.95 });

  let bloody = true;
  const blood = airborne(new GFX.IcosahedronGeometry(1, 1), new GFX.MeshStandardMaterial({ name: 'blood', color: new GFX.Color('#9c0a12'), roughness: 0.12 }), 220, { land(p) { if (boardsAt(p.x, p.z).depth > 0.05) splats[p.r > 0.012 ? (Math.random() < 0.5 ? 0 : 1) : 2].put(p.x, p.z, rand(0, 7), p.r * rand(9, 17), rand(0.75, 1)); } });
  const snow = airborne(new GFX.IcosahedronGeometry(1, 0), new GFX.MeshStandardMaterial({ name: 'snow', color: new GFX.Color('#ffffff'), roughness: 1, emissive: new GFX.Color('#8fa0b0'), emissiveIntensity: 0.35 }), 420, { drag: 1.6 });
  const teeth = airborne(new GFX.BoxGeometry(1, 1.4, 0.7), new GFX.MeshStandardMaterial({ name: 'tooth', color: new GFX.Color('#fff8e8'), roughness: 0.25 }), 12);

  // ———— gear
  const loose = [];
  /** Lets `thing` ({ group, points }) go: thrown at `v`, spinning at `w`. It bounces, slides and stops. */
  function toss(thing, v, w, { bounce = 0.32, grip = 0.09, kind = thing.kind } = {}) {
    root.add(thing.group);
    const twin = new GFX.Group();
    thing.group.traverse((o) => { if (o.isMesh) { const m = new GFX.Mesh(o.geometry, o.material); m.position.copy(o.position); m.quaternion.copy(o.quaternion); m.scale.copy(o.scale); m.renderOrder = ICE_ORDER - 10; twin.add(m); } });
    reflections.add(twin);
    let r2 = 0;
    for (const p of thing.points) r2 += p[0] ** 2 + p[1] ** 2 + p[2] ** 2;
    r2 = Math.max(0.0015, r2 / Math.max(1, thing.points.length));
    // (Fewer points are enough to bounce it on: those furthest out, every way.)
    const ways = []; for (let i = 0; i < 40; i++) { const y = 1 - 2 * (i + 0.5) / 40, a = i * 2.399963; const s = Math.sqrt(1 - y * y); ways.push([s * Math.cos(a), y, s * Math.sin(a)]); }
    const hull = [...new Set(ways.map((d) => thing.points.reduce((b, p, i) => { const k = p[0] * d[0] + p[1] * d[1] + p[2] * d[2]; return k > b[0] ? [k, i] : b; }, [-1e9, 0])[1]))].map((i) => thing.points[i]);
    const it = { ...thing, twin, hull, kind, v: new GFX.Vector3(...v), w: new GFX.Vector3(...w), r2, bounce, grip, still: 0, asleep: false };
    loose.push(it);
    follow(it);
    if (loose.length > 26) discard(loose[0]);
    return it;
  }
  function follow(it) { it.twin.position.copy(it.group.position); it.twin.quaternion.copy(it.group.quaternion); }
  function discard(it) { loose.splice(loose.indexOf(it), 1); it.group.parent?.remove(it.group); it.twin.parent?.remove(it.twin); if (it.kind !== 'octopus') it.group.traverse((o) => o.geometry?.dispose()); }
  const r = new GFX.Vector3(), rv = new GFX.Vector3(), n = new GFX.Vector3(), j = new GFX.Vector3(), t = new GFX.Vector3();
  function tumble(it, dt) {
    if (it.asleep) return;
    const { group: g, v: V, w: W } = it;
    V.y -= G * dt;
    g.position.addScaledVector(V, dt);
    const s = W.length();
    if (s > 1e-5) { up.copy(W).multiplyScalar(1 / s); Q.setFromAxisAngle(up, s * dt); g.quaternion.premultiply(Q).normalize(); }
    // Every point of it that is under the ice, or through the boards, is pushed back the way it came.
    let deep = 0, touching = 0;
    const wall = boardsAt(g.position.x, g.position.z);
    const planes = wall.depth < 1.2 ? [[0, 1, 0, 0], [wall.nx, 0, wall.nz, wall.depth]] : [[0, 1, 0, 0]];
    for (const [nx, ny, nz, off] of planes) {
      n.set(nx, ny, nz); deep = 0;
      for (const p of it.hull) {
        r.set(p[0], p[1], p[2]).applyQuaternion(g.quaternion);
        const d = ny ? g.position.y + r.y : off + r.dot(n);
        if (d >= 0.001) continue;
        deep = Math.min(deep, d); touching++;
        rv.copy(W).cross(r).add(V);
        const vn = rv.dot(n);
        if (vn < 0) {
          t.copy(r).cross(n);
          const k = 1 + t.lengthSq() / it.r2, f = -(1 + (vn < -0.5 ? it.bounce : 0)) * vn / k * 0.5;
          t.copy(rv).addScaledVector(n, -vn);
          const slip = t.length();
          j.copy(n).multiplyScalar(f);
          if (slip > 1e-4) j.addScaledVector(t, -Math.min(it.grip * f / slip, 0.4 / k));
          V.add(j);
          W.addScaledVector(rv.copy(r).cross(j), 1 / it.r2);
        }
      }
      if (deep < -0.001) g.position.addScaledVector(n, -deep * 0.6);
    }
    const damp = Math.exp(-(touching ? 1.9 : 0.1) * dt);
    W.multiplyScalar(damp); V.x *= Math.exp(-(touching ? 0.5 : 0.05) * dt); V.z *= Math.exp(-(touching ? 0.5 : 0.05) * dt);
    it.still = V.lengthSq() < 0.02 && W.lengthSq() < 0.25 ? it.still + dt : 0;
    if (it.still > 0.6) it.asleep = true;
    follow(it);
  }

  // ———— the octopus
  let pattern = null;
  function octopus() {
    if (!pattern) {
      const skin = new GFX.MeshStandardMaterial({ name: 'octopus', color: new GFX.Color('#b8646a'), roughness: 0.22 }), under = new GFX.MeshStandardMaterial({ name: 'octopus under', color: new GFX.Color('#e6b8ac'), roughness: 0.3 });
      const g = new GFX.Group(), points = [];
      const put = (geometry, m) => { const o = new GFX.Mesh(geometry, m); o.castShadow = true; g.add(o); return o; };
      const ball = (x, y, z, r, m = skin, sx = 1, sy = 1, sz = 1) => { const o = put(new GFX.SphereGeometry(r, 24, 16), m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); points.push([x, y - r * sy, z], [x, y + r * sy, z], [x + r * sx, y, z], [x - r * sx, y, z], [x, y, z + r * sz], [x, y, z - r * sz]); };
      /** A tapering tube through `path`, [x, y, z, radius] each, flat side down. */
      const tube = (path, m) => {
        const p = [], n = [], ix = [], N = 10;
        path.forEach(([x, y, z, r], i) => {
          const q = path[Math.max(0, i - 1)], w = path[Math.min(path.length - 1, i + 1)], dx = w[0] - q[0], dz = w[2] - q[2], l = Math.hypot(dx, dz) || 1, sx = dz / l, sz = -dx / l;
          for (let k = 0; k <= N; k++) { const t = k / N * Math.PI * 2, c = Math.cos(t), s = Math.sin(t); p.push(x + sx * c * r, y + s * r * 0.8, z + sz * c * r); n.push(sx * c, s, sz * c); if (i && k) { const o = i * (N + 1) + k; ix.push(o - N - 2, o - N - 1, o - 1, o - 1, o - N - 1, o); } }
          if (i % 3 === 0 || i === path.length - 1) points.push([x, y - r * 0.8, z], [x, y + r * 0.8, z]);
        });
        const o = new GFX.BufferGeometry();
        o.setAttribute('position', new GFX.Float32BufferAttribute(p, 3)); o.setAttribute('normal', new GFX.Float32BufferAttribute(n, 3)); o.setIndex(ix);
        put(o, m);
      };
      // The mantle, slumped back; the head with its eyes; and eight arms, curling out of it any way they like.
      ball(0, 0.066, -0.085, 0.082, skin, 0.92, 0.8, 1.2); ball(0, 0.045, 0.012, 0.055, skin, 1, 0.85, 1);
      for (const m of [-1, 1]) { ball(m * 0.036, 0.082, 0.03, 0.017, skin); ball(m * 0.044, 0.087, 0.036, 0.009, under); }
      for (let k = 0; k < 8; k++) {
        const a = (k - 3.5) * 0.66, curl = (k % 2 ? 1 : -1) * (1.1 + (k * 37 % 5) * 0.28), long = 0.27 + (k * 29 % 7) * 0.014, path = [];
        let x = 0.03 * Math.sin(a), z = 0.012 + 0.03 * Math.cos(a), way = a;
        for (let i = 0; i <= 26; i++) { const s = i / 26, r = 0.021 * (1 - s) ** 0.8 + 0.0022; path.push([x, 0.032 * (1 - s) ** 2.4 + r * 0.8, z, r]); way = a + curl * s ** 2.2 * 2.1; x += Math.sin(way) * long / 26; z += Math.cos(way) * long / 26; }
        tube(path, skin);
        for (let i = 3; i < 22; i += 2) { const [px, py, pz, r] = path[i], q = path[i + 1], l = Math.hypot(q[0] - px, q[2] - pz), side = k % 2 ? 1 : -1, cup = put(new GFX.SphereGeometry(r * 0.42, 8, 6), under); cup.position.set(px + (q[2] - pz) / l * r * 0.8 * side, py - r * 0.1, pz - (q[0] - px) / l * r * 0.8 * side); }
      }
      pattern = { group: g, points };
    }
    const group = new GFX.Group();
    for (const o of pattern.group.children) { const m = new GFX.Mesh(o.geometry, o.material); m.position.copy(o.position); m.scale.copy(o.scale); m.castShadow = o.castShadow; group.add(m); }
    return { kind: 'octopus', group, points: pattern.points };
  }

  const fx = {
    blood(on) { bloody = on; },
    /** Out of a face at `at`, the way the blow went ([x, z]). */
    bleed(at, way, much = 1) {
      if (!bloody) return;
      for (let i = 0; i < 7 + 16 * much; i++) blood.add({ x: at.x, y: at.y, z: at.z, vx: way[0] * rand(0.4, 3.4) + rand(-0.9, 0.9), vy: rand(-0.3, 2.4), vz: way[1] * rand(0.4, 3.4) + rand(-0.9, 0.9), r: rand(0.004, 0.0135) * (0.8 + 0.4 * much), life: 3 });
    },
    /** One drop, off a cut that is still open. */
    drip(at) { if (bloody) blood.add({ x: at.x + rand(-0.02, 0.02), y: at.y, z: at.z + rand(-0.02, 0.02), vx: 0, vy: 0, vz: 0, r: rand(0.006, 0.011), life: 3 }); },
    pool(x, z) { if (bloody) for (let i = 0; i < 4; i++) splats[i % 2].put(x + rand(-0.12, 0.12), z + rand(-0.12, 0.12), rand(0, 7), rand(0.25, 0.5), 0.85); },
    tooth(at, way) { for (let i = 0; i < 2; i++) teeth.add({ x: at.x, y: at.y, z: at.z, vx: way[0] * rand(1.5, 3), vy: rand(1, 2.4), vz: way[1] * rand(1.5, 3), r: 0.009, life: 4 }); },
    /** Snow off the steel at (x, z), going (vx, vz). */
    spray(x, z, vx, vz, much = 1) {
      for (let i = 0; i < 46 * much; i++) { const s = rand(0.25, 0.95); snow.add({ x: x + rand(-0.22, 0.22), y: rand(0.01, 0.08), z: z + rand(-0.22, 0.22), vx: vx * s + rand(-0.7, 0.7), vy: rand(0.5, 2.7) * Math.min(1, much), vz: vz * s + rand(-0.7, 0.7), r: rand(0.006, 0.02), life: rand(0.35, 0.8), g: 0.75, fade: true }); }
      drift.put(x + vx * 0.06, z + vz * 0.06, rand(0, 7), rand(0.7, 1.3) * Math.min(1.1, 0.6 + much * 0.5));
    },
    /** What a blade leaves: half a meter of cut, along `yaw`. */
    cut(x, z, yaw, long = 0.5) { cuts.put(x, z, yaw, long); },
    toss, octopus, loose,
    /** A skate at (x, z), going (vx, vz): what is lying there is knocked out from under it. */
    kick(x, z, vx, vz) {
      const s = Math.hypot(vx, vz);
      for (const it of loose) {
        const p = it.group.position, dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz) || 1e-3, r = it.kind === 'octopus' ? 0.3 : it.kind === 'stick' ? 0.12 : 0.25;
        if (d > r || p.y > 0.35) continue;
        it.asleep = false; it.still = 0;
        p.x += dx / d * (r - d) * 0.5; p.z += dz / d * (r - d) * 0.5;
        const go = Math.min(3, 0.5 + s * 0.8);
        it.v.x += (dx / d * go - it.v.x) * 0.5; it.v.z += (dz / d * go - it.v.z) * 0.5;
        if (s > 1.5) { it.v.y = Math.max(it.v.y, 0.3); it.w.y += rand(-4, 4); }
      }
    },
    update(dt) {
      if (dt <= 0) return;
      blood.update(dt); snow.update(dt); teeth.update(dt);
      const steps = Math.min(4, Math.max(1, Math.ceil(dt / 0.009)));
      for (const it of loose) if (!it.asleep) for (let k = 0; k < steps; k++) tumble(it, dt / steps);
    },
    /** A clean sheet: what is lying on it taken off, and (`all`) the ice flooded. */
    clear(all = true) { for (const it of [...loose]) discard(it); for (const p of [blood, snow, teeth]) p.clear(); if (all) for (const m of [...splats, cuts, drift]) m.clear(); },
  };
  fx.clear();
  return fx;
}
