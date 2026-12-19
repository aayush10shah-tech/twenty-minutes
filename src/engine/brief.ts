import { clock } from './numbers';
import { lastTray, summarize, type Day } from './rebuild';
import type { MenuItem, Need } from './simulate';
import { GOAL, type Count } from './types';

export interface Source {
  id: number;
  text: string;
  url: string;
}

export const SOURCES: Source[] = [
  {
    id: 1,
    text: 'Centers for Disease Control and Prevention. Making Time for Lunch. Updated July 23, 2024.',
    url: 'https://www.cdc.gov/school-nutrition/school-meals/time-for-lunch.html',
  },
  {
    id: 2,
    text: 'Cohen JFW, Jahn JL, Richardson S, Cluggish SA, Parker E, Rimm EB. Amount of Time to Eat Lunch Is Associated with Children’s Selection and Consumption of School Meal Entrée, Fruits, Vegetables, and Milk. J Acad Nutr Diet. 2016;116(1):123–128.',
    url: 'https://doi.org/10.1016/j.jand.2015.07.019',
  },
];

/** Why 20 minutes matters. Every research claim carries the number of its source. */
export const WHY = [
  'The CDC recommends at least 20 minutes of seat time: the time students spend eating once they have a meal and are sitting down. Waiting in line does not count. [1]',
  'In a study of 1,001 students in grades 3 to 8, those with less than 20 minutes to eat ate 13% less of their entrée, 12% less of their vegetables and 10% less of their milk than students with at least 25 minutes. [2]',
];

export interface Brief {
  title: string;
  finding: string[];
  fixes: { name: string; asks: string; result: string }[];
  needs: string[];
  method: string;
  limits: string;
  madeUp: boolean;
}

const inHundred = (share: number) => Math.round(share * 100);

export function longDate(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  if (!y || !m || !d) return date;
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
}

/** The words of the one-page brief. Too few trays gives no verdict, only the reason. */
export function writeBrief(count: Count, day: Day, menu: readonly MenuItem[], needs: readonly Need[]): Brief {
  const s = summarize(day);
  const { setup } = count;
  const stop = day.notes.find((n) => n.level === 'stop');
  const cut = lastTray(setup);

  const finding = stop
    ? [stop.text]
    : [
        `${s.reached} of ${s.total} students (${inHundred(s.share)}%) had at least ${GOAL} minutes to sit and eat.`,
        `The last student to get a tray had ${Math.floor(s.lastSeat / 60)} minutes.` +
          (s.neverServed ? ` About ${s.neverServed} were still in line when lunch ended.` : ''),
        cut >= 0
          ? `To leave ${GOAL} minutes, a tray has to come out within ${clock(cut)} of the bell.`
          : `In a ${setup.length}-minute lunch with ${setup.walk + setup.cleanup} minutes of walking and cleaning up, nobody can get ${GOAL} minutes.`,
        ...(s.medianWait === null ? [] : [`Half of the students waited in line for ${clock(s.medianWait)} or longer.`]),
      ];

  const better = stop ? [] : menu.filter((m) => m.share - s.share >= 0.03).slice(0, 4);
  const reachable = stop || s.share >= 0.9 ? [] : needs.filter((n) => n.text !== null);
  return {
    title: `How long do students get to eat at ${setup.name}?`,
    finding,
    fixes: better.map((m) => ({
      name: m.name,
      asks: m.asks,
      result: `${inHundred(m.share)} in 100 (usually ${inHundred(m.low)} to ${inHundred(m.high)})`,
    })),
    needs: reachable.map((n) => n.text as string),
    method: `One person counted every tray that left a register and guessed the length of the line ${count.checks.length} times. No names, photos or recordings were taken. Seat time is what was left of the ${setup.length}-minute lunch after the tray came out, minus ${setup.walk} min to find a seat and ${setup.cleanup} min to clean up.`,
    limits:
      'This is one lunch on one day. The effects of the fixes are predictions from replaying the counted lunch on a computer 400 times, not measurements. They assume one shared line where nobody gives up.',
    madeUp: Boolean(count.sample),
  };
}

/** The brief as plain text, for an email. */
export function briefAsText(count: Count, b: Brief): string {
  const { setup } = count;
  return [
    ...(b.madeUp ? ['SAMPLE. These numbers are made up.', ''] : []),
    b.title,
    `${longDate(setup.date)}. ${setup.length} minutes, ${setup.lines} register${setup.lines > 1 ? 's' : ''} open.`,
    '',
    ...b.finding,
    '',
    'Why it matters',
    ...WHY,
    '',
    ...(b.fixes.length
      ? ['What could help (students who would get 20 minutes)', ...b.fixes.map((f) => `- ${f.name}: ${f.result}. ${f.asks}`), '']
      : []),
    ...(b.needs.length ? [`To get 9 in 10 students to 20 minutes: ${b.needs.join('; or ')}.`, ''] : []),
    `How it was measured. ${b.method}`,
    `Limits. ${b.limits}`,
    '',
    ...SOURCES.map((s) => `[${s.id}] ${s.text} ${s.url}`),
  ].join('\n');
}
