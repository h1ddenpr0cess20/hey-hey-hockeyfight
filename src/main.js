/**
 * Hey, Hey, Hockey Fight! — the barn, the screens, and the fight.
 *
 *     npm install && npm run dev
 *
 * `?renderer=webgl` forces WebGL 2; `?lowres` draws one pixel to a CSS pixel.
 */
import '@fontsource/anton/latin-400.css';
import '@fontsource/barlow-condensed/latin-500.css';
import '@fontsource/barlow-condensed/latin-600.css';

import * as GFX from 'madness-engine/gfx';
import { createStage } from 'madness-engine/stage';

import { createBarn } from './barn.js';
import { createPace } from './pace.js';
import { createBody } from './body.js';
import { FIGHT_VIEW, createCamera } from './camera.js';
import { CAST, TEAM_COLORS, castById, isUnlocked } from './cast.js';
import { connectedPads, createKeysPlayer, createPadPlayer, createPlayerOne, livePads } from './controls.js';
import { createBrain } from './ai.js';
import { NONE, createFighter } from './fighter.js';
import { createFx } from './fx.js';
import { PERIODS, createHud } from './hud.js';
import { dress, setPicture } from './light.js';
import { createMatch } from './match.js';
import { FINISHERS, finisherById } from './moves.js';
import { createReferee } from './referee.js';
import { createRink } from './rink.js';
import { createRoster } from './roster.js';
import { DIFFICULTIES, GRAPHICS, PAY, loadSave, writeSave } from './save.js';
import { createSound } from './sound.js';
import { esc } from './ui.js';
import { link, pairOf, unlink } from './skater.js';
import * as S from './screens.js';

const params = new URLSearchParams(location.search), el = (id) => document.getElementById(id);
const host = el('game'), loading = el('loading'), menuRoot = el('menu'), lacing = el('lacing');
const touch = matchMedia?.('(pointer: coarse)').matches ?? false;
const save = loadSave(), graphics = () => GRAPHICS[save.settings.graphics];

// (The boards and the ice are painted with them.)
await Promise.all(['40px Anton', '500 40px "Barlow Condensed"', '600 40px "Barlow Condensed"'].map((f) => document.fonts.load(f))).catch(() => {});

let stage;
try {
  stage = await createStage(host, { view: FIGHT_VIEW.createView(), label: 'hockeyfight', pixelRatio: params.has('lowres') ? 1 : graphics().pixelRatio, ...dress.stage });
} catch (err) {
  loading.classList.add('error');
  loading.querySelector('p').textContent = `This browser can’t draw the game. It needs WebGPU or WebGL 2. (${err.message})`;
  throw err;
}
dress(GFX, stage);
const cam = createCamera(stage), sound = createSound(save.settings), hud = createHud();
const rink = createRink(GFX, stage.scene), fx = createFx(GFX, stage.scene, { mirror: rink.mirror });
// (The skaters hang upside down under the ice by themselves.)
const roster = createRoster(GFX, stage.scene);
const barn = await createBarn(GFX, stage.scene, { full: graphics().crowd });
const v3 = new GFX.Vector3();

for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, () => sound.wake());
addEventListener('keydown', (e) => { if (e.code === 'Tab') e.preventDefault(); });

// ———————————————————————————————————————————————— who is playing

function toScreen(x, y, z) { v3.set(x, y, z).project(stage.camera); return { x: (v3.x * 0.5 + 0.5) * host.clientWidth, y: (0.5 - v3.y * 0.5) * host.clientHeight, behind: v3.z > 1 }; }
const p1 = createPlayerOne(host, { anchor: () => (touch && fight && fight.sides[0].control === 'p1' ? toScreen(fight.fighters[0].x, 1, fight.fighters[0].z) : null) });
/** Versus: every keyboard and pad steers the picking, and the one that picks a man is that player's. Both on one keyboard get half each. */
let vs = null;
function versusStart() { versusEnd(); vs = { devices: new Map([['keys', createKeysPlayer('whole')]]), one: null, two: null, oneFrom: null, from: null, split: false }; }
function versusUnpick() { if (!vs) return; if (vs.split) { vs.one.dispose(); vs.two.dispose(); } vs.one = vs.two = null; vs.split = false; }
function versusEnd() { if (!vs) return; versusUnpick(); for (const d of vs.devices.values()) d.dispose?.(); vs = null; }
function versusPoll(dt, yaw) {
  if (!vs) return;
  const pads = connectedPads();
  for (const i of pads) if (!vs.devices.has(i)) vs.devices.set(i, createPadPlayer(i));
  for (const [k, d] of vs.devices) if (k !== 'keys' && !pads.includes(k) && d !== vs.one && d !== vs.two) vs.devices.delete(k);
  for (const d of new Set([...vs.devices.values(), vs.one, vs.two])) d?.poll(dt, yaw);
}
/** What picked player two is theirs; if one of them picked for both, player two gets whatever else there is. */
function versusClaim() {
  const live = livePads(), one = vs.oneFrom, pads = [...vs.devices.values()].filter((d) => live.includes(d.index));
  let two = vs.from ?? vs.devices.get('keys');
  if (two === one) two = pads.find((d) => d !== one) ?? (one.keys ? null : vs.devices.get('keys'));
  if (two) Object.assign(vs, { one, two, split: false }); else Object.assign(vs, { one: createKeysPlayer('left'), two: createKeysPlayer('right'), split: true });
}
for (const b of document.querySelectorAll('#touch [data-press]')) b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); sound.wake(); p1.press(b.dataset.press); });
document.querySelector('#back').addEventListener('click', () => p1.press('back'));
for (const b of document.querySelectorAll('#touch [data-hold]')) {
  const on = (held) => (e) => { e.preventDefault(); e.stopPropagation(); p1.hold(b.dataset.hold, held); b.classList.toggle('held', held); };
  b.addEventListener('pointerdown', on(true));
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(ev, on(false));
}

