/**
 * Is the answer right? Three checks, run with `npm run validate`. The results go to docs/VALIDATION.md and to
 * the "How it works" screen.
 *
 * 1. The line simulator against textbook formulas.
 * 2. The whole app against made-up lunches where the truth is known: the app only sees what a person with
 *    a phone would have tapped, and its prediction for each fix is compared with what really happens to that
 *    same crowd.
 * 3. How careful the person counting has to be.
 */
import { writeFileSync } from 'node:fs';
import { mean, quantile, seeded, type Rand } from '../src/engine/numbers';
import { pretendLunch, watch, type Recipe, type Truth } from '../src/engine/pretend';
import { rebuild, reachedGoal, summarize, tableTime } from '../src/engine/rebuild';
import { menu, QUICK_WORK, serve, TODAY, tryFix, type Fix } from '../src/engine/simulate';
import { erlangWait, fixedWait } from './theory';

const LUNCHES = 200;
const points = (x: number) => Math.round(x * 1000) / 10;

/** Average wait of the simulator over many very long days. The busier the line, the slower this settles. */
function simulatedWait(load: number, c: number, rand: Rand, fixed = false): { wait: number; theory: number } {
  const each = 10;
  const rate = (load * c) / each;
  const days = Array.from({ length: load > 0.9 ? 12 : 2 }, () => {
    const arrivals: number[] = [];
    const work: number[] = [];
    for (let i = 0, t = 0; i < 1_000_000; i += 1) {
      t -= Math.log(1 - rand()) / rate;
      arrivals.push(t);
      work.push(fixed ? each : -Math.log(1 - rand()) * each);
    }
    const served = serve(arrivals, work, c);
    return mean(served.map((s, i) => s - work[i] - arrivals[i]));
  });
  return { wait: mean(days), theory: fixed ? fixedWait(rate, each) : erlangWait(rate, each, c) };
}

function randomRecipe(rand: Rand): Recipe {
  const between = (a: number, b: number) => a + (b - a) * rand();
  const lines = 1 + Math.floor(rand() * 4);
  const work = between(7, 18);
  // Busy enough to matter: serving everyone takes between 8 and 24 minutes.
  const students = Math.round((between(8, 24) * 60 * lines) / work);
  const first = between(20, 90);
  return {
    setup: { name: '', date: '', length: Math.round(between(25, 45)), lines, walk: 1, cleanup: 2 },
    students,
    work,
    spread: between(0.2, 0.6),
    groups: [
      { at: first, over: between(15, 60), share: between(0.3, 0.6) },
      { at: first + between(60, 240), over: between(20, 70), share: between(0.2, 0.3) },
      { at: first + between(180, 480), over: between(40, 150), share: 1 },
    ],
  };
}

/** What the fix would really have done to this exact crowd. Written separately from the app's own simulation. */
function trueShare(truth: Truth, r: Recipe, fix: Fix, rand: Rand): number {
  const repeats = fix.waves || fix.quick ? 40 : 1;
  let total = 0;
  for (let n = 0; n < repeats; n += 1) {
    const people = truth.arrivals.map((a, i) => {
      const late = fix.waves && rand() < 0.5 ? fix.waves * 60 : 0;
      const quick = rand() < fix.quick;
      const work = Math.max(2, truth.work[i] - fix.faster) * (quick ? QUICK_WORK : 1);
      return { at: a + late, late, quick, work };
    });
    let reached = 0;
    for (const quick of [false, true]) {
      const line = people.filter((p) => p.quick === quick).sort((a, b) => a.at - b.at);
      const out = serve(line.map((p) => p.at), line.map((p) => p.work), quick ? 1 : r.setup.lines + fix.lines);
      line.forEach((p, i) => (reached += reachedGoal(tableTime(r.setup) + fix.minutes * 60 + p.late - out[i]) ? 1 : 0));
    }
    total += reached / people.length;
  }
  return total / repeats;
}

// 1. Theory
const rand = seeded(2026);
const theory = [1, 2, 3].flatMap((c) =>
  [0.5, 0.7, 0.85, 0.95].map((load) => ({ c, load, fixed: false, ...simulatedWait(load, c, rand) })),
);
theory.push({ c: 1, load: 0.8, fixed: true, ...simulatedWait(0.8, 1, rand, true) });
const worstTheory = Math.max(...theory.map((t) => Math.abs(t.wait / t.theory - 1)));

// 2. Known truth
const names = new Map<string, { name: string; errors: number[]; signed: number[] }>();
const note = (id: string, name: string, error: number) => {
  const row = names.get(id) ?? { name, errors: [], signed: [] };
  row.errors.push(Math.abs(error));
  row.signed.push(error);
  names.set(id, row);
};
let bestRight = 0;
let bestNear = 0;
const RIVALS = ['line1', 'waves', 'quick', 'faster']; // "10 more minutes" nearly always wins, so picking it proves little
const waitErrors: number[] = [];
// Lunches where almost everyone or almost nobody gets 20 minutes are easy to predict, so they do not count.
const lunches: { recipe: Recipe; truth: Truth }[] = [];
while (lunches.length < LUNCHES) {
  const recipe = randomRecipe(rand);
  const truth = pretendLunch(recipe, rand);
  const share = trueShare(truth, recipe, TODAY, rand);
  if (share >= 0.1 && share <= 0.9) lunches.push({ recipe, truth });
}
for (const { recipe, truth } of lunches) {
  const day = rebuild({ id: '', ...watch(truth, recipe.setup, rand) });
  const seen = summarize(day);
  note('count', 'Today, straight from the taps', seen.share - trueShare(truth, recipe, TODAY, rand));
  if (!day.arrivals.length) continue;
  const order = truth.served.slice().sort((a, b) => a - b);
  if (seen.medianWait !== null) waitErrors.push(Math.abs(seen.medianWait - quantile(order.map((s, i) => s - truth.arrivals[i]), 0.5)));
  note('today', 'Today, replayed by the simulator', tryFix(day, TODAY, 200).share - trueShare(truth, recipe, TODAY, rand));
  const fixes = menu(day, 200).map((m) => ({ ...m, truth: trueShare(truth, recipe, m.fix, rand) }));
  fixes.forEach((f) => note(f.id, f.name, f.share - f.truth));
  const rivals = fixes.filter((f) => RIVALS.includes(f.id));
  const bestTruth = Math.max(...rivals.map((f) => f.truth));
  if (rivals[0].truth === bestTruth) bestRight += 1;
  if (bestTruth - rivals[0].truth <= 0.03) bestNear += 1;
}
const tested = names.get('today')?.errors.length ?? 0;
const accuracy = [...names.entries()].map(([id, { name, errors, signed }]) => ({
  id,
  name,
  typical: points(quantile(errors, 0.5)),
  nineIn10: points(quantile(errors, 0.9)),
  lean: points(mean(signed)),
}));

