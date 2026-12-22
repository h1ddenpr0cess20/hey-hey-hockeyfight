// Fights the computer against itself, without a page: how long periods last, what lands, who wins.
// node tools/sim.mjs [fighter] [fighter] [fights] [level]
import { CAST, castById } from '../src/cast.js';
import { createFighter } from '../src/fighter.js';
import { createBrain } from '../src/ai.js';
import { createMatch } from '../src/match.js';
import { DIFFICULTIES } from '../src/save.js';

const [ida = 'random', idb = 'random', fights = 40, level = 'veteran'] = process.argv.slice(2);
const pick = (id) => (id === 'random' ? CAST[Math.floor(Math.random() * CAST.length)] : castById(id)), tally = {}, wins = {}, played = {}, rounds = [];
let ends = 0;
for (let n = 0; n < fights; n++) {
  const A = createFighter(pick(ida)); let B; do B = createFighter(pick(idb)); while (ida === 'random' && B.def === A.def);
  let t = 0, began = 0;
  const m = createMatch([A, B], { cpu: [true, true], finishers: ['dental', 'freight'], emit: (name, d) => { tally[name] = (tally[name] ?? 0) + 1; if (name === 'fight') began = t; if (name === 'roundKo' || name === 'finish' || name === 'time') rounds.push(t - began); } });
  const ba = createBrain(A, DIFFICULTIES[level]), bb = createBrain(B, DIFFICULTIES[level]);
  m.start();
  while (m.phase !== 'done' && t < 400) { t += 1 / 60; m.update(1 / 60, [ba(1 / 60, B, m), bb(1 / 60, A, m)]); }
  if (m.phase === 'done') ends++;
  for (const f of [A, B]) played[f.def.id] = (played[f.def.id] ?? 0) + 1;
  const w = [A, B][m.winner]; if (w) wins[w.def.id] = (wins[w.def.id] ?? 0) + 1;
}
rounds.sort((x, y) => x - y);
console.log(`finished ${ends}/${fights}; a period lasts ${rounds[0]?.toFixed(1)}–${rounds.at(-1)?.toFixed(1)} s, usually ${rounds[rounds.length >> 1]?.toFixed(1)}`);
console.log(Object.fromEntries(Object.entries(tally).map(([k, v]) => [k, +(v / fights).toFixed(1)])));
console.log(Object.entries(played).map(([k, v]) => `${k} ${Math.round(100 * (wins[k] ?? 0) / v)}%`).join('  '));
