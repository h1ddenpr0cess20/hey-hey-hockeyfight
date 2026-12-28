/**
 * The press: draws the two of them as a print. Three inks (one man's, the other's, one dark), each on a plate of its own, so a blow can knock
 * the plates out of register. The shading is cut in rings, like the circles on the ice, about wherever the last fist landed.
 * Bones come from fight.json and bodies from a file to each fighter (bake.js): any of them can stand in either place. Each point moved by up to four bones, as the engine moves it (dual quaternions).
 */
import { fromPlanes } from './lump.js';
import { projectionOf, viewOf } from './montage.js';

const VERT = `#version 300 es
precision highp float; precision highp int;
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec2 aU; layout(location=3) in uvec4 aI; layout(location=4) in vec4 aW; layout(location=5) in vec4 aK;
uniform highp sampler2D uBones; uniform int uRow, uLate; uniform mat4 uView, uProj, uFly; uniform vec4 uHit; uniform float uFront, uShock, uGrown;
out vec3 vP, vN; out vec2 vU; flat out vec4 vK; out float vZ;
void skin(int row, out vec3 p, out vec3 n) {
  vec4 q = vec4(0.), d = vec4(0.), first = texelFetch(uBones, ivec2(int(aI.x) * 2, row), 0);
  for (int i = 0; i < 4; i++) { float w = aW[i]; if (w <= 0.) break; vec4 a = texelFetch(uBones, ivec2(int(aI[i]) * 2, row), 0), b = texelFetch(uBones, ivec2(int(aI[i]) * 2 + 1, row), 0); if (dot(a, first) < 0.) w = -w; q += a * w; d += b * w; }
  float l = 1. / length(q); q *= l; d *= l;
  vec3 r = aP * ${(32767 / 12000).toFixed(6)} * uGrown;
  p = r + 2. * cross(q.xyz, cross(q.xyz, r) + q.w * r) + 2. * (q.w * d.xyz - d.w * q.xyz + cross(q.xyz, d.xyz));
  n = aN + 2. * cross(q.xyz, cross(q.xyz, aN) + q.w * aN);
}
void main() {
  vec3 p, n; skin(uRow, p, n);
  if (aK.w > 0. && uLate >= 0) { vec3 a, b; skin(uLate, a, b); p = mix(p, a, aK.w); n = mix(n, b, aK.w); }
  p = (uFly * vec4(p, 1.)).xyz; n = mat3(uFly) * n;
  // The blow goes through him: a ripple, just behind the ring it sends out.
  float s = distance(p, uHit.xyz) - uFront; p += normalize(n) * uShock * exp(-s * s * 130.) * uHit.w;
  vP = p; vN = n; vU = aU; vK = aK; vec4 e = uView * vec4(p, 1.); vZ = -e.z; gl_Position = uProj * e;
}`;
const FRAG = `#version 300 es
precision highp float;
in vec3 vP, vN; in vec2 vU; flat in vec4 vK; in float vZ;
uniform sampler2D uSkin, uSheet; uniform vec3 uLight, uEye; uniform vec4 uHit, uWas; uniform float uFront, uFlow, uPitch, uMan, uFlat;
layout(location=0) out vec4 oInk; layout(location=1) out vec4 oShape;
// How far a place is from the middle of a line, 0 to 1, for lines cut every so many pixels however near he is.
float rings(float r) {
  float f = clamp(1. / (uPitch * max(fwidth(r), 1e-5)), 2., 512.), l = log2(f), a = exp2(floor(l)), k = fract(l), x = (r - uFlow) * a;
  return mix(abs(fract(x) - .5) * 2., abs(fract(x * 2.) - .5) * 2., smoothstep(0., 1., k));
}
float cut(float w, float duty, float aa) { return smoothstep(-aa, aa, duty * 1.06 - .03 - w); }
void main() {
  int kind = int(vK.z * 255. + .5); float dark = vK.y, own = 1. - vK.x, more = 0.; bool skinny = false;
  if (kind == 1) { float s = texture(uSkin, vU).r; more = smoothstep(.62, .3, s); skinny = true; }
  if (kind >= 2) { vec4 s = texture(uSheet, vU); if (kind == 3 && s.g < .42) discard; dark = max(dark, s.r); }
  float ra = distance(vP, uHit.xyz), rb = distance(vP, uWas.xyz), wa = rings(ra), wb = rings(rb), w = ra < uFront ? wa : wb, aa = clamp(max(fwidth(wa), fwidth(wb)) * .75, .02, .6);
  vec3 n = normalize(vN), eye = normalize(uEye - vP); if (dot(n, eye) < 0.) n = -n;
  float lit = dot(n, uLight), tone = 1. - smoothstep(-.35, .8, lit); tone = max(tone, .55 * pow(1. - max(0., dot(n, eye)), 3.));
  // The ring itself, going out.
  float band = exp(-pow((ra - uFront) * 14., 2.)) * uHit.w;
  float ink = 0., key = 0.;
  if (skinny) { ink = cut(w, clamp(tone * tone * .95 + more * .5 + dark * 1.15, 0., .93), aa); key = more > .55 ? cut(w, more * .7, aa) : 0.; }
  else if (own > .5) { ink = cut(w, mix(.66, 1.2, smoothstep(.05, .5, tone)) + (dark - .9), aa); key = cut(w, smoothstep(.5, 1., tone) * .75, aa); }
  else if (dark > .5) { ink = 1.; key = cut(w, mix(.62, 1.15, smoothstep(.0, .55, tone)) * dark, aa); }
  else { ink = cut(w, tone * tone * .7, aa); key = dark > .08 ? cut(w, dark * (.9 + tone), aa) : dark; }
  ink = mix(ink, dark > .5 && !skinny ? 1. - ink * .85 : 1., band * .85); key *= 1. - band;
  if (uFlat > .5) { ink = dark > .5 || skinny ? max(ink, .0) : ink; }
  oInk = vec4(uMan < .5 ? ink : 0., uMan < .5 ? 0. : ink, key, 1.);
  oShape = vec4(n * .5 + .5, vZ);
}`;
const QUAD = `#version 300 es
out vec2 v; void main() { v = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(v * 2. - 1., 0., 1.); }`;
const PRINT = `#version 300 es
precision highp float;
in vec2 v; uniform sampler2D uInk, uShape; uniform vec2 uPx, uRed, uBlue; uniform vec3 uRedInk, uBlueInk, uDark, uPaper; uniform vec4 uFlat; uniform float uLine, uBoil, uSeed, uGrit; out vec4 o;
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float edge(vec2 p, float e) {
  vec4 c = texture(uShape, p), a = texture(uShape, p + uPx * vec2(e, 0)), b = texture(uShape, p - uPx * vec2(e, 0)), d = texture(uShape, p + uPx * vec2(0, e)), f = texture(uShape, p - uPx * vec2(0, e));
  float z = min(c.a, min(min(a.a, b.a), min(d.a, f.a))), far = max(abs(a.a + b.a - 2. * c.a), abs(d.a + f.a - 2. * c.a)) / z;
  vec3 n = c.rgb * 2. - 1.; float bent = max(1. - dot(a.rgb * 2. - 1., b.rgb * 2. - 1.), 1. - dot(d.rgb * 2. - 1., f.rgb * 2. - 1.));
  // (Inside him only: round the outside it is his outline, below, which is smoother.)
  return max(smoothstep(.035, .07, far), smoothstep(.75, 1.15, bent) * .9) * step(max(c.a, max(max(a.a, b.a), max(d.a, f.a))), 20.);
}
float outside(vec2 p, float e) { float m = 0.; for (int i = 0; i < 12; i++) { float a = float(i) * .5236; m = max(m, texture(uInk, p + uPx * e * vec2(cos(a), sin(a))).a); } return m; }
void main() {
  vec2 px = gl_FragCoord.xy, wob = (vec2(noise(px * .021 + uSeed * 7.1), noise(px * .021 + 40. + uSeed * 3.7)) - .5) * uBoil * uPx, p = v + wob;
  vec4 a = texture(uInk, p + uRed), b = texture(uInk, p + uBlue), c = texture(uInk, p);
  if (uFlat.a > .5) { float m = max(c.a, outside(p, uLine)); o = vec4(uFlat.rgb * m, m); return; }
  float line = max(edge(p, uLine * .8), smoothstep(.25, .75, outside(p, uLine * 1.25)) * (1. - c.a * c.a)), grit = 1. - uGrit * smoothstep(.72, .95, noise(px * .55)) * noise(px * .06);
  float red = a.r * grit, blue = b.g * grit, dark = max(c.b, line) * grit, there = clamp(max(max(c.a, line), max(a.r, b.g)), 0., 1.);
  vec3 ink = mix(vec3(1.), uRedInk, red) * mix(vec3(1.), uBlueInk, blue) * mix(vec3(1.), uDark, dark);
  o = vec4(uPaper * ink * there, there);
}`;

