import { copies, quantile, seeded, type Rand } from './numbers';
import { reachedGoal, tableTime, type Day } from './rebuild';

/** A change to try. Everything is extra, on top of today; 0 means leave it alone. */
export interface Fix {
  lines: number; // more registers
  minutes: number; // longer lunch
  waves: number; // half the students start and end this many minutes later
  quick: number; // share of students who use a grab-and-go table
  faster: number; // seconds saved per student at the register
}
export const TODAY: Fix = { lines: 0, minutes: 0, waves: 0, quick: 0, faster: 0 };

/** A grab-and-go student only picks up a packed lunch, which is taken to be half the work of a full tray. */
export const QUICK_WORK = 0.5;

export interface Person {
  arrive: number;
  served: number;
  seat: number;
  late: number; // seconds this person's whole lunch is moved back (second wave)
}

/**
 * First come, first served: each person goes to the register that is free soonest. Returns when each one
 * leaves it. `arrivals` must be in order. This is the whole queueing model.
 */
export function serve(arrivals: readonly number[], service: readonly number[], registers: number): number[] {
  const free: number[] = new Array(registers).fill(0);
  return arrivals.map((arrive, i) => {
    let next = 0;
    for (let r = 1; r < registers; r += 1) if (free[r] < free[next]) next = r;
    free[next] = Math.max(arrive, free[next]) + service[i];
    return free[next];
  });
}

/** Plays one lunch like the counted one, with the fix in place. */
export function oneLunch(day: Day, fix: Fix, rand: Rand): Person[] {
  type Waiting = { arrive: number; late: number; work: number };
  const main: Waiting[] = [];
  const quick: Waiting[] = [];
  for (const joined of day.arrivals) {
    for (let n = copies(rand); n > 0; n -= 1) {
      // Always four draws per person, used or not. That way every fix is tried on exactly the same crowd.
      const [shift, wave, table, pick] = [rand(), rand(), rand(), rand()];
      const late = wave < 0.5 ? fix.waves * 60 : 0;
      const work = Math.max(2, day.service[Math.floor(pick * day.service.length)] - fix.faster);
      const person = { arrive: Math.max(0, joined + (shift - 0.5) * 60) + late, late, work };
      if (table < fix.quick) quick.push({ ...person, work: person.work * QUICK_WORK });
      else main.push(person);
    }
  }
  const eat = tableTime(day.setup) + fix.minutes * 60;
  return [
    { people: main, registers: day.setup.lines + fix.lines },
    { people: quick, registers: 1 },
  ].flatMap(({ people, registers }) => {
    people.sort((a, b) => a.arrive - b.arrive);
    const served = serve(people.map((p) => p.arrive), people.map((p) => p.work), registers);
    return people.map(({ arrive, late }, i) => ({ arrive, late, served: served[i], seat: Math.max(0, eat + late - served[i]) }));
  });
}

export const shareReached = (people: readonly { seat: number }[]) =>
  people.length ? people.filter((p) => reachedGoal(p.seat)).length / people.length : 0;

export interface Result {
  fix: Fix;
  share: number; // the middle result
  low: number; // 8 in 10 simulated days land between low and high
  high: number;
}

/** Plays many lunches and reports the middle one and the usual spread. */
export function tryFix(day: Day, fix: Fix, runs = 400, seed = 20): Result {
  const rand = seeded(seed);
  const shares = Array.from({ length: runs }, () => shareReached(oneLunch(day, fix, rand)));
  return { fix, share: quantile(shares, 0.5), low: quantile(shares, 0.1), high: quantile(shares, 0.9) };
}

/** One simulated lunch whose result is close to the middle, for drawing. */
export function typicalLunch(day: Day, fix: Fix, share: number, seed = 20): Person[] {
  const rand = seeded(seed);
  let best: Person[] = [];
  let off = Infinity;
  for (let i = 0; i < 60; i += 1) {
    const people = oneLunch(day, fix, rand);
    const miss = Math.abs(shareReached(people) - share);
    if (miss < off) [best, off] = [people, miss];
  }
  return best.sort((a, b) => a.served - b.served);
}

