/** Deterministic RNG and value noise: every build of a world is identical. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash(x: number, y: number): number {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export const smooth = (t: number): number => t * t * (3 - 2 * t);
export const clamp = (v: number, a = 0, b = 1): number => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const smoothstep = (a: number, b: number, v: number): number => smooth(clamp((v - a) / (b - a)));

/** Value noise in [0,1]. `period` > 0 makes it tile. */
export function noise2(x: number, y: number, period = 0): number {
  const xi = Math.floor(x), yi = Math.floor(y);
  const fx = smooth(x - xi), fy = smooth(y - yi);
  const w = (v: number) => (period ? ((v % period) + period) % period : v);
  return lerp(
    lerp(hash(w(xi), w(yi)), hash(w(xi + 1), w(yi)), fx),
    lerp(hash(w(xi), w(yi + 1)), hash(w(xi + 1), w(yi + 1)), fx),
    fy,
  );
}

export function fbm(x: number, y: number, octaves = 4, period = 0): number {
  let sum = 0, amp = 0.5, f = 1;
  for (let i = 0; i < octaves; i++) {
    sum += noise2(x * f, y * f, period * f) * amp;
    f *= 2; amp *= 0.5;
  }
  return sum / (1 - 2 ** -octaves);
}