// 3. Careless counting
const human = [
  { missed: 0, guess: 0, label: 'Perfect counting' },
  { missed: 0.03, guess: 0.15, label: '3 in 100 trays missed, guesses 15% off' },
  { missed: 0.1, guess: 0.15, label: '10 in 100 trays missed, guesses 15% off' },
  { missed: 0.2, guess: 0.15, label: '20 in 100 trays missed, guesses 15% off' },
  { missed: 0.03, guess: 0.3, label: '3 in 100 trays missed, guesses 30% off' },
  { missed: 0.03, guess: 0.5, label: '3 in 100 trays missed, guesses 50% off' },
].map(({ label, ...h }) => {
  const now: number[] = [];
  const line: number[] = [];
  for (const { recipe, truth } of lunches) {
    const day = rebuild({ id: '', ...watch(truth, recipe.setup, rand, h) });
    now.push(Math.abs(summarize(day).share - trueShare(truth, recipe, TODAY, rand)));
    if (day.arrivals.length) line.push(Math.abs(tryFix(day, { ...TODAY, lines: 1 }, 60).share - trueShare(truth, recipe, { ...TODAY, lines: 1 }, rand)));
  }
  return { label, today: points(quantile(now, 0.9)), oneMore: points(quantile(line, 0.9)) };
});

const evidence = {
  lunches: tested,
  theoryWorst: points(worstTheory),
  medianWaitError: Math.round(quantile(waitErrors, 0.5)),
  bestRight: Math.round((bestRight / tested) * 100),
  bestNear: Math.round((bestNear / tested) * 100),
  accuracy,
  human,
};
writeFileSync('src/engine/evidence.json', `${JSON.stringify(evidence, null, 2)}\n`);

const table = (head: string[], rows: (string | number)[][]) =>
  [head, head.map(() => '---'), ...rows].map((r) => `| ${r.join(' | ')} |`).join('\n');
writeFileSync(
  'docs/VALIDATION.md',
  `# Is the answer right?

Made by \`npm run validate\`. Every lunch here is made up. No real school was counted for these checks.

## 1. The line simulator against textbook formulas

Average wait in seconds over 2 to 12 million people, with 10 seconds of work each. The formulas are Erlang C (random service) and M/D/1 (everyone takes the same time). Largest difference: **${points(worstTheory)}%**.

${table(
  ['Registers', 'How busy', 'Formula', 'Simulator', 'Difference'],
  theory.map((t) => [t.fixed ? `${t.c}, same time for everyone` : t.c, `${t.load * 100}%`, t.theory.toFixed(2), t.wait.toFixed(2), `${points(t.wait / t.theory - 1)}%`]),
)}

## 2. The whole app against lunches with a known answer

${tested} made-up lunches: 1 to 4 registers, 25 to 45 minutes, 7 to 18 seconds per student, random crowds. Lunches where more than 90% or fewer than 10% of the students got 20 minutes were thrown out, because those are easy to predict. The app saw only what a person with a phone would have written down: 3 in 100 trays missed, and a look at the line once a minute that is 15% off and rounded to the choices on the pad. Then each fix was applied to the real crowd, and the app's prediction was compared with that.

The numbers are percentage points of students who get 20 minutes.

${table(
  ['What was predicted', 'Typical error', '9 in 10 were within', 'Leans'],
  accuracy.map((a) => [a.name, a.typical, a.nineIn10, a.lean > 0 ? `+${a.lean}` : a.lean]),
)}

- One more register, two waves, grab-and-go or a faster checkout: which helps most? The app's first choice really was the best of the four in **${evidence.bestRight}%** of the lunches, and the best or within 3 points of it in **${evidence.bestNear}%**.
- The typical error in the middle waiting time was **${evidence.medianWaitError} seconds**.

## 3. How careful does the counting have to be?

The error that 9 in 10 lunches stay under, in percentage points.

${table(
  ['Counting', 'Share with 20 minutes today', 'Prediction for one more register'],
  human.map((h) => [h.label, h.today, h.oneMore]),
)}

Missed trays barely move today's number, because the trays that were caught still show the pace. Wild guesses at the line leave today's number alone and spoil the prediction. So look at the line properly, once a minute.

## What this does not show

The made-up crowds follow the same rules the app assumes: one shared line, first come, first served, nobody gives up. A real cafeteria can break those rules. The checks show the arithmetic is right. They do not show that any particular cafeteria behaves this way.
`,
);
console.log(JSON.stringify(evidence, null, 1));
