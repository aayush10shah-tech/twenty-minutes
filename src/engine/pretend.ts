import { normal, seeded, type Rand } from './numbers';
import { serve } from './simulate';
import { GUESSES, type Count, type Setup } from './types';

/** A made-up lunch, for the sample day, the practice line and the accuracy checks. */
export interface Recipe {
  setup: Setup;
  students: number;
  work: number; // average seconds per student at a register
  spread: number; // 0 = every student takes the same time
  groups: { at: number; over: number; share: number }[]; // when classes reach the line, in seconds
}

export interface Truth {
  arrivals: number[];
  work: number[];
  served: number[];
}

export function pretendLunch(r: Recipe, rand: Rand): Truth {
  const arrivals: number[] = [];
  for (let i = 0; i < r.students; i += 1) {
    let pick = rand();
    const group = r.groups.find((g) => (pick -= g.share) < 0) ?? r.groups[0];
    arrivals.push(Math.max(0, group.at + normal(rand) * group.over));
  }
  arrivals.sort((a, b) => a - b);
  const work = arrivals.map(() => Math.max(2, r.work * Math.exp(r.spread * normal(rand) - r.spread ** 2 / 2)));
  return { arrivals, work, served: serve(arrivals, work, r.setup.lines) };
}

/** What a person with a phone would have written down: some trays missed, every look at the line a guess. */
export function watch(truth: Truth, setup: Setup, rand: Rand, human = { missed: 0.03, guess: 0.15 }): Omit<Count, 'id'> {
  const bell = setup.length * 60;
  const out = truth.served.filter((t) => t <= bell).sort((a, b) => a - b);
  const trays = out.filter(() => rand() >= human.missed).map((t) => Math.max(0, t + normal(rand) * 0.5)).sort((a, b) => a - b);
  const stopped = out.length === truth.served.length ? Math.min(bell, out[out.length - 1] + 20) : bell;
  const checks = [];
  for (let at = 30; at <= stopped; at += 60) {
    const inLine = truth.arrivals.filter((t) => t <= at).length - truth.served.filter((t) => t <= at).length;
    const guess = inLine * (1 + normal(rand) * human.guess);
    checks.push({ at, people: GUESSES.reduce((a, b) => (Math.abs(b - guess) < Math.abs(a - guess) ? b : a)) });
  }
  return { setup, trays: trays.map((t) => Math.round(t * 10) / 10), checks, stopped };
}

export const SAMPLE: Recipe = {
  setup: { name: 'Sample lunch', date: '2026-12-19', length: 30, lines: 2, walk: 1, cleanup: 2 },
  students: 180,
  work: 13,
  spread: 0.35,
  groups: [
    { at: 60, over: 35, share: 0.45 },
    { at: 170, over: 50, share: 0.35 },
    { at: 420, over: 120, share: 0.2 },
  ],
};

export function sampleCount(): Count {
  const rand = seeded(7);
  return { id: 'sample', ...watch(pretendLunch(SAMPLE, rand), SAMPLE.setup, rand), sample: true };
}
