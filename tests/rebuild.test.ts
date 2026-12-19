import { describe, expect, it } from 'vitest';
import { mean, median, seeded } from '../src/engine/numbers';
import { pretendLunch, SAMPLE, sampleCount, watch } from '../src/engine/pretend';
import { lastTray, neverDecreasing, reachedGoal, rebuild, seatTime, summarize } from '../src/engine/rebuild';
import type { Count, Setup } from '../src/engine/types';

const setup: Setup = { name: 'B lunch', date: '2027-01-11', length: 30, lines: 2, walk: 1, cleanup: 2 };
const count = (extra: Partial<Count>): Count => ({ id: 'x', setup, trays: [], checks: [], stopped: 1800, ...extra });
const every = (step: number, n: number, from = step) => Array.from({ length: n }, (_, i) => from + i * step);
const looks = (step: number, n: number, people: number, from = step) => every(step, n, from).map((at) => ({ at, people }));

describe('seat time', () => {
  it('is what is left of lunch after the tray, the walk and the clean-up', () => {
    expect(seatTime(setup, 0)).toBe(27 * 60);
    expect(seatTime(setup, 600)).toBe(17 * 60);
    expect(seatTime(setup, 1790)).toBe(0);
  });
  it('puts the last tray for 20 minutes at 7:00 in a 30-minute lunch, to the second', () => {
    expect(lastTray(setup)).toBe(420);
    expect(reachedGoal(seatTime(setup, 420))).toBe(true);
    expect(reachedGoal(seatTime(setup, 421))).toBe(false);
  });
});

describe('neverDecreasing', () => {
  it('leaves a growing list alone and merges a drop into the average', () => {
    expect(neverDecreasing([1, 2, 5], [1, 1, 1])).toEqual([1, 2, 5]);
    expect(neverDecreasing([1, 6, 4, 9], [1, 1, 1, 1])).toEqual([1, 5, 5, 9]);
    expect(neverDecreasing([6, 4], [3, 1])).toEqual([5.5, 5.5]);
  });
  it('never goes down and keeps the weighted total, for random lists', () => {
    const rand = seeded(1);
    for (let n = 0; n < 200; n += 1) {
      const values = Array.from({ length: 12 }, () => rand() * 50);
      const weights = values.map(() => 0.1 + rand());
      const fit = neverDecreasing(values, weights);
      fit.slice(1).forEach((v, i) => expect(v).toBeGreaterThanOrEqual(fit[i] - 1e-9));
      const total = (list: number[]) => list.reduce((sum, v, i) => sum + v * weights[i], 0);
      expect(total(fit)).toBeCloseTo(total(values), 6);
    }
  });
});

describe('rebuild', () => {
  it('finds the waiting time within 30 seconds when the line checks are exact', () => {
    const truth = pretendLunch(SAMPLE, seeded(3));
    const out = [...truth.served].sort((a, b) => a - b);
    const inLine = (at: number) => truth.arrivals.filter((t) => t <= at).length - out.filter((t) => t <= at).length;
    const day = rebuild(count({ trays: out, checks: every(60, 25, 30).map((at) => ({ at, people: inLine(at) })) }));
    const real = median(out.map((t, i) => t - truth.arrivals[i]));
    expect(Math.abs((summarize(day).medianWait as number) - real)).toBeLessThan(30);
  });

  it('never serves anyone before they joined, however wild the guesses are', () => {
    const rand = seeded(4);
    for (let n = 0; n < 60; n += 1) {
      const day = rebuild({ id: '', ...watch(pretendLunch(SAMPLE, rand), setup, rand, { missed: 0.2, guess: 0.6 }) });
      let before = 0;
      for (const s of day.students) {
        expect(s.arrive).toBeGreaterThanOrEqual(before);
        before = s.arrive as number;
        if (s.served !== null) expect(s.served).toBeGreaterThanOrEqual(before);
      }
    }
  });

  it('reads the seconds one register needs, not the gap between trays', () => {
    // Two registers, 12 seconds each, always busy: a tray comes out every 6 seconds.
    const day = rebuild(count({ trays: every(6, 100), checks: looks(60, 10, 40) }));
    expect(mean(day.service)).toBeCloseTo(12, 5);
  });

  it('does not mistake an empty line for a slow register', () => {
    const rush = every(6, 60);
    const trickle = every(45, 12, 600);
    const people = [40, 30, 20, 10, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    const day = rebuild(count({ trays: [...rush, ...trickle], checks: people.map((n, i) => ({ at: 60 + i * 60, people: n })) }));
    expect(median(day.service)).toBeCloseTo(12, 0);
  });

  it('counts people still in line at the last bell as getting no time', () => {
    const s = summarize(rebuild(count({ trays: every(20, 85), checks: looks(300, 6, 10, 290) })));
    expect(s.neverServed).toBeGreaterThan(0);
    expect(s.total).toBe(85 + s.neverServed);
  });

  it('still gives seat time without line checks, but no waits and no fixes', () => {
    const day = rebuild(count({ trays: every(10, 60) }));
    expect(summarize(day)).toMatchObject({ total: 60, reached: 42, medianWait: null });
    expect(day.arrivals).toEqual([]);
  });

  it('survives no taps at all and a single tap', () => {
    expect(summarize(rebuild(count({})))).toMatchObject({ total: 0, share: 0, lastSeat: 0 });
    expect(summarize(rebuild(count({ trays: [100] })))).toMatchObject({ total: 1, reached: 1 });
  });
});

describe('notes', () => {
  const texts = (c: Partial<Count>) => rebuild(count(c)).notes.map((n) => `${n.level}: ${n.text}`).join('\n');
  const busy = looks(60, 12, 40, 30);

  it('refuses a verdict on too few trays', () => {
    expect(texts({ trays: every(10, 29) })).toMatch(/^stop: Only 29 trays/);
  });
  it('says nothing about a clean sample day', () => {
    expect(rebuild(sampleCount()).notes).toEqual([]);
  });
  it('rarely cries wolf: ordinary lunches with ordinary guessing get no note 19 times in 20', () => {
    const rand = seeded(8);
    const noted = Array.from({ length: 200 }, () => rebuild({ id: '', ...watch(pretendLunch(SAMPLE, rand), setup, rand) }).notes.length > 0);
    expect(noted.filter(Boolean).length).toBeLessThanOrEqual(10);
  });
  it('notices a line that shrinks faster than trays come out', () => {
    const checks = [80, 20, 20].map((people, i) => ({ at: 60 + i * 60, people }));
    expect(texts({ trays: every(10, 100), checks })).toMatch(/Between 1:00 and 2:00 the line got 60 people shorter, but only 6 trays came out/);
  });
  it('notices a register that stopped', () => {
    expect(texts({ trays: [...every(6, 50), ...every(6, 50, 420)], checks: busy })).toMatch(
      /No tray came out for 2:00 while people were waiting, starting at 5:00/,
    );
  });
  it('says when a lunch is too short for anyone', () => {
    expect(texts({ setup: { ...setup, length: 22 }, trays: every(10, 60) })).toMatch(/too short for anyone to get 20 minutes/);
  });
  it('says when the count stopped with people still waiting', () => {
    expect(texts({ trays: every(6, 100), checks: busy, stopped: 700 })).toMatch(/stopped at 11:40 with about \d+ people still in line/);
  });
});
