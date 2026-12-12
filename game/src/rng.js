// Deterministic randomness: a seeded stream for generation and a pure
// per-cell hash for decoration, so renders are identical every run.

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return {
    next() {
      s ^= s << 13; s >>>= 0;
      s ^= s >> 17;
      s ^= s << 5; s >>>= 0;
      return s / 4294967296;
    },
    int(n) { return Math.floor(this.next() * n); },
    range(a, b) { return a + this.next() * (b - a); },
    pick(list) { return list[this.int(list.length)]; },
    shuffle(list) {
      for (let i = list.length - 1; i > 0; i--) {
        const j = this.int(i + 1);
        const t = list[i]; list[i] = list[j]; list[j] = t;
      }
      return list;
    },
  };
}

export function hash2(x, y, seed) {
  let h = (seed >>> 0) ^ Math.imul(x + 1, 374761393) ^ Math.imul(y + 1, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

export function seedFromDate(date) {
  const y = date.getFullYear(), m = date.getMonth() + 1, d = date.getDate();
  return (y * 10000 + m * 100 + d) >>> 0;
}
