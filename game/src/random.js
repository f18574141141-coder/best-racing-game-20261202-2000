// Seeded random numbers (mulberry32) so a race, a screenshot scene and a re-run
// of the game all come out the same from the same seed. Nothing here touches the
// network or the clock; the game only ever asks this module for randomness.
export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Pick a value in [min, max) from a seeded rng. */
export function range(rng, min, max) {
  return min + rng() * (max - min);
}

/** Fisher-Yates shuffle of a copy, driven by a seeded rng. */
export function shuffled(rng, list) {
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}
