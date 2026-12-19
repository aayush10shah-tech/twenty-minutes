import { useEffect, useId, useRef } from 'react';
import { GUESSES } from '../engine/types';
import type { Note } from '../engine/rebuild';

interface StepperProps {
  label: string;
  hint?: string;
  value: number;
  low: number;
  high: number;
  step?: number;
  show?: (value: number) => string;
  onChange: (value: number) => void;
}

/** A number with a big minus and plus, for thumbs. */
export function Stepper({ label, hint, value, low, high, step = 1, show = String, onChange }: StepperProps) {
  const id = useId();
  const to = (next: number) => onChange(Math.min(high, Math.max(low, next)));
  return (
    <div className="stepper" role="group" aria-labelledby={id}>
      <div className="stepper-text">
        <span id={id}>{label}</span>
        {hint && <small>{hint}</small>}
      </div>
      <button type="button" aria-label={`${label}: less`} disabled={value <= low} onClick={() => to(value - step)}>−</button>
      <output aria-live="polite">{show(value)}</output>
      <button type="button" aria-label={`${label}: more`} disabled={value >= high} onClick={() => to(value + step)}>+</button>
    </div>
  );
}

/** "About how many people are in line?" One tap answers it. */
export function LinePad({ due, onGuess }: { due: boolean; onGuess: (people: number) => void }) {
  const id = useId();
  return (
    <div className={`pad ${due ? 'due' : ''}`} role="group" aria-labelledby={id}>
      <p id={id}>
        <b>{due ? 'Look now:' : 'The line:'}</b> about how many people?
      </p>
      <div className="pad-keys">
        {GUESSES.map((n) => (
          <button type="button" key={n} onClick={() => onGuess(n)}>
            {n === GUESSES[GUESSES.length - 1] ? `${n}+` : n}
          </button>
        ))}
      </div>
    </div>
  );
}

/** The big button. It looks like a lunch tray, and its side section shows how many came out so far. */
export function TrayKey({ trays, note, onTap }: { trays: number; note: string; onTap: () => void }) {
  const key = useRef<HTMLButtonElement>(null);
  // Ready for the space bar right away, with everything above the button still in view.
  useEffect(() => {
    key.current?.focus({ preventScroll: true });
    key.current?.parentElement?.scrollIntoView({ block: 'start' });
  }, []);
  return (
    <button ref={key} type="button" className="tray-key" aria-label={`Tray. ${trays} so far.`} onClick={onTap}>
      <span><b>Tray</b>one tap for each</span>
      <span><b>{trays}</b>{note}</span>
    </button>
  );
}

export function Notes({ notes }: { notes: readonly Note[] }) {
  if (!notes.length) return null;
  return (
    <section className="notes" aria-label="Read this with care">
      <h2>Read this with care</h2>
      <ul>
        {notes.map((n) => (
          <li key={n.text}>{n.text}</li>
        ))}
      </ul>
    </section>
  );
}
