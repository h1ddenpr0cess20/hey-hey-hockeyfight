/**
 * Bakes the montage's fight (montage/bake.js) to montage/data: the bodies, their bones forty times a second, and their pictures.
 *
 *     node tools/bake-montage.mjs
 *
 * PLAYWRIGHT is where the package is, if not here.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createServer } from 'vite';

const { chromium } = createRequire(process.env.PLAYWRIGHT ?? import.meta.url)('playwright');
const root = new URL('..', import.meta.url).pathname, out = `${root}montage/data/`;
mkdirSync(out, { recursive: true });
/** The engine's skinning, made to remember what each posed mesh was posed from. */
const rests = { name: 'rests', enforce: 'pre', transform: (code, id) => (/models\/rig\.js/.test(id) ? code.replace(/(export function skin(?:Dual)?\(rest, \w+, position, normal[^{]*\{)/g, '$1 globalThis.RESTS?.set(position, rest);') : null) };
const server = await createServer({ root, configFile: false, logLevel: 'warn', server: { port: 5198 }, optimizeDeps: { exclude: ['madness-engine'], include: ['meshoptimizer'] }, plugins: [rests] });
await server.listen();
const browser = await chromium.launch(), page = await browser.newPage();
page.on('pageerror', (e) => { console.error(e.stack); process.exitCode = 1; });
page.on('console', (m) => { if (!/vite/.test(m.text())) console.log(m.text()); });
try {
  await page.goto('http://localhost:5198/montage/bake.html');
  await page.waitForFunction(() => globalThis.ready, null, { timeout: 120000 });
  page.setDefaultTimeout(0);
  const { files, log, reach, squash } = await page.evaluate(() => globalThis.bake());
  for (const [name, b64] of Object.entries(files)) { const b = name.endsWith('.json') ? Buffer.from(JSON.stringify(b64)) : Buffer.from(b64, 'base64'); writeFileSync(out + name, b); console.log(`${name} ${(b.length / 1e6).toFixed(2)} MB`); }
  console.log([...log, `most any bone is squashed: ${squash.toFixed(3)}`, 'fist to jaw as each lands:', ...reach].join('\n'));
} finally { await browser.close(); await server.close(); }