// ———————————————————————————————————————————————— screens

let screen = null;
function open(s) {
  screen = s;
  menuRoot.innerHTML = '';
  if (s) menuRoot.append(s.el);
  menuRoot.className = s ? `on${s.dim ? ' dim' : ''}${s.bare ? ' bare' : ''}` : '';
}
const game = {
  save, sound, touch, lastMain: 0, open, pads: livePads,
  persist: () => writeSave(save),
  label(action, player = 'p1') { if (vs?.two) return (player === 'p2' ? vs.two : vs.one).label(action); return (touch && !livePads().length && document.querySelector(`#touch [data-press="${action}"], #touch [data-hold="${action}"]`)?.textContent) || p1.label(action); },
  applySettings() {
    const s = save.settings, g = graphics();
    setPicture(stage.renderer, s.graphics);
    sound.setVolume('music', s.music); sound.setVolume('sfx', s.sfx); sound.announcer.setVolume(s.announcer);
    fx.blood(s.blood); rink.reflect(g.mirror);
    const ratio = params.has('lowres') ? 1 : Math.min(globalThis.devicePixelRatio || 1, g.pixelRatio);
    if (stage.renderer.getPixelRatio() !== ratio) stage.renderer.setPixelRatio(ratio);
  },
  title() { home(); open(S.titleScreen(game)); },
  mainMenu() { home(); open(S.mainMenu(game)); },
  options() { open(S.optionsScreen(game, () => game.mainMenu())); },
  howTo() { open(S.howTo(game, () => game.mainMenu())); },
  lockerRoom(back = () => game.mainMenu()) { open(S.lockerRoom(game, back)); },
  select,
};
function home() { versusEnd(); leaveFight(); run = null; sound.music('menu'); sound.heat(0); barn.ribbon('HEY, HEY, HOCKEY FIGHT!'); front.show(castById(save.fighter)); }

/** Whoever you play stands at center ice behind the menus. */
const front = (() => {
  let entry = null, want = null, clock = 0, cut = true;
  const api = {
    async show(def) {
      if (want === def) return;
      api.hide();
      want = def;
      const e = await roster.get(def).catch(() => null);
      if (!e) return;
      if (want !== def) { roster.release(e); return; }
      entry = e; cut = true; clock = 0; roster.show(e);
    },
    hide() { want = null; if (entry) roster.release(entry); entry = null; },
    update(dt) {
      clock += dt;
      if (entry) { const t = clock % 11, up = t > 8.4; entry.skater.pose(up ? { clip: 'win', time: t - 8.4 } : { clip: 'ready', time: clock }, [0, 0, 0.35], { cut }); cut = false; }
      const title = screen?.bare, yaw = title ? 0.5 + clock * 0.07 : 0.16 + 0.14 * Math.sin(clock * 0.17), aside = title ? 0 : 1.15;
      cam.yaw = 0;
      cam.shot(-Math.cos(yaw) * aside, title ? 1.45 : 1.12, Math.sin(yaw) * aside, yaw, title ? 0.1 : 0.07, title ? 6.4 : 4.3, dt, clock <= dt);
    },
  };
  return api;
})();

/** Who fights whom: as many picks as the mode takes, and then the fight. */
function select(mode) {
  p1.usePad(null);
  if (mode === 'versus') versusStart(); else versusEnd();
  const two = mode === 'versus', show = (s) => { s.vs = two; open(s); }, titles = { season: 'Season', exhibition: 'You', versus: 'Player One', bench: 'Bench Clearer' };
  const you = () => {
    versusUnpick();
    show(S.selectScreen(game, { title: titles[mode], startId: save.fighter, onBack: () => game.mainMenu(), note: two ? 'Player one, on the keyboard or a controller:' : '', onPick(def) {
      if (vs) vs.oneFrom = vs.from ?? vs.devices.get('keys');
      save.fighter = def.id; game.persist();
      if (mode === 'season') startSeason(def); else if (mode === 'bench') startBench(def); else foe(def);
    } }));
  };
  const foe = (def) => show(S.selectScreen(game, { title: two ? 'Player Two' : 'Him', startId: game.lastFoe ?? CAST[1].id, two, player: two ? 'p2' : 'p1', onBack: you, note: two ? 'Player two, on yours:' : '', onPick(other) {
    game.lastFoe = other.id;
    if (vs) versusClaim();
    startFight({ mode, sides: [{ def, control: 'p1' }, { def: other, control: two ? 'p2' : 'cpu' }] });
  } }));
  you();
}

