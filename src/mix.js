// The engine has a dry music input and a spatial effects input. Keep speech on
// the dry side, with its own fader. Both paths still reach master mute and limiter.
export function createMix(audio, settings) {
  let music = settings.music, koDuck, scoreDuck, crowdDuck;
  const mix = {
    score: null, voice: null, crowd: null,
    setVolume(which, value) {
      if (which !== 'music') return audio.setVolume(which, value);
      music = value;
      if (mix.score) mix.score.gain.setTargetAtTime(music, audio.now(), 0.035);
    },
    // Keep KO and commentary envelopes independent. A short horn cue must
    // not bring the music back halfway through a sentence.
    knockout() { dip(koDuck, 0.48, 0.29, 0.22); },
    speaking(length) {
      dip(scoreDuck, 0.56, length, 0.14);
      dip(crowdDuck, 0.46, length, 0.18);
    },
    release() {
      for (const bus of [koDuck, scoreDuck, crowdDuck]) {
        if (!bus) continue;
        const t = audio.now();
        bus.gain.cancelScheduledValues(t);
        bus.gain.setTargetAtTime(1, t, 0.06);
      }
    },
  };
  function dip(bus, level, seconds, recovery) {
    if (!bus) return;
    const t = audio.now();
    bus.gain.cancelScheduledValues(t);
    bus.gain.setTargetAtTime(level, t, 0.018);
    bus.gain.setTargetAtTime(1, t + seconds, recovery);
  }
  audio.onWake(() => {
    const ctx = audio.ctx;
    function eq(type, frequency, q, db = 0) {
      const node = ctx.createBiquadFilter();
      node.type = type;
      node.frequency.value = frequency;
      node.Q.value = q;
      node.gain.value = db;
      return node;
    }
    mix.score = ctx.createGain();
    mix.score.gain.value = music;
    scoreDuck = ctx.createGain();
    koDuck = ctx.createGain();
    mix.score.connect(eq('highpass', 30, 0)).connect(scoreDuck).connect(koDuck).connect(audio.music);

    // Dialogue is centered, with a little presence above the roar.
    mix.voice = eq('highpass', 85, 0);
    mix.voice.connect(eq('peaking', 2600, 0.82, 1.5)).connect(audio.music);

    // Leave low-end space for contact and the kick, and pull the sustained
    // crowd back in the speech band. Impacts retain their full attack.
    mix.crowd = eq('highpass', 145, 0);
    crowdDuck = ctx.createGain();
    mix.crowd.connect(eq('peaking', 1750, 0.8, -3)).connect(crowdDuck).connect(audio.sfx);
  });
  return mix;
}
