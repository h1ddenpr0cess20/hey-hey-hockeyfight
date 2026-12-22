/**
 * The controls, for one player or two. Player one plays on the keyboard and mouse, or on a
 * controller (the engine's input.js, with its controller rules); in Versus, player two plays on a
 * second controller (read straight from gamepad.js). Each gives the fighter an intent
 * (fighter.js) every frame, with the stick turned from the screen into the world by the camera.
 *
 * Pad (by place, so the same on any make): left stick skates; right stick turns and tilts the
 * camera, pressed to put it back; d-pad up and down zoom. West jabs, north is the big one, east
 * grabs, south dodges; either right shoulder held covers up; left trigger is the Frenzy, left
 * bumper taunts. Start pauses; Back (Select, View, −) shows the moves.
 *
 * Keys: WASD or arrows skate; J jabs, K the big one, L grabs, Space dodges, Shift held covers up, U the
 * Frenzy, T taunt. Q and E turn the camera, + and − (or the wheel) zoom, right-drag turns and tilts,
 * C puts it back. Escape pauses, M mutes, Tab shows the moves.
 */
import { createInput } from 'madness-engine/input';
import { activePad, PAD, padLabel, readPad, rumble } from 'madness-engine/gamepad';

/** Each key and the presses it makes (one key can mean one thing in a menu and another in a fight). */
const KEY_PRESSES = {
  Enter: 'start', Space: ['start', 'dodge'], NumpadEnter: 'start',
  Escape: ['pause', 'back'], KeyP: 'pause', Backspace: 'back',
  KeyM: 'mute', KeyC: 'home', Tab: 'moves',
  KeyJ: 'light', KeyK: 'heavy', KeyL: 'kick', KeyU: 'art', KeyT: 'taunt',
  KeyZ: 'light', KeyX: 'heavy', KeyV: 'kick',
  BracketLeft: 'tabL', BracketRight: 'tabR', PageUp: 'tabL', PageDown: 'tabR',
  // The menus, a step a press.
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
  KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right',
};
const DIRECTIONS = ['up', 'down', 'left', 'right'];
const KEY_HOLDS = { ShiftLeft: 'block', ShiftRight: 'block' };

/** The pad's buttons, by what they do: places on the pad, as gamepad.js names them. */
export const PAD_BUTTONS = Object.freeze({
  light: 'west', heavy: 'north', kick: 'east', dodge: 'south',
  block: 'rb', rt: 'rt', art: 'lt', taunt: 'lb', pause: 'start', moves: 'back',
  start: 'south', back: 'east', tabL: 'lb', tabR: 'rb',
});

const padPresses = (b) => ({
  start: b(PAD.south), back: b(PAD.east), pause: b(PAD.start), home: b(PAD.rs), moves: b(PAD.back),
  light: b(PAD.west), heavy: b(PAD.north), kick: b(PAD.east), dodge: b(PAD.south), art: b(PAD.lt), taunt: b(PAD.lb),
  tabL: b(PAD.lb), tabR: b(PAD.rb),
});
const padHolds = (b) => ({ block: b(PAD.rb) || b(PAD.rt) });

/** The menus' directions from a stick: one step when it is pushed, then repeats while it is held. */
function stepper() {
  let was = null, wait = 0;
  return (x, y, dt) => {
    const dir = Math.abs(x) < 0.5 && Math.abs(y) < 0.5 ? null : Math.abs(x) > Math.abs(y) ? (x > 0 ? 'right' : 'left') : y > 0 ? 'up' : 'down';
    if (dir !== was) { was = dir; wait = 0.42; return dir; }
    if (!dir) return null;
    wait -= dt;
    if (wait <= 0) { wait = 0.11; return dir; }
    return null;
  };
}

/** The world direction of stick (x right, y up) on the screen, as seen from camera yaw `yaw`. */
export function toWorld(x, y, yaw) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  return { mx: x * c - y * s, mz: -x * s - y * c };
}

const fresh = () => ({ mx: 0, mz: 0, light: false, heavy: false, kick: false, art: false, dodge: false, taunt: false, block: false });
const FIGHT = ['light', 'heavy', 'kick', 'art', 'dodge', 'taunt'];

/**
 * Player one: keys, mouse, and a controller. `surface` is the game's canvas host.
 * Each frame: `poll(dt, yaw)` reads everything, then `intent()`, `menu()`, `presses`, `view(dt)`.
 */
