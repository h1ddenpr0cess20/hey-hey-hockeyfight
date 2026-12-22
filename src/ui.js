/**
 * The menus' parts: a screen is an element and what it does with the directions and the buttons
 * (`nav(dir)`, `press(name)`), so it plays the same with the keys, a controller or the mouse.
 * `list` is a column of items, each picked, or changed left and right; `grid` is the fighters.
 */
export const h = (tag, attrs = {}, ...children) => {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'html') el.innerHTML = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'style') el.style.cssText = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat()) if (c !== null && c !== undefined && c !== false) el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  return el;
};

export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/**
 * A column of items: `{ label, value?() (HTML), pick?(), left?(), right?(), off?(), focus?() }`.
 * `sound` gets `move`, `select`, `nope`. Returns `{ el, nav, press, refresh, index }`.
 */
export function list(items, { sound, start = 0, onFocus = null, className = 'list' } = {}) {
  const el = h('div', { class: className, role: 'menu' });
  let index = Math.max(0, Math.min(items.length - 1, start));
  const rows = items.map((it, i) => {
    const row = h('div', { class: 'item', role: 'menuitem', tabindex: -1 },
      h('span', { class: 'label' }), h('span', { class: 'value' }));
    row.addEventListener('pointerenter', () => { if (index !== i) { index = i; draw(); onFocus?.(items[i], i); } });
    row.addEventListener('click', (e) => {
      index = i; draw();
      // A click on the right half of a row with values steps it on; on the left, back.
      if ((it.left || it.right) && !it.pick) {
        const r = row.getBoundingClientRect();
        (e.clientX > r.left + r.width / 2 ? it.right : it.left)?.();
        sound?.move(); draw();
      } else pick();
    });
    el.append(row);
    return row;
  });
  function draw() {
    items.forEach((it, i) => {
      const row = rows[i];
      row.querySelector('.label').innerHTML = typeof it.label === 'function' ? it.label() : it.label;
      const v = it.value?.() ?? '';
      row.querySelector('.value').innerHTML = (it.left || it.right) && v ? `‹ ${v} ›` : v;
      row.classList.toggle('focus', i === index);
      row.classList.toggle('off', Boolean(it.off?.()));
    });
    rows[index]?.scrollIntoView?.({ block: 'nearest' });
  }
  function pick() {
    const it = items[index];
    if (!it) return;
    if (it.off?.() || !it.pick) { if (it.right) { it.right(); sound?.move(); draw(); return; } sound?.nope(); return; }
    sound?.select();
    it.pick();
    draw();
  }
  draw();
  return {
    el,
    get index() { return index; },
    set index(i) { index = Math.max(0, Math.min(items.length - 1, i)); draw(); },
    refresh: draw,
    nav(dir) {
      const it = items[index];
      if (dir === 'up' || dir === 'down') {
        index = (index + (dir === 'down' ? 1 : -1) + items.length) % items.length;
        sound?.move();
        draw();
        onFocus?.(items[index], index);
      } else if (dir === 'left' && it?.left) { it.left(); sound?.move(); draw(); }
      else if (dir === 'right' && it?.right) { it.right(); sound?.move(); draw(); }
    },
    press(name) {
      if (name === 'start') { pick(); return true; }
      return false;
    },
  };
}

/** Steps `value` through `options` by `by`, round and round. */
export const cycle = (options, value, by) => options[(options.indexOf(value) + by + options.length) % options.length];
