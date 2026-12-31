// Temporary: shoots one select-screen portrait in the page, as tools/portraits.mjs does, for a browser that can only look.
const id = new URLSearchParams(location.search).get('capture');
if (id) (async () => {
  const note = (t) => { document.title = t; };
  try {
    while (!globalThis.hockeyfight?.roster) await new Promise((r) => setTimeout(r, 100));
    const H = globalThis.hockeyfight, host = document.getElementById('game');
    Object.assign(host.style, { position: 'fixed', left: '0', top: '0', width: '384px', height: '384px', right: 'auto', bottom: 'auto' });
    window.dispatchEvent(new Event('resize'));
    await new Promise((r) => setTimeout(r, 1500));
    H.held = true; H.front.hide(); document.querySelector('#loading')?.remove(); document.querySelector('#menu').style.display = 'none';
    const e = await H.roster.get(H.castById(id));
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
    const canvas = H.stage.renderer.domElement, url = canvas.toDataURL('image/png');
    const img = new Image(); img.src = url; await img.decode();
    const shot = document.createElement('div');
    Object.assign(shot.style, { position: 'fixed', inset: '0', background: '#ff00ff', zIndex: 2147483647 });
    Object.assign(img.style, { position: 'absolute', left: '0', top: '0', width: canvas.width + 'px', height: canvas.height + 'px' });
    const label = document.createElement('p');
    label.textContent = 'PORTRAIT READY ' + id + ' ' + canvas.width + 'x' + canvas.height;
    Object.assign(label.style, { position: 'absolute', left: '0', top: '420px', color: '#000', font: '16px sans-serif' });
    shot.append(img, label); document.body.append(shot); note('ready');
  } catch (err) { const p = document.createElement('p'); p.textContent = 'PORTRAIT FAILED ' + err.message; document.body.prepend(p); }
})();