export function createPlayerOne(surface, { anchor = () => null } = {}) {
  /** The on-screen buttons held (a touch screen's guard). */
  const touchHeld = new Set();
  const input = createInput(surface, {
    anchor,
    presses: KEY_PRESSES,
    padPresses,
    holds: KEY_HOLDS,
    padHolds,
    dpad: false,
    padZoom: { in: [PAD.up], out: [PAD.down] },
  });
  const step = stepper();
  let stick = { x: 0, y: 0 }, yaw = 0, nav = [], presses = [];
  // Just after the controller read is changed (usePad), a button still down from the press that
  // changed it would read as pressed again (the engine forgets what was down): not till it is let go.
  let settling = false;
  return {
    input,
    poll(dt, viewYaw) {
      yaw = viewYaw;
      stick = input.stick();
      presses = input.take();
      if (settling) {
        const pad = input.pad;
        const down = pad ? padPresses((i) => pad.held(i)) : {};
        presses = presses.filter((p) => !down[p]);
        if (!Object.values(down).some(Boolean)) settling = false;
      }
      // In the menus: the keys a step a press; the pad's stick and d-pad a step, then repeating.
      nav = presses.filter((p) => DIRECTIONS.includes(p));
      const pad = input.pad;
      let nx = pad?.left[0] ?? 0, ny = pad?.left[1] ?? 0;
      if (pad) {
        if (pad.held(PAD.up)) ny = 1; else if (pad.held(PAD.down)) ny = -1;
        if (pad.held(PAD.left)) nx = -1; else if (pad.held(PAD.right)) nx = 1;
      }
      const d = step(nx, ny, dt);
      if (d) nav.push(d);
    },
    get presses() { return presses; },
    has(name) { return presses.includes(name); },
    /** The menu directions this frame ('up', 'down', 'left', 'right'), in order. */
    get nav() { return nav; },
    intent() {
      const out = fresh();
      Object.assign(out, toWorld(stick.x, stick.y, yaw));
      for (const p of presses) if (FIGHT.includes(p)) out[p] = true;
      out.block = input.held('block') || touchHeld.has('block');
      return out;
    },
    /** An on-screen button: pressed once, or (`hold`) held down or let go. */
    press: (name) => input.press(name),
    hold(name, on) { if (on) touchHeld.add(name); else touchHeld.delete(name); },
    view: (dt) => input.view(dt),
    get pad() { return input.pad; },
    /** What the button for `action` is called on what player one is holding: a key, or a pad's label. */
    label(action) {
      const pad = input.pad;
      if (pad && PAD_BUTTONS[action] !== undefined) return pad.label(PAD_BUTTONS[action]);
      return KEY_LABELS[action] ?? action;
    },
    usePad(i) { input.usePad(i); settling = true; },
    rumble: (o) => input.rumble(o),
  };
}

export const KEY_LABELS = Object.freeze({
  light: 'J', heavy: 'K', kick: 'L', dodge: 'Space', block: 'Shift', art: 'U', taunt: 'T', pause: 'Esc', moves: 'Tab', start: 'Enter', back: 'Esc', tabL: '[', tabR: ']',
});

/** Player two, on the controller at `index` only. Same buttons as player one's pad. */
export function createPadPlayer(index) {
  let now = readPad(null), was = null, presses = [], yaw = 0;
  const step = stepper();
  let nav = [];
  return {
    index,
    poll(dt, viewYaw) {
      yaw = viewYaw;
      const pads = navigator.getGamepads?.() ?? [];
      const pad = [...pads].find((p) => p && p.connected && p.index === index) ?? null;
      now = readPad(pad);
      presses = [];
      if (!pad) { nav = []; return; }
      const b = (i) => now.held(i);
      const map = padPresses(b);
      // (What is already down when it starts listening is not a press: it was pressed for something else.)
      if (was) for (const k of Object.keys(map)) if (map[k] && !was[k]) presses.push(k);
      was = map;
      let nx = now.left[0], ny = now.left[1];
      if (b(PAD.up)) ny = 1; else if (b(PAD.down)) ny = -1;
      if (b(PAD.left)) nx = -1; else if (b(PAD.right)) nx = 1;
      const d = step(nx, ny, dt);
      nav = d ? [d] : [];
    },
    get connected() { return Boolean(now.pad); },
    get presses() { return presses; },
    has(name) { return presses.includes(name); },
    get nav() { return nav; },
    intent() {
      const out = fresh();
      Object.assign(out, toWorld(now.left[0], now.left[1], yaw));
      for (const p of presses) if (FIGHT.includes(p)) out[p] = true;
      out.block = now.held(PAD.rb) || now.held(PAD.rt);
      return out;
    },
    label(action) { return PAD_BUTTONS[action] !== undefined ? padLabel(PAD_BUTTONS[action], now.family) : action; },
    rumble: (o) => rumble(now.pad, o),
  };
}

/** The controllers plugged in, by index. */
export function connectedPads() {
  return [...(navigator.getGamepads?.() ?? [])].filter((p) => p && p.connected).map((p) => p.index);
}

/** Pads that have been used: a button pressed, or a stick moved from where it first sat. */
const touched = new Set(), rest = new Map();
/**
 * The controllers plugged in that someone has used, by index (call it every frame, to see them used).
 * Not every device that calls itself a gamepad is one a player is holding (a headset, a wheel's
 * pedals, a keyboard's media keys can be), and none of those should be handed a player.
 */
