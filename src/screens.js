/** Every menu: each an element and what it does with a direction or a button, so keys, pads and a mouse all work it. */
import { h, list, cycle, esc } from './ui.js';
import { emblem } from 'madness-engine/people/athlete/art';
import { paintGem } from './crests.js';
import { CAST, TEAM_COLORS, UNIFORMS, isUnlocked } from './cast.js';
import { FINISHERS, finisherById } from './moves.js';
import { DIFFICULTIES, GRAPHICS, TIMES, buy, freshSave } from './save.js';

const kbd = (s) => `<kbd>${esc(s)}</kbd>`;
const minutes = (n) => `${n.toLocaleString('en-US')}`;
const purse = (save) => h('span', { class: 'purse shade', html: `${minutes(save.minutes)}<small>penalty minutes</small>` });
const meter = (v, a = 0.8, b = 1.2) => `<div class="meter"><i style="width:${Math.round(100 * Math.min(1, Math.max(0.06, (v - a) / (b - a))))}%"></i></div>`;
const logo = (small) => h('div', { class: `logo${small ? ' small' : ''}`, html: '<span>Hey, hey,</span><span>hockey fight!</span>' });
const head = (title, right) => h('div', { class: 'head' }, h('h1', { class: 'shade' }, title), right);
/** What a screen with a list in it does with a button: back, or whatever the list makes of it. */
const steer = (game, menu, onBack) => ({ nav: menu.nav, press(name) { if (name === 'back' && onBack) { game.sound.back(); onBack(); return true; } return menu.press(name); } });

export function titleScreen(game) {
  const el = h('div', { class: 'screen title-screen' }, logo(), h('div', { class: 'press shade' }, game.touch ? 'Tap to drop the gloves' : `Press ${game.label('start')}`));
  const go = () => { game.sound.wake(); game.sound.select(); game.mainMenu(); };
  el.addEventListener('click', go);
  return { el, bare: true, nav() {}, press(name) { if (name === 'start' || name === 'tap') { go(); return true; } return false; } };
}

export function mainMenu(game) {
  const { save } = game, menu = list([
    { label: 'Season', value: () => (save.titles ? `<b>${save.titles}</b> won` : 'Eight fights, one trophy'), pick: () => game.select('season') },
    { label: 'Exhibition', value: () => 'Pick your fight', pick: () => game.select('exhibition') },
    { label: 'Versus', value: () => (game.pads().length ? 'Two players' : game.touch ? 'With a controller each' : 'Two on one keyboard'), pick: () => game.select('versus') },
    { label: 'Bench Clearer', value: () => (save.best ? `Best: <b>${save.best}</b> down` : 'All of them, one at a time'), pick: () => game.select('bench') },
    { label: 'Locker Room', value: () => 'Finishers', pick: () => game.lockerRoom() },
    { label: 'Options', pick: () => game.options() },
    { label: 'How to Play', pick: () => game.howTo() },
  ], { sound: game.sound, start: game.lastMain, onFocus: (_, i) => { game.lastMain = i; } });
  const el = h('div', { class: 'screen main-menu' }, h('div', { class: 'head', style: 'margin-bottom:26px' }, logo(true), purse(save)), menu.el,
    h('div', { class: 'foot shade', style: 'margin-top:0', html: `<span class="keys">${kbd(game.label('start'))} choose ${kbd(game.label('back'))} back &nbsp; </span>Record ${save.record.wins}–${save.record.losses}` }));
  return { el, ...steer(game, menu, () => game.title()) };
}

function badge(club) {
  const { Crest } = UNIFORMS[club], main = TEAM_COLORS[club];
  const ink = ['Polars', 'Pond'].includes(club) ? '#101828' : '#ffffff';
  if (Crest !== 'Gem') return emblem(96, Crest, { fill: ink, edge: main });
  const gem = h('canvas', { width: 96, height: 96 });
  paintGem(gem, { Jersey: main, Crest: ink, Numbers: ink });
  return gem;
}

