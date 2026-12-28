/** A file of numbers: a line of JSON saying what is where, then the numbers. bake.js and tools/bake-montage.mjs write them; press.js reads them. */
export function createLump() {
  const chunks = []; let size = 0;
  return {
    put(array) { while (size % 4) { chunks.push(new Uint8Array(1)); size++; } const at = size, by = new Uint8Array(array.buffer, array.byteOffset, array.byteLength); chunks.push(by.slice()); size += by.length; return { at, n: array.length }; },
    close(head) {
      const json = new TextEncoder().encode(JSON.stringify(head)), lead = 4 + json.length + ((4 - (json.length % 4)) % 4), all = new Uint8Array(lead + size).fill(32, 0, lead);
      new DataView(all.buffer).setUint32(0, lead - 4, true); all.set(json, 4);
      let o = lead; for (const c of chunks) { all.set(c, o); o += c.length; }
      return all;
    },
  };
}
/** What is in one: one long base64 string (as plain bytes it would not be served everywhere an artifact is), deflated. */
export async function unpack(b64) {
  const s = atob(b64), bytes = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) bytes[i] = s.charCodeAt(i);
  const buffer = await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer();
  const n = new DataView(buffer).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, n))), base = 4 + n;
  return { ...head, view: (Type, { at, n: count }) => new Type(buffer, base + at, count) };
}

/** The bones, kept as the change from each frame to the next, a channel at a time, low bytes and then high: it packs to a fraction. */
export function toPlanes(anim, frames) {
  const wide = anim.length / frames, planes = new Uint8Array(anim.length * 2);
  for (let c = 0, o = 0; c < wide; c++) for (let f = 0, was = 0; f < frames; f++, o++) { const v = anim[f * wide + c], d = (v - was) & 0xffff; was = v; planes[o] = d & 255; planes[o + anim.length] = d >> 8; }
  return planes;
}
export function fromPlanes(planes, frames) {
  const size = planes.length / 2, wide = size / frames, anim = new Int16Array(size);
  for (let c = 0, o = 0; c < wide; c++) for (let f = 0, v = 0; f < frames; f++, o++) { v = (v + planes[o] + planes[o + size] * 256) & 0xffff; anim[f * wide + c] = v; }
  return anim;
}