const LATE = 0.075, ROWS = 8;
/** How much of a man's size over the man whose bones he has is let show: all of it, and a tall one is hit in the chest. */
const GROW = 0.45;
export function createPress({ fight, skin, rate, where }) {
  const canvas = document.createElement('canvas'), gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  if (!gl) throw new Error('This needs WebGL 2, which this browser does not have on.');
  if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) throw new Error('This graphics card can not draw what the press needs.');
  const B = fight.bones.length, index = new Map(fight.bones.map((b, i) => [b, i]));

  function program(vs, fs) {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'the graphics card went away'); gl.attachShader(p, s); }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const { name } = gl.getActiveUniform(p, i); u[name] = gl.getUniformLocation(p, name); }
    return { p, u };
  }
  const body = program(VERT, FRAG), print = program(QUAD, PRINT), empty = gl.createVertexArray();

  function picture(img) {
    const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return t;
  }
  const skinMap = picture(skin), bones = new Float32Array(B * 2 * 4 * ROWS), boneMap = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, boneMap); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, B * 2, ROWS, 0, gl.RGBA, gl.FLOAT, null);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);

  const men = new Map(), on = [null, null], A = fromPlanes(fight.view(Uint8Array, fight.anim), fight.frames), HIPS = index.get('hips');
  /** A fighter's file and its picture, put where the card can have them. */
  const add = (m, sheet) => men.set(m.id, { scale: m.scale, sheet: picture(sheet), sets: Object.fromEntries(Object.entries(m.sets).map(([key, s]) => {
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    const buffer = (target, Type, at) => { const b = gl.createBuffer(); gl.bindBuffer(target, b); gl.bufferData(target, m.view(Type, at), gl.STATIC_DRAW); };
    [[Int16Array, s.P, 3, gl.SHORT, true, 8], [Int8Array, s.N, 3, gl.BYTE, true, 4], [Uint16Array, s.U, 2, gl.UNSIGNED_SHORT, true, 4], [Uint8Array, s.I, 4, gl.UNSIGNED_BYTE, null, 4], [Uint8Array, s.W, 4, gl.UNSIGNED_BYTE, true, 4], [Uint8Array, s.K, 4, gl.UNSIGNED_BYTE, true, 4]].forEach(([Type, at, size, type, norm, stride], i) => {
      buffer(gl.ARRAY_BUFFER, Type, at); gl.enableVertexAttribArray(i);
      if (norm === null) gl.vertexAttribIPointer(i, size, type, stride, 0); else gl.vertexAttribPointer(i, size, type, norm, stride, 0);
    });
    buffer(gl.ELEMENT_ARRAY_BUFFER, s.wide ? Uint32Array : Uint16Array, s.T);
    return [key, { vao, n: s.T.n, type: s.wide ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT }];
  })) });
  /** Who is in the two places from now on. */
  const cast = (ids) => ids.forEach((id, i) => { const m = men.get(id), was = fight.scales[i]; on[i] = { ...m, grown: 1 + (m.scale / was - 1) * GROW }; on[i].size = was * on[i].grown; on[i].pivots = fight.pivots.map((p) => p.map((x) => x * on[i].size)); });

  // ———— the bones

  const N = fight.frames;
  /** Bone `b` of man `m` at `t` seconds of the tape, into `out`: its turn (4) and where its joint is (3). */
  function taped(m, b, t, out) {
    const f = ((t * rate) % N + N) % N, i = Math.floor(f), k = f - i, p = (i * 2 * B + m * B + b) * 7, q = (((i + 1) % N) * 2 * B + m * B + b) * 7, s = A[p] * A[q] + A[p + 1] * A[q + 1] + A[p + 2] * A[q + 2] + A[p + 3] * A[q + 3] < 0 ? -1 : 1;
    let l = 0;
    for (let j = 0; j < 4; j++) { out[j] = A[p + j] * (1 - k) + s * A[q + j] * k; l += out[j] * out[j]; }
    l = 1 / Math.sqrt(l); for (let j = 0; j < 4; j++) out[j] *= l;
    for (let j = 4; j < 7; j++) out[j] = (A[p + j] * (1 - k) + A[q + j] * k) / 4000;
    return out;
  }
  /** The same, the two of them turned `spin` about the middle. */
  function turned(m, b, { t, spin }, out) {
    taped(m, b, t, out);
    const s = Math.sin(spin / 2), c = Math.cos(spin / 2), S = 2 * s * c, C = c * c - s * s, [x, y, z, w, px, , pz] = out;
    out[0] = c * x + s * z; out[1] = c * y + s * w; out[2] = c * z - s * x; out[3] = c * w - s * y;
    out[4] = C * px + S * pz; out[6] = C * pz - S * px;
    return out;
  }
  const old = new Float64Array(7); let asked = NaN, spot = null;
  /** And at `t` seconds of the night: `where` says what of the tape that is, or what two of it, one becoming the other. */
  function raw(m, b, t, out) {
    if (t !== asked) { spot = where(t); asked = t; }
    turned(m, b, spot, out);
    if (!spot.was) return out;
    turned(m, b, spot.was, old);
    const k = spot.k, s = out[0] * old[0] + out[1] * old[1] + out[2] * old[2] + out[3] * old[3] < 0 ? -1 : 1; let l = 0;
    for (let j = 0; j < 4; j++) { out[j] = out[j] * k + s * old[j] * (1 - k); l += out[j] * out[j]; }
    l = 1 / Math.sqrt(l); for (let j = 0; j < 4; j++) out[j] *= l;
    for (let j = 4; j < 7; j++) out[j] = out[j] * k + old[j] * (1 - k);
    return out;
  }
  /** And for the man who is in that place: bigger or smaller, about where he stands. */
  const hips = new Float64Array(7);
  function bone(m, b, t, out, under = raw(m, HIPS, t, hips)) {
    const x = under[4], z = under[6], g = on[m].grown; raw(m, b, t, out);
    out[4] = x + (out[4] - x) * g; out[5] *= g; out[6] = z + (out[6] - z) * g;
    return out;
  }
  const v = new Float64Array(7), stood = new Float64Array(7);
  function pose(m, t, row) {
    const P = on[m].pivots; raw(m, HIPS, t, stood); let o = row * B * 8;
    for (let b = 0; b < B; b++, o += 8) {
      const [x, y, z, w, px, py, pz] = bone(m, b, t, v, stood), [a, c, d] = P[b];
      const ux = 2 * (y * d - z * c), uy = 2 * (z * a - x * d), uz = 2 * (x * c - y * a);
      const tx = px - (a + w * ux + y * uz - z * uy), ty = py - (c + w * uy + z * ux - x * uz), tz = pz - (d + w * uz + x * uy - y * ux);
      bones[o] = x; bones[o + 1] = y; bones[o + 2] = z; bones[o + 3] = w;
      bones[o + 4] = 0.5 * (tx * w + ty * z - tz * y); bones[o + 5] = 0.5 * (-tx * z + ty * w + tz * x); bones[o + 6] = 0.5 * (tx * y - ty * x + tz * w); bones[o + 7] = -0.5 * (tx * x + ty * y + tz * z);
    }
  }
  /** Where a bone's joint is at `t`; `by` meters from it, in the bone's own way. */
  function joint(m, name, t, by = null) {
    const [x, y, z, w, px, py, pz] = bone(m, index.get(name), t, new Float64Array(7));
    if (!by) return [px, py, pz];
    const [a, c, d] = by, ux = 2 * (y * d - z * c), uy = 2 * (z * a - x * d), uz = 2 * (x * c - y * a);
    return [px + a + w * ux + y * uz - z * uy, py + c + w * uy + z * ux - x * uz, pz + d + w * uz + x * uy - y * ux];
  }

  // ———— what it is drawn on

  let W = 0, H = 0, soft = null, hard = null;
  function size(w, h) {
    if (w === W && h === H) return;
    W = canvas.width = w; H = canvas.height = h;
    for (const t of [soft, hard]) if (t) { gl.deleteFramebuffer(t.f); t.all.forEach((x) => (x instanceof WebGLTexture ? gl.deleteTexture(x) : gl.deleteRenderbuffer(x))); }
    const many = Math.min(4, gl.getParameter(gl.MAX_SAMPLES)), buffer = (format, at) => { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, many, format, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, at, gl.RENDERBUFFER, r); return r; };
    const made = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, made);
    soft = { f: made, all: [buffer(gl.RGBA8, gl.COLOR_ATTACHMENT0), buffer(gl.RGBA16F, gl.COLOR_ATTACHMENT1), buffer(gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT)] };
    const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    hard = { f, all: [[gl.RGBA8, gl.LINEAR], [gl.RGBA16F, gl.NEAREST]].map(([format, filter], i) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, format, w, h); for (const [k, x] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, x); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0); return t; }) };
  }
  const STILL = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);

  return {
    canvas, size, joint, add, cast, has: (id) => men.has(id), get lost() { return gl.isContextLost(); },
    /** The two of them at `t` seconds; `gear` [{ man, set, at: when it came off (seconds), fly: a matrix, by columns } ...] is what is in the air. */
    pose(t, gear) {
      for (const m of [0, 1]) { pose(m, t, m); pose(m, t - LATE, m + 2); }
      gear.slice(0, 4).forEach((g, i) => { g.row = 4 + i; pose(g.man, g.at, g.row); });
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, boneMap); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, B * 2, ROWS, gl.RGBA, gl.FLOAT, bones);
    },
    /**
     * One view (montage.js), on this canvas, nothing behind it. `wears(man)` lists the sets he has on; `only`: just the one man.
     * `rings`: { hit, was: [x, y, z, how hard], front, flow (m), shock }; `inks` { red, blue, dark, paper }; `slip` [[x, y], [x, y]]: how far the
     * red plate and the blue are out, in parts of the page.
     */
    draw(view, { wears, gear = [], rings, inks, slip = [[0, 0], [0, 0]], seed = 0, boil = 1, zoom = 0, unit = 1 }) {
      const V = viewOf(view), shown = { ...view, k: (view.k ?? 1) * (1 + zoom) }, near = 0.04, tall = (H * shown.k) / 2 / Math.tan((view.fov * Math.PI) / 360) / Math.hypot(...view.at.map((x, i) => x - (view.look?.[i] ?? 0)));
      // (`tall`: pixels to a meter, about. Someone small has finer lines.)
      const fine = Math.min(1, Math.max(0.34, tall / (420 * unit)));
      gl.bindFramebuffer(gl.FRAMEBUFFER, soft.f); gl.viewport(0, 0, W, H); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
      gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 0]); gl.clearBufferfv(gl.COLOR, 1, [0.5, 0.5, 0.5, 60]); gl.clearBufferfv(gl.DEPTH, 0, [1]);
      gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.useProgram(body.p);
      const u = body.u, right = [V[0], V[4], V[8]], up = [V[1], V[5], V[9]], back = [V[2], V[6], V[10]], light = right.map((x, i) => -0.5 * x + 0.62 * up[i] + 0.6 * back[i]);
      gl.uniformMatrix4fv(u.uView, false, V); gl.uniformMatrix4fv(u.uProj, false, projectionOf(shown, W / H, near, 60));
      gl.uniform3fv(u.uLight, light); gl.uniform3fv(u.uEye, view.at); gl.uniform4fv(u.uHit, rings.hit); gl.uniform4fv(u.uWas, rings.was);
      gl.uniform1f(u.uFront, rings.front); gl.uniform1f(u.uFlow, rings.flow - Math.floor(rings.flow)); gl.uniform1f(u.uShock, rings.shock); gl.uniform1f(u.uPitch, 8.5 * unit * fine);
      [[boneMap, u.uBones], [skinMap, u.uSkin]].forEach(([t, at], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(at, i); }); gl.uniform1i(u.uSheet, 2);
      const one = (man, set, row, late, fly) => { const s = on[man].sets[set]; if (!s?.n) return; gl.uniform1i(u.uRow, row); gl.uniform1i(u.uLate, late); gl.uniformMatrix4fv(u.uFly, false, fly); gl.uniform1f(u.uMan, man); gl.uniform1f(u.uGrown, on[man].size); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, on[man].sheet); gl.bindVertexArray(s.vao); gl.drawElements(gl.TRIANGLES, s.n, s.type, 0); };
      for (const m of [0, 1]) if (view.only === undefined || view.only === m) for (const set of wears(m)) one(m, set, m, m + 2, STILL);
      for (const g of gear) if (view.only === undefined || view.only === g.man) one(g.man, g.set, g.row, -1, g.fly);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, soft.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, hard.f);
      for (const i of [0, 1]) { gl.readBuffer(gl.COLOR_ATTACHMENT0 + i); gl.drawBuffers([i ? gl.NONE : gl.COLOR_ATTACHMENT0, i ? gl.COLOR_ATTACHMENT1 : gl.NONE]); gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST); }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.disable(gl.DEPTH_TEST); gl.useProgram(print.p); gl.bindVertexArray(empty);
      const q = print.u; hard.all.forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); }); gl.activeTexture(gl.TEXTURE0);
      gl.uniform1i(q.uInk, 0); gl.uniform1i(q.uShape, 1); gl.uniform2f(q.uPx, 1 / W, 1 / H); gl.uniform2fv(q.uRed, slip[0]); gl.uniform2fv(q.uBlue, slip[1]);
      gl.uniform3fv(q.uRedInk, inks.red); gl.uniform3fv(q.uBlueInk, inks.blue); gl.uniform3fv(q.uDark, inks.dark); gl.uniform3fv(q.uPaper, inks.paper);
      gl.uniform1f(q.uLine, Math.max(1, 1.7 * unit * fine)); gl.uniform1f(q.uBoil, 3.2 * unit * fine * boil); gl.uniform1f(q.uSeed, seed % 97); gl.uniform1f(q.uGrit, 0.5); gl.uniform4fv(q.uFlat, view.flat ? [...view.flat, 1] : [0, 0, 0, 0]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}
