import { describe, expect, it } from 'vitest';
import { briefAsText, SOURCES, WHY, writeBrief } from '../src/engine/brief';
import { sampleCount } from '../src/engine/pretend';
import { rebuild, summarize } from '../src/engine/rebuild';
import { menu, whatItTakes } from '../src/engine/simulate';

const count = sampleCount();
const day = rebuild(count);
const brief = writeBrief(count, day, menu(day, 100), whatItTakes(day, 0.9, 50));
const text = briefAsText(count, brief);

describe('the brief', () => {
  it('reports the numbers of the count', () => {
    const s = summarize(day);
    expect(brief.finding[0]).toBe(`${s.reached} of ${s.total} students (${Math.round(s.share * 100)}%) had at least 20 minutes to sit and eat.`);
    expect(text).toContain('within 7:00 of the bell');
  });

  it('gives a source for every research claim', () => {
    for (const line of WHY) {
      const cited = [...line.matchAll(/\[(\d)\]/g)].map((m) => Number(m[1]));
      expect(cited.length).toBeGreaterThan(0);
      for (const id of cited) expect(SOURCES.some((s) => s.id === id && s.url.startsWith('https://'))).toBe(true);
    }
  });

  it('says at the very top that the sample day is made up, and only then', () => {
    expect(text.startsWith('SAMPLE. These numbers are made up.')).toBe(true);
    const real = { ...count, sample: undefined };
    expect(briefAsText(real, writeBrief(real, day, [], []))).not.toMatch(/made up/i);
  });

  it('calls the fixes predictions, not measurements', () => {
    expect(text).toMatch(/predictions .* not measurements/);
  });

  it('gives no percentage and no fixes when too few trays were counted', () => {
    const thin = { ...count, trays: count.trays.slice(0, 20) };
    const b = writeBrief(thin, rebuild(thin), menu(day, 20), whatItTakes(day, 0.9, 20));
    expect(b.finding).toEqual(['Only 20 trays were counted. Count at least 30 before trusting a percentage.']);
    expect(b.fixes).toEqual([]);
    expect(b.needs).toEqual([]);
  });
});
