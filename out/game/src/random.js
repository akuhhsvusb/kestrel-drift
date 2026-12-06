// random.js — deterministic seeded randomness for KESTREL DRIFT.
// One mulberry32 stream builds the whole sector, so a seed always
// raises the same expanse: same worlds, same signals, same luck.

export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function randRange(rng, lo, hi) { return lo + rng() * (hi - lo); }

export function randInt(rng, lo, hi) { return Math.floor(randRange(rng, lo, hi + 1)); }

export function pick(rng, list) { return list[Math.floor(rng() * list.length)]; }