export function livePads() {
  const out = [];
  for (const p of navigator.getGamepads?.() ?? []) {
    if (!p || !p.connected) continue;
    if (!touched.has(p.index)) {
      const first = rest.get(p.index) ?? rest.set(p.index, [...p.axes]).get(p.index);
      if (p.buttons.some((b) => b.pressed) || p.axes.some((a, i) => Math.abs(a - (first[i] ?? 0)) > 0.6)) touched.add(p.index);
    }
    if (touched.has(p.index)) out.push(p.index);
  }
  return out;
}

export { activePad };

/**
 * The keyboard for one player in Versus (`whole`), or for two (with no controller for either): a side each.
 * Player one, the left: WASD skate, F jab, G heavy, H grab, Space dodges, left Shift covers, R Frenzy, T taunt.
 * Player two, the right: the arrows skate, comma jab, period heavy, slash grab, right Ctrl dodges, right Shift
 * covers, the quote key Frenzy, semicolon taunt (or the number pad: 1 jab, 2 heavy, 3 grab, 0 dodge, 5 cover);
 * Enter picks in the menus.
 */
export const KEY_SIDES = Object.freeze({
  // The whole keyboard, for one player (the other on a controller): as player one's keys.
  whole: {
    move: { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right' },
    presses: {
      Enter: 'start', NumpadEnter: 'start', Space: ['start', 'dodge'], KeyF: 'start', Backspace: 'back',
      KeyJ: 'light', KeyK: 'heavy', KeyL: 'kick', KeyU: 'art', KeyT: 'taunt', KeyZ: 'light', KeyX: 'heavy', KeyV: 'kick',
    },
    holds: { ShiftLeft: 'block', ShiftRight: 'block' },
    labels: KEY_LABELS,
  },
  left: {
    move: { KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right' },
    presses: { KeyF: ['light', 'start'], KeyG: 'heavy', KeyH: 'kick', Space: 'dodge', KeyR: 'art', KeyT: 'taunt' },
    holds: { ShiftLeft: 'block' },
    labels: { light: 'F', heavy: 'G', kick: 'H', dodge: 'Space', block: 'Left Shift', art: 'R', taunt: 'T', start: 'F', back: 'Esc', pause: 'Esc' },
  },
  right: {
    move: { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' },
    presses: {
      Comma: 'light', Period: 'heavy', Slash: 'kick', ControlRight: 'dodge', Quote: 'art', Semicolon: 'taunt',
      Numpad1: 'light', Numpad2: 'heavy', Numpad3: 'kick', Numpad0: 'dodge', Numpad4: 'art',
      Enter: 'start', NumpadEnter: 'start', Backspace: 'back',
    },
    holds: { ShiftRight: 'block', Numpad5: 'block' },
    labels: { light: ',', heavy: '.', kick: '/', dodge: 'Right Ctrl', block: 'Right Shift', art: "'", taunt: ';', start: 'Enter', back: 'Backspace', pause: 'Esc' },
  },
});

/** A player on one side of the keyboard (KEY_SIDES): the same face as a pad player. `dispose()` lets go of the keys. */
export function createKeysPlayer(side) {
  const map = KEY_SIDES[side];
  const held = new Set(), holds = new Set(), queue = [];
  let presses = [], nav = [], yaw = 0;
  const down = (e) => {
    const m = map.move[e.code], p = map.presses[e.code], h = map.holds[e.code];
    if (!m && !p && !h) return;
    // (The slash and quote keys would open the browser's quick find.)
    if (!(e.target instanceof HTMLButtonElement)) e.preventDefault();
    if (m) { if (!e.repeat) queue.push(m); held.add(m); }
    if (h) holds.add(h);
    if (p && !e.repeat) queue.push(...[p].flat());
  };
  const up = (e) => { const m = map.move[e.code], h = map.holds[e.code]; if (m) held.delete(m); if (h) holds.delete(h); };
  const blur = () => { held.clear(); holds.clear(); };
  addEventListener('keydown', down);
  addEventListener('keyup', up);
  addEventListener('blur', blur);
  return {
    index: -1,
    keys: side,
    poll(dt, viewYaw) {
      yaw = viewYaw;
      const all = queue.splice(0);
      nav = all.filter((p) => DIRECTIONS.includes(p));
      presses = all.filter((p) => !DIRECTIONS.includes(p));
    },
    get connected() { return true; },
    get presses() { return presses; },
    has(name) { return presses.includes(name); },
    get nav() { return nav; },
    intent() {
      const out = fresh();
      const x = (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0), y = (held.has('up') ? 1 : 0) - (held.has('down') ? 1 : 0);
      const l = Math.hypot(x, y) || 1;
      Object.assign(out, toWorld(x / l, y / l, yaw));
      for (const p of presses) if (FIGHT.includes(p)) out[p] = true;
      out.block = holds.has('block');
      return out;
    },
    label: (action) => map.labels[action] ?? action,
    rumble() {},
    dispose() { removeEventListener('keydown', down); removeEventListener('keyup', up); removeEventListener('blur', blur); },
  };
}
