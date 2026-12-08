// A small seeded generator (mulberry32) so a screenshot scene replays exactly the same
// match from the same seed, while a real game starts from fresh entropy.
export function createRandom(seed) {
  let state = seed >>> 0;
  return function random() {
    state = (state + 0x6d2b79f5) | 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

/** A random number in [min, max) from a seeded generator. */
export function range(random, min, max) {
  return min + random() * (max - min);
}

/** Pick one of the items, uniformly, from a seeded generator. */
export function pick(random, items) {
  return items[Math.floor(random() * items.length)];
}
