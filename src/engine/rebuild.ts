import { clock, median } from './numbers';
import { GOAL, type Check, type Count, type Setup } from './types';

/** One student's lunch, in seconds after the bell. `served` is null when the bell rang before they got a tray. */
export interface Student {
  arrive: number | null;
  served: number | null;
  seat: number;
}

export interface Note {
  /** 'stop' means the numbers are too thin to report. 'care' means read them with care. */
  level: 'stop' | 'care';
  text: string;
}

/** A counted lunch, worked out student by student. */
export interface Day {
  setup: Setup;
  students: Student[];
  arrivals: number[]; // when each person joined the line; empty without line checks
  service: number[]; // seconds one register needed per student
  notes: Note[];
}

const MIN_TRAYS = 30;
const MIN_CHECKS = 3;

/** Seconds left to sit and eat for someone served at the very first bell. */
export const tableTime = (s: Setup) => (s.length - s.walk - s.cleanup) * 60;

/** The last moment a tray can come out and still leave 20 minutes to eat. Negative: nobody can make it. */
export const lastTray = (s: Setup) => tableTime(s) - GOAL * 60;

export const seatTime = (s: Setup, served: number) => Math.max(0, tableTime(s) - served);

export const reachedGoal = (seat: number) => seat >= GOAL * 60;

/**
 * The never-decreasing list closest to `values`, trusting each one by its weight. Wherever a value drops
 * below the one before, the two are merged into their weighted average ("pool adjacent violators").
 */
export function neverDecreasing(values: readonly number[], weights: readonly number[]): number[] {
  const pools: { value: number; weight: number; size: number }[] = [];
  values.forEach((value, i) => {
    let pool = { value, weight: weights[i], size: 1 };
    while (pools.length && pools[pools.length - 1].value > pool.value) {
      const before = pools.pop() as typeof pool;
      const weight = before.weight + pool.weight;
      pool = { value: (before.value * before.weight + pool.value * pool.weight) / weight, weight, size: before.size + pool.size };
    }
    pools.push(pool);
  });
  return pools.flatMap((pool) => new Array<number>(pool.size).fill(pool.value));
}

/** How far off a guess usually is: a person or two, plus 15% of the line. */
const usualError = (people: number) => 1.5 + 0.15 * people;

/**
 * When did each person join the line? Nobody taps that, but at every line check we know how many had
 * joined so far: the trays already out plus the people still waiting. The waiting part is a guess, and
 * guesses of long lines are worse, so they weigh less. The number who joined can only grow. Between two
 * checks the new people are spread out evenly.
 */
function joinTimes(trays: readonly number[], checks: readonly Check[]): number[] {
  const out = checks.map((check) => trays.filter((t) => t <= check.at).length);
  const joined = neverDecreasing(
    checks.map((check, k) => out[k] + check.people),
    checks.map((check) => 1 / usualError(check.people) ** 2),
  ).map((total, k) => Math.round(Math.max(total, out[k])));

  const known = [{ at: 0, total: 0 }, ...checks.map((check, k) => ({ at: check.at, total: joined[k] }))];
  const last = known[known.length - 1];
  if (trays.length > last.total) known.push({ at: Math.max(last.at, trays[trays.length - 1]), total: trays.length });

  const times: number[] = [];
  for (let k = 1; k < known.length; k += 1) {
    const from = known[k - 1];
    const more = known[k].total - from.total;
    for (let j = 0; j < more; j += 1) times.push(from.at + ((j + 0.5) / more) * (known[k].at - from.at));
  }
  return times;
}

/**
 * How long one register needs per student. With c registers busy, c trays come out in the time one
 * register serves one student, so the time from tray i to tray i+c is one sample. Only stretches where
 * the next person was already waiting count; otherwise the gap is an empty line, not a slow one.
 */
function serviceTimes(trays: readonly number[], joined: readonly number[], lines: number): number[] {
  const samples: number[] = [];
  for (let i = 0; i + lines < trays.length; i += 1) {
    if (joined[i + lines] <= trays[i]) samples.push(Math.max(1, trays[i + lines] - trays[i]));
  }
  return samples;
}

