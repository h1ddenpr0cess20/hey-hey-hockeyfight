import { CALLS } from './calls.js';

// Only one download, after audio unlock. A missing recording must never block a fight.
export function createAnnouncer(audio, mix, volume = 0.8) {
  let bank, loading, voice;
  function load() {
    if (!audio.ctx || !volume || audio.muted || loading || bank) return;
    loading = fetch(new URL('./assets/announcer.mp3', import.meta.url))
      .then((response) => {
        if (!response.ok) throw new Error('Commentary unavailable');
        return response.arrayBuffer();
      })
      .then((data) => {
        // Keep the mono recording at its native rate. Only the short line in
        // play needs to be resampled to the device rate by the source node.
        let decoder = audio.ctx;
        if (globalThis.OfflineAudioContext) {
          try { decoder = new OfflineAudioContext(1, 1, 24000); } catch { /* device decoder */ }
        }
        return decoder.decodeAudioData(data);
      })
      .then((buffer) => { bank = buffer; })
      .catch(() => { loading = null; });
  }
  audio.onWake(load);
  function play([offset, length]) {
    if (!bank || !volume || audio.muted || audio.ctx.state !== 'running') return false;
    // Extract just this line. The engine handles mixing, limiting, spatial effects and mute.
    const rate = bank.sampleRate, first = Math.round(offset * rate / 1000);
    const samples = bank.getChannelData(0).subarray(first, first + Math.round(length * rate / 1000));
    const clip = audio.ctx.createBuffer(1, samples.length, rate);
    clip.copyToChannel(samples, 0);
    voice = audio.play(clip, { gain: volume * 1.6, at: 0.08, out: mix.voice });
    mix.speaking(length / 1000);
    return true;
  }
  const desk = createCommentary(audio.now, play);
  function stop() {
    voice?.stop(0.01);
    voice = null;
    mix.release();
    desk.clear();
  }
  return {
    ...desk, stop,
    setVolume(v) { volume = v; if (!v) stop(); else load(); },
    muteChanged() { if (audio.muted) stop(); else load(); },
  };
}

// Gather calls for one simulation step. A single blow can knock off gear, drop the
// opponent and decide the bout. Only the most important of those gets airtime.
export function createCommentary(now, play, random = Math.random) {
  const used = new Set(), last = new Map(), recent = [];
  let pending, busy = 0, next = 0, lastCall, lastAction;
  let first, striker, streak, behind, down, warned, close, exhausted;
  function clear() { pending = null; busy = next = 0; }
  function offer(key, priority = 1, fallback) {
    if (pending && pending.priority >= priority) return;
    const urgent = priority >= 5;
    if (!urgent && (now() < busy || (priority < 3 && now() < next))) return;
    if (priority < 4 && key === lastCall) return;
    // Use every variant before reusing one. Keep the last selection across rematches.
    let choices = CALLS[key]?.filter((line) => !used.has(line));
    if (!choices) return;
    const fresh = choices.filter((line) => !recent.includes(line));
    if (fresh.length || (!urgent && priority < 4)) choices = fresh;
    if (!choices.length && fallback) return offer(fallback, priority);
    if (!choices.length && !urgent) return;
    if (!choices.length) choices = CALLS[key];
    if (choices.length > 1) choices = choices.filter((line) => line !== last.get(key));
    pending = { key, priority, line: choices[Math.floor(random() * choices.length)] };
  }
  function event(name, d) {
    const t = now();
    switch (name) {
      case 'intro':
        clear(); used.clear(); lastCall = null;
        if (random() < 0.7) offer('intro', 4);
        break;
      case 'ready':
        if (d.last) offer('last', 4);
        else if (d.round > 1) offer('repeat', 3);
        break;
      case 'fight':
        lastAction = t; first = true; striker = behind = down = null;
        warned = close = exhausted = false;
        if (d.round === 1 && random() < 0.5) offer('fight', 2);
        break;
      case 'hit': {
        const trade = striker && striker !== d.a && t - lastAction < 1.6;
        streak = striker === d.a && t - lastAction < 2 ? streak + 1 : 1;
        lastAction = t; striker = d.a;
        if (d.counter) offer('counter', 3);
        if (streak === 3) offer('run', 3);
        if (first) offer('first', 2);
        first = false;
        if (trade) offer('trade', 2);
        if (random() < 0.36) offer(d.a.def.id, 2);
        const move = d.move.play;
        if (move === 'uppercut') offer('upper', 2);
        else if (d.heavy) offer('heavy', 2);
        else if (move === 'hook' || move === 'jab') offer(move);
        offer('hit');
        break;
      }
      case 'down': down = d.b; lastAction = t; offer('down', 3); break;
      case 'block': case 'miss': case 'slip':
        lastAction = t; striker = null;
        if (name !== 'miss' || random() < 0.35) offer(name);
        break;
      case 'open': offer('open', 3); break;
      case 'ready100': offer('charge', 2); break;
      case 'taunt': offer('taunt'); break;
      case 'gloves': if (!lastCall) offer('gloves', 4); break;
      case 'clinch': lastAction = t; offer('clinch', 2); break;
      case 'separate': case 'shove': offer('escape', 2); break;
      case 'throw': first = false; striker = null; lastAction = t; offer('throw', 3); break;
      case 'check':
        first = false; striker = null; lastAction = t;
        offer(d.board ? 'boards' : d.a.move?.def.play === 'hipcheck' ? 'hipcheck' : 'check', 3);
        break;
      case 'boards': case 'slam': lastAction = t; offer('boards', 3); break;
      case 'helmet': offer('helmet', 4); break;
      case 'frenzy': offer('special', 4); break;
      case 'ko': offer('ko', 5); break;
      case 'roundKo': if (d.perfect) offer('perfect', 6, 'ko'); break;
      case 'finish': offer('finish', 6, 'ko'); break;
      case 'mercy': offer('mercy', 7); break;
      case 'finisherHit':
        if (d.last) {
          const named = CALLS[d.finisher.id]?.[0];
          if (named && !recent.includes(named) && random() < 0.7) offer(d.finisher.id, 7);
          else offer('end', 7);
        }
        break;
      case 'time': offer(d.winner === null ? 'tie' : 'time', 6); break;
    }
  }
  function observe(m, t) {
    const [a, b] = m.fighters, x = a.health / a.maxHealth, y = b.health / b.maxHealth;
    if (m.timed && !warned && m.clock <= 6) { warned = true; offer('clock', 3); }
    if (behind && (behind === a ? x > y : y > x)) { behind = null; offer('rally', 4); }
    if (Math.abs(x - y) > 0.25) behind = x < y ? a : b;
    if (down && !down.downed) { down = null; offer('up', 2); }
    if (a.downed || b.downed) return;
    if (!close && Math.max(x, y) < 0.2) { close = true; offer('close', 2); }
    if (!exhausted && (a.tired || b.tired)) { exhausted = true; offer('wind', 2); }
    if (t - lastAction > 9 && a.state === 'free' && b.state === 'free' && Math.hypot(a.x - b.x, a.z - b.z) > 3) {
      offer('lull'); lastAction = t;
    }
  }
  function update(m) {
    const t = now();
    if (m.phase === 'fight') observe(m, t);
    // Only a decision or a finish can wait for the current sentence to end.
    if (!pending || t < busy) return;
    const { key, line } = pending;
    pending = null;
    if (!play(line)) return;
    recent.push(line);
    if (recent.length > 12) recent.shift();
    used.add(line); last.set(key, line); lastCall = key;
    busy = t + line[1] / 1000 + 0.48;
    next = busy + 1.9 + random() * 1.7;
  }
  return { event, update, clear };
}
