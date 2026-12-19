import { describe, expect, it } from 'vitest';
import { sampleCount } from '../src/engine/pretend';
import { finish, readCount, readSaved, undo } from '../src/store';

const good = JSON.parse(JSON.stringify(sampleCount()));

describe('reading a count from a file', () => {
  it('takes back exactly what was saved', () => {
    expect(readCount(good)).toEqual(sampleCount());
  });

  it('refuses anything that does not fit', () => {
    const bad: unknown[] = [
      null,
      [],
      'lunch',
      {},
      { ...good, trays: 'many' },
      { ...good, trays: [1, 2, 'three'] },
      { ...good, trays: [-5] },
      { ...good, trays: [Infinity] },
      { ...good, checks: [{ at: 10 }] },
      { ...good, checks: [{ at: 10, people: -1 }] },
      { ...good, stopped: null },
      { ...good, setup: { ...good.setup, lines: 0 } },
      { ...good, setup: { ...good.setup, lines: 2.5 } },
      { ...good, setup: { ...good.setup, length: 1000 } },
      { ...good, setup: { ...good.setup, date: 'yesterday' } },
    ];
    for (const raw of bad) expect(readCount(raw)).toBeNull();
  });

  it('drops fields it does not know', () => {
    expect(readCount({ ...good, extra: '<script>' })).toEqual(sampleCount());
  });
});

describe('storage', () => {
  it('starts empty when the stored text is broken', () => {
    for (const text of [null, '', '{', '[]', '7']) expect(readSaved(text)).toEqual({ counts: [], live: null });
  });
  it('keeps the good counts and drops a broken one', () => {
    expect(readSaved(JSON.stringify({ counts: [good, { id: 'x' }], live: null })).counts).toHaveLength(1);
  });
  it('picks up a count in progress', () => {
    expect(readSaved(JSON.stringify({ counts: [], live: { count: good, bell: 1000 } })).live?.bell).toBe(1000);
  });
});

describe('undo and stop', () => {
  const count = { ...sampleCount(), trays: [10, 20], checks: [{ at: 15, people: 5 }] };

  it('takes back the latest tap, whichever kind it was', () => {
    const one = undo(count);
    expect(one.trays).toEqual([10]);
    const two = undo(one);
    expect(two.checks).toEqual([]);
    expect(undo(undo(two))).toMatchObject({ trays: [], checks: [] });
  });
  it('stops now, or at the bell', () => {
    expect(finish({ count, bell: 0 }, 600_000).stopped).toBe(600);
    expect(finish({ count, bell: 0 }, 1_850_000).stopped).toBe(1800);
  });
  it('ends at the last tap when the phone was closed and opened much later', () => {
    expect(finish({ count, bell: 0 }, 9_000_000).stopped).toBe(20);
  });
});
