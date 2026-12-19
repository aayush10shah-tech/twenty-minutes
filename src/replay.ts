import { useEffect, useState } from 'react';
import type { Day } from './engine/rebuild';
import type { Fix, Result } from './engine/simulate';
import type { Answer, Ask, Replay } from './worker';

let worker: Worker | null = null;
let nextId = 1;
const waiting = new Map<number, (answer: Answer) => void>();

function ask(question: Omit<Ask, 'id'>): Promise<Answer> {
  if (!worker) {
    worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }: MessageEvent<Answer>) => {
      waiting.get(data.id)?.(data);
      waiting.delete(data.id);
    };
  }
  const id = nextId++;
  return new Promise((resolve) => {
    waiting.set(id, resolve);
    worker?.postMessage({ ...question, id } satisfies Ask);
  });
}

const done = new WeakMap<Day, Replay>();

/** Every fix on the menu for this day, or null while it is being worked out. */
export function useReplay(day: Day): Replay | null {
  const [replay, setReplay] = useState<Replay | null>(done.get(day) ?? null);
  useEffect(() => {
    if (!day.arrivals.length) return;
    let current = true;
    void ask({ day }).then((a) => {
      if (!a.replay) return;
      done.set(day, a.replay);
      if (current) setReplay(a.replay);
    });
    return () => {
      current = false;
    };
  }, [day]);
  return replay;
}

/** One fix of the user's own. The last answer stays on screen while the next one is worked out. */
export function useMix(day: Day, fix: Fix | null): Result | null {
  const [result, setResult] = useState<Result | null>(null);
  useEffect(() => {
    if (!fix) {
      setResult(null);
      return;
    }
    let current = true;
    void ask({ day, fix }).then((a) => {
      if (current && a.result) setResult(a.result);
    });
    return () => {
      current = false;
    };
  }, [day, fix]);
  return result;
}