/** The roster, and whoever the cursor is on. `onPick(def)`. */
export function selectScreen(game, { title, startId, onPick, onBack, two = false, note = '', player = 'p1' }) {
  let index = Math.max(0, CAST.findIndex((c) => c.id === startId));
  const { save } = game, open = (c) => isUnlocked(c, save.titles);
  const faces = CAST.map((c, i) => {
    const el = h('div', { class: `face${two ? ' two' : ''}${open(c) ? '' : ' locked'}`, style: `--team:${TEAM_COLORS[c.from]}` }, h('img', { src: `./portraits/${c.id}.webp`, alt: '', draggable: 'false' }), h('b', {}, open(c) ? c.short : '???'), save.champions.includes(c.id) ? h('span', { class: 'cup', title: 'Has won a season' }, '★') : null);
    el.addEventListener('pointerenter', () => { if (index !== i) { index = i; draw(); } });
    el.addEventListener('click', () => { index = i; draw(); pick(); });
    return el;
  });
  const info = h('div', { class: 'card' }), grid = h('div', { class: 'roster' }, faces);
  function draw() {
    faces.forEach((f, i) => f.classList.toggle('focus', i === index));
    faces[index].scrollIntoView?.({ block: 'nearest' });
    const c = CAST[index];
    info.style.setProperty('--team', TEAM_COLORS[c.from]);
    if (!open(c)) { const n = c.unlock - save.titles; info.innerHTML = `<h2>???</h2><h3>Scratched</h3><p>${c.boss ? 'He is waiting at the end of the season. ' : ''}Win ${n === 1 ? 'a season' : `${n} seasons`}, with anyone, to have him in the lineup.</p>`; return; }
    info.innerHTML = `<h2>${esc(c.name)}</h2><h3>${esc(c.title)} · ${esc(c.from)} #${c.design.number}</h3><p>${esc(c.blurb)}</p><div class="stats"><span>Toughness</span>${meter(c.health * c.chin / 100, 0.75, 1.4)}<span>Speed</span>${meter(c.speed)}<span>Power</span>${meter(c.power)}<span>Wind</span>${meter(c.lungs, 0.75, 1.35)}<span>Weight</span>${meter(c.weight, 0.75, 1.4)}</div>`;
    info.prepend(badge(c.from));
  }
  function pick() { const c = CAST[index]; if (!open(c)) { game.sound.nope(); return; } game.sound.select(); onPick(c); }
  draw();
  const step = (by) => { index = (index + by + CAST.length) % CAST.length; game.sound.move(); draw(); };
  return {
    el: h('div', { class: 'screen selection' }, head(title, two ? null : purse(save)), h('div', { class: 'cols' }, grid, info), h('div', { class: 'foot shade', html: `${esc(note)} <span class="keys">${kbd(game.label('start', player))} pick ${kbd(game.label('back', player))} back</span>` })),
    dim: true,
    nav(dir) { const cols = getComputedStyle(grid).gridTemplateColumns.split(' ').length || 4; step({ left: -1, right: 1, up: -cols, down: cols }[dir]); },
    press(name) { if (name === 'start') { pick(); return true; } if (name === 'back') { game.sound.back(); onBack(); return true; } return false; },
  };
}

