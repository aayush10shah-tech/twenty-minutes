import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { clock } from '../engine/numbers';
import { seatTime, reachedGoal } from '../engine/rebuild';
import { GOAL, type Setup } from '../engine/types';
import { finish, LIMITS, undo, type Live, type Saved } from '../store';
import { Board } from '../ui/Board';
import { LinePad, Stepper, TrayKey } from '../ui/controls';

interface Props {
  saved: Saved;
  setSaved: (change: (saved: Saved) => Saved) => void;
}

const CHECK_EVERY = 60; // seconds between looks at the line

/** Today on this phone's clock. toISOString would give tomorrow's date on a West Coast evening. */
function today(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function useNow(every: number): number {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), every);
    return () => clearInterval(timer);
  }, [every]);
  return now;
}

/** Keeps the phone from going dark in the middle of a count, where the browser allows it. */
function useAwake() {
  useEffect(() => {
    let lock: WakeLockSentinel | undefined;
    const hold = async () => {
      if (document.visibilityState !== 'visible') return;
      lock = await navigator.wakeLock?.request('screen').catch(() => undefined);
    };
    void hold();
    document.addEventListener('visibilitychange', hold);
    return () => {
      document.removeEventListener('visibilitychange', hold);
      void lock?.release();
    };
  }, []);
}

export function CountScreen({ saved, setSaved }: Props) {
  const stop = useCallback(() => {
    if (!saved.live) return;
    const count = finish(saved.live, Date.now());
    if (count.trays.length === 0) {
      setSaved((s) => ({ ...s, live: null }));
      return;
    }
    setSaved((s) => ({ counts: [count, ...s.counts.filter((c) => c.id !== count.id)], live: null }));
    window.location.hash = `#/seat/${count.id}`;
  }, [saved.live, setSaved]);

  if (!saved.live) {
    return (
      <StartForm
        last={saved.counts[0]?.setup}
        onStart={(setup, ago) =>
          setSaved((s) => ({
            ...s,
            live: { bell: Date.now() - ago * 60_000, count: { id: crypto.randomUUID(), setup, trays: [], checks: [], stopped: 0 } },
          }))
        }
      />
    );
  }
  return <Counting live={saved.live} onChange={(live) => setSaved((s) => ({ ...s, live }))} onStop={stop} />;
}

function StartForm({ last, onStart }: { last?: Setup; onStart: (setup: Setup, ago: number) => void }) {
  const [setup, setSetup] = useState<Setup>({ length: 30, lines: 2, walk: 1, cleanup: 2, name: 'Lunch', ...last, date: today() });
  const [ago, setAgo] = useState(0);
  const set = (change: Partial<Setup>) => setSetup((s) => ({ ...s, ...change }));
  const minutes = (n: number) => `${n} min`;

  const start = (e: FormEvent) => {
    e.preventDefault();
    onStart({ ...setup, name: setup.name.trim() || 'Lunch' }, ago);
  };

  return (
    <form className="sheet start" onSubmit={start}>
      <h1>Before the bell</h1>
      <p>Stand where you can see every register, and let a teacher or the cafeteria manager know you’re counting trays. When you look at the line, include the people at the registers.</p>
      <label className="field">
        <span>Which lunch?</span>
        <input type="text" maxLength={60} value={setup.name} onChange={(e) => set({ name: e.target.value })} />
      </label>
      <Stepper label="Lunch, bell to bell" value={setup.length} low={LIMITS.length[0]} high={LIMITS.length[1]} show={minutes} onChange={(length) => set({ length })} />
      <Stepper label="Registers open" value={setup.lines} low={LIMITS.lines[0]} high={LIMITS.lines[1]} onChange={(lines) => set({ lines })} />
      <Stepper label="Walk to a seat" hint="from the register" value={setup.walk} low={0} high={10} step={0.5} show={minutes} onChange={(walk) => set({ walk })} />
      <Stepper label="Clean up" hint="before the last bell" value={setup.cleanup} low={0} high={10} step={0.5} show={minutes} onChange={(cleanup) => set({ cleanup })} />
      <Stepper label="The first bell rang" value={ago} low={0} high={15} show={(n) => (n === 0 ? 'just now' : `${n} min ago`)} onChange={setAgo} />
      <button className="go" type="submit">Start counting</button>
    </form>
  );
}

function Counting({ live, onChange, onStop }: { live: Live; onChange: (live: Live) => void; onStop: () => void }) {
  useAwake();
  const now = useNow(250);
  const { count, bell } = live;
  const { setup, trays, checks } = count;
  const at = Math.max(0, (now - bell) / 1000);
  const over = at >= setup.length * 60;
  const seat = seatTime(setup, at);
  const enough = reachedGoal(seat);
  const lastLook = checks[checks.length - 1];
  const due = at - (lastLook?.at ?? -CHECK_EVERY) >= CHECK_EVERY;

  useEffect(() => {
    if (over) onStop();
  }, [over, onStop]);

  // Taps are timed when they happen, not when the screen last redrew.
  const when = () => Math.round((Date.now() - bell) / 100) / 10;
  const tray = () => {
    navigator.vibrate?.(15);
    onChange({ ...live, count: { ...count, trays: [...trays, when()] } });
  };
  const look = (people: number) => {
    navigator.vibrate?.([10, 40, 10]);
    onChange({ ...live, count: { ...count, checks: [...checks, { at: when(), people }] } });
  };

  return (
    <div className="counting">
      <h1 className="sr">Counting {setup.name}</h1>
      <Board className={`clock ${enough ? '' : 'late'}`}>
        <p className="big" role="timer">{Math.floor(seat / 60)}<small>MIN TO EAT</small></p>
        <p className="under">
          {enough ? 'for the next student who gets a tray' : `Trays that come out now leave less than ${GOAL} minutes.`}
        </p>
        <dl>
          <div><dt>since the bell</dt><dd>{clock(at)}</dd></div>
          <div><dt>in line, last look</dt><dd>{lastLook ? lastLook.people : '–'}</dd></div>
        </dl>
      </Board>
      <LinePad due={due} onGuess={look} />
      <TrayKey trays={trays.length} note="so far" onTap={tray} />
      <div className="row">
        <button type="button" className="quiet" disabled={!trays.length && !checks.length} onClick={() => onChange({ ...live, count: undo(count) })}>
          Undo last tap
        </button>
        <button
          type="button"
          className="quiet"
          onClick={() => {
            if (!trays.length || window.confirm(`Stop after ${trays.length} trays?`)) onStop();
          }}
        >
          Stop counting
        </button>
      </div>
    </div>
  );
}
