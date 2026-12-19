import { describe, expect, it } from 'vitest';
import { crossings, inLine, LASTS, practiceLine, score } from '../src/engine/practice';

const lines = Array.from({ length: 40 }, (_, seed) => practiceLine(seed));

describe('the practice line', () => {
  it('always has enough trays to practice on, and never two people at one register', () => {
    for (const people of lines) {
      expect(crossings(people).length).toBeGreaterThanOrEqual(18);
      for (const r of [0, 1]) {
        const here = people.filter((p) => p.register === r);
        here.slice(1).forEach((p, i) => expect(p.start).toBeGreaterThanOrEqual(here[i].served));
      }
    }
  });

  it('keeps the line short enough to count by eye', () => {
    for (const people of lines) for (let t = 0; t <= LASTS; t += 5) expect(inLine(people, t)).toBeLessThan(30);
  });
});

describe('the score', () => {
  const people = lines[0];
  const trays = crossings(people);

  it('gives full marks for tapping every tray a moment late', () => {
    expect(score(people, trays.map((t) => t + 0.2), [])).toMatchObject({ caught: trays.length, extra: 0, guessOff: null });
  });
  it('counts a missed tray and an extra tap separately', () => {
    const taps = [...trays.slice(0, 3), ...trays.slice(4)];
    expect(score(people, taps, []).caught).toBe(trays.length - 1);
    expect(score(people, [...trays, 0.1], [])).toMatchObject({ caught: trays.length, extra: 1 });
  });
  it('does not give points for tapping wildly', () => {
    const wild = Array.from({ length: 240 }, (_, i) => i / 4);
    const s = score(people, wild, []);
    expect(s.caught + s.extra).toBe(wild.length);
    expect(s.extra).toBeGreaterThan(s.caught);
  });
  it('compares each look with the line at that moment', () => {
    const truth = inLine(people, 30);
    expect(score(people, [], [{ at: 30, people: truth }, { at: 30, people: truth + 4 }]).guessOff).toBe(2);
  });
});