// ———————————————————————————————————————————————— a season, and a bench

let run = null;
const shuffle = (list) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
function startSeason(def) {
  const others = shuffle(CAST.filter((c) => c !== def && !c.boss && isUnlocked(c, save.titles)));
  while (others.length < 7) others.push(others[Math.floor(Math.random() * 6)]);
  run = { mode: 'season', def, foes: [...others.slice(0, 7), def.boss ? others[0] : castById('grimm')], at: 0 };
  nextGame();
}
function nextGame() {
  const last = run.at === run.foes.length - 1, foe = run.foes[run.at];
  startFight({ mode: 'season', sides: [{ def: run.def, control: 'p1' }, { def: foe, control: 'cpu' }], next: run.foes[run.at + 1], stage: last ? 'The final' : `Game ${run.at + 1} of ${run.foes.length}`, hard: run.at / 14 });
}
function startBench(def) {
  const pool = () => shuffle(CAST.filter((c) => c !== def && isUnlocked(c, save.titles)));
  run = { mode: 'bench', def, queue: [...pool(), ...pool()], pool, down: 0, health: 1, minutes: 0 };
  nextMan();
}
function nextMan() {
  if (run.queue.length < 3) run.queue.push(...run.pool());
  startFight({ mode: 'bench', sides: [{ def: run.def, control: 'p1' }, { def: run.queue[0], control: 'cpu' }], next: run.queue[1], rounds: 1, time: 0, finale: false, stage: `${run.down} down`, hard: Math.min(0.9, run.down * 0.06), health: run.health, keepIce: run.down > 0 });
}

// ———————————————————————————————————————————————— the fight

let fight = null, paused = false, order = 0;
/** `keep`: the ice stays as they left it. */
function leaveFight(keep = false) {
  sound.announcer.stop();
  order++;
  if (fight) { unlink(...fight.bodies.map((b) => b.skater)); for (const b of fight.bodies) { b.done(); roster.release(b.entry); } roster.hideReferee(); }
  fight = null; paused = false; stage.shake = 0;
  hud.show(false); hud.prompt(null); hud.film(false); lacing.classList.remove('on');
  fx.clear(!keep);
}

async function startFight(cfg) {
  open(null);
  front.hide();
  leaveFight(cfg.keepIce);
  const mine = order, [A, B] = cfg.sides.map((s) => s.def), rounds = cfg.rounds ?? save.settings.rounds;
  hud.stage = cfg.stage && cfg.mode === 'bench' ? cfg.stage : null;
  hud.setup([A, B], rounds, cfg.mode === 'versus' ? ['Player one', 'Player two'] : []);
  hud.show(true); hud.film(true); hud.tale(true);
  lacing.classList.add('on');
  barn.benches(A.from, B.from);
  barn.ribbon(`${A.short.toUpperCase()} VS ${B.short.toUpperCase()}`);
  waiting = { t: 0 };
  let entries;
  try {
    // (A referee is the last thing anyone waits for.)
    entries = await Promise.all([roster.get(A), roster.get(B, A === B || A.from === B.from)]);
  } catch (err) { console.error('hockeyfight:', err); if (mine === order) { lacing.classList.remove('on'); game.mainMenu(); } return; }
  if (mine !== order) { for (const e of entries) roster.release(e); return; }
  waiting = null;
  lacing.classList.remove('on');
  const fighters = [createFighter(A), createFighter(B)], base = DIFFICULTIES[save.settings.difficulty], hard = cfg.hard ?? 0;
  const level = { ...base, react: base.react * (1 - 0.35 * hard), aggression: base.aggression * (1 + 0.3 * hard), guard: base.guard * (1 + 0.3 * hard), toll: base.toll * (1 + 0.25 * hard) };
  const sides = cfg.sides.map((s, i) => ({ ...s, brain: s.control === 'cpu' ? createBrain(fighters[i], level) : null }));
  fighters.forEach((f, i) => { f.helmet = f.def.design.gear.Helmet !== 'None' && !f.def.goalie; if (sides[i].brain) f.toll = level.toll; });
  const bodies = fighters.map((fighter, i) => createBody(GFX, { fighter, entry: entries[i], fx, sound }));
  link(...entries.map((e) => e.skater));
  for (const e of entries) roster.show(e);
  // His finisher is the one he bought; the rest of them, any that suits.
  const finishers = sides.map((s) => (s.control === 'cpu' ? shuffle(FINISHERS.filter((f) => !f.mercy && (!s.def.goalie || !f.body)))[0].id : save.finisher));
  fight = { cfg, sides, fighters, bodies, hitstop: 0, close: 0, over: false, referee: null, tally: { checks: 0, helmets: 0 }, stompIn: 5, due: [] };
  fight.match = createMatch(fighters, { rounds, time: cfg.time ?? save.settings.time, finishers, cpu: sides.map((s) => s.control === 'cpu'), finale: cfg.finale ?? true, emit: onEvent });
  fight.match.start();
  if (cfg.health) fighters[0].health = fighters[0].maxHealth * cfg.health;
  cam.reset();
  cam.frame(fighters[0], fighters[1], 0, { jump: true });
  sound.music(['first', 'second', 'third'][(cfg.mode === 'season' ? run.at : Math.floor(Math.random() * 3)) % 3]);
  if (save.settings.referee && graphics() !== GRAPHICS.low) roster.referee().then((e) => { if (mine !== order || !fight) return; fight.referee = createReferee(e); fight.referee.place(1, -7); roster.show(e); }).catch((err) => console.warn('hockeyfight: no referee tonight.', err));
  // The next one starts getting dressed.
  if (cfg.next) roster.get(cfg.next, cfg.next.from === A.from).then((e) => roster.release(e), () => {});
}
/** While they lace up: the empty ice, from above. */
let waiting = null;

