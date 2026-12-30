import * as GFX from 'madness-engine/gfx';
import { MeshoptSimplifier as simplify } from 'meshoptimizer';

await simplify.ready;

// Separate budgets keep the head and hands intact even in the upper tier.
// Only the crowd builder needs meshoptimizer. Games load the finished poses.
const budgets = {
  near: { head: 690, eyes: 68, brows: 54, hair: 340, sleeves: 900, hands: 210, pants: 350, feet: 126 },
  far:  { head: 148, eyes: 12, hair: 86, sleeves: 208, hands: 64, pants: 112, feet: 28 },
  high: { head: 54, eyes: 0, hair: 34, sleeves: 90, hands: 24, pants: 42, feet: 0 },
  bench: { head: 1900, eyes: 240, brows: 240, helmet: 1700, sleeves: 3800, hands: 1700, pants: 1800, feet: 1300, crest: 480 },
};

const white = [1, 1, 1], ink = [0.09, 0.06, 0.045];
function section(name) {
  if (/Brows and lashes/.test(name)) return 'brows';
  if (/edges$|^marks$|lashes|lining|eyelets|screws|tape|laces/.test(name)) return null;
  if (/Iris/.test(name)) return 'eyes';
  if (/^hair/.test(name)) return 'hair';
  if (/head and nape|^body \/ Skin/.test(name)) return 'head';
  if (/^Skin|glove|^arms/.test(name)) return 'hands';
  if (/^Bottom|^pants|^sock/.test(name)) return 'pants';
  if (/^Footwear|^skate/.test(name)) return 'feet';
  if (/^shell|^ear |^padding|^chin/.test(name)) return 'helmet';
  if (name === 'crest') return 'crest';
  return 'sleeves';
}

const blank = () => ({ pos: [], nor: [], col: [], idx: [], uv: [] });
export function poseOf(actor, hair) {
  const groups = new Map();
  actor.group.updateMatrixWorld(true);
  actor.group.traverse((m) => {
    // In Node the jersey print has no canvas. Keep its UVs and paint the club at match time.
    if (!m.isMesh || (!m.visible && m.name !== 'crest')) return;
    const key = section(m.name);
    if (!key) return;
    const tinted = /^(Top |Outer )/.test(m.name) ||
      / (Jersey|Helmet|Gloves|Pants|Socks)$/.test(m.material.name);
    const part = key === 'crest' ? 'crest' : / (Gloves|Pants)$/.test(m.material.name) ? 'gear' : tinted ? 'top' : 'rest';
    const label = part + ' ' + key;
    if (!groups.has(label)) groups.set(label, { ...blank(), part, key });
    const g = groups.get(label), base = g.pos.length / 3;
    const { position, normal, uv } = m.geometry.attributes, v = new GFX.Vector3();
    const { r, g: green, b } = key === 'hair' ? hair : m.material.color;
    let shade = [r, green, b];
    // The skin's printed albedo is unavailable offline. Keep the complexion and account for the missing tint.
    if (key === 'head' || /^Skin/.test(m.name)) shade = [r * 0.91, green * 0.73, b * 0.61];
    if (key === 'eyes') shade = ink;
    if (tinted || key === 'crest' || / Stripe$/.test(m.material.name)) shade = /calf|rib/.test(m.material.name) ? [0.48, 0.48, 0.48] : white;
    const transform = new GFX.Matrix3().getNormalMatrix(m.matrixWorld);
    for (let i = 0; i < position.count; i++) {
      v.set(normal.getX(i), normal.getY(i), normal.getZ(i)).applyMatrix3(transform).normalize();
      const { x, y, z } = v;
      g.nor.push(x, y, z);
      v.set(position.getX(i), position.getY(i), position.getZ(i)).applyMatrix4(m.matrixWorld);
      if (key === 'crest') {
        g.uv.push(uv.getX(i), uv.getY(i));
        v.x += x * 0.005; v.y += y * 0.005; v.z += z * 0.005;
      }
      g.pos.push(v.x, v.y, v.z);
      g.col.push(...shade);
    }
    const index = m.geometry.index?.array;
    for (let i = 0; i < (index?.length ?? position.count); i++) g.idx.push(base + (index ? index[i] : i));
  });
  for (const g of groups.values()) {
    g.pos = new Float32Array(g.pos);
    // The groom is translucent strips. Make a continuous surface around them before
    // reducing it, otherwise only disconnected strands survive in the back rows.
    if (g.key === 'hair') {
      const shell = simplify.remesh(new Uint32Array(g.idx), g.pos, 3, 24, ['Shell']);
      const geometry = new GFX.BufferGeometry();
      g.pos = shell;
      g.idx = simplify.generatePositionRemap(shell, 3);
      geometry.setAttribute('position', new GFX.BufferAttribute(shell, 3));
      geometry.setIndex(new GFX.BufferAttribute(g.idx, 1));
      geometry.computeVertexNormals();
      g.nor = geometry.getAttribute('normal').array;
      g.col = Array.from(shell, (_, i) => g.col[i % 3]);
      continue;
    }
    // Weld exact seam duplicates before collapsing edges along the surface.
    const weld = simplify.generatePositionRemap(g.pos, 3);
    g.idx = Uint32Array.from(g.idx, (i) => weld[i]);
  }
  return groups;
}

export function reduce(groups, detail) {
  const parts = {};
  for (const { key, part, pos, nor, col, idx, uv } of groups.values()) {
    const budget = detail === 'bench' && part === 'rest' && !['head', 'eyes', 'feet'].includes(key)
      ? 660 : budgets[detail][key];
    if (!budget) continue;
    const [triangles] = simplify.simplify(idx, pos, 3, Math.min(idx.length, budget * 3), 1, ['Prune', 'Permissive']);
    const out = parts[part] ??= blank(), used = new Map();
    for (const i of triangles) {
      if (!used.has(i)) {
        used.set(i, out.pos.length / 3);
        for (let k = 3 * i; k < 3 * i + 3; k++) {
          out.pos.push(Math.round(8000 * pos[k]));
          out.nor.push(Math.round(127 * nor[k]));
          out.col.push(Math.round(255 * Math.sqrt(Math.min(col[k], 1))));
        }
        if (uv.length) out.uv.push(uv[i * 2], uv[i * 2 + 1]);
      }
      out.idx.push(used.get(i));
    }
  }
  return parts;
}
