import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { MARK_COLORS, MARK_LIMITS, MARKS } from 'madness-engine/people/hero/marks';
import { HERO_BEARDS } from 'madness-engine/people/hero/beard';
import { BODY_ART } from 'madness-engine/people/hero/creator';
import { HOCKEY_PLAYS } from 'madness-engine/people/hockey/plays';
import { HOCKEY_GEAR, HOCKEY_TEAMS, HOCKEY_COLORS } from 'madness-engine/people/hockey';
import { EMBLEM_NAMES } from 'madness-engine/people/athlete/art';
import { CAST, TEAM_COLORS, UNIFORMS, castById, isUnlocked } from '../src/cast.js';
import { FINISHERS, MOVES, finisherById } from '../src/moves.js';
import { NETS, RINK, boardsAt, hold } from '../src/plan.js';
import { buy, checkSave, freshSave } from '../src/save.js';

test('everyone in the cast is whole', () => {
  assert.equal(new Set(CAST.map((c) => c.id)).size, CAST.length);
  for (const c of CAST) {
    assert.ok(c.name && c.short && c.title && c.blurb, c.id);
    assert.ok(HOCKEY_TEAMS[c.design.team]);
    for (const [k, v] of Object.entries(c.design.gear)) assert.ok(HOCKEY_GEAR[k]?.includes(v), `${c.id}: ${k} ${v}`);
    assert.ok(TEAM_COLORS[c.from], `${c.id}: a color for ${c.from}`);
    assert.ok(Number.isInteger(c.design.number), `${c.id}: a whole number on his back`);
    for (const k of ['health', 'speed', 'power', 'chin', 'lungs', 'weight']) assert.ok(c[k] > 0, `${c.id} ${k}`);
    assert.ok(existsSync(new URL(`../public/portraits/${c.id}.webp`, import.meta.url)), `${c.id} has a portrait`);
  }
  assert.equal(castById('nobody'), CAST[0]);
  assert.ok(CAST.filter((c) => isUnlocked(c, 0)).length >= 8, 'enough of them for a first season');
  assert.equal(CAST.filter((c) => c.boss).length, 1);
});

test('every move and finisher is one the engine can pose', () => {
  for (const [id, m] of Object.entries(MOVES)) if (m.play) assert.ok(HOCKEY_PLAYS[m.play], `${id}: ${m.play}`);
  assert.equal(new Set(FINISHERS.map((f) => f.id)).size, FINISHERS.length);
  for (const f of FINISHERS) assert.equal(finisherById(f.id), f);
  assert.ok(FINISHERS.some((f) => !f.cost), 'one to start with');
});

test('nobody leaves the rink', () => {
  assert.ok(boardsAt(0, 0).depth > 5);
  for (let i = 0; i < 400; i++) {
    const a = i * 2.4, r = (i % 40) * 1.4, p = hold(r * Math.cos(a), r * Math.sin(a), 0.42), b = boardsAt(p.x, p.z);
    assert.ok(b.depth > 0.41, `in off the boards at ${p.x}, ${p.z}`);
    assert.ok(Math.abs(Math.hypot(b.nx, b.nz) - 1) < 1e-6);
  }
  // (Or stands in a net.)
  assert.equal(NETS.length, 2);
  assert.ok(hold(RINK.goalLine + 0.3, 0, 0.42).hit);
});

test('a save survives anything', () => {
  for (const bad of [null, 5, 'x', [], { minutes: 'lots', finishers: 7, settings: { time: 13, music: 9, rounds: 99, difficulty: 'toString' } }]) {
    const s = checkSave(bad);
    assert.ok(s.minutes >= 0 && s.finishers.includes('lights') && [30, 60, 90, 0].includes(s.settings.time) && s.settings.music <= 1 && s.settings.rounds <= 3 && s.settings.difficulty === 'veteran');
  }
  const s = { ...freshSave(), minutes: 123, titles: 2, champions: ['grom', 'nobody'] };
  assert.deepEqual(checkSave(JSON.parse(JSON.stringify(s))).champions, ['grom']);
  assert.equal(checkSave(s).minutes, 123);
});

test('finishers are paid for in penalty minutes', () => {
  const s = freshSave(), f = finisherById('dental');
  assert.ok(!buy(s, f));
  s.minutes = f.cost + 1;
  assert.ok(buy(s, f));
  assert.equal(s.minutes, 1);
  assert.ok(s.finishers.includes('dental'));
  s.minutes = 999;
  buy(s, f);
  assert.equal(s.minutes, 999, 'and only once');
});

test('every club has distinct art on its sweater and helmet, shared by teammates', () => {
  const clubs = [...new Set(CAST.map((c) => c.from))];
  const emblems = clubs.map((club) => UNIFORMS[club].Crest);
  assert.equal(new Set(emblems).size, clubs.length);
  for (const { from, design } of CAST) {
    const crest = UNIFORMS[from].Crest;
    assert.ok(crest === 'Gem' || EMBLEM_NAMES.includes(crest));
    assert.equal(design.gear.Crest, crest === 'Gem' ? 'Star' : crest);
    assert.equal(design.gear.Decals, 'Both');
  }
});

test('the creator accepts the colors, marks, and jewelry of every skater', () => {
  for (const { id, design } of CAST) {
    for (const [k, v] of Object.entries(design.colors)) {
      assert.ok(['Skin', 'Hair'].includes(k) || k in MARK_COLORS || k in HOCKEY_COLORS, `${id}: the color of ${k}`);
      assert.match(v, /^#[0-9a-f]{6}$/i);
    }
    if (design.beard) assert.ok(HERO_BEARDS.includes(design.beard), id);
    for (const [k, options] of Object.entries(MARKS)) if (design[k]) assert.ok(options.includes(design[k]), id);
    for (const [k, [lo, hi]] of Object.entries(MARK_LIMITS)) {
      const v = design.features[k];
      if (v != null) assert.ok(v >= lo && v <= hi, `${id}: ${k}`);
    }
    for (const [kind, [, validate]] of Object.entries(BODY_ART)) {
      for (const [spot, v] of Object.entries(design[kind] ?? {})) assert.doesNotThrow(() => validate(spot, v), id);
    }
  }
});

test('the new skaters can start immediately and resume from a save', () => {
  for (const id of ['rivers', 'sato', 'doyle']) {
    const c = castById(id);
    assert.equal(c.id, id);
    assert.ok(isUnlocked(c, 0));
    const s = checkSave({ ...freshSave(), fighter: id, champions: [id] });
    assert.equal(s.fighter, id);
    assert.deepEqual(s.champions, [id]);
  }
});

test('the cast wears a spread of haircuts, with no one style crowding the rest', () => {
  const counts = {};
  for (const { design } of CAST) counts[design.hairStyle] = (counts[design.hairStyle] ?? 0) + 1;
  assert.ok(Object.keys(counts).length >= 12, JSON.stringify(counts));
  for (const [style, n] of Object.entries(counts)) assert.ok(n <= 2, `${style} is worn ${n} times`);
  for (const style of ['curls', 'mohawk']) assert.ok((counts[style] ?? 0) <= 1, `${style} is worn ${counts[style]} times`);
});
