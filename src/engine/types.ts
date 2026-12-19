/** Minutes of sitting and eating the CDC recommends schools give every student. */
export const GOAL = 20;

/** What the counter types in before the bell. Minutes, as on a bell schedule. */
export interface Setup {
  name: string;
  date: string; // YYYY-MM-DD
  length: number; // first bell to last bell
  lines: number; // registers open
  walk: number; // register to seat
  cleanup: number; // tray return before the last bell
}

/** One look at the line: how many people were in it. */
export interface Check {
  at: number;
  people: number;
}

/** One counted lunch. Every time is in seconds after the first bell. */
export interface Count {
  id: string;
  setup: Setup;
  trays: number[]; // a tray left a register
  checks: Check[];
  stopped: number; // when the counter stopped
  sample?: true; // made-up numbers
}

/** The choices on the "how many people are in line" pad. Guessing closer than this is not realistic. */
export const GUESSES = [0, 3, 6, 10, 15, 20, 30, 40, 60, 80, 110, 150];