/** Where the minutes go. */
export function lockerRoom(game, onBack) {
  const { save } = game, info = h('div', { class: 'card' }), money = purse(save);
  const show = (f) => { const mine = save.finishers.includes(f.id); info.innerHTML = `<h2>${esc(f.name)}</h2><h3>${save.finisher === f.id ? 'Yours, and the one you use' : mine ? 'Yours' : `${minutes(f.cost)} minutes`}</h3><p>${esc(f.blurb)}</p><p>${save.finisher === f.id ? '' : mine ? `${kbd(game.label('start'))} to use it` : save.minutes >= f.cost ? `${kbd(game.label('start'))} to buy it` : `${minutes(f.cost - save.minutes)} more to serve.`}</p>`; };
  const menu = list(FINISHERS.map((f) => ({
    label: f.name, value: () => (save.finisher === f.id ? '<b>In use</b>' : save.finishers.includes(f.id) ? 'Yours' : minutes(f.cost)), off: () => !save.finishers.includes(f.id) && save.minutes < f.cost,
    pick() { if (!save.finishers.includes(f.id)) { if (!buy(save, f)) return; game.sound.buy(); } save.finisher = f.id; game.persist(); money.firstChild.textContent = minutes(save.minutes); show(f); },
  })), { sound: game.sound, start: FINISHERS.findIndex((f) => f.id === save.finisher), onFocus: (_, i) => show(FINISHERS[i]) });
  show(FINISHERS[menu.index]);
  return { el: h('div', { class: 'screen' }, head('Locker Room', money), h('p', { class: 'shade', style: 'margin:0 0 14px;max-width:60ch' }, 'How you end it, when the last period is won and he is out on his feet. Paid for in penalty minutes, served.'), h('div', { class: 'cols' }, menu.el, info), h('div', { class: 'foot shade', html: `<span class="keys">${kbd(game.label('back'))} back</span>` })), ...steer(game, menu, onBack) };
}

export function optionsScreen(game, onBack) {
  const s = game.save.settings, set = () => { game.persist(); game.applySettings(); };
  let erase = false;
  const turn = (label, key, options, name) => ({ label, value: () => `<b>${name(s[key])}</b>`, left: () => { s[key] = cycle(options, s[key], -1); set(); }, right: () => { s[key] = cycle(options, s[key], 1); set(); } });
  const flip = (label, key) => turn(label, key, [true, false], (v) => (v ? 'On' : 'Off'));
  const level = (label, key) => ({ label, value: () => `<b>${Math.round(s[key] * 100)}%</b>`, left: () => { s[key] = Math.max(0, Math.round(s[key] * 10 - 1) / 10); set(); }, right: () => { s[key] = Math.min(1, Math.round(s[key] * 10 + 1) / 10); set(); } });
  const menu = list([
    turn('Difficulty', 'difficulty', Object.keys(DIFFICULTIES), (v) => DIFFICULTIES[v].name),
    turn('Periods to win', 'rounds', [1, 2, 3], String), turn('Period length', 'time', TIMES, (v) => (v ? `${v} seconds` : 'No clock')),
    flip('Blood', 'blood'), flip('Referee', 'referee'), flip('Screen shake', 'shake'), level('Music', 'music'), level('Effects', 'sfx'),
    turn('Graphics', 'graphics', Object.keys(GRAPHICS), (v) => GRAPHICS[v].name),
    { label: () => (erase ? 'Sure? Everything goes' : 'Erase save'), value: () => (erase ? 'Again to erase' : ''), pick() { if (!erase) { erase = true; return; } erase = false; Object.assign(game.save, freshSave()); set(); } },
    { label: 'Back', pick: onBack },
  ], { sound: game.sound, onFocus: () => { erase = false; } });
  return { el: h('div', { class: 'screen' }, head('Options'), menu.el, h('div', { class: 'foot shade', html: `<span class="keys">${kbd('←')} ${kbd('→')} change ${kbd(game.label('back'))} back</span>` })), ...steer(game, menu, onBack) };
}

