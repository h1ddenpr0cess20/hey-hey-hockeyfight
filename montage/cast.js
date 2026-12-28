/** Who fights: everybody in the game (src/cast.js), and the one ink each is printed in here, his team's. `bare`: he wears no helmet to lose. */
const INKS = { Reds: [0.86, 0.05, 0.16], Lumberjacks: [0, 0.48, 0.29], Embers: [1, 0.36, 0.04], Icebreakers: [0.05, 0.27, 0.8], Polars: [0, 0.6, 0.86], Amethysts: [0.46, 0.14, 0.76], Pond: [0.66, 0.4, 0.16], League: [0.9, 0.62, 0] };
const man = (id, name, team, bare = false) => Object.freeze({ id, name, team, bare, ink: INKS[team] });
export const FIGHTERS = Object.freeze([
  man('brannigan', 'Brannigan', 'Reds'), man('tibbets', 'Tibbets', 'Lumberjacks'), man('boulanger', 'Boulanger', 'Embers'), man('grom', 'Grom', 'Icebreakers'),
  man('snell', 'Snell', 'Polars'), man('okafor', 'Okafor', 'Amethysts'), man('moretti', 'Moretti', 'Reds'), man('halvorsen', 'Halvorsen', 'Icebreakers'),
  man('fennimore', 'Fennimore', 'Lumberjacks'), man('pike', 'Pike', 'Pond', true), man('wozniak', 'Wozniak', 'Polars'), man('grimm', 'Commissioner', 'League', true),
]);
export const fighter = (id) => FIGHTERS.find((f) => f.id === id);
/** Too near in color to tell one from the other in a print. */
export const alike = (a, b) => Math.hypot(...fighter(a).ink.map((v, i) => v - fighter(b).ink[i])) < 0.42;
