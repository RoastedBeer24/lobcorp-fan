// Seeded random numbers: the same seed gives the same facility on every machine (LAN clients rebuild the map from it).
export function rng(seed) {
  let a = seed >>> 0;
  const next = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const R = { next, int: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)), range: (lo, hi) => lo + next() * (hi - lo), pick: (l) => l[Math.floor(next() * l.length)], chance: (p) => next() < p,
    shuffle: (l) => { const o = [...l]; for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } return o; } };
  return R;
}
