/**
 * The fight's screen, as a broadcast has it: names, sweaters, health (the white is what has just been lost), wind, periods
 * won, the clock, each man's half of the crowd, the big words, and the small ones that come off a punch.
 */
import { TEAM_COLORS } from './cast.js';
import { esc } from './ui.js';

const $ = (sel, root) => root.querySelector(sel);
const inkOn = (hex) => { const n = parseInt(hex.slice(1), 16); return ((n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) > 150 ? '#101828' : '#ffffff'; };
export const PERIODS = Object.freeze(['1st', '2nd', '3rd', 'Overtime', '2nd overtime', '3rd overtime', '4th overtime', '5th overtime']);

export function createHud(root = document.getElementById('hud')) {
  const sides = ['.side.p1', '.side.p2'].map((s) => { const el = $(s, root); return { el, number: $('.who b', el), name: $('.who span', el), title: $('small', el), life: $('.life', el), now: $('.now', el), lag: $('.lag', el), wind: $('.wind', el), windFill: $('.wind i', el), pips: $('.pips', el), lagging: 1, won: -1 }; });
  const crowds = ['.crowd.p1', '.crowd.p2'].map((s) => { const el = $(s, root); return { el, fill: $('.bar i', el), label: $('span', el) }; });
  const clock = $('#clock', root), period = $('#period', root), banner = $('#banner', root), prompt = $('#prompt', root), tale = $('#tale', root);
  let left = 0, asked = null;
  const team = (el, def) => { const c = TEAM_COLORS[def.from]; el.style.setProperty('--team', c); el.style.setProperty('--teamink', inkOn(c)); };
  const hud = {
    show(on) { root.classList.toggle('on', on); },
    /** Out of the way, for a shot. */
    film(on) { root.classList.toggle('film', on); },
    setup(defs, need, labels = []) {
      defs.forEach((d, i) => { const s = sides[i]; team(s.el, d); s.number.textContent = d.design.number; s.name.textContent = d.short; s.title.textContent = labels[i] ?? d.title; s.lagging = 1; s.won = -1; s.pips.innerHTML = '<i></i>'.repeat(need); });
      tale.innerHTML = '';
      defs.forEach((d, i) => { const el = document.createElement('div'); team(el, d); el.innerHTML = `<h2>${esc(d.name)}</h2><p>${esc(d.title)} · ${esc(d.from)} #${d.design.number}</p>`; if (i) tale.insertAdjacentHTML('beforeend', '<b class="shade">vs</b>'); tale.append(el); });
      hud.banner(null); hud.prompt(null); hud.tale(false);
    },
    tale(on) { tale.classList.toggle('show', on); },
    update(m, dt, ready = []) {
      m.fighters.forEach((f, i) => {
        const s = sides[i], v = f.health / f.maxHealth;
        if (v > s.lagging) s.lagging = v; else if (f.lastHurt > 0.5) s.lagging = Math.max(v, s.lagging - dt * 0.7);
        s.now.style.width = `${(v * 100).toFixed(1)}%`; s.lag.style.width = `${(s.lagging * 100).toFixed(1)}%`;
        s.life.classList.toggle('low', v < 0.25 && v > 0);
        s.windFill.style.width = `${f.wind.toFixed(0)}%`; s.wind.classList.toggle('gone', f.wind < 14);
        if (s.won !== m.wins[i]) { s.won = m.wins[i]; [...s.pips.children].forEach((p, k) => p.classList.toggle('won', k < m.wins[i])); }
        const c = crowds[i], full = f.heat >= 100;
        c.fill.style.width = `${f.heat.toFixed(0)}%`;
        if (c.el.classList.toggle('full', full) !== c.was || c.key !== ready[i]) { c.was = full; c.key = ready[i]; c.label.innerHTML = full && ready[i] ? `The Frenzy <kbd>${esc(ready[i])}</kbd>` : full ? 'The Frenzy' : 'Crowd'; }
      });
      const t = Math.ceil(m.clock), text = m.clock > 0 || m.timed ? `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}` : '–:––';
      if (clock.textContent !== text) clock.textContent = text;
      clock.classList.toggle('low', m.timed && m.clock <= 10);
      period.textContent = hud.stage ?? PERIODS[m.round - 1] ?? 'Overtime';
      if (left > 0) { left -= dt; if (left <= 0) banner.classList.remove('show'); }
    },
    /** The big words, for `time` seconds; null takes them down. */
    banner(text, { sub = '', tone = '', time = 1.4 } = {}) {
      if (!text) { banner.classList.remove('show'); left = 0; return; }
      banner.className = `shade ${tone}`;
      banner.innerHTML = `${text}${sub ? `<small>${sub}</small>` : ''}`;
      void banner.offsetWidth;
      banner.classList.add('show');
      left = time;
    },
    prompt(html) { if (html === asked) return; asked = html; if (html) prompt.innerHTML = html; prompt.classList.toggle('show', Boolean(html)); },
    pop(text, x, y, color = '#fff') {
      const el = document.createElement('div');
      el.className = 'pop shade'; el.textContent = text;
      el.style.cssText = `left:${x}px;top:${y}px;color:${color}`;
      root.append(el);
      setTimeout(() => el.remove(), 1000);
    },
  };
  return hud;
}
