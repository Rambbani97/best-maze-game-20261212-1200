// INKBOUND ATLAS — deterministic seeded random numbers.
// One job: the same seed always builds the same maze, on every machine.

export class SeededRandom {
  constructor(seed) {
    this.state = (seed >>> 0) || 1;
  }

  // mulberry32: small, fast and stable across browsers.
  next() {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  nextInt(limit) {
    return Math.floor(this.next() * limit);
  }

  nextRange(low, high) {
    return low + this.next() * (high - low);
  }

  pick(list) {
    return list[this.nextInt(list.length)];
  }

  shuffle(list) {
    const copy = list.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = this.nextInt(i + 1);
      const held = copy[i];
      copy[i] = copy[j];
      copy[j] = held;
    }
    return copy;
  }
}

// A stable per-cell hash for decoration: same cell, same speckle, every frame.
export function cellHash(x, y, salt) {
  let h = (x * 374761393 + y * 668265263 + salt * 974634211) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
