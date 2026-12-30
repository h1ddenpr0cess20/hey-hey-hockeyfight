/**
 * The bodies. One takes seconds to build, so the last few are kept, gear picked up and faces wiped between fights, and the
 * rest let go. Two of the same man (or two teams in the same sweaters) are told apart by a practice sweater.
 */
import { PRACTICE, UNIFORMS } from './cast.js';
import { createSkater } from './skater.js';

const KEEP = 3;
export function createRoster(GFX, scene, { mirror = scene } = {}) {
  const all = new Map();
  let referee = null, clock = 0;
  const up = (s, on) => { if (on && !s.group.parent) { scene.add(s.group); mirror.add(s.mirror); } s.show(on); };
  const add = (key, options) => {
    const skater = createSkater(GFX, options), entry = { key, skater, used: clock++, busy: 0, dirty: false, built: false };
    entry.ready = skater.ready.then(() => { entry.built = true; return entry; });
    entry.ready.catch(() => { all.delete(key); skater.dispose(); });
    return entry;
  };
  return {
    /** `def`'s body, as he skates out: a promise of { skater, ... }. `practice`: in the gray sweater. */
    async get(def, practice = false) {
      const key = `${def.id}${practice ? ' practice' : ''}`;
      let e = all.get(key);
      if (!e) {
        for (const old of [...all.values()].filter((x) => !x.busy).sort((a, b) => a.used - b.used).slice(0, Math.max(0, all.size - KEEP + 1))) { all.delete(old.key); old.ready.then(() => old.skater.dispose(), () => {}); }
        const design = practice ? { ...def.design, colors: { ...def.design.colors, ...PRACTICE } } : def.design;
        all.set(key, e = add(key, { design, crest: UNIFORMS[def.from].Crest, twig: { shoots: def.shoots } }));
      }
      e.used = clock++; e.busy++;
      await e.ready;
      if (e.dirty) { e.skater.fresh(); e.dirty = false; }
      return e;
    },
    has: (def) => Boolean(all.get(def.id)?.built),
    show: (e) => up(e.skater, true),
    /** Done with, for now. */
    release(e) { e.busy = Math.max(0, e.busy - 1); if (!e.busy) up(e.skater, false); e.skater.shed = null; },
    async referee() { referee ??= add('referee', { who: 'referee', design: { number: 7 } }); await referee.ready; return referee; },
    hideReferee() { if (referee?.built) up(referee.skater, false); },
  };
}
