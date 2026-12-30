/**
 * The fighters: who they are, how they fight, and what they wear (the engine's hockey player's choices, people/hockey). All of
 * them, and all of their teams, are made up. `speed`, `power`, `chin`, `lungs` and `weight` are about 1; `style` leans the
 * computer's choices when it plays them (ai.js).
 */
const build = (Muscle, Mass, Height, more = {}) => ({ Muscle, Mass, Height, ...more });
const skater = (gear = {}) => ({ Kit: 'Skater', Face: 'None', 'Visor tint': 'Clear', Pads: 'Standard', Gloves: 'Four-roll', Letter: 'None', Skates: 'Pro', ...gear });

// The engine's team presets supply colors. The club picks the cut and the art separately.
export const UNIFORMS = Object.freeze({
  Reds: { Crest: 'Wing', Stripes: 'Classic', Pants: 'Side stripe' },
  Lumberjacks: { Crest: 'Sticks', Stripes: 'Yoke', Socks: 'Bold' },
  Embers: { Crest: 'Flame', Stripes: 'Bold', Collar: 'V-neck' },
  Icebreakers: { Crest: 'Bolt', Stripes: 'Yoke', Pants: 'Panel' },
  Polars: { Crest: 'Claws', Stripes: 'Classic', Collar: 'V-neck' },
  Amethysts: { Crest: 'Gem', Stripes: 'Bold', Pants: 'Side stripe' },
  Pond: { Crest: 'Peak', Stripes: 'None', Socks: 'Plain' },
  League: { Crest: 'Star', Stripes: 'Classic', Pants: 'Panel' },
});

function inUniform(c) {
  const { Crest, ...trim } = UNIFORMS[c.from];
  // A custom gem uses the same printed patches as the stock emblems (see crests.js).
  const gear = { ...trim, Decals: 'Both', ...c.design.gear, Crest: Crest === 'Gem' ? 'Star' : Crest };
  return Object.freeze({ ...c, design: { ...c.design, gear } });
}

