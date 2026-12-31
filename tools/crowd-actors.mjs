import * as GFX from 'madness-engine/gfx';
import { createHockeyPlayer } from 'madness-engine/people/hockey';
import { createHero } from 'madness-engine/people';

// Same figures and skeletons as the athletes, in street clothes. Bake each of the
// three reactions offline so there is no rigging work or wardrobe download in play.
export async function* spectators() {
  for (const figure of ['male', 'female']) {
    const actor = await createHero(GFX, { figure, includeWardrobe: true, textureSize: 128, cape: false, crest: false });
    const looks = figure === 'male' ? [
      ['varsity', 'crop', 'Rib crew', 'Varsity', '#bb815e', '#281e1d', 1.84],
      ['henley', 'quiff', 'Henley', 'None', '#ffdbbd', '#88482e', 1.77],
    ] : [
      ['knit', 'bob', 'Rib crew', 'None', '#f5c398', '#382421', 1.72],
    ];
    for (const [who, hairStyle, Top, Outer, Skin, Hair, Height] of looks) {
      actor.customize({ ...actor.looks.Varsity, Top, Outer, Bottom: 'Jeans', hairStyle,
        features: { Height, Muscle: 0.02, Mass: who === 'varsity' ? 0.12 : 0, Jaw: who === 'henley' ? 0.32 : -0.12 },
        colors: { ...actor.looks.Varsity.colors, Skin, Hair } });
      yield { actor, who, hair: new GFX.Color(Hair) };
    }
    actor.dispose();
  }
  const player = await createHockeyPlayer(GFX, { gear: { Face: 'None', Crest: 'Star', Decals: 'None' } });
  yield { actor: player, who: 'player', detail: 'bench' };
  player.dispose();
}