const human = (i) => fight.sides[i].control !== 'cpu', sideOf = (f) => fight.fighters.indexOf(f), bodyOf = (f) => fight.bodies[sideOf(f)];
function pop(f, text, color) { const at = toScreen(f.x, 2.15, f.z); if (!at.behind) hud.pop(text, at.x, at.y, color); }
function shake(k) { if (save.settings.shake) stage.shake = Math.max(stage.shake, k); }
function rumble(f, strong, weak, duration) { const c = fight.sides[sideOf(f)].control; if (c === 'p1') (vs?.one ?? p1).rumble({ strong, weak, duration }); else if (c === 'p2') vs?.two?.rumble({ strong, weak, duration }); }
/** `f` after `s` seconds of this fight; a pause holds it, and leaving forgets it. */
function later(s, f) { fight?.due.push({ s, f }); }
const way = (a, b) => { const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1; return [dx / l, dz / l]; };

function cutOpen(a, b, much) {
  const body = bodyOf(b), where = ['nose', 'lip', 'brow', 'cheek'][Math.floor(Math.random() * 4)];
  if (!save.settings.blood) return;
  body.bleed(where, much);
  fx.bleed(body.head(v3), way(a, b), much);
}
const HITS = ['Bam', 'Pow', 'Oof', 'Crack'];

