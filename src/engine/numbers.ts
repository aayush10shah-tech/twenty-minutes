export type Rand = () => number;

/** A small seeded random generator (mulberry32). The same seed gives the same lunches on every device. */
export function seeded(seed: number): Rand {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** How many times one counted student shows up on a simulated day: 1 on average, sometimes 0, 2 or 3. */
export function copies(rand: Rand): number {
  let n = 0;
  for (let p = rand(); p > Math.exp(-1); p *= rand()) n += 1;
  return n;
}

export function normal(rand: Rand): number {
  return Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(2 * Math.PI * rand());
}

/** The value below which a share `q` of the list falls. */
export function quantile(list: readonly number[], q: number): number {
  if (list.length === 0) return 0;
  const sorted = [...list].sort((a, b) => a - b);
  const at = (sorted.length - 1) * q;
  const low = Math.floor(at);
  const high = Math.min(low + 1, sorted.length - 1);
  return sorted[low] + (sorted[high] - sorted[low]) * (at - low);
}

export const median = (list: readonly number[]) => quantile(list, 0.5);
export const mean = (list: readonly number[]) => list.reduce((a, b) => a + b, 0) / (list.length || 1);

/** 425 seconds reads as 7:05. */
export function clock(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
