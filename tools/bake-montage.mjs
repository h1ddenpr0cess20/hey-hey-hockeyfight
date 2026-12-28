/**
 * Bakes the montage's fight (montage/bake.js) to montage/data: fight.json is the bones of two men forty times a second, and <a fighter>.json
 * each of the bodies that may wear them. Several pages at it at once.
 *
 *     node tools/bake-montage.mjs [tape | bodies | a fighter's id ...]
 *
 * PLAYWRIGHT is where the package is, if not here.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { deflateSync } from 'node:zlib';
import { createServer } from 'vite';
import { FIGHTERS } from '../montage/cast.js';
import { BEAT, RATE, TAPE, TAPE_BEATS } from '../montage/fight.js';
import { createLump, toPlanes } from '../montage/lump.js';

const { chromium } = createRequire(process.env.PLAYWRIGHT ?? import.meta.url)('playwright');
const root = new URL('..', import.meta.url).pathname, out = `${root}montage/data/`;
mkdirSync(out, { recursive: true });
/** The engine's skinning, made to remember what each posed mesh was posed from. */
const rests = { name: 'rests', enforce: 'pre', transform: (code, id) => (/models\/rig\.js/.test(id) ? code.replace(/(export function skin(?:Dual)?\(rest, \w+, position, normal[^{]*\{)/g, '$1 globalThis.RESTS?.set(position, rest);') : null) };
const server = await createServer({ root, configFile: false, logLevel: 'warn', server: { port: 5198 }, optimizeDeps: { exclude: ['madness-engine'], include: ['meshoptimizer'] }, plugins: [rests] });
await server.listen();
const browser = await chromium.launch(), frames = Math.round(TAPE_BEATS * BEAT * RATE), asked = process.argv.slice(2), wants = (kind) => !asked.length || asked.includes(kind);
const save = (name, bytes) => { writeFileSync(out + name, bytes); console.log(`${name} ${(bytes.length / 1e6).toFixed(2)} MB`); }, saveLump = (name, bytes) => save(name, JSON.stringify(deflateSync(bytes, { level: 9 }).toString('base64')));
async function open() {
  const page = await (await browser.newContext()).newPage();
  page.on('pageerror', (e) => { console.error(e.stack); process.exitCode = 1; }); page.on('console', (m) => { if (!/vite/.test(m.text())) console.log(m.text()); });
  await page.goto('http://localhost:5198/montage/bake.html'); await page.waitForFunction(() => globalThis.ready, null, { timeout: 120000 }); page.setDefaultTimeout(0);
  return page;
}
async function bodies(ids) {
  if (!ids.length) return;
  const page = await open();
  for (const id of ids) { const { b64, log } = await page.evaluate((who) => globalThis.body(who), id); saveLump(`${id}.json`, Buffer.from(b64, 'base64')); console.log(log); }
  if (ids.includes(FIGHTERS[0].id)) save('skin.webp', Buffer.from(await page.evaluate(() => globalThis.skin()), 'base64'));
}
async function tape() {
  // (In runs of whole pieces, a page to each.)
  const starts = [0, 1, 2].map((i) => TAPE.findLast((p) => p.from <= (i * TAPE_BEATS) / 3).from * BEAT * RATE), runs = await Promise.all(starts.map(async (from, i) => (await open()).evaluate(([a, b]) => globalThis.tape(a, b), [from, starts[i + 1] ?? frames])));
  const parts = runs.map((r) => { const b = Buffer.from(r.anim, 'base64'); return new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); }), anim = new Int16Array(parts.reduce((n, p) => n + p.length, 0));
  parts.reduce((o, p) => { anim.set(p, o); return o + p.length; }, 0);
  const lump = createLump(), planes = lump.put(toPlanes(anim, frames)), { bones, pivots, scales } = runs[0];
  saveLump('fight.json', lump.close({ frames, bones, pivots, scales, anim: planes }));
  console.log([`most any bone is squashed: ${Math.max(...runs.map((r) => r.squash)).toFixed(3)}`, 'fist to jaw as each lands:', ...runs.flatMap((r) => r.reach)].join('\n'));
}
try {
  const ids = FIGHTERS.map((f) => f.id).filter((id) => wants('bodies') || asked.includes(id)), jobs = [bodies(ids.filter((_, i) => i % 2 === 0)), bodies(ids.filter((_, i) => i % 2))];
  if (wants('tape')) jobs.push(tape());
  await Promise.all(jobs);
} finally { await browser.close(); await server.close(); }