function onEvent(name, d) {
  if (!fight) return;
  sound.announcer.event(name, d);
  const { match: m, fighters, bodies, cfg } = fight, ref = fight.referee;
  if (d?.a && d?.b) bodyOf(d.b).blow = way(d.a, d.b);
  switch (name) {
    case 'intro': hud.film(true); hud.tale(true); if (cfg.stage && cfg.mode === 'season') hud.banner(cfg.stage, { time: 1.6 }); barn.pop(0.2); break;
    case 'gloves': bodyOf(d).skater.drop(); hud.tale(false); sound.gear(1, d); later(0.35, () => sound.gear(0.8, d)); if (d === fighters[0]) { sound.stick(d); sound.roar(); barn.pop(0.6); } break;
    case 'ready':
      hud.film(false); hud.tale(false);
      hud.banner(cfg.mode === 'bench' ? (run.down ? 'Next!' : 'Clear the bench') : d.last ? 'Last period' : `${PERIODS[d.round - 1] ?? 'Overtime'}${d.round < 4 ? ' period' : ''}`, { time: 1.2 });
      if (d.round > 1) { cam.frame(fighters[0], fighters[1], 0, { jump: true }); for (const b of bodies) b.skater.show(true); }
      sound.riff('period');
      break;
    case 'fight': hud.banner('Fight!', { tone: 'red', time: 0.8 }); sound.whistle(); break;
    case 'swing': sound.swing(d.move?.def.heavy, d); break;
    case 'reach': sound.swing(false, d); break;
    case 'charge': sound.stop(0.7); fx.spray(d.x, d.z, -d.vx * 0.4, -d.vz * 0.4, 0.6); break;
    case 'dodge': case 'burst': case 'run': sound.stop(0.45); fx.spray(d.x, d.z, -d.vx * 0.3, -d.vz * 0.3, 0.45); break;
    case 'stop': sound.stop(1); fx.spray(d.x + d.vx * 0.05, d.z + d.vz * 0.05, d.vx * 0.55, d.vz * 0.55, Math.min(1.2, Math.hypot(d.vx, d.vz) / 6)); break;
    case 'hit': {
      sound.punch(d.heavy || d.amount > 9, d.b);
      fight.hitstop = d.heavy ? 0.11 : d.art ? 0.045 : 0.04;
      shake(d.heavy ? 0.1 : 0.03);
      if (d.counter) pop(d.b, 'Beat him to it', '#ffd23a'); else if (d.heavy) pop(d.b, `${HITS[Math.floor(Math.random() * HITS.length)]}!`, '#ffffff');
      if (d.heavy) { barn.pop(0.35); sound.ooh(0.7); } else barn.pop(0.05);
      rumble(d.b, d.heavy ? 0.9 : 0.35, 0.5, d.heavy ? 240 : 90); rumble(d.a, 0.1, 0.35, 70);
      break;
    }
    case 'blood': cutOpen(d.a, d.b, d.much); break;
    case 'helmet': bodyOf(d.b).skater.helmet(); if (d.a === fighters[0]) fight.tally.helmets++; pop(d.b, 'Lid’s off!', '#ffd23a'); later(0.55, () => sound.gear(1.2, d.b)); barn.pop(0.4); break;
    case 'block': sound.block(d.b); fight.hitstop = 0.025; break;
    case 'open': pop(d.b, 'Out of gas', '#8fd6ff'); break;
    case 'slip': sound.slip(); fight.hitstop = 0.06; pop(d.b, 'Slipped it', '#8fd6ff'); barn.pop(0.12); rumble(d.b, 0.1, 0.6, 100); break;
    case 'miss': if (d.b.state === 'dodge') pop(d.b, 'Whiff', '#aebccb'); break;
    case 'clinch': sound.grab(); break;
    case 'shove': sound.grab(); fx.spray(d.b.x, d.b.z, d.b.vx * 0.4, d.b.vz * 0.4, 0.4); break;
    case 'check': case 'slam': case 'boards': {
      const boards = d.board || name !== 'check';
      if (boards) sound.boards(1, d.b); else sound.body();
      fight.hitstop = 0.09; shake(boards ? 0.16 : 0.11);
      fx.spray(d.b.x, d.b.z, d.b.vx * 0.5, d.b.vz * 0.5, 0.8);
      if (boards) { barn.ribbon('INTO THE BOARDS!'); pop(d.b, 'Into the boards', '#ffd23a'); } else pop(d.b, d.a.def.hip ? 'Low bridge' : 'Body check', '#ffffff');
      barn.pop(0.5); sound.ooh(1);
      if (name === 'check' && d.a === fighters[0]) fight.tally.checks++;
      rumble(d.b, 1, 0.8, 300);
      break;
    }
    case 'bump': sound.boards(0.35, d.b); break;
    case 'throw': sound.rip(); sound.grab(); break;
    case 'down': later(0.4 / Math.max(0.3, m.scale), () => { sound.fall(); fx.spray(d.b.x, d.b.z, d.b.vx * 0.3, d.b.vz * 0.3, 0.7); }); pop(d.b, d.thrown ? 'Takedown' : 'Down he goes', '#ffffff'); barn.pop(0.5); sound.roar(); shake(0.08); break;
    case 'ready100': sound.ready(); if (human(sideOf(d))) pop(d, 'They want it', '#ffd23a'); break;
    case 'frenzy': pop(d, 'The Frenzy', '#ffd23a'); barn.pop(0.8); barn.ribbon('THE FRENZY!'); sound.roar(); sound.riff('rally'); break;
    case 'taunt': sound.taunt(); barn.pop(0.35); break;
    case 'ko':
      sound.audio.duck({ to: 0.42, hold: 0.25, back: 0.75 });
      sound.punch(true, d.b); sound.horn(); sound.roar(); fight.hitstop = 0.16; shake(0.18); barn.pop(1); barn.ribbon('GOODNIGHT!');
      cutOpen(d.a, d.b, 1); rumble(d.b, 1, 1, 500);
      later(1.1, () => { if (d.b.downed) { sound.fall(); if (save.settings.blood) fx.pool(...headAt(d.b)); } });
      break;
    case 'roundKo': hud.banner('Down and out', { tone: 'red', sub: d.perfect ? 'Never laid a glove on him' : '', time: 2 }); ref?.signal('fighting', 2.4, 1); later(1.2, () => sound.whistle()); break;
    case 'time': sound.horn(1.4); hud.banner('That’s time', { sub: d.winner === null ? 'Even. Nobody gets it.' : `${esc(fighters[d.winner].def.short)} takes the period`, time: 2 }); ref?.signal('washout', 2, 1); break;
    case 'finish':
      hud.banner(m.finisher ? '' : 'Finish him off', { tone: 'red', time: 1.5 });
      if (human(d.winner)) { const who = fight.sides[d.winner].control; hud.prompt(`<kbd>${esc(game.label('heavy', who))}</kbd> ${esc(d.finisher.name)}<em><kbd>${esc(game.label('kick', who))}</kbd> Let him go</em>`); }
      break;
    case 'finisher': hud.prompt(null); hud.film(true); hud.banner(esc(d.finisher.name), { tone: 'gold', time: 1.7 }); sound.heat(1); barn.pop(0.6); break;
    case 'mercy': sound.boo(); break;
    case 'finisherHit': {
      sound.punch(true, d.b); fight.hitstop = d.last ? 0.2 : 0.06; shake(d.last ? 0.2 : 0.08);
      if (['check', 'hipcheck'].includes(d.move)) sound.body(); if (d.move === 'takedown') sound.rip();
      cutOpen(d.a, d.b, d.last ? 1 : 0.6);
      if (d.last) { m.slow = 1.3; sound.horn(3); sound.roar(); barn.pop(1); fx.spray(d.b.x, d.b.z, d.b.vx * 0.5, d.b.vz * 0.5, 1); if (d.finisher.teeth) { fx.tooth(bodyOf(d.b).head(v3), way(d.a, d.b)); sound.tooth(); } later(1.7, () => { sound.fall(); if (save.settings.blood) fx.pool(...headAt(d.b)); }); }
      break;
    }
    case 'done':
      hud.film(false); hud.prompt(null);
      if (cfg.mode === 'bench') { hud.banner(d.winner === 0 ? 'Next!' : 'That’s the bench', { tone: d.winner === 0 ? 'gold' : 'red', time: 1.6 }); break; }
      ref?.signal('misconduct', 2.6, 1);
      if (cfg.mode === 'versus' || d.winner === 0) { sound.riff('win', 0.3); throwOctopus(fighters[d.winner]); } else sound.riff('lose', 0.3);
      barn.ribbon(`${fighters[d.winner].def.short.toUpperCase()} WINS IT!`);
      break;
    case 'over': fight.over = true; results(d.winner); break;
    default: break;
  }
}
const headAt = (f) => { bodyOf(f).skater.point('head', [0, 0.08, 0], v3); return [v3.x, v3.z]; };
/** From somewhere in row five, end over end. */
function throwOctopus(winner) {
  later(0.7, () => {
    const o = fx.octopus(), side = Math.cos(stage.view.yaw) > 0 ? -1 : 1, from = [winner.x + (Math.random() - 0.5) * 9, 5.4, side * 16], to = [winner.x + 1.1 * (Math.random() < 0.5 ? 1 : -1), winner.z + 0.5], T = 1.5;
    o.group.position.set(...from);
    const it = fx.toss(o, [(to[0] - from[0]) / T, (4.9 * T * T - from[1]) / T, (to[1] - from[2]) / T], [9, 5, 7], { bounce: 0.12, grip: 0.3, kind: 'octopus' });
    later(T, () => { sound.squelch(); if (it) fx.spray(to[0], to[1], 0, 0, 0.3); });
  });
}