export const CAST = Object.freeze([
  { id: 'brannigan', name: 'Dougie Brannigan', short: 'Brannigan', title: 'Mayor of the Penalty Box', from: 'Reds', hue: '#d0243a', shoots: 'left', style: {}, taunt: 'yell',
    blurb: 'Two goals in nine seasons. Both went in off his face. They retired his seat in the box instead of his number.',
    health: 100, speed: 1, power: 1, chin: 1, lungs: 1, weight: 1,
    design: { team: 'Reds', number: 24, nameplate: 'BRANNIGAN', hairStyle: 'buzz', beard: 'stubble', scar: 'brow', eyes: 'lightblue', features: build(0.18, 0.16, 1.9, { Jaw: 0.5, Chin: 0.35, 'Nose width': 0.45, 'Nose bridge': 0.4, 'Brow slope': 0.25, 'Half smile': 0.8, 'Eye size': -0.2, Freckles: 0.62, 'Brow thickness': 0.5 }), gear: skater({ Letter: 'A', Pads: 'Heavy' }), colors: { Brows: '#573325', Skin: '#ffe0cc', Hair: '#5b3a24' } } },
  { id: 'tibbets', name: 'Moose Tibbets', short: 'Tibbets', title: 'The Falling Tree', from: 'Lumberjacks', hue: '#1c8a5c', shoots: 'right', style: { heavy: 1.8, grab: 1.2, check: 0.8 }, taunt: 'yell',
    blurb: 'Learned to skate at nineteen, on a dare. Has not learned to stop. Nobody has asked him to.',
    health: 114, speed: 0.88, power: 1.18, chin: 1.1, lungs: 0.85, weight: 1.3,
    design: { team: 'Lumberjacks', number: 44, nameplate: 'TIBBETS', hairStyle: 'curls', beard: 'full', eyes: 'brown', features: build(0.24, 0.32, 2.02, { Jaw: 0.55, 'Face shape': -0.28, 'Nose width': 0.55, Cheekbones: -0.3, 'Brow height': -0.3, 'Lip volume': -0.3, 'Eye spacing': 0.3, Age: 0.32, Cheeks: 0.45, 'Neck size': 0.25 }), gear: skater({ Pads: 'Heavy', Skates: 'Classic' }), colors: { Beard: '#442714', Skin: '#ffd9c2', Hair: '#3a2415' } } },
  { id: 'boulanger', name: 'Frenchy Boulanger', short: 'Boulanger', title: 'The Pest', from: 'Embers', hue: '#ff6a1c', shoots: 'left', style: { cover: 1.3, heavy: 0.7, grab: 0.6 }, taunt: 'dance',
    blurb: 'Has never started a fight in his life. Ask him. He will tell you while you are being held back.',
    health: 90, speed: 1.14, power: 0.88, chin: 0.92, lungs: 1.25, weight: 0.85,
    design: { team: 'Embers', number: 13, nameplate: 'BOULANGER', hairStyle: 'ponytail', beard: 'pencil', mole: 'lip', eyes: 'brown', features: build(0.02, -0.06, 1.78, { Jaw: -0.4, Chin: 0.2, 'Nose bridge': 0.55, Cheekbones: 0.5, Smile: 0.4, 'Half smile': 1, 'Brow height': 0.4, 'Face shape': 0.25, Cheeks: -0.5, 'Nose length': 0.4 }), gear: skater({ Gloves: 'Tapered', Pads: 'Light' }), colors: { Eyes: '#618c65', Skin: '#ecc3a2', Hair: '#1e1713' } } },
  { id: 'grom', name: 'Sasha Grom', short: 'Grom', title: 'Quiet Thunder', from: 'Icebreakers', hue: '#3a76d8', shoots: 'right', style: { heavy: 1.4, check: 1.3 }, taunt: 'bow',
    blurb: 'Has said four words since the trade. Two were “no.” One was “sorry,” to a referee, beforehand.',
    health: 104, speed: 0.98, power: 1.1, chin: 1.04, lungs: 0.95, weight: 1.12,
    design: { team: 'Icebreakers', number: 71, nameplate: 'GROM', hairStyle: 'buzz', scar: 'cheek', beard: 'chevron', eyes: 'bluegreen', features: build(0.22, 0.14, 1.95, { Jaw: 0.3, Chin: 0.5, Cheekbones: 0.55, 'Brow slope': 0.45, 'Brow height': -0.4, 'Eye size': -0.4, 'Mouth width': -0.35, 'Lip volume': -0.4, Forehead: 0.5, 'Brow thickness': 0.75 }), gear: skater({ Helmet: 'Matte', Pads: 'Heavy' }), colors: { Brows: '#745331', Skin: '#fff0e6', Hair: '#b99b6a' } } },
  { id: 'snell', name: 'Lars Snell', short: 'Snell', title: 'The Gentleman', from: 'Polars', hue: '#58a9dc', shoots: 'left', style: { cover: 1.9, heavy: 0.9 }, taunt: 'bow',
    blurb: 'Folds his gloves before he drops them. Slips more punches than he throws, and sends flowers.',
    health: 96, speed: 1.06, power: 0.97, chin: 0.98, lungs: 1.12, weight: 0.95,
    design: { team: 'Polars', number: 6, nameplate: 'SNELL', hairStyle: 'quiff', beard: 'vanDyke', eyes: 'lightblue', features: build(0.08, 0, 1.88, { Jaw: -0.1, Chin: 0.1, 'Nose width': -0.4, 'Face shape': 0.3, 'Brow height': 0.3, Smile: 0.15, Cheekbones: 0.35, 'Eye tilt': 0.25, 'Brow thickness': -0.3 }), gear: skater({ Gloves: 'Tapered', Letter: 'C' }), colors: { Beard: '#ac753c', Brows: '#856035', Skin: '#fff0e4', Hair: '#d8b878' } } },
  { id: 'okafor', name: 'Tiny Okafor', short: 'Okafor', title: 'Eclipse', from: 'Amethysts', hue: '#8a4fd8', shoots: 'right', style: { grab: 1.7, heavy: 1.3, check: 0.8 }, taunt: 'yell',
    blurb: 'Six foot eleven on skates. The linesmen break up his fights by asking nicely, from over there.',
    health: 118, speed: 0.86, power: 1.15, chin: 1.12, lungs: 0.88, weight: 1.4,
    design: { team: 'Amethysts', number: 99, nameplate: 'OKAFOR', hairStyle: 'cornrows', beard: 'goatee', eyes: 'brown', features: build(0.24, 0.26, 2.1, { Jaw: 0.35, 'Nose width': 0.55, 'Lip volume': 0.55, 'Mouth width': 0.3, 'Brow height': -0.2, Cheekbones: 0.2, 'Neck size': 0.35, 'Arm size': 0.25 }), gear: skater({ Pads: 'Heavy' }), colors: { Eyes: '#815139', Skin: '#8a5a3c', Hair: '#120d0b' } } },
  { id: 'moretti', name: 'Danny Moretti', short: 'Moretti', title: 'Low Bridge', from: 'Reds', hue: '#d0243a', shoots: 'left', hip: true, style: { check: 2.4, heavy: 0.9 }, taunt: 'wave',
    blurb: 'Grew up over a trucking depot and hits like something that came out of it. Watch the hip. It is always the hip.',
    health: 97, speed: 1.1, power: 1, chin: 0.96, lungs: 1.1, weight: 1,
    design: { team: 'Reds', number: 5, nameplate: 'MORETTI', hairStyle: 'receding', beard: 'muttonChops', scar: 'chin', eyes: 'brown', features: build(0.14, 0.08, 1.83, { Hips: 0.1, Jaw: 0.15, 'Nose width': 0.3, 'Nose bridge': 0.55, 'Brow slope': -0.35, 'Lip volume': 0.3, 'Half smile': 0.6, 'Eye spacing': -0.35, Age: 0.38, 'Nose length': 0.35 }), gear: skater({ Helmet: 'Metallic' }), colors: { Brows: '#211610', Skin: '#edc4a0', Hair: '#17110e' } } },
  { id: 'halvorsen', name: 'Kid Halvorsen', short: 'Halvorsen', title: 'Undrafted', from: 'Icebreakers', hue: '#3a76d8', shoots: 'right', style: { check: 1.3, cover: 0.7 }, taunt: 'dance',
    blurb: 'Nineteen. Has not been hit hard enough to know better. Everyone in the building would like to help.',
    health: 88, speed: 1.17, power: 0.92, chin: 0.88, lungs: 1.35, weight: 0.88,
    design: { team: 'Icebreakers', number: 11, nameplate: 'HALVORSEN', hairStyle: 'curls', mole: 'eye', eyes: 'bluegreen', features: build(0.02, -0.04, 1.82, { Jaw: -0.5, Chin: -0.4, 'Eye size': 0.5, 'Brow height': 0.5, 'Nose width': -0.3, Smile: 0.3, 'Lip volume': 0.2, Cheekbones: -0.35, Freckles: 0.9, Cheeks: 0.52 }), gear: skater({ Gloves: 'Tapered', Face: 'Visor', Pads: 'Light' }), colors: { Brows: '#956037', Skin: '#fff2ea', Hair: '#c08a4a' } } },
  { id: 'fennimore', name: 'Red Fennimore', short: 'Fennimore', title: 'Laundry Service', from: 'Lumberjacks', hue: '#1c8a5c', shoots: 'left', style: { grab: 2.2, heavy: 1.2 }, taunt: 'yell',
    blurb: 'If he gets a hand on your sweater, you will see the inside of it. He has a drawer full of nameplates.',
    health: 108, speed: 1, power: 1.07, chin: 1.1, lungs: 1.05, weight: 1.2,
    design: { team: 'Lumberjacks', number: 17, nameplate: 'FENNIMORE', hairStyle: 'long', beard: 'handlebar', scar: 'eye', eyes: 'bluegreen', features: build(0.2, 0.18, 1.88, { Jaw: 0.45, 'Face shape': -0.2, 'Nose width': 0.35, Cheekbones: 0.3, 'Brow slope': 0.4, 'Eye size': -0.25, 'Mouth width': 0.5, Freckles: 0.44, Age: 0.2 }), gear: skater({ Skates: 'Classic' }), colors: { Beard: '#b44e21', Brows: '#7a2e1a', Skin: '#ffeade', Hair: '#a8431c' } } },
  { id: 'rivers', name: 'Leon Rivers', short: 'Rivers', title: 'The Night Bus', from: 'Amethysts', hue: '#8a4fd8', shoots: 'left', style: { check: 1.8, cover: 1.45, grab: 0.55 }, taunt: 'wave',
    blurb: 'Drives the last bus home from the rink. Knows where every player gets off. Sometimes it is a stop early.',
    health: 99, speed: 1.09, power: 0.96, chin: 0.97, lungs: 1.24, weight: 1.04,
    design: { team: 'Amethysts', number: 38, nameplate: 'RIVERS', hairStyle: 'locs', beard: 'stubble', eyes: 'brown', features: build(0.12, 0.05, 1.92, { Jaw: -0.18, 'Eye tilt': 0.35, 'Nose width': 0.3, 'Lip volume': 0.4, Smile: 0.25, Age: 0.26 }), gear: skater({ Helmet: 'Matte', Letter: 'A', Face: 'Visor', 'Visor tint': 'Ice', Pads: 'Light' }), colors: { Skin: '#a56a4f', Hair: '#211517', Eyes: '#91633c' } } },
  { id: 'sato', name: 'Kenji Sato', short: 'Sato', title: 'The Receipt', from: 'Embers', hue: '#ff6a1c', shoots: 'right', style: { cover: 1.85, heavy: 1.35, check: 0.5 }, taunt: 'bow',
    blurb: 'Keeps a notebook of every cheap shot he takes. Tonight he has a bookmark in the middle of March.',
    health: 94, speed: 1.04, power: 1.08, chin: 0.94, lungs: 1.14, weight: 0.94,
    design: { team: 'Embers', number: 82, nameplate: 'SATO', hairStyle: 'mohawk', eyes: 'brown', scar: 'lip', piercings: { browL: 'barbell' }, features: build(0.15, 0.02, 1.81, { Jaw: 0.35, Cheekbones: 0.48, 'Brow slope': 0.4, 'Eye tilt': 0.4, 'Nose bridge': -0.24 }), gear: skater({ Helmet: 'None', Gloves: 'Tapered', Steel: 'Black' }), colors: { Skin: '#f4cbb0', Hair: '#c6421a', Brows: '#261613', Jewelry: '#e2c17e' } } },
  { id: 'doyle', name: 'Ned Doyle', short: 'Doyle', title: 'The Harbor Master', from: 'Polars', hue: '#58a9dc', shoots: 'right', style: { grab: 1.95, heavy: 1.25, check: 0.6, cover: 0.85 }, taunt: 'yell',
    blurb: 'Spent fifteen years tying up freighters in a crosswind. On a calm night he can tie up an entire line.',
    health: 110, speed: 0.91, power: 1.09, chin: 1.1, lungs: 0.97, weight: 1.23,
    design: { team: 'Polars', number: 55, nameplate: 'DOYLE', hairStyle: 'buzz', beard: 'full', eyes: 'bluegreen', scar: 'brow', features: build(0.21, 0.24, 1.97, { Chin: 0.4, Cheeks: 0.33, 'Nose bridge': 0.38, 'Brow thickness': 0.65, Age: 0.6, Freckles: 0.45 }), gear: skater({ Helmet: 'Metallic', Pads: 'Heavy', Skates: 'Classic', 'Sock tape': 'Black' }), colors: { Skin: '#f8d6ba', Hair: '#71564d', Beard: '#9d8071', Brows: '#694538' } } },
  { id: 'pike', name: 'Gord Pike', short: 'Pike', title: 'The Old Pond', from: 'Pond', hue: '#c9a572', shoots: 'right', unlock: 1, style: { cover: 1.5, heavy: 1.3, grab: 1.2 }, taunt: 'wave',
    blurb: 'Played when helmets were for goalies’ mothers. Sixty-one years old. Will go you right now.',
    health: 98, speed: 0.93, power: 1.14, chin: 1.14, lungs: 0.82, weight: 1.05,
    design: { team: 'Pond', number: 9, nameplate: 'PIKE', hairStyle: 'receding', beard: 'walrus', scar: 'cheek', eyes: 'lightblue', features: build(0.1, 0.12, 1.84, { Jaw: 0.1, Chin: 0.55, 'Nose width': 0.5, 'Nose bridge': 0.5, Cheekbones: 0.55, 'Lip volume': -0.55, 'Eye size': -0.45, 'Brow height': -0.35, Age: 0.98, Cheeks: -0.5, 'Ear size': 0.3 }), gear: skater({ Helmet: 'None', Pads: 'Light', Skates: 'Classic', Collar: 'Laced' }), colors: { Brows: '#87786b', Skin: '#f3cdb4', Hair: '#c9c9c6' } } },
  { id: 'wozniak', name: 'Stan Wozniak', short: 'Wozniak', title: 'The Goalie', from: 'Polars', hue: '#58a9dc', shoots: 'left', goalie: true, unlock: 2, style: { check: 0.2, grab: 1.2, heavy: 1.5 }, taunt: 'yell',
    blurb: 'Skated two hundred feet to be here. It took a while. Do not make him have come for nothing.',
    health: 116, speed: 0.84, power: 1.08, chin: 1.2, lungs: 0.95, weight: 1.3,
    design: { team: 'Polars', number: 1, nameplate: 'WOZNIAK', hairStyle: 'mohawk', beard: 'soulPatch', scar: 'brow', eyes: 'brown', features: build(0.06, 0.12, 1.9, { Jaw: 0.2, 'Nose width': 0.4, 'Eye size': 0.3, 'Brow slope': -0.3, 'Face shape': -0.2, 'Brow thickness': 0.65, 'Ear angle': 0.4 }), gear: { Kit: 'Goalie', 'Mask paint': 'Stripes', 'Leg pads': 'Bars', Face: 'Cage', Pads: 'Standard', Gloves: 'Tapered', Letter: 'None', Skates: 'Pro' }, colors: { Eyes: '#637c80', Skin: '#ffdcc6', Hair: '#4a3020' } } },
  { id: 'grimm', name: 'The Commissioner', short: 'Commish', title: 'Chairman of the Boards', from: 'League', hue: '#d8b25a', shoots: 'right', boss: true, unlock: 1, style: { check: 1.4, heavy: 1.4, grab: 1.3, cover: 1.4 }, taunt: 'bow',
    blurb: 'You have been summoned to a hearing. It is at center ice. He has brought his own skates.',
    health: 112, speed: 1.04, power: 1.14, chin: 1.12, lungs: 1.15, weight: 1.2,
    design: { team: 'Embers', number: 1, nameplate: 'COMMISH', hairStyle: 'quiff', mole: 'cheek', eyes: 'lightblue', features: build(0.22, 0.14, 1.96, { Jaw: 0.5, Chin: 0.45, 'Brow slope': 0.5, 'Brow height': -0.35, 'Nose bridge': 0.35, Smile: -0.18, 'Half smile': -0.5, 'Lip volume': -0.45, 'Eye size': -0.3, Cheekbones: 0.4, Age: 0.77, 'Nose length': 0.5, Cheeks: -0.6 }), gear: skater({ Helmet: 'None', Letter: 'C', Steel: 'Gold', Pads: 'Heavy' }), colors: { Brows: '#55535c', Eyes: '#97a6ad', Skin: '#ffe6d6', Hair: '#dedede', Jersey: '#101114', Trim: '#d8b25a', Stripe: '#d8b25a', Crest: '#d8b25a', Numbers: '#ffffff' } } },
].map(inUniform));

export const castById = (id) => CAST.find((c) => c.id === id) ?? CAST[0];
export const isUnlocked = (c, titles) => (c.unlock ?? 0) <= titles;

/** What each team's sweaters are, for the bench, the clock and the bar over his health. */
export const TEAM_COLORS = Object.freeze({ Reds: '#b3182a', Lumberjacks: '#0f4a34', Embers: '#23252c', Icebreakers: '#12305c', Polars: '#dfe6ec', Amethysts: '#46207a', Pond: '#cdb88c', League: '#101114' });
/** One team against itself (or a man against himself) comes out in the other sweater: a practice one, in gray. */
export const PRACTICE = Object.freeze({ Jersey: '#8b939c', Trim: '#ffffff', Stripe: '#2b3038', Numbers: '#ffffff', Helmet: '#2b3038', Pants: '#2b3038', Socks: '#8b939c', Gloves: '#2b3038', Crest: '#202936', Mask: '#2b3038', 'Pad marks': '#8b939c' });