function findNotes(count: Count, joined: readonly number[], service: readonly number[], leftWaiting: number): Note[] {
  const { trays, checks, setup } = count;
  const notes: Note[] = [];
  if (trays.length < MIN_TRAYS) {
    notes.push({ level: 'stop', text: `Only ${trays.length} trays were counted. Count at least ${MIN_TRAYS} before trusting a percentage.` });
  }
  if (lastTray(setup) < 0) {
    notes.push({ level: 'care', text: `With ${setup.walk + setup.cleanup} minutes of walking and cleaning up, a ${setup.length}-minute lunch is too short for anyone to get ${GOAL} minutes.` });
  }
  if (count.stopped < setup.length * 60 - 60 && leftWaiting > 5) {
    notes.push({ level: 'care', text: `The count stopped at ${clock(count.stopped)} with about ${leftWaiting} people still in line. They are left out, so the real result is worse.` });
  }

  let worst = { missing: 0, text: '' };
  for (let k = 1; k < checks.length; k += 1) {
    const [a, b] = [checks[k - 1], checks[k]];
    const out = trays.filter((t) => t > a.at && t <= b.at).length;
    const missing = a.people - b.people - out;
    // Two honest guesses can differ by this much on their own, so only a bigger gap is worth a note.
    const bothGuesses = Math.hypot(usualError(a.people), usualError(b.people));
    if (missing > 2.5 * bothGuesses && missing > worst.missing) {
      worst = { missing, text: `Between ${clock(a.at)} and ${clock(b.at)} the line got ${a.people - b.people} people shorter, but only ${out} trays came out. Either trays were missed or people gave up.` };
    }
  }
  if (worst.missing) notes.push({ level: 'care', text: worst.text });

  const usual = median(trays.slice(1).map((t, i) => t - trays[i]));
  let stall = { gap: 0, from: 0 };
  for (let i = 0; i + 1 < trays.length; i += 1) {
    const gap = trays[i + 1] - trays[i];
    if (joined.length && joined[i + 1] <= trays[i] && gap > stall.gap) stall = { gap, from: trays[i] };
  }
  if (stall.gap > Math.max(60, usual * 8)) {
    notes.push({ level: 'care', text: `No tray came out for ${clock(stall.gap)} while people were waiting, starting at ${clock(stall.from)}. Either a register stopped or taps were missed.` });
  }
  if (checks.length < MIN_CHECKS || service.length < 5) {
    notes.push({ level: 'care', text: `Waiting times and fixes need at least ${MIN_CHECKS} line checks and a line that was busy for a while.` });
  }
  return notes;
}

/** Turns taps into students. First come, first served: the fifth tray out belongs to the fifth person who joined. */
export function rebuild(count: Count): Day {
  const trays = [...count.trays].sort((a, b) => a - b);
  const checks = [...count.checks].sort((a, b) => a.at - b.at);
  const enoughChecks = checks.length >= MIN_CHECKS;
  const all = enoughChecks ? joinTimes(trays, checks) : [];
  const waiting = all.length ? all.length - trays.length : 0;
  const countedToTheBell = count.stopped >= count.setup.length * 60 - 60;

  const students: Student[] = trays.map((served, i) => ({
    arrive: all.length ? Math.min(all[i], served) : null,
    served,
    seat: seatTime(count.setup, served),
  }));
  if (countedToTheBell) {
    for (const arrive of all.slice(trays.length)) students.push({ arrive, served: null, seat: 0 });
  }

  const service = enoughChecks ? serviceTimes(trays, all, count.setup.lines) : [];
  return {
    setup: count.setup,
    students,
    arrivals: service.length >= 5 ? students.map((s) => s.arrive as number) : [],
    service,
    notes: findNotes({ ...count, trays, checks }, all, service, waiting),
  };
}

export interface Summary {
  total: number;
  reached: number; // students with 20 minutes or more
  share: number;
  medianSeat: number;
  lastSeat: number; // the last student to get a tray
  neverServed: number;
  medianWait: number | null;
  longestWait: number | null;
}

export function summarize(day: Day): Summary {
  const served = day.students.filter((s) => s.served !== null);
  const waits = served.filter((s) => s.arrive !== null).map((s) => (s.served as number) - (s.arrive as number));
  const reached = served.filter((s) => reachedGoal(s.seat)).length;
  return {
    total: day.students.length,
    reached,
    share: day.students.length ? reached / day.students.length : 0,
    medianSeat: median(day.students.map((s) => s.seat)),
    lastSeat: served.length ? served[served.length - 1].seat : 0,
    neverServed: day.students.length - served.length,
    medianWait: waits.length ? median(waits) : null,
    longestWait: waits.length ? Math.max(...waits) : null,
  };
}