/** What it was worth, and what is next. */
function results(winner) {
  const { cfg, match, fighters, tally } = fight, { mode } = cfg, won = winner === 0, lines = [], news = [], options = [], pay = DIFFICULTIES[save.settings.difficulty].pay;
  const add = (what, n) => { if (n) lines.push([what, Math.max(1, Math.round(n * pay))]); };
  const count = (w) => match.results.filter((r) => r.winner === w).length, times = (n, what) => (n > 1 ? `${what} (${n})` : what), home = { label: 'Main menu', pick: () => game.mainMenu() };
  if (mode === 'bench') {
    add('Fighting', won ? PAY.wave : 0);
    const earned = lines.reduce((s, [, n]) => s + n, 0) + tally.checks * PAY.check;
    run.minutes += earned;
    if (won) {
      run.down++; run.queue.shift();
      run.health = Math.min(1, fighters[0].health / fighters[0].maxHealth + 0.38);
      nextMan();
      return;
    }
    save.minutes += run.minutes;
    const best = run.down > save.best;
    save.best = Math.max(save.best, run.down);
    game.persist();
    if (best) news.push('That’s your best yet.');
    const can = S.affordable(save); if (can) news.push(can);
    const { def, minutes, down } = run;
    show({ title: `${down} down`, tone: best ? 'gold' : '', lines: [[`Fighting (${down})`, minutes]], total: minutes, options: [{ label: 'Again', pick: () => startBench(def) }, home] });
    return;
  }
  if (mode === 'versus') lines.push(['Fighting, both of you', PAY.versus]);
  else {
    add(times(count(0), 'Fighting'), count(0) * PAY.period); add(times(count(1), 'Being fought'), count(1) * PAY.lost);
    add(times(tally.checks, 'Charging'), tally.checks * PAY.check); add(times(tally.helmets, 'Loose equipment'), tally.helmets * PAY.helmet);
    if (won) {
      add('Game misconduct', PAY.win);
      add('Unnecessary neatness', match.results.some((r) => r.winner === 0 && r.perfect) ? PAY.shutout : 0);
      if (match.finisher && !match.finisher.mercy) { add(match.finisher.name, PAY.finisher); save.record.finishers++; }
    }
    save.record[won ? 'wins' : 'losses']++; save.record.helmets += tally.helmets;
  }
  let title = mode === 'versus' ? `${fighters[winner].def.short} wins` : won ? 'You win' : 'You lose', tone = won || mode === 'versus' ? 'gold' : 'bad';
  if (mode === 'season') {
    if (won && ++run.at >= run.foes.length) {
      add('The whole season', PAY.season);
      const before = save.titles++;
      if (!save.champions.includes(run.def.id)) save.champions.push(run.def.id);
      title = 'Champions!';
      for (const c of CAST) if ((c.unlock ?? 0) > before && c.unlock <= save.titles) news.push(`${c.name} is in the lineup.`);
      options.push(home);
    } else options.push(won ? { label: `Next: ${run.foes[run.at].short}`, pick: nextGame } : { label: 'Fight him again', pick: nextGame }, { label: 'Locker room', pick: () => game.lockerRoom(() => open(shown)) }, { label: 'End the season', pick: () => game.mainMenu() });
  } else options.push({ label: 'Rematch', pick: () => startFight(cfg) }, { label: 'Change fighters', pick: () => { leaveFight(); select(mode); } }, home);
  const total = lines.reduce((s, [, n]) => s + n, 0);
  save.minutes += total;
  game.persist();
  const can = S.affordable(save); if (can) news.push(can);
  const shown = show({ title, tone, lines, total, news, options });
}
function show(o) { hud.show(false); const s = S.resultsScreen(game, o); open(s); return s; }

