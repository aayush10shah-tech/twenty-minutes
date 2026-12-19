import type { Day } from './engine/rebuild';
import { menu, TODAY, tryFix, whatItTakes, type Fix, type MenuItem, type Need, type Result } from './engine/simulate';

/** Replaying a lunch hundreds of times takes a moment, so it happens here and the page stays smooth. */
export interface Replay {
  today: Result;
  menu: MenuItem[];
  needs: Need[];
}
export interface Ask {
  id: number;
  day: Day;
  fix?: Fix; // one fix, or everything on the menu when left out
}
export interface Answer {
  id: number;
  replay?: Replay;
  result?: Result;
}

self.onmessage = ({ data: { id, day, fix } }: MessageEvent<Ask>) => {
  const answer: Answer = fix
    ? { id, result: tryFix(day, fix) }
    : { id, replay: { today: tryFix(day, TODAY), menu: menu(day), needs: whatItTakes(day) } };
  self.postMessage(answer);
};
