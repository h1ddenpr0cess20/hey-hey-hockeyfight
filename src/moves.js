/**
 * What can be thrown: each on one of the engine's hockey plays, which says how long it takes, when it lands and from how far
 * (plays.js there); and the finishers. Damage is out of a hundred; `wind` is what it costs, `heat` what the crowd thinks of it.
 */
import { HOCKEY_PLAYS } from 'madness-engine/people/hockey/plays';

const move = (play, o) => { const p = HOCKEY_PLAYS[play]; return Object.freeze({ play, seconds: p.seconds, contact: p.contact, reach: p.reach, pace: 1, damage: 5, legs: 8, wind: 6, heat: 4, lunge: 0.5, ...o }); };
export const MOVES = Object.freeze({
  jab: move('jab', { name: 'Jab', pace: 1.3, damage: 4, legs: 7, wind: 5, heat: 4, lunge: 0.55 }),
  cross: move('hook', { name: 'Hook', pace: 1.45, damage: 6.5, legs: 12, wind: 7, heat: 6, lunge: 0.45 }),
  haymaker: move('overhand', { name: 'Haymaker', pace: 0.92, damage: 14, legs: 36, wind: 15, heat: 12, heavy: true, lunge: 0.85 }),
  uppercut: move('uppercut', { name: 'Uppercut', pace: 0.98, damage: 13, legs: 40, wind: 15, heat: 12, heavy: true, lunge: 0.4 }),
  hook: move('hook', { name: 'Hook', pace: 1.25, damage: 6, legs: 9, wind: 6, heat: 5, lunge: 0.3 }),
  overhand: move('overhand', { name: 'Overhand', pace: 1.2, damage: 7, legs: 11, wind: 7, heat: 6, lunge: 0.3 }),
  grab: move('grab', { name: 'Grab', pace: 1.25, damage: 0, legs: 0, wind: 4, heat: 2, grabs: true, lunge: 0.75 }),
  takedown: move('takedown', { name: 'Takedown', damage: 12, legs: 100, wind: 22, heat: 14, heavy: true, throws: true, lunge: 0.2 }),
  frenzy: move('flurry', { name: 'The Frenzy', pace: 1.35, damage: 5.5, legs: 10, wind: 0, heat: 0, lunge: 0.6, sure: true, blows: 6 }),
  check: move('check', { name: 'Body Check', damage: 9, legs: 60, wind: 14, heat: 14, heavy: true, body: true, reach: 1.0, lunge: 1.5 }),
  hipcheck: move('hipcheck', { name: 'Hip Check', damage: 11, legs: 80, wind: 18, heat: 18, heavy: true, body: true, reach: 0.95, lunge: 1.5 }),
});

/** How the last one is ended: what is thrown, one after another, and how each is taken. `cost` in penalty minutes. */
const blow = (play, takes, o = {}) => ({ play, takes, pace: 1, ...o });
export const FINISHERS = Object.freeze([
  { id: 'lights', name: 'Lights Out', cost: 0, blurb: 'One right hand, from the parking lot.', blows: [blow('overhand', 'fall', { pace: 0.8, last: true })] },
  { id: 'mercy', name: 'He’s Had Enough', cost: 0, mercy: true, blurb: 'Let him go. His mother is watching. The crowd would have liked more.', blows: [] },
  { id: 'dental', name: 'Dental Plan', cost: 60, blurb: 'Two to loosen it and an uppercut for the tooth fairy.', teeth: true, blows: [blow('hook', 'rocked', { pace: 1.3 }), blow('hook', 'rocked', { pace: 1.3, side: 'left' }), blow('uppercut', 'fall', { pace: 0.8, last: true })] },
  { id: 'nap', name: 'Nap Time', cost: 90, blurb: 'A fistful of sweater, and down he goes.', blows: [blow('overhand', 'rocked', { pace: 1.1 }), blow('takedown', 'fall', { pace: 0.95, last: true })] },
  { id: 'jersey', name: 'Laundry Day', cost: 150, blurb: 'Hold the sweater. Do the washing. Six spins and a rinse.', clinch: true, blows: [...Array.from({ length: 5 }, (_, i) => blow(i % 2 ? 'uppercut' : 'hook', 'rocked', { pace: 1.7 })), blow('overhand', 'fall', { pace: 0.8, last: true })] },
  { id: 'freight', name: 'Freight Train', cost: 220, blurb: 'Back up. Way up. Then come through the station without stopping.', run: 7.5, blows: [blow('check', 'fall', { pace: 1, last: true, body: true })] },
  { id: 'hip', name: 'Low Bridge', cost: 260, blurb: 'The hip check your grandfather still talks about.', run: 5.5, blows: [blow('hipcheck', 'fall', { pace: 0.9, last: true, body: true })] },
  { id: 'forever', name: 'Five for Fighting', cost: 400, blurb: 'One for every minute.', teeth: true, blows: [...['left', 'right', 'left', 'right'].map((side, i) => blow(i === 3 ? 'uppercut' : 'overhand', 'rocked', { pace: 1.35, side })), blow('overhand', 'fall', { pace: 0.7, last: true })] },
].map(Object.freeze));
export const finisherById = (id) => FINISHERS.find((f) => f.id === id) ?? FINISHERS[0];