function pause() {
  if (!fight || fight.over || paused) return;
  paused = true;
  sound.announcer.stop();
  sound.heat(0.1);
  const resume = () => { paused = false; open(null); };
  open(S.pauseScreen(game, { onResume: resume, onRestart: run ? null : () => startFight(fight.cfg), onQuit: () => game.mainMenu() }));
}
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

// ———————————————————————————————————————————————— the loop

const perf = { ms: 0 };
let boardIn = 0;
function step(dt) {
  const yaw = stage.view.yaw;
  p1.poll(dt, yaw); livePads(); versusPoll(dt, yaw);
  if (p1.has('mute')) sound.toggleMute();
  let took = false;
  if (screen) {
    took = true;
    // (A press that opens another screen is spent on it.)
    const shown = screen, still = () => screen === shown;
    if (vs && screen.vs) {
      for (const d of vs.devices.values()) {
        vs.from = d;
        for (const n of d.nav) if (still()) screen.nav(n);
        for (const p of d.presses) if (!still() || screen.press(p)) break;
        if (!still()) break;
      }
      if (vs) vs.from = null;
      if (still() && p1.has('back')) screen.press('back');
    } else { for (const n of p1.nav) if (still()) screen.nav(n); for (const p of p1.presses) if (!still() || screen.press(p)) break; }
  }
  const p0 = performance.now();
  if (fight) stepFight(dt, took);
  else if (waiting) { waiting.t += dt; cam.shot(0, 1.4, 0, -0.5 + waiting.t * 0.12, 0.3, 15, dt, waiting.t <= dt); fx.update(dt); sound.crowd(0.35); barn.excite(0.35); if (p1.has('back')) game.mainMenu(); }
  else { front.update(dt); fx.update(dt); sound.crowd(0.16); barn.excite(0.18); }
  rink.look(stage.view.pitch);
  stage.look();
  sound.audio.listen(stage.camera, dt);
  rink.watch(stage.camera.position);
  barn.update(dt, stage.camera.position, stage.camera);
  stage.shake *= Math.exp(-dt * 13);
  perf.ms += (performance.now() - p0 - perf.ms) * 0.05;
}

