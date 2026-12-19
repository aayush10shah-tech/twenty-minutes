import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import evidence from '../src/engine/evidence.json';

const readme = readFileSync('README.md', 'utf8');
const accuracy = (id: string) => evidence.accuracy.find((a) => a.id === id);

describe('the README', () => {
  it('quotes the accuracy numbers that were measured', () => {
    expect(readme).toContain(`formulas within ${evidence.theoryWorst}%`);
    expect(readme).toContain(`${evidence.lunches} made-up lunches`);
    expect(readme).toContain(`typically ${accuracy('line1')?.typical} points off, and within ${accuracy('line1')?.nineIn10} points in 9 of 10`);
    expect(readme).toContain(`two waves, was within ${accuracy('waves')?.nineIn10} points`);
  });
  it('is right that two waves is the weakest prediction', () => {
    const worst = [...evidence.accuracy].sort((a, b) => b.nineIn10 - a.nineIn10)[0];
    expect(worst.id).toBe('waves');
  });
});
