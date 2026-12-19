import type { Check, Count, Setup } from './engine/types';

/** A count in progress. `bell` is the clock time of the first bell, so closing the page loses nothing. */
export interface Live {
  count: Count;
  bell: number;
}

export interface Saved {
  counts: Count[];
  live: Live | null;
}

const KEY = 'twenty-minutes';
const EMPTY: Saved = { counts: [], live: null };

const isRecord = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const inRange = (x: unknown, [low, high]: readonly [number, number]): x is number =>
  typeof x === 'number' && Number.isFinite(x) && x >= low && x <= high;

/** Smallest and largest value of each setting, for the setup screen and for files that are opened. */
export const LIMITS = { length: [10, 90], lines: [1, 8], walk: [0, 10], cleanup: [0, 10] } as const;
const WHOLE_LUNCH = [0, LIMITS.length[1] * 60] as const;

function readSetup(raw: unknown): Setup | null {
  if (!isRecord(raw)) return null;
  const { name, date, length, lines, walk, cleanup } = raw;
  if (typeof name !== 'string' || typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  if (!inRange(length, LIMITS.length) || !inRange(lines, LIMITS.lines) || !Number.isInteger(lines)) return null;
  if (!inRange(walk, LIMITS.walk) || !inRange(cleanup, LIMITS.cleanup)) return null;
  return { name: name.slice(0, 60) || 'Lunch', date, length, lines, walk, cleanup };
}

/** A count that comes from a file or from storage is checked field by field before it is used. */
export function readCount(raw: unknown): Count | null {
  if (!isRecord(raw)) return null;
  const { id, trays, stopped } = raw;
  const setup = readSetup(raw.setup);
  if (!setup || typeof id !== 'string' || !Array.isArray(trays) || !Array.isArray(raw.checks)) return null;
  if (trays.length > 3000 || !trays.every((t): t is number => inRange(t, WHOLE_LUNCH)) || !inRange(stopped, WHOLE_LUNCH)) return null;
  const checks: Check[] = [];
  for (const c of raw.checks.slice(0, 500)) {
    if (!isRecord(c) || !inRange(c.at, WHOLE_LUNCH) || !inRange(c.people, [0, 1000])) return null;
    checks.push({ at: c.at, people: c.people });
  }
  return { id: id.slice(0, 60), setup, trays, checks, stopped, ...(raw.sample === true ? { sample: true as const } : {}) };
}

export function readSaved(text: string | null): Saved {
  try {
    const raw: unknown = JSON.parse(text ?? 'null');
    if (!isRecord(raw)) return EMPTY;
    const counts = Array.isArray(raw.counts) ? raw.counts.map(readCount).filter((c): c is Count => c !== null) : [];
    const live = isRecord(raw.live) ? raw.live : {};
    const count = readCount(live.count);
    return { counts, live: count && typeof live.bell === 'number' ? { count, bell: live.bell } : null };
  } catch {
    return EMPTY;
  }
}

export function load(): Saved {
  try {
    return readSaved(localStorage.getItem(KEY));
  } catch {
    return EMPTY; // storage is blocked: the app still works, it just forgets
  }
}

/** Returns false when the browser refuses to store anything, so the screen can say so. */
export function save(saved: Saved): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(saved));
    return true;
  } catch {
    return false;
  }
}

/** Takes back the latest tap, whichever kind it was. */
export function undo(count: Count): Count {
  const tray = count.trays[count.trays.length - 1] ?? -1;
  const check = count.checks[count.checks.length - 1]?.at ?? -1;
  if (tray < 0 && check < 0) return count;
  return tray >= check ? { ...count, trays: count.trays.slice(0, -1) } : { ...count, checks: count.checks.slice(0, -1) };
}

/** Ends a count. If the phone was closed in the middle and opened much later, the count ends at the last tap. */
export function finish(live: Live, now: number): Count {
  const bell = live.count.setup.length * 60;
  const { trays, checks } = live.count;
  const lastTap = Math.max(0, trays[trays.length - 1] ?? 0, checks[checks.length - 1]?.at ?? 0);
  const elapsed = Math.max(0, (now - live.bell) / 1000);
  return { ...live.count, stopped: Math.round(elapsed > bell + 120 ? lastTap : Math.min(elapsed, bell)) };
}
