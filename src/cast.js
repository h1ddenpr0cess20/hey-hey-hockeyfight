/**
 * The fighters: who they are, how they fight, and what they wear (the engine's hockey player's choices, people/hockey). All of
 * them, and all of their teams, are made up. `speed`, `power`, `chin`, `lungs` and `weight` are about 1; `style` leans the
 * computer's choices when it plays them (ai.js).
 */
const build = (Muscle, Mass, Height, more = {}) => ({ Muscle, Mass, Height, ...more });
const skater = (gear = {}) => ({ Kit: 'Skater', Face: 'None', 'Visor tint': 'Clear', Pads: 'Standard', Gloves: 'Four-roll', Letter: 'None', Skates: 'Pro', ...gear });

export const CAST = Object.freeze([
  { id: 'brannigan', name: 'Dougie Brannigan', short: 'Brannigan', title: 'Mayor of the Penalty Box', from: 'Reds', hue: '#d0243a', shoots: 'left', style: {}, taunt: 'yell',
    blurb: 'Two goals in nine seasons. Both went in off his face. They retired his seat in the box instead of his number.',
    health: 100, speed: 1, power: 1, chin: 1, lungs: 1, weight: 1,
    design: { team: 'Reds', number: 24, nameplate: 'BRANNIGAN', hairStyle: 'crop', eyes: 'lightblue', features: build(0.18, 0.16, 1.9, { Jaw: 0.5, Chin: 0.35, 'Nose width': 0.45, 'Nose bridge': 0.4, 'Brow slope': 0.25, 'Half smile': 0.8, 'Eye size': -0.2 }), gear: skater({ Letter: 'A', Pads: 'Heavy' }), colors: { Skin: '#ffe0cc', Hair: '#5b3a24' } } },
  { id: 'tibbets', name: 'Moose Tibbets', short: 'Tibbets', title: 'The Falling Tree', from: 'Lumberjacks', hue: '#1c8a5c', shoots: 'right', style: { heavy: 1.8, grab: 1.2, check: 0.8 }, taunt: 'yell',
    blurb: 'Learned to skate at nineteen, on a dare. Has not learned to stop. Nobody has asked him to.',
    health: 114, speed: 0.88, power: 1.18, chin: 1.1, lungs: 0.85, weight: 1.3,
    design: { team: 'Lumberjacks', number: 44, nameplate: 'TIBBETS', hairStyle: 'quiff', eyes: 'brown', features: build(0.24, 0.32, 2.02, { Jaw: 0.55, 'Face shape': -0.28, 'Nose width': 0.55, Cheekbones: -0.3, 'Brow height': -0.3, 'Lip volume': -0.3, 'Eye spacing': 0.3 }), gear: skater({ Pads: 'Heavy', Skates: 'Classic' }), colors: { Skin: '#ffd9c2', Hair: '#3a2415' } } },
  { id: 'boulanger', name: 'Frenchy Boulanger', short: 'Boulanger', title: 'The Pest', from: 'Embers', hue: '#ff6a1c', shoots: 'left', style: { cover: 1.3, heavy: 0.7, grab: 0.6 }, taunt: 'dance',
    blurb: 'Has never started a fight in his life. Ask him. He will tell you while you are being held back.',
    health: 90, speed: 1.14, power: 0.88, chin: 0.92, lungs: 1.25, weight: 0.85,
    design: { team: 'Embers', number: 13, nameplate: 'BOULANGER', hairStyle: 'ponytail', eyes: 'brown', features: build(0.02, -0.06, 1.78, { Jaw: -0.4, Chin: 0.2, 'Nose bridge': 0.55, Cheekbones: 0.5, Smile: 0.4, 'Half smile': 1, 'Brow height': 0.4, 'Face shape': 0.25 }), gear: skater({ Gloves: 'Tapered', Pads: 'Light' }), colors: { Skin: '#ecc3a2', Hair: '#1e1713' } } },
  { id: 'grom', name: 'Sasha Grom', short: 'Grom', title: 'Quiet Thunder', from: 'Icebreakers', hue: '#3a76d8', shoots: 'right', style: { heavy: 1.4, check: 1.3 }, taunt: 'bow',
    blurb: 'Has said four words since the trade. Two were “no.” One was “sorry,” to a referee, beforehand.',
    health: 104, speed: 0.98, power: 1.1, chin: 1.04, lungs: 0.95, weight: 1.12,
    design: { team: 'Icebreakers', number: 71, nameplate: 'GROM', hairStyle: 'crop', eyes: 'bluegreen', features: build(0.22, 0.14, 1.95, { Jaw: 0.3, Chin: 0.5, Cheekbones: 0.55, 'Brow slope': 0.45, 'Brow height': -0.4, 'Eye size': -0.4, 'Mouth width': -0.35, 'Lip volume': -0.4 }), gear: skater({ Helmet: 'Matte', Pads: 'Heavy' }), colors: { Skin: '#fff0e6', Hair: '#b99b6a' } } },
  { id: 'snell', name: 'Lars Snell', short: 'Snell', title: 'The Gentleman', from: 'Polars', hue: '#58a9dc', shoots: 'left', style: { cover: 1.9, heavy: 0.9 }, taunt: 'bow',
    blurb: 'Folds his gloves before he drops them. Slips more punches than he throws, and sends flowers.',
    health: 96, speed: 1.06, power: 0.97, chin: 0.98, lungs: 1.12, weight: 0.95,
    design: { team: 'Polars', number: 6, nameplate: 'SNELL', hairStyle: 'quiff', eyes: 'lightblue', features: build(0.08, 0, 1.88, { Jaw: -0.1, Chin: 0.1, 'Nose width': -0.4, 'Face shape': 0.3, 'Brow height': 0.3, Smile: 0.15, Cheekbones: 0.35 }), gear: skater({ Gloves: 'Tapered', Letter: 'C' }), colors: { Skin: '#fff0e4', Hair: '#d8b878' } } },
  { id: 'okafor', name: 'Tiny Okafor', short: 'Okafor', title: 'Eclipse', from: 'Amethysts', hue: '#8a4fd8', shoots: 'right', style: { grab: 1.7, heavy: 1.3, check: 0.8 }, taunt: 'yell',
    blurb: 'Six foot eleven on skates. The linesmen break up his fights by asking nicely, from over there.',
    health: 118, speed: 0.86, power: 1.15, chin: 1.12, lungs: 0.88, weight: 1.4,
    design: { team: 'Amethysts', number: 99, nameplate: 'OKAFOR', hairStyle: 'crop', eyes: 'brown', features: build(0.24, 0.26, 2.1, { Jaw: 0.35, 'Nose width': 0.55, 'Lip volume': 0.55, 'Mouth width': 0.3, 'Brow height': -0.2, Cheekbones: 0.2 }), gear: skater({ Pads: 'Heavy' }), colors: { Skin: '#8a5a3c', Hair: '#120d0b' } } },
  { id: 'moretti', name: 'Danny Moretti', short: 'Moretti', title: 'Low Bridge', from: 'Reds', hue: '#d0243a', shoots: 'left', hip: true, style: { check: 2.4, heavy: 0.9 }, taunt: 'wave',
    blurb: 'Grew up over a trucking depot and hits like something that came out of it. Watch the hip. It is always the hip.',
    health: 97, speed: 1.1, power: 1, chin: 0.96, lungs: 1.1, weight: 1,
    design: { team: 'Reds', number: 5, nameplate: 'MORETTI', hairStyle: 'quiff', eyes: 'brown', features: build(0.14, 0.08, 1.83, { Hips: 0.1, Jaw: 0.15, 'Nose width': 0.3, 'Nose bridge': 0.55, 'Brow slope': -0.35, 'Lip volume': 0.3, 'Half smile': 0.6, 'Eye spacing': -0.35 }), gear: skater({ Helmet: 'Metallic' }), colors: { Skin: '#edc4a0', Hair: '#17110e' } } },
  { id: 'halvorsen', name: 'Kid Halvorsen', short: 'Halvorsen', title: 'Undrafted', from: 'Icebreakers', hue: '#3a76d8', shoots: 'right', style: { check: 1.3, cover: 0.7 }, taunt: 'dance',
    blurb: 'Nineteen. Has not been hit hard enough to know better. Everyone in the building would like to help.',
    health: 88, speed: 1.17, power: 0.92, chin: 0.88, lungs: 1.35, weight: 0.88,
    design: { team: 'Icebreakers', number: 11, nameplate: 'HALVORSEN', hairStyle: 'bob', eyes: 'bluegreen', features: build(0.02, -0.04, 1.82, { Jaw: -0.5, Chin: -0.4, 'Eye size': 0.5, 'Brow height': 0.5, 'Nose width': -0.3, Smile: 0.3, 'Lip volume': 0.2, Cheekbones: -0.35 }), gear: skater({ Gloves: 'Tapered', Face: 'Visor', Pads: 'Light' }), colors: { Skin: '#fff2ea', Hair: '#c08a4a' } } },
  { id: 'fennimore', name: 'Red Fennimore', short: 'Fennimore', title: 'Laundry Service', from: 'Lumberjacks', hue: '#1c8a5c', shoots: 'left', style: { grab: 2.2, heavy: 1.2 }, taunt: 'yell',
    blurb: 'If he gets a hand on your sweater, you will see the inside of it. He has a drawer full of nameplates.',
    health: 108, speed: 1, power: 1.07, chin: 1.1, lungs: 1.05, weight: 1.2,
    design: { team: 'Lumberjacks', number: 17, nameplate: 'FENNIMORE', hairStyle: 'ponytail', eyes: 'bluegreen', features: build(0.2, 0.18, 1.88, { Jaw: 0.45, 'Face shape': -0.2, 'Nose width': 0.35, Cheekbones: 0.3, 'Brow slope': 0.4, 'Eye size': -0.25, 'Mouth width': 0.5 }), gear: skater({ Skates: 'Classic' }), colors: { Skin: '#ffeade', Hair: '#a8431c' } } },
  { id: 'pike', name: 'Gord Pike', short: 'Pike', title: 'The Old Pond', from: 'Pond', hue: '#c9a572', shoots: 'right', unlock: 1, style: { cover: 1.5, heavy: 1.3, grab: 1.2 }, taunt: 'wave',
    blurb: 'Played when helmets were for goalies’ mothers. Sixty-one years old. Will go you right now.',
    health: 98, speed: 0.93, power: 1.14, chin: 1.14, lungs: 0.82, weight: 1.05,
    design: { team: 'Pond', number: 9, nameplate: 'PIKE', hairStyle: 'crop', eyes: 'lightblue', features: build(0.1, 0.12, 1.84, { Jaw: 0.1, Chin: 0.55, 'Nose width': 0.5, 'Nose bridge': 0.5, Cheekbones: 0.55, 'Lip volume': -0.55, 'Eye size': -0.45, 'Brow height': -0.35 }), gear: skater({ Helmet: 'None', Pads: 'Light', Skates: 'Classic', Collar: 'Laced' }), colors: { Skin: '#f3cdb4', Hair: '#c9c9c6' } } },
  { id: 'wozniak', name: 'Stan Wozniak', short: 'Wozniak', title: 'The Goalie', from: 'Polars', hue: '#58a9dc', shoots: 'left', goalie: true, unlock: 2, style: { check: 0.2, grab: 1.2, heavy: 1.5 }, taunt: 'yell',
    blurb: 'Skated two hundred feet to be here. It took a while. Do not make him have come for nothing.',
    health: 116, speed: 0.84, power: 1.08, chin: 1.2, lungs: 0.95, weight: 1.3,
    design: { team: 'Polars', number: 1, nameplate: 'WOZNIAK', hairStyle: 'crop', eyes: 'brown', features: build(0.06, 0.12, 1.9, { Jaw: 0.2, 'Nose width': 0.4, 'Eye size': 0.3, 'Brow slope': -0.3, 'Face shape': -0.2 }), gear: { Kit: 'Goalie', Face: 'Cage', Pads: 'Standard', Gloves: 'Tapered', Letter: 'None', Skates: 'Pro' }, colors: { Skin: '#ffdcc6', Hair: '#4a3020' } } },
  { id: 'grimm', name: 'The Commissioner', short: 'Commissioner', title: 'Chairman of the Boards', from: 'League', hue: '#d8b25a', shoots: 'right', boss: true, unlock: 1, style: { check: 1.4, heavy: 1.4, grab: 1.3, cover: 1.4 }, taunt: 'bow',
    blurb: 'You have been summoned to a hearing. It is at center ice. He has brought his own skates.',
    health: 112, speed: 1.04, power: 1.14, chin: 1.12, lungs: 1.15, weight: 1.2,
    design: { team: 'Embers', number: 1, nameplate: 'COMMISH', hairStyle: 'quiff', eyes: 'lightblue', features: build(0.22, 0.14, 1.96, { Jaw: 0.5, Chin: 0.45, 'Brow slope': 0.5, 'Brow height': -0.35, 'Nose bridge': 0.35, Smile: -0.18, 'Half smile': -0.5, 'Lip volume': -0.45, 'Eye size': -0.3, Cheekbones: 0.4 }), gear: skater({ Helmet: 'None', Crest: 'Star', Letter: 'C', Steel: 'Gold', Pads: 'Heavy' }), colors: { Skin: '#ffe6d6', Hair: '#dedede', Jersey: '#101114', Trim: '#d8b25a', Stripe: '#d8b25a', Crest: '#d8b25a', Numbers: '#ffffff' } } },
].map((c) => Object.freeze(c)));

export const castById = (id) => CAST.find((c) => c.id === id) ?? CAST[0];
export const isUnlocked = (c, titles) => (c.unlock ?? 0) <= titles;

/** What each team's sweaters are, for the bench, the clock and the bar over his health. */
export const TEAM_COLORS = Object.freeze({ Reds: '#b3182a', Lumberjacks: '#0f4a34', Embers: '#23252c', Icebreakers: '#12305c', Polars: '#dfe6ec', Amethysts: '#46207a', Pond: '#cdb88c', League: '#101114' });
/** One team against itself (or a man against himself) comes out in the other sweater: a practice one, in gray. */
export const PRACTICE = Object.freeze({ Jersey: '#8b939c', Trim: '#ffffff', Stripe: '#2b3038', Numbers: '#ffffff', Helmet: '#2b3038', Pants: '#2b3038', Socks: '#8b939c', Gloves: '#2b3038', Crest: '#ffffff' });
