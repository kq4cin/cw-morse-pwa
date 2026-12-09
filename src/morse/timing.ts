/** PARIS standard: one dit = 1200 / WPM milliseconds. */
export function ditMs(wpm: number): number {
  return 1200 / Math.max(1, wpm);
}

export interface MorseTiming {
  dit: number;
  dah: number;
  intra: number;
  charGap: number;
  wordGap: number;
}

/**
 * Farnsworth timing (ARRL formula): characters are sent at `charWpm`, while the
 * gaps between characters/words are stretched so overall speed equals `effWpm`.
 */
export function farnsworthTiming(charWpm: number, effWpm: number): MorseTiming {
  const c = Math.max(5, charWpm);
  const s = Math.min(Math.max(1, effWpm), c);
  const dit = ditMs(c);
  if (s >= c) {
    return { dit, dah: dit * 3, intra: dit, charGap: dit * 3, wordGap: dit * 7 };
  }
  const totalDelayMs = ((60 * c - 37.2 * s) / (s * c)) * 1000;
  return {
    dit,
    dah: dit * 3,
    intra: dit,
    charGap: (3 * totalDelayMs) / 19,
    wordGap: (7 * totalDelayMs) / 19,
  };
}