export interface MenuItem extends Result {
  id: string;
  name: string;
  asks: string; // what the school has to do for it
}

const MENU: { id: string; name: string; asks: string; fix: Partial<Fix> }[] = [
  { id: 'line1', name: 'One more register', asks: 'One more person at a register, all period.', fix: { lines: 1 } },
  { id: 'line2', name: 'Two more registers', asks: 'Two more people at registers, all period.', fix: { lines: 2 } },
  { id: 'waves', name: 'Two waves, 10 minutes apart', asks: 'A new bell schedule: half the students start and end 10 minutes later.', fix: { waves: 10 } },
  { id: 'quick', name: 'Grab-and-go for 1 in 4', asks: 'A second table with packed lunches and a way to check students off.', fix: { quick: 0.25 } },
  { id: 'faster', name: '2 seconds faster checkout', asks: 'For example, scanning a card instead of typing a number.', fix: { faster: 2 } },
  { id: 'min5', name: '5 more minutes of lunch', asks: 'Five minutes taken from somewhere else in the day.', fix: { minutes: 5 } },
  { id: 'min10', name: '10 more minutes of lunch', asks: 'Ten minutes taken from somewhere else in the day.', fix: { minutes: 10 } },
];

/** Every fix on the menu, tried on the same crowds, best first. */
export function menu(day: Day, runs = 400): MenuItem[] {
  return MENU.map(({ fix, ...item }) => ({ ...item, ...tryFix(day, { ...TODAY, ...fix }, runs) })).sort((a, b) => b.share - a.share);
}

export interface Need {
  id: string;
  text: string | null; // null: this fix alone cannot get there
  name: string;
}

/** The smallest version of each fix that gets `target` of the students to 20 minutes. */
export function whatItTakes(day: Day, target = 0.9, runs = 150): Need[] {
  const enough = (fix: Partial<Fix>) => tryFix(day, { ...TODAY, ...fix }, runs).share >= target;
  /** The smallest size that works, found by halving. Only for fixes where more never hurts. */
  const smallest = (max: number, fix: (n: number) => Partial<Fix>) => {
    let [low, high] = [1, max + 1];
    while (low < high) {
      const mid = (low + high) >> 1;
      if (enough(fix(mid))) high = mid;
      else low = mid + 1;
    }
    return low <= max ? low : null;
  };
  const lines = smallest(6, (n) => ({ lines: n }));
  const minutes = smallest(30, (n) => ({ minutes: n }));
  // A mix only makes sense when neither half of it is enough alone.
  const both = lines === 1 || minutes === 1 ? null : smallest(30, (n) => ({ lines: 1, minutes: n }));
  const waves = smallest(6, (n) => ({ waves: n * 5 }));
  // One grab-and-go table gets its own long line when too many use it, so here every size is tried.
  const quick = [2, 3, 4, 5, 6, 7].find((n) => enough({ quick: n / 10 })) ?? null;

  const many = (n: number, thing: string) => `${n} more ${thing}${n > 1 ? 's' : ''}`;
  return [
    { id: 'lines', name: 'More registers', text: lines === null ? null : many(lines, 'register') },
    { id: 'minutes', name: 'A longer lunch', text: minutes === null ? null : many(minutes, 'minute') },
    ...(both === null ? [] : [{ id: 'both', name: 'A bit of both', text: `1 more register and ${many(both, 'minute')}` }]),
    { id: 'waves', name: 'Two waves', text: waves === null ? null : `two waves ${waves * 5} minutes apart` },
    { id: 'quick', name: 'Grab-and-go', text: quick === null ? null : `a packed-lunch table for ${quick} in 10 students` },
  ];
}
