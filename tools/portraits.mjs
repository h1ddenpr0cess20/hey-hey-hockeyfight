/**
 * The faces on the select screen: each fighter built, stood at center ice and shot, 384 across, to public/portraits.
 *
 *     npm run dev   (in another terminal)
 *     node tools/portraits.mjs [id ...]
 *
 * PORT is where the game is; PLAYWRIGHT, where the package is, if not here.
 */
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { CAST } from '../src/cast.js';

const { chromium } = createRequire(process.env.PLAYWRIGHT ?? import.meta.url)('playwright');
const ids = process.argv.slice(2), out = new URL('../public/portraits/', import.meta.url).pathname;
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 384, height: 384 } });
page.on('pageerror', (e) => console.error(e.message));
await page.goto(`http://localhost:${process.env.PORT ?? 5173}/?renderer=webgl&lowres`);
await page.waitForFunction(() => globalThis.hockeyfight, null, { timeout: 60000 });
await page.evaluate(() => { hockeyfight.held = true; hockeyfight.front.hide(); document.querySelector('#loading')?.remove(); document.querySelector('#menu').style.display = 'none'; });
for (const c of CAST.filter((c) => !ids.length || ids.includes(c.id))) {
  await page.evaluate(async (id) => {
    const H = hockeyfight, e = await H.roster.get(H.castById(id));
    for (const o of H.shown ?? []) H.roster.release(o);
    H.shown = [e];
    H.roster.show(e);
    e.skater.pose({ clip: 'idle', time: 0.4 }, [0, 0, 0.05], {});
    await new Promise((r) => setTimeout(r, 900));
    const v = H.stage.camera.position.clone().set(0, 0, 0);
    e.skater.point('head', [0, 0.02, 0.03], v);
    H.barn.excite(0.5);
    H.cam.shot(v.x, v.y - 0.06, v.z, -0.12, 0.0, 0.85, 1, true);
    H.stage.look(); H.rink.watch(H.stage.camera.position); H.barn.update(0.5, H.stage.camera.position);
    H.stage.render();
  }, c.id);
  const png = await page.screenshot({ type: 'png' });
  const webp = await page.evaluate(async (b) => { const i = new Image(); i.src = `data:image/png;base64,${b}`; await i.decode(); const k = document.createElement('canvas'); k.width = k.height = 384; k.getContext('2d').drawImage(i, 0, 0); return k.toDataURL('image/webp', 0.86).split(',')[1]; }, png.toString('base64'));
  (await import('node:fs')).writeFileSync(`${out}${c.id}.webp`, Buffer.from(webp, 'base64'));
  console.log(c.id);
}
await browser.close();
