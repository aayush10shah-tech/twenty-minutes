import { useMemo } from 'react';
import { longDate } from '../engine/brief';
import { clock, mean } from '../engine/numbers';
import { lastTray, reachedGoal, rebuild, summarize } from '../engine/rebuild';
import { GOAL, type Count } from '../engine/types';
import { Board, Letters } from '../ui/Board';
import { Notes } from '../ui/controls';
import { LunchChart } from '../ui/LunchChart';

/** One section of the lunch tray: a dot for every student who ended up there. */
function Section({ students, label, enough }: { students: number; label: string; enough: boolean }) {
  return (
    <li>
      <b>{students}</b> {label}
      <span className={`dots-grid ${enough ? 'enough' : 'short'}`} aria-hidden="true">
        {Array.from({ length: students }, (_, i) => <i key={i} />)}
      </span>
    </li>
  );
}

export function SeatScreen({ count }: { count: Count }) {
  const day = useMemo(() => rebuild(count), [count]);
  const s = summarize(day);
  const { setup } = count;
  const cut = lastTray(setup);
  const tooFew = day.notes.some((n) => n.level === 'stop');
  const under10 = day.students.filter((x) => x.seat < 600).length;

  const groups = Array.from({ length: Math.ceil(setup.length / 5) }, (_, i) => {
    const inGroup = day.students.filter((x) => x.served !== null && x.served >= i * 300 && x.served < (i + 1) * 300);
    return { from: i * 5, students: inGroup.length, seat: mean(inGroup.map((x) => x.seat)), reached: inGroup.filter((x) => reachedGoal(x.seat)).length };
  }).filter((g) => g.students > 0);

  return (
    <>
      <Board className="result">
        <h1><Letters>{`${s.reached} OF ${s.total} GOT ${GOAL} MINUTES`}</Letters></h1>
        <p className="under">
          {setup.name}, {longDate(setup.date)}. {setup.length} minutes, {setup.lines} register{setup.lines > 1 ? 's' : ''}.
        </p>
      </Board>

      <Notes notes={day.notes} />

      <section className="sheet">
        <LunchChart rows={day.students} setup={setup} title="Every line is one student, first in line at the top" />
        <p className="reading">
          {cut >= 0 ? (
            <>
              With {setup.walk} min to find a seat and {setup.cleanup} min to clean up, a tray has to come out by <b>{clock(cut)}</b> to
              leave {GOAL} minutes. The last student got a tray with <b>{Math.floor(s.lastSeat / 60)} minutes</b> left to eat.
            </>
          ) : (
            <>A {setup.length}-minute lunch leaves nobody {GOAL} minutes, not even the first student in line.</>
          )}
          {s.medianWait !== null && (
            <>
              {' '}Half of the students waited <b>{clock(s.medianWait)}</b> or longer, and the longest wait was about{' '}
              <b>{clock(s.longestWait as number)}</b>.
            </>
          )}
          {s.neverServed > 0 && <> About <b>{s.neverServed}</b> were still in line at the last bell.</>}
        </p>
        <details>
          <summary>The same numbers as a table</summary>
          <table>
            <thead>
              <tr><th>Tray came out</th><th>Students</th><th>Time to eat, on average</th><th>Had {GOAL} minutes</th></tr>
            </thead>
            <tbody>
              {groups.map((g) => (
                <tr key={g.from}>
                  <td>{g.from} to {g.from + 5} min</td><td>{g.students}</td><td>{clock(g.seat)}</td><td>{g.reached}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      </section>

      <section className="sheet">
        <h2>Who got how long</h2>
        <ul className="tray">
          <Section students={s.reached} label={`got ${GOAL} minutes or more`} enough />
          <Section students={s.total - s.reached - under10} label="got 10 to 19 minutes" enough={false} />
          <Section students={under10} label="got less than 10" enough={false} />
        </ul>
      </section>

      {!tooFew && (
        <p className="next">
          <a className="go" href={`#/fix/${count.id}`}>What would fix it?</a>
        </p>
      )}
    </>
  );
}
