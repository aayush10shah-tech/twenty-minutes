import { describe, expect, it } from 'vitest';
import { erlangWait, fixedWait } from '../scripts/theory';
import { mean, seeded } from '../src/engine/numbers';
import { pretendLunch, SAMPLE, sampleCount, watch } from '../src/engine/pretend';
import { rebuild, summarize, type Day } from '../src/engine/rebuild';
import { menu, oneLunch, serve, shareReached, TODAY, tryFix, typicalLunch, whatItTakes } from '../src/engine/simulate';

const sample = rebuild(sampleCount());

function randomDays(n: number): Day[] {
  const rand = seeded(11);
  return Array.from({ length: n }, () => {
    const setup = { ...SAMPLE.setup, lines: 1 + Math.floor(rand() * 3) };
    const recipe = { ...SAMPLE, setup, students: 80 + Math.floor(rand() * 200), work: 7 + rand() * 10 };
    return rebuild({ id: '', ...watch(pretendLunch(recipe, rand), setup, rand) });
  });
}

describe('the line', () => {
  it('works out a small example by hand', () => {
    // Two registers, 10 seconds each. The third person waits until the first register is free at 10.
    expect(serve([0, 0, 1, 30], [10, 10, 10, 10], 2)).toEqual([10, 10, 20, 40]);
    expect(serve([0, 0, 1], [10, 10, 10], 1)).toEqual([10, 20, 30]);
  });

  it('knows the textbook values', () => {
    // 10 seconds each, 80% busy. One register: 40 s. Two registers: 17.78 s.
    expect(erlangWait(0.08, 10, 1)).toBeCloseTo(40, 6);
    expect(erlangWait(0.16, 10, 2)).toBeCloseTo(17.778, 3);
  });

  it('agrees with the Erlang C formula within 4%', () => {
    const rand = seeded(5);
    for (const [registers, load] of [[1, 0.5], [2, 0.7], [3, 0.8]]) {
      const rate = (load * registers) / 10;
      let t = 0;
      const arrivals = Array.from({ length: 400_000 }, () => (t -= Math.log(1 - rand()) / rate));
      const work = arrivals.map(() => -Math.log(1 - rand()) * 10);
      const wait = mean(serve(arrivals, work, registers).map((s, i) => s - work[i] - arrivals[i]));
      expect(Math.abs(wait / erlangWait(rate, 10, registers) - 1)).toBeLessThan(0.04);
    }
  });

  it('agrees with the formula for a line where everyone takes the same time', () => {
    const rand = seeded(6);
    let t = 0;
    const arrivals = Array.from({ length: 400_000 }, () => (t -= Math.log(1 - rand()) / 0.07));
    const wait = mean(serve(arrivals, arrivals.map(() => 10), 1).map((s, i) => s - 10 - arrivals[i]));
    expect(Math.abs(wait / fixedWait(0.07, 10) - 1)).toBeLessThan(0.04);
  });
});

describe('fixes', () => {
  it('replays the counted lunch: the simulation of today lands within 3 points of the count', () => {
    expect(Math.abs(tryFix(sample, TODAY).share - summarize(sample).share)).toBeLessThan(0.03);
  });

  it('gives the same answer every time', () => {
    expect(menu(sample, 50)).toEqual(menu(sample, 50));
  });

  it('never gets worse with more registers, more minutes or faster checkout', () => {
    for (const day of randomDays(25)) {
      const today = tryFix(day, TODAY, 40).share;
      for (const fix of [{ lines: 1 }, { lines: 2 }, { minutes: 5 }, { faster: 2 }]) {
        expect(tryFix(day, { ...TODAY, ...fix }, 40).share).toBeGreaterThanOrEqual(today);
      }
    }
  });

  it('tries every fix on the same crowd', () => {
    const crowd = (fix: object) => oneLunch(sample, { ...TODAY, ...fix }, seeded(1)).map((p) => p.arrive).sort((a, b) => a - b);
    expect(crowd({ lines: 2, quick: 0.3 })).toEqual(crowd({}));
  });

  it('measures the second wave against its own bell', () => {
    const people = oneLunch(sample, { ...TODAY, waves: 10 }, seeded(2));
    const second = people.filter((p) => p.late);
    expect(second.length / people.length).toBeGreaterThan(0.35);
    for (const p of second) {
      expect(p.arrive).toBeGreaterThanOrEqual(600);
      expect(p.seat).toBeCloseTo(Math.max(0, 27 * 60 + 600 - p.served), 6);
    }
  });

  it('lets the packed-lunch table clog up when everyone uses it', () => {
    expect(tryFix(sample, { ...TODAY, quick: 1 }, 40).share).toBeLessThan(tryFix(sample, { ...TODAY, quick: 0.4 }, 40).share);
  });

  it('draws a lunch that matches the number beside it', () => {
    const { share, fix } = tryFix(sample, { ...TODAY, lines: 1 });
    expect(Math.abs(shareReached(typicalLunch(sample, fix, share)) - share)).toBeLessThan(0.02);
  });
});

describe('what it takes', () => {
  it('finds the smallest size that works: one less does not', () => {
    const text = whatItTakes(sample, 0.8).find((n) => n.id === 'minutes')?.text;
    const minutes = parseInt(text ?? '', 10);
    expect(tryFix(sample, { ...TODAY, minutes }, 150).share).toBeGreaterThanOrEqual(0.8);
    expect(tryFix(sample, { ...TODAY, minutes: minutes - 1 }, 150).share).toBeLessThan(0.8);
  });

  it('does not suggest a mix when one more register is enough', () => {
    const recipe = { ...SAMPLE, students: 130, work: 12 };
    const day = rebuild({ id: '', ...watch(pretendLunch(recipe, seeded(3)), SAMPLE.setup, seeded(4)) });
    const needs = whatItTakes(day, 0.7);
    expect(needs.find((n) => n.id === 'lines')?.text).toBe('1 more register');
    expect(needs.some((n) => n.id === 'both')).toBe(false);
    expect(whatItTakes(sample).some((n) => n.id === 'both')).toBe(true);
  });

  it('says so when a fix cannot get there alone', () => {
    expect(whatItTakes(sample, 0.99).find((n) => n.id === 'quick')?.text).toBeNull();
  });
});
