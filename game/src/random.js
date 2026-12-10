// A small seeded random number generator (mulberry32): the same seed gives
// the same mountain, which is what makes the game and its screenshots
// repeatable. Every roll in world generation draws from this one stream.

export function createRandom(seed) {
  let a = seed | 0;
  return function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Pick one of `items` using `random`; items are [value, weight] pairs. */
export function weighted(random, items) {
  let total = 0;
  for (const [, weight] of items) total += weight;
  let roll = random() * total;
  for (const [value, weight] of items) {
    roll -= weight;
    if (roll <= 0) return value;
  }
  return items[items.length - 1][0];
}
