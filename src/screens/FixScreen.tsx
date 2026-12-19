import { useMemo, useState } from 'react';
import { rebuild, summarize } from '../engine/rebuild';
import { TODAY, typicalLunch, type Fix, type Result } from '../engine/simulate';
import { GOAL, type Count } from '../engine/types';
import { useMix, useReplay } from '../replay';
import { Board, Letters } from '../ui/Board';
import { Notes, Stepper } from '../ui/controls';
import { LunchChart } from '../ui/LunchChart';

const inHundred = (share: number) => Math.round(share * 100);
const isToday = (f: Fix) => Object.values(f).every((v) => v === 0);

/** The user's own mix in words: "1 more register, 5 more minutes". */
function mixName(f: Fix): string {
  return [
    f.lines && `${f.lines} more register${f.lines > 1 ? 's' : ''}`,
    f.minutes && `${f.minutes} more minute${f.minutes > 1 ? 's' : ''}`,
    f.waves && `two waves ${f.waves} minutes apart`,
    f.quick && `grab-and-go for ${f.quick * 10} in 10`,
    f.faster && `${f.faster} seconds faster`,
  ].filter(Boolean).join(', ');
}

export function FixScreen({ count }: { count: Count }) {
  const day = useMemo(() => rebuild(count), [count]);
  const counted = summarize(day);
  const replay = useReplay(day);
  const [picked, setPicked] = useState<string | null>(null);
  const [mix, setMix] = useState<Fix>(TODAY);
  const mixed = useMix(day, isToday(mix) ? null : mix);

  const setPart = (part: Partial<Fix>) => {
    setMix((m) => ({ ...m, ...part }));
    setPicked('mix');
  };

  const open = picked ?? replay?.menu[0]?.id ?? null;
  const onMenu = replay?.menu.find((m) => m.id === open);
  const shown: (Result & { id: string; name: string; asks: string }) | null =
    open === 'mix' && mixed ? { ...mixed, id: 'mix', name: mixName(mixed.fix), asks: '' } : (onMenu ?? replay?.menu[0] ?? null);

  const before = useMemo(() => (replay ? typicalLunch(day, TODAY, replay.today.share) : []), [day, replay]);
  const after = useMemo(() => (shown ? typicalLunch(day, shown.fix, shown.share) : []), [day, shown?.fix, shown?.share]);

  if (day.notes.some((n) => n.level === 'stop') || !day.arrivals.length) {
    return (
      <>
        <Board className="result"><h1><Letters>NOT ENOUGH TO GO ON</Letters></h1></Board>
        <Notes notes={day.notes} />
      </>
    );
  }

  const span = Math.max(count.setup.length, count.setup.length + (shown ? shown.fix.minutes + shown.fix.waves : 0));
  const off = replay ? Math.abs(replay.today.share - counted.share) : 0;

  return (
    <div className="fixes">
      <Board className="menu-board">
        <h1><Letters>WHAT WOULD FIX IT</Letters></h1>
        <p className="under">Students out of 100 who would get {GOAL} minutes</p>
        <div className="item today">
          <span className="name">Today</span><span className="dots" /><span className="price">{replay ? inHundred(replay.today.share) : '…'}</span>
        </div>
        <div className="menu" role="group" aria-label="Fixes" aria-busy={!replay}>
          {replay
            ? replay.menu.map((m) => (
                <button type="button" className="item" key={m.id} aria-pressed={m.id === shown?.id} onClick={() => setPicked(m.id)}>
                  <span className="name">{m.name}</span><span className="dots" /><span className="price">{inHundred(m.share)}</span>
                </button>
              ))
            : Array.from({ length: 7 }, (_, i) => <div className="item" key={i}><span className="name">…</span><span className="dots" /></div>)}
          {mixed && (
            <button type="button" className="item" aria-pressed={shown?.id === 'mix'} onClick={() => setPicked('mix')}>
              <span className="name">Your mix</span><span className="dots" /><span className="price">{inHundred(mixed.share)}</span>
            </button>
          )}
        </div>
      </Board>

      {shown && replay && (
        <section className="sheet compare" aria-live="polite">
          <h2>{shown.name}</h2>
          <p>
            <b>{inHundred(shown.share)} in 100</b> students would get {GOAL} minutes, up from {inHundred(replay.today.share)}. On 8 days out
            of 10 it would land between {inHundred(shown.low)} and {inHundred(shown.high)}. <span className="asks">{shown.asks}</span>
          </p>
          <LunchChart small rows={before} setup={count.setup} span={span} title="Today, replayed" />
          <LunchChart small rows={after} setup={count.setup} span={span} extra={shown.fix.minutes} title={`With ${shown.name.charAt(0).toLowerCase()}${shown.name.slice(1)}`} />
          <p className="fine">
            Replaying today’s lunch gives {inHundred(replay.today.share)} in 100. The count gave {inHundred(counted.share)}.{' '}
            {off <= 0.05 ? 'That is close, so the replay can be trusted with this lunch.' : 'That is not close, so treat the other numbers as rough.'}
          </p>
        </section>
      )}

      <section className="sheet mix">
        <h2>Mix your own</h2>
        <Stepper label="More registers" value={mix.lines} low={0} high={6} onChange={(lines) => setPart({ lines })} />
        <Stepper label="More minutes of lunch" value={mix.minutes} low={0} high={30} onChange={(minutes) => setPart({ minutes })} />
        <Stepper label="Two waves" hint="half start and end later" value={mix.waves} low={0} high={30} step={5} show={(n) => (n ? `${n} min` : 'no')} onChange={(waves) => setPart({ waves })} />
        <Stepper label="Grab-and-go table" hint="packed lunches, half the work" value={Math.round(mix.quick * 10)} low={0} high={7} show={(n) => (n ? `${n} in 10` : 'no')} onChange={(n) => setPart({ quick: n / 10 })} />
        <Stepper label="Faster checkout" hint="seconds saved per student" value={mix.faster} low={0} high={6} show={(n) => `${n} s`} onChange={(faster) => setPart({ faster })} />
      </section>

      <section className="sheet needs">
        <h2>To get 9 in 10 students to {GOAL} minutes</h2>
        {replay && replay.today.share >= 0.9 ? (
          <p>They already get {GOAL} minutes.</p>
        ) : replay ? (
          <ul>
            {replay.needs.map((n) => (
              <li key={n.id} className={n.text ? '' : 'no'}>
                <b>{n.name}:</b> {n.text ?? 'not enough alone'}
              </li>
            ))}
          </ul>
        ) : (
          <p>Working it out…</p>
        )}
      </section>

      <p className="next">
        <a className="go" href={`#/brief/${count.id}`}>Write it up for the principal</a>
      </p>
    </div>
  );
}