/** Everything he can do, with the buttons for it on what `player` is holding. */
export function movesTable(game, player = 'p1') {
  const k = (a) => kbd(game.label(a, player));
  return `<table class="moves">${[
    [k('light'), 'Jabs, left and right. The third in a row that lands is a hook.'],
    [k('heavy'), 'The haymaker. Skating fast, a body check: into the boards is worse for him.'],
    [k('kick'), 'Grab his sweater. Goes through a cover.'],
    [k('block'), 'Cover up, held. Put up just as a punch comes, slip it: he is wide open.'],
    [k('dodge'), 'Dodge. With room to skate, a burst of speed.'],
    [k('art'), 'The Frenzy, when your half of the crowd is on its feet.'],
    [k('taunt'), 'Work the crowd.'],
  ].map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join('')}</table>`;
}
const CLINCH = (k) => `<p>With hold of each other: ${k('light')} throws rights over the top, ${k('heavy')} an uppercut, ${k('kick')} takes him down, ${k('dodge')} shoves him off. Skate to haul him about. The boards are as hard for him in there as anywhere.</p>`;

export function howTo(game, onBack) {
  const k = (a) => kbd(game.label(a)), body = h('div', { class: 'card help', html: `
    <h2>The fight</h2><p>Skate with the arrows, WASD or the left stick. Near him you square up and circle; further off you are on the open ice, and it takes room to stop. Most periods won wins. You have wind as well as health: throw too much and your arms go.</p>${movesTable(game)}
    <h2>With hold of each other</h2>${CLINCH(k)}
    <h2>The end of it</h2><p>The knockout that settles it leaves him out on his feet. ${k('heavy')} ends it, your way: finishers are in the Locker Room, for penalty minutes. ${k('kick')} lets him go.</p>
    <h2>The camera</h2><table><tr><th></th><th>Keys</th><th>Controller</th></tr><tr><td>Turn and tilt</td><td>Q and E, or drag with the right button</td><td>Right stick</td></tr><tr><td>Zoom</td><td>+ and −, or the wheel</td><td>D-pad up and down</td></tr><tr><td>Put it back</td><td>C</td><td>Press the right stick</td></tr></table>` });
  const el = h('div', { class: 'screen' }, head('How to Play'), body, h('div', { class: 'foot shade', html: `<span class="keys">${kbd(game.label('back'))} back</span>` }));
  return { el, dim: true, nav(dir) { el.scrollBy({ top: dir === 'down' ? 120 : dir === 'up' ? -120 : 0 }); }, press(name) { if (name === 'back' || name === 'start') { game.sound.back(); onBack(); return true; } return false; } };
}

export function pauseScreen(game, { onResume, onRestart, onQuit }) {
  const menu = list([{ label: 'Back to it', pick: onResume }, ...(onRestart ? [{ label: 'Start over', pick: onRestart }] : []), { label: 'Hit the showers', pick: onQuit }], { sound: game.sound });
  const s = steer(game, menu, onResume);
  return { el: h('div', { class: 'screen' }, head('Time Out'), h('div', { class: 'cols' }, menu.el, h('div', { class: 'card', style: 'width:min(560px,100%)', html: movesTable(game) }))), dim: true, nav: s.nav, press: (name) => s.press(name === 'pause' ? 'back' : name) };
}

/** The scorer's report: `lines` of [what, minutes]. */
export function resultsScreen(game, { title, tone = '', lines = [], total = 0, news = [], options, caption = 'Scorer’s report' }) {
  const menu = list(options, { sound: game.sound });
  const sheet = lines.length ? h('table', { class: 'sheet', html: `<caption>${esc(caption)}</caption>${lines.map(([a, b]) => `<tr><td>${esc(a)}</td><td>${b === null ? '' : `${b} min`}</td></tr>`).join('')}<tr><td>Penalty minutes</td><td>${total} min</td></tr>` }) : null;
  return { el: h('div', { class: 'screen results' }, h('div', { class: 'big shade', style: tone ? `color:var(--${tone})` : '' }, title), sheet, news.map((n) => h('div', { class: 'news shade' }, n)), menu.el), ...steer(game, menu, null) };
}
/** What the minutes would now buy, if anything. */
export const affordable = (save) => { const f = FINISHERS.filter((x) => !save.finishers.includes(x.id) && x.cost <= save.minutes).at(-1); return f ? `You can afford ${f.name}.` : null; };
export { finisherById };
