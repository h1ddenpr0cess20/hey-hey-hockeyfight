/**
 * The faces on the select screen: each fighter built, stood at center ice and shot, 384 across, to public/portraits.
 *
 *     npm run dev   (in another terminal)
 *     node tools/portraits.mjs [id ...]
 *
 * PORT sets the server port. PLAYWRIGHT, CHROMIUM and ANGLE override the package, browser and graphics backend.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { CAST } from '../src/cast.js';

const { chromium } = createRequire(process.env.PLAYWRIGHT ?? import.meta.url)('playwright');
const ids = process.argv.slice(2), out = new URL('../public/portraits/', import.meta.url).pathname;
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ['--use-gl=angle', '--use-angle=' + (process.env.ANGLE ?? 'swiftshader'), '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 384, height: 384 } });
page.on('console', (m) => { if (m.type() === 'error') console.error(m.text()); });
page.on('pageerror', (e) => console.error(e.message));
await page.goto(`http://localhost:${process.env.PORT ?? 5173}/?renderer=webgl&lowres`);
await page.waitForFunction(() => globalThis.hockeyfight, null, { timeout: 60000 });
await page.evaluate(() => { hockeyfight.held = true; hockeyfight.front.hide(); document.querySelector('#loading')?.remove(); document.querySelector('#menu').style.display = 'none'; });
for (const c of CAST.filter((c) => !ids.length || ids.includes(c.id))) {
  const webp = await page.evaluate(async (id) => {
    const H = hockeyfight, e = await H.roster.get(H.castById(id));
    for (const o of H.shown ?? []) H.roster.release(o);
    H.shown = [e];
    H.roster.show(e);
    const before = e.skater.stood;
    e.skater.pose({ clip: 'idle', time: 0.4 }, [0, 0, 0.05], {});
    const start = performance.now();
    while (e.skater.stood === before) {
      if (performance.now() - start > 60000) throw new Error('No portrait pose for ' + id);
      await new Promise((r) => setTimeout(r, 16));
    }
    const v = H.stage.camera.position.clone().set(0, 0, 0);
    e.skater.point('head', [0, 0.02, 0.03], v);
    H.barn.excite(0.5);
    H.cam.shot(v.x, v.y - 0.06, v.z, -0.12, 0.0, 0.85, 1, true);
    H.stage.look(); H.rink.watch(H.stage.camera.position); H.barn.update(0.5, H.stage.camera.position);
    H.stage.render();
    // Read the frame before WebGL releases the drawing buffer.
    return H.stage.renderer.domElement.toDataURL('image/webp', 0.88).split(',')[1];
  }, c.id);
  writeFileSync(`${out}${c.id}.webp`, Buffer.from(webp, 'base64'));
  console.log(c.id);
}
await browser.close();
