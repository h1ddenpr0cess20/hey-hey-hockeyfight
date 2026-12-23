/**
 * Which of the screen's refreshes to draw on: about sixty a second, but always every one of them, or every second, or every
 * third. Sixty exactly, on a screen of 75 or 144, comes out as short frames and long ones by turns, and that is seen as a stutter.
 */
const SAMPLES = 40;
export function createPace(target = 60) {
  const gaps = [];
  let every = 1000 / target, n = 1, seen = null, drawn = null;
  return {
    /** Whether to draw at `now` (ms, as an animation frame is given it). */
    due(now) {
      if (seen !== null && now > seen) gaps.push(now - seen);
      seen = now;
      if (gaps.length >= SAMPLES) {
        // (A refresh missed makes a gap longer, never shorter: the short ones say what the screen does.)
        const short = gaps.sort((a, b) => a - b)[SAMPLES >> 2], whole = gaps.filter((g) => g < short * 1.5);
        every = whole.reduce((s, g) => s + g, 0) / whole.length;
        n = Math.max(1, Math.round(1000 / every / target - 0.1));
        gaps.length = 0;
      }
      if (drawn !== null && now - drawn < (n - 0.5) * every) return false;
      drawn = now;
      return true;
    },
  };
}
