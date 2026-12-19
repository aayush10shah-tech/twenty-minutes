import evidence from '../engine/evidence.json';
import { SOURCES } from '../engine/brief';
import { GOAL } from '../engine/types';

export function HowScreen() {
  const shown = evidence.accuracy.filter((a) => a.id !== 'count' && a.id !== 'today');
  const careless = evidence.human.find((h) => h.label.startsWith('10 in 100')) ?? evidence.human[0];
  const wild = evidence.human[evidence.human.length - 1];
  return (
    <article className="sheet how">
      <h1>How it works</h1>

      <h2>From taps to minutes</h2>
      <p>
        A tray that comes out 9 minutes into a 30-minute lunch leaves 21 minutes. Take off a minute to find a seat and two to clean up, and
        18 are left to eat. That part is subtraction.
      </p>
      <p>
        Nobody taps when a student joins the line, so the app works it out. At every look at the line it knows how many had joined by
        then: the trays already out plus the people still waiting. The fifth tray belongs to the fifth person who joined.
      </p>

      <h2>From today to a fix</h2>
      <p>
        When people are waiting, the time between trays shows how long one register needs per student. The app then replays the same lunch
        400 times with a change in place. Each replay draws the crowd again: some students are missing, some are doubled, everyone joins up
        to 30 seconds earlier or later, and the time at the register is picked from the times that were counted. The menu shows the middle result.
      </p>

      <h2>Is that any good?</h2>
      <p>
        The line simulator was checked against textbook formulas for waiting lines. The largest difference was {evidence.theoryWorst}%. Then
        the whole app was tried on {evidence.lunches} made-up lunches where the true answer is known. It saw only what a person with a phone
        would have tapped, mistakes included.
      </p>
      <table>
        <thead><tr><th>Prediction</th><th>Usually off by</th><th>9 in 10 were within</th></tr></thead>
        <tbody>
          {shown.map((a) => <tr key={a.id}><td>{a.name}</td><td>{a.typical} points</td><td>{a.nineIn10} points</td></tr>)}
        </tbody>
      </table>
      <p>
        Points are percentage points of students who get {GOAL} minutes. Missing 1 tray in 10 moved today’s result by less
        than {careless.today} points in 9 of 10 lunches. Wild guesses at the line are worse: with guesses that were 50% off, 1 prediction in 10
        missed by more than {wild.oneMore} points. So look at the line properly, once a minute.
      </p>

      <h2>What it can’t tell you</h2>
      <ul>
        <li>One count is one day. Count a few days before asking for something expensive.</li>
        <li>It assumes one shared line, first come, first served, where nobody gives up. The app says so when the numbers don’t fit that.</li>
        <li>It only sees students who buy lunch. Students who bring lunch from home are not in these numbers.</li>
        <li>A grab-and-go lunch is taken to be half the work of a full tray. That is a guess, so treat that row as the roughest one on the menu.</li>
        <li>{GOAL} minutes is a recommendation, not a law, and the study below found a link with eating less, not proof of the cause.</li>
      </ul>

      <h2>Sources</h2>
      <ol className="sources">
        {SOURCES.map((s) => <li key={s.id}>{s.text} <a href={s.url}>{s.url.replace('https://', '')}</a></li>)}
      </ol>
      <p className="fine">
        Made by Aayush Shah with the assistance of Claude Code for Cosmo Hacks 2026. The app itself uses no AI.
      </p>
    </article>
  );
}
