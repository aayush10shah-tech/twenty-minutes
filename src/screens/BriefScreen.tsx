import { useMemo, useState } from 'react';
import { briefAsText, longDate, SOURCES, WHY, writeBrief } from '../engine/brief';
import { rebuild, summarize } from '../engine/rebuild';
import { GOAL, type Count } from '../engine/types';
import { useReplay } from '../replay';
import { LunchChart } from '../ui/LunchChart';

export function BriefScreen({ count, others }: { count: Count; others: readonly Count[] }) {
  const day = useMemo(() => rebuild(count), [count]);
  const replay = useReplay(day);
  const [copied, setCopied] = useState('');
  const brief = useMemo(() => writeBrief(count, day, replay?.menu ?? [], replay?.needs ?? []), [count, day, replay]);
  const waiting = day.arrivals.length > 0 && !replay;
  const { setup } = count;
  const otherDays = count.sample ? [] : others.filter((c) => c.id !== count.id && c.setup.name === setup.name);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(briefAsText(count, brief));
      setCopied('Copied. Paste it into an email.');
    } catch {
      setCopied('This browser did not allow copying. Print the page instead.');
    }
  };

  return (
    <>
      <div className="row tools">
        <button type="button" className="go" onClick={() => window.print()} disabled={waiting}>Print or save as PDF</button>
        <button type="button" className="quiet" onClick={copy} disabled={waiting}>Copy as text</button>
        <span role="status">{copied}</span>
      </div>
      <article className="sheet brief" aria-busy={waiting}>
        {brief.madeUp && <p className="stamp">Sample. These numbers are made up.</p>}
        <h1>{brief.title}</h1>
        <p className="when">{longDate(setup.date)}. {setup.length} minutes, {setup.lines} register{setup.lines > 1 ? 's' : ''} open.</p>
        <p className="lead">{brief.finding[0]}</p>
        {brief.finding.length > 1 && <p>{brief.finding.slice(1).join(' ')}</p>}
        <LunchChart small rows={day.students} setup={setup} title="Every line is one student, first in line at the top" />
        {otherDays.length > 0 && (
          <p>
            Other days counted:{' '}
            {otherDays.map((c) => `${longDate(c.setup.date)}, ${Math.round(summarize(rebuild(c)).share * 100)}%`).join('; ')}.
          </p>
        )}
        <h2>Why it matters</h2>
        {WHY.map((line) => <p key={line}>{line}</p>)}
        {brief.fixes.length > 0 && (
          <>
            <h2>What could help</h2>
            <table>
              <thead><tr><th>Change</th><th>Students with {GOAL} minutes</th><th>What it asks for</th></tr></thead>
              <tbody>
                {brief.fixes.map((f) => <tr key={f.name}><td>{f.name}</td><td>{f.result}</td><td>{f.asks}</td></tr>)}
              </tbody>
            </table>
            {brief.needs.length > 0 && <p>To get 9 in 10 students to {GOAL} minutes: {brief.needs.join('; or ')}.</p>}
          </>
        )}
        {waiting && <p>Working out the fixes…</p>}
        <h2>How it was measured</h2>
        <p>{brief.method} {brief.limits}</p>
        <ol className="sources">
          {SOURCES.map((s) => <li key={s.id}>{s.text} <a href={s.url}>{s.url.replace('https://', '')}</a></li>)}
        </ol>
      </article>
    </>
  );
}
