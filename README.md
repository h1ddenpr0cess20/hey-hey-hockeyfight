# Hey, Hey, Hockey Fight!

An on-ice brawler built on the [Madness Engine](https://github.com/h1ddenpr0cess20/madness-engine): its hockey players and their gear, its referee, and its animated crowd, in a full rink.

The gloves come off, the referee stands back, and two men sort it out. Skate, circle, grab a fistful of sweater, throw him into the boards. Helmets come off, noses bleed, and if the building likes you, somebody throws an octopus.

```bash
npm install
```

```bash
npm run dev
```

## Modes

- **Season**: pick a man and fight eight, the last of them the Commissioner. Winning it lets someone new into the cast.
- **Exhibition**: you against anyone you like.
- **Versus**: two players, on two controllers, a controller and the keyboard, or one keyboard with a side each (see below).
- **Bench Clearer**: all of them, one at a time, until you go down.
- **Locker Room**: finishers, paid for in penalty minutes served.
- **Options**: difficulty, periods to win, period length, volume, blood, screen shake, the referee and graphics.

Medium and High add color grading, bloom and sharpening. High adds contact shadows. Low skips those effects. Hits on the glass, gloves and helmets move with the skaters in the stereo field as you turn the camera.

127 recorded calls cover all 15 players, from the glove drop to a last-second comeback. The announcer can call a hip check, a flying helmet, a Frenzy or a specific finisher. Calls rotate across rematches. In Options, set **Announcer** to zero to keep just the rink sounds and music. **Effects** controls the crowd and rink sounds independently of the announcer. The crowd and music dip briefly during calls. The master mute silences all three.

## The cast

Twelve of the fifteen fighters are available from the start. Each club wears its own crest. In a same-team matchup, the second player keeps the club crest on a gray practice sweater.

| Fighter | Title | Team |
| --- | --- | --- |
| Dougie Brannigan | Mayor of the Penalty Box | Reds |
| Moose Tibbets | The Falling Tree | Lumberjacks |
| Frenchy Boulanger | The Pest | Embers |
| Sasha Grom | Quiet Thunder | Icebreakers |
| Lars Snell | The Gentleman | Polars |
| Tiny Okafor | Eclipse | Amethysts |
| Danny Moretti | Low Bridge | Reds |
| Kid Halvorsen | Undrafted | Icebreakers |
| Red Fennimore | Laundry Service | Lumberjacks |
| Leon Rivers | The Night Bus | Amethysts |
| Kenji Sato | The Receipt | Embers |
| Ned Doyle | The Harbor Master | Polars |

Met by winning the Season:

| Titles | Fighter | Title |
| --- | --- | --- |
| 1 | Gord Pike | The Old Pond |
| 1 | The Commissioner | Chairman of the Boards (boss) |
| 2 | Stan Wozniak | The Goalie |

Danny Moretti's body check is a hip check.

## Fighting

Near him you square up and circle; further off you are on the open ice, and it takes room to stop. You have wind as well as health: throw too much and your arms go. A cover put up just as a punch comes slips it, and leaves him wide open. A grab goes through a cover. Win the crowd and the **Frenzy** lets go a run of punches. The knockout that settles it leaves him out on his feet: **Haymaker** ends it your way, **Grab** lets him go.

| Action | Keyboard | Controller (by position) |
| --- | --- | --- |
| Skate | WASD or arrows | Left stick |
| Jab | J (or Z) | West |
| Haymaker; a body check at speed | K (or X) | North |
| Grab his sweater | L (or V) | East |
| Dodge; a burst of speed in the open | Space | South |
| Cover up (hold) | Shift | Right bumper or trigger |
| The Frenzy | U | Left trigger |
| Work the crowd | T | Left bumper |
| Camera | Q / E turn, right-drag turn and tilt, wheel or + / − zoom, C reset | Right stick turn and tilt, click to reset, d-pad up / down zoom |
| Pause | Esc or P | Start |
| Moves | Tab | Back / Select |
| Mute | M | |

With hold of each other, the same buttons throw a right over the top, an uppercut, a takedown, and a shove to get him off. Skate to haul him about.

Versus on one keyboard:

| Action | Player one | Player two |
| --- | --- | --- |
| Skate | WASD | Arrows |
| Jab | F | , |
| Haymaker | G | . |
| Grab | H | / |
| Dodge | Space | Right Ctrl |
| Cover up (hold) | Left Shift | Right Shift |
| The Frenzy | R | ' |
| Work the crowd | T | ; |

On a phone or tablet there is a stick and buttons on the screen.

## Development

```bash
npm test
```

```bash
npm run build
```

- `npm test` runs the unit tests: the cast and the save, the rules of a fight, whole fights headless, posing two men together, and keeping two bodies out of each other.
- `node tools/sim.mjs random random 300 veteran` fights computer-controlled fights headless and reports how they went.
- `node tools/portraits.mjs` takes the cast's portraits again, from a running dev server.
- `node tools/bake-crowd.mjs` regenerates the animated stands and team benches from the skater and hockey player models.
- `?renderer=webgl` forces WebGL 2; `?lowres` draws at one pixel per CSS pixel.

Each skater is posed in a worker of his own. Within reach of each other the two workers trade poses first, and both work out how two bodies can stand there without either being in the other (`src/apart.js`).

The engine is pinned to a commit in `package.json`. Progress is kept in one browser save slot. The teams and the people are made up.