function stepFight(dt, took) {
  const { match: m, fighters, bodies, sides } = fight;
  if (!took && !paused && ['pause', 'moves'].some((k) => p1.has(k) || vs?.one?.has(k) || vs?.two?.has(k))) { pause(); return; }
  if (p1.has('home')) cam.reset();
  if (!paused) {
    // Only freeze the part of this frame that the impact actually covers.
    const stopped = Math.min(dt, fight.hitstop);
    fight.hitstop -= stopped;
    const elapsed = dt - stopped * 0.95;
    const told = sides.map((s, i) => (fight.over ? NONE : s.control === 'p1' ? (vs?.one ?? p1).intent() : s.control === 'p2' ? vs?.two?.intent() ?? NONE : s.brain(elapsed * m.scale, fighters[1 - i], m)));
    const g = m.update(elapsed, told);
    if (!fight) return;
    sound.announcer.update(m);
    for (const d of [...fight.due]) if ((d.s -= dt) <= 0) { fight.due.splice(fight.due.indexOf(d), 1); d.f(); }
    // Within reach of each other they are posed as one, so nothing of either is in the other.
    const pair = Math.hypot(fighters[0].x - fighters[1].x, fighters[0].z - fighters[1].z) < 2.6 ? pairOf() : null;
    bodies.forEach((b, i) => b.update(g, bodies[1 - i], { real: dt, pair, first: !i }));
    // The winner turns to where he is being watched from.
    if (m.phase === 'over') { const f = fighters[m.winner], e = stage.camera.position, want = Math.atan2(e.x - f.x, e.z - f.z) - f.yaw; f.yaw += Math.atan2(Math.sin(want), Math.cos(want)) * (1 - Math.exp(-g * 5)); }
    const mx = (fighters[0].x + fighters[1].x) / 2, mz = (fighters[0].z + fighters[1].z) / 2;
    fight.referee?.update(g, mx, mz, stage.camera.position, m.phase === 'fight' ? 4.6 : 3.8);
    fx.update(g);
    if (fight.ribbonAt !== m.phase) { fight.ribbonAt = m.phase; if (m.phase === 'fight') barn.ribbon(m.clock > 0 && m.clock <= 15 ? 'LAST 15 SECONDS' : 'MAKE SOME NOISE!'); }
    // The noise goes with the fight: how close it is to over, and how lately anybody was hit.
    const low = Math.min(...fighters.map((f) => f.health / f.maxHealth)), hot = Math.max(...fighters.map((f) => f.heat)) / 100, going = m.phase === 'fight';
    const v = going ? 0.36 + 0.26 * (1 - low) + 0.22 * hot : m.phase === 'intro' ? 0.5 : ['finish', 'end', 'over'].includes(m.phase) ? 0.95 : 0.6;
    barn.excite(v); sound.crowd(Math.max(v, barn.noise));
    sound.heat(['finish', 'end', 'over'].includes(m.phase) ? 1 : m.phase === 'intro' ? 0.2 : 0.34 + 0.4 * (1 - low) + 0.2 * hot);
    fight.stompIn -= dt;
    if (going && fight.stompIn < 0) { const beats = 4; for (let i = 0; i < beats; i++) later(i * 1.1, () => sound.stomp()); fight.stompIn = 14 + Math.random() * 12; }
    hud.update(m, dt, sides.map((s) => (s.control === 'cpu' ? null : game.label('art', s.control))));
  }
  boardIn -= dt;
  if (boardIn < 0) {
    boardIn = 0.25;
    const t = Math.ceil(m.clock), line = (f, i) => ({ name: f.def.short, wins: m.wins[i], color: i && f.def.from === fighters[0].def.from ? '#8b939c' : TEAM_COLORS[f.def.from], ink: ['Polars', 'Pond'].includes(f.def.from) ? '#101828' : '#ffffff', health: Math.round(f.health / f.maxHealth * 20) / 20 });
    barn.board({ home: line(fighters[0], 0), away: line(fighters[1], 1), time: m.timed ? `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}` : '–:––', period: (PERIODS[m.round - 1] ?? 'OT').toUpperCase().slice(0, 8) });
  }
  const [a, b] = fighters;
  cam.steer(p1.view(dt));
  if (m.phase === 'intro' && !paused) {
    // Round the front of them as they come together, low.
    const t = m.t / 3.4, e = t * t * (3 - 2 * t);
    cam.shot((a.x + b.x) / 2, 1.2 - 0.08 * e, 0, 0.95 * (1 - e), 0.1 + 0.05 * e, 8.6 - 4.1 * e, dt, m.t <= dt * 1.5);
  } else {
    const near = ['finish', 'end'].includes(m.phase) ? 1 : m.phase === 'over' ? 0 : m.phase === 'ko' ? 0.4 : m.clinch ? 0.45 : 0;
    fight.close += (near - fight.close) * (1 - Math.exp(-dt * 2.4));
    cam.frame(a, b, dt, { close: fight.close });
  }
}

// ———————————————————————————————————————————————— go

game.applySettings();
front.show(castById(save.fighter));
sound.music('menu');
open(S.titleScreen(game));
{
  const pace = createPace();
  document.addEventListener('visibilitychange', pace.reset);
  stage.renderer.setAnimationLoop((now) => {
    if (!pace.due(now)) return;
    const dt = pace.delta(now);
    if (globalThis.hockeyfight?.held) return;
    step(dt);
    stage.render();
  });
}
loading.classList.add('hidden');
setTimeout(() => loading.remove(), 700);

/** For tests and the curious. */
globalThis.hockeyfight = { game, stage, perf, save, roster, front, rink, barn, fx, cam, startFight, castById, finisherById, step, held: false,
  /** Stops the clock and plays `seconds` by hand, with nothing drawn until the end of them. */
  async advance(seconds, until = () => false) {
    this.held = true;
    for (let t = 0; t < seconds && !until(this); t += 1 / 60) { step(1 / 60); await new Promise((r) => setTimeout(r, 4)); }
    await new Promise((r) => setTimeout(r, 120));
    step(1e-6); stage.render();
  },
   get fight() { return fight; }, get screen() { return screen; } };
