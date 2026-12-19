import { mean, normal, seeded } from './numbers';

/** One person in the practice line. Times are in seconds. */
export interface Walker {
  arrive: number;
  start: number; // reaches a register
  served: number; // leaves it with a tray
  register: 0 | 1;
}

export const LASTS = 60;
export const ASK_AT = [15, 30, 45]; // when to look at the line
export const TO_THE_LINE = 1.2; // seconds from the register to the yellow line on the floor

/** A minute at two registers: a few people are waiting already, and more keep coming. */
export function practiceLine(seed: number): Walker[] {
  const rand = seeded(seed);
  const arrivals = Array.from({ length: 7 }, () => 0);
  for (let t = 1; t < LASTS; t += -Math.log(1 - rand()) / (t < 35 ? 0.55 : 0.3)) arrivals.push(t);
  const free = [0, 1.5];
  return arrivals.map((arrive) => {
    const register = free[0] <= free[1] ? 0 : 1;
    const start = Math.max(arrive, free[register]);
    const served = start + Math.max(2.2, 4.4 + normal(rand) * 1.1);
    free[register] = served;
    return { arrive, start, served, register };
  });
}

/** Everyone who has joined and has no tray yet, the ones at the registers included. */
export const inLine = (people: readonly Walker[], at: number) => people.filter((p) => p.arrive <= at && p.served > at).length;

/** The moments a tray crosses the yellow line. */
export const crossings = (people: readonly Walker[]) =>
  people.map((p) => p.served + TO_THE_LINE).filter((t) => t <= LASTS).sort((a, b) => a - b);

export interface Score {
  trays: number;
  caught: number;
  extra: number; // taps without a tray
  guessOff: number | null; // people, on average
}

/** Matches every tray with a tap close to it. Each tap counts once. */
export function score(
  people: readonly Walker[],
  taps: readonly number[],
  guesses: readonly { at: number; people: number }[],
  near = 1,
): Score {
  const trays = crossings(people);
  let caught = 0;
  let extra = 0;
  let next = 0;
  for (const tap of [...taps].sort((a, b) => a - b)) {
    while (next < trays.length && trays[next] < tap - near) next += 1; // too long ago: missed
    if (next < trays.length && trays[next] <= tap + near) {
      caught += 1;
      next += 1;
    } else extra += 1;
  }
  const off = guesses.map((g) => Math.abs(g.people - inLine(people, g.at)));
  return { trays: trays.length, caught, extra, guessOff: off.length ? mean(off) : null };
}
