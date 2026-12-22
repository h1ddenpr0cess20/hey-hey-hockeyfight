import test from 'node:test';
import assert from 'node:assert/strict';
import { createBrain } from '../src/ai.js';
import { CAST, castById } from '../src/cast.js';
import { NONE, createFighter } from '../src/fighter.js';
import { createMatch } from '../src/match.js';
import { FINISHERS } from '../src/moves.js';
import { boardsAt } from '../src/plan.js';
import { DIFFICULTIES } from '../src/save.js';

const DT = 1 / 60;
/** The same dice every time. */
const dice = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
/** Two of them squared up at center ice, the period under way. */
function squareUp(options = {}, a = 'brannigan', b = 'grom', gap = 1) {
  const events = [], A = createFighter(castById(a)), B = createFighter(castById(b)), m = createMatch([A, B], { cpu: [false, false], random: dice(5), emit: (name, d) => events.push([name, d]), ...options });
  m.start();
  const run = (s, one = NONE, two = NONE) => { for (let t = 0; t < s; t += DT) m.update(DT, [typeof one === 'function' ? one(t) : one, typeof two === 'function' ? two(t) : two]); };
  for (let i = 0; i < 1200 && m.phase !== 'fight'; i++) m.update(DT, [NONE, NONE]);
  assert.equal(m.phase, 'fight');
  A.x = -gap / 2; B.x = gap / 2; A.z = B.z = 0; A.yaw = Math.PI / 2; B.yaw = -Math.PI / 2; A.vx = A.vz = B.vx = B.vz = 0;
  events.length = 0;
  return { A, B, m, run, events, saw: (n) => events.some(([e]) => e === n) };
}
const press = (what, at = 0) => (t) => ({ ...NONE, [what]: t >= at && t < at + DT * 1.5 });

test('a jab lands, hurts, and costs wind', () => {
  const { A, B, run, saw } = squareUp();
  run(0.8, press('light'));
  assert.ok(saw('hit'));
  assert.ok(B.health < B.maxHealth && A.wind < 100 && A.health === A.maxHealth);
});

test('the haymaker hurts more than the jab', () => {
  const jab = squareUp(), hay = squareUp();
  jab.run(1.3, press('light')); hay.run(1.3, press('heavy'));
  assert.ok(hay.B.maxHealth - hay.B.health > 1.8 * (jab.B.maxHealth - jab.B.health));
});

test('covering up stops most of it, and a grab goes through', () => {
  const cover = { ...NONE, block: true };
  const s = squareUp();
  s.run(0.5, NONE, cover);
  s.run(0.8, press('light'), cover);
  assert.ok(s.saw('block') && !s.saw('hit'));
  s.run(0.9, press('kick'), cover);
  assert.ok(s.saw('clinch') && s.m.clinch);
});

test('up just in time, it is slipped', () => {
  let slipped = false;
  for (let at = 0; at < 0.5 && !slipped; at += DT) { const s = squareUp(); s.run(1, press('light'), (t) => ({ ...NONE, block: t >= at })); slipped = s.saw('slip'); }
  assert.ok(slipped);
});

test('at speed, the big one is a check', () => {
  const s = squareUp({}, 'brannigan', 'grom', 5);
  s.run(1.8, (t) => ({ ...NONE, mx: 1, heavy: t > 0.7 && t < 0.7 + 2 * DT }));
  assert.ok(s.saw('check'));
});

test('no time, no change', () => {
  const s = squareUp(), was = [s.A.x, s.B.x, s.m.clock];
  s.m.update(0, [NONE, NONE]);
  assert.deepEqual([s.A.x, s.B.x, s.m.clock], was);
});

test('every finisher runs to its end', () => {
  for (const f of FINISHERS) {
    const s = squareUp({ rounds: 1, finishers: [f.id, f.id] });
    s.B.health = 0.5;
    for (let i = 0; i < 60 * 40 && s.m.phase !== 'done'; i++) s.m.update(DT, [{ ...NONE, light: s.m.phase === 'fight' && i % 30 === 0, heavy: s.m.phase === 'finish' && !f.mercy, kick: s.m.phase === 'finish' && Boolean(f.mercy) }, NONE]);
    assert.equal(s.m.phase, 'done', f.id);
    assert.equal(s.m.winner, 0, f.id);
    assert.ok(Number.isFinite(s.B.x) && boardsAt(s.B.x, s.B.z).depth > 0, f.id);
  }
});

test('on the bench there is no ceremony', () => {
  const s = squareUp({ rounds: 1, time: 0, finale: false });
  s.B.health = 0.5;
  for (let i = 0; i < 60 * 20 && s.m.phase !== 'done'; i++) s.m.update(DT, [{ ...NONE, light: i % 30 === 0 }, NONE]);
  assert.equal(s.m.phase, 'done');
  assert.ok(!s.saw('finish') && s.saw('done'));
});

for (const [level, how] of Object.entries(DIFFICULTIES)) test(`the computer fights itself to an end: ${level}`, () => {
  const random = dice(77);
  for (let n = 0; n < 24; n++) {
    const A = createFighter(CAST[n % CAST.length]), B = createFighter(CAST[(n * 5 + 1) % CAST.length]), m = createMatch([A, B], { cpu: [true, true], random }), one = createBrain(A, how, random), two = createBrain(B, how, random);
    m.start();
    let t = 0;
    for (; m.phase !== 'done' && t < 400; t += DT) {
      m.update(DT, [one(DT, B, m), two(DT, A, m)]);
      for (const f of [A, B]) assert.ok(Number.isFinite(f.x + f.z + f.yaw + f.health) && boardsAt(f.x, f.z).depth > 0.2, `${f.def.id} is on the ice`);
    }
    assert.equal(m.phase, 'done', `${A.def.id} and ${B.def.id}`);
    assert.ok(m.wins[m.winner] === 2);
  }
});
