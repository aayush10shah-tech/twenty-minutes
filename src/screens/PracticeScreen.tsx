import { useEffect, useRef, useState } from 'react';
import evidence from '../engine/evidence.json';
import { ASK_AT, LASTS, practiceLine, score, TO_THE_LINE, type Score, type Walker } from '../engine/practice';
import { Board, Letters } from '../ui/Board';
import { LinePad, TrayKey } from '../ui/controls';

const HEIGHT = 250;
const SHIRTS = ['#7c5c8f', '#3f7d5b', '#b0653a', '#4d6a99', '#96803a', '#8c4a55'];

interface Spot {
  x: number;
  y: number;
}

/** The cafeteria seen from the ceiling. The line folds back on itself when it is long. */
function layout(width: number) {
  const size = width < 480 ? 0.8 : 1.15;
  const gap = 34 * size;
  const register = Math.round(width * 0.54);
  const across = Math.max(3, Math.floor((register - 40 - gap) / gap));
  const yellow = register + (width - register) * 0.58;
  return {
    size,
    register,
    yellow,
    speed: (yellow - register) / TO_THE_LINE,
    counter: (r: 0 | 1): Spot => ({ x: register, y: r ? 178 : 72 }),
    slot: (place: number): Spot => {
      const row = Math.floor(place / across);
      const col = place % across;
      return { x: register - 34 - gap * (1 + (row % 2 ? across - 1 - col : col)), y: 62 + row * 42 * size };
    },
  };
}

function drawPerson(ctx: CanvasRenderingContext2D, { x, y }: Spot, size: number, shirt: string, tray: boolean) {
  ctx.fillStyle = shirt;
  ctx.beginPath();
  ctx.ellipse(x, y, 10 * size, 15 * size, 0, 0, 7);
  ctx.fill();
  ctx.fillStyle = '#2b2622';
  ctx.beginPath();
  ctx.arc(x, y, 7 * size, 0, 7);
  ctx.fill();
  if (!tray) return;
  ctx.fillStyle = '#0b76a0';
  ctx.beginPath();
  ctx.roundRect(x + 11 * size, y - 14 * size, 20 * size, 28 * size, 4);
  ctx.fill();
  ctx.fillStyle = '#fbf9f3';
  ctx.fillRect(x + 15 * size, y - 10 * size, 12 * size, 10 * size);
  ctx.fillStyle = '#f2b632';
  ctx.fillRect(x + 15 * size, y + 3 * size, 12 * size, 7 * size);
}

function draw(ctx: CanvasRenderingContext2D, width: number, people: readonly Walker[], spots: Map<number, Spot>, t: number, dt: number) {
  const { size, register, yellow, slot, counter, speed } = layout(width);
  ctx.clearRect(0, 0, width, HEIGHT);
  ctx.fillStyle = '#f2b632';
  ctx.fillRect(yellow - 4, 0, 8, HEIGHT);
  ctx.font = "22px 'League Gothic', Impact, sans-serif";
  ctx.textAlign = 'center';
  for (const [r, y] of [[1, 8], [2, HEIGHT - 42]]) {
    ctx.fillStyle = '#1d1d1b';
    ctx.fillRect(register - 48, y, 96, 34);
    ctx.fillStyle = '#f6f3ea';
    ctx.fillText(`REGISTER ${r}`, register, y + 25);
  }

  let place = 0;
  people.forEach((p, i) => {
    let goal: Spot | null = null;
    const tray = t >= p.served;
    if (tray) {
      const from = counter(p.register);
      const x = from.x + (t - p.served) * speed;
      if (x < width + 40) goal = { x, y: from.y };
    } else if (t >= p.start) goal = counter(p.register);
    else if (t >= p.arrive) goal = slot(place++);
    if (!goal) {
      spots.delete(i);
      return;
    }
    const was = spots.get(i) ?? (t < 0.2 ? goal : { x: -20, y: goal.y });
    const glide = tray ? 1 : 1 - Math.exp(-dt * 7);
    const at = { x: was.x + (goal.x - was.x) * glide, y: was.y + (goal.y - was.y) * glide };
    spots.set(i, at);
    drawPerson(ctx, at, size, SHIRTS[i % SHIRTS.length], tray);
  });
}

type Phase = 'ready' | 'running' | 'done';

export function PracticeScreen() {
  const [phase, setPhase] = useState<Phase>('ready');
  const [people, setPeople] = useState<Walker[]>(() => practiceLine(1));
  const [taps, setTaps] = useState<number[]>([]);
  const [guesses, setGuesses] = useState<{ at: number; people: number }[]>([]);
  const [second, setSecond] = useState(0);
  const canvas = useRef<HTMLCanvasElement>(null);
  const began = useRef(0);

  useEffect(() => {
    const el = canvas.current;
    const ctx = el?.getContext('2d');
    if (!el || !ctx) return;
    const spots = new Map<number, Spot>();
    let frame = 0;
    let last = performance.now();
    const step = (now: number) => {
      const width = el.clientWidth;
      const sharp = window.devicePixelRatio || 1;
      if (el.width !== Math.round(width * sharp)) {
        el.width = Math.round(width * sharp);
        el.height = Math.round(HEIGHT * sharp);
      }
      ctx.setTransform(sharp, 0, 0, sharp, 0, 0);
      const t = phase === 'running' ? (performance.now() - began.current) / 1000 : 0;
      draw(ctx, width, people, spots, Math.min(t, LASTS), (now - last) / 1000);
      last = now;
      if (phase !== 'running') return;
      setSecond(Math.min(LASTS, Math.floor(t)));
      if (t >= LASTS) setPhase('done');
      else frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [phase, people]);

  const start = () => {
    setPeople(practiceLine(Math.floor(Math.random() * 1e6)));
    setTaps([]);
    setGuesses([]);
    setSecond(0);
    began.current = performance.now();
    setPhase('running');
  };
  const at = () => (performance.now() - began.current) / 1000;
  const due = phase === 'running' && guesses.length < ASK_AT.filter((s) => second >= s).length;

  return (
    <div className="practice">
      {phase !== 'running' && (
        <Board className="result">
          <h1><Letters>PRACTICE LINE</Letters></h1>
          <p className="under">One minute, two registers. Tap when a tray crosses the yellow line on the floor.</p>
        </Board>
      )}
      <div className="floor">
        <canvas ref={canvas} style={{ height: HEIGHT }} role="img" aria-label="A cafeteria line seen from above. People with trays walk over a yellow line. This exercise is visual." />
      </div>
      {phase === 'running' && (
        <>
          <LinePad due={due} onGuess={(n) => setGuesses((g) => [...g, { at: at(), people: n }])} />
          <TrayKey trays={taps.length} note={`${LASTS - second} s left`} onTap={() => setTaps((x) => [...x, at()])} />
        </>
      )}
      {phase === 'done' && <Result score={score(people, taps, guesses)} />}
      {phase !== 'running' && (
        <p className="next">
          <button type="button" className="go" onClick={start}>{phase === 'ready' ? 'Start the minute' : 'Try again'}</button>{' '}
          {phase === 'done' && <a className="quiet" href="#/count">Count a real line</a>}
        </p>
      )}
    </div>
  );
}

function Result({ score: s }: { score: Score }) {
  const missed = s.trays - s.caught;
  const careless = evidence.human.find((h) => h.label.startsWith('10 in 100')) ?? evidence.human[0];
  return (
    <section className="sheet" aria-live="polite">
      <h2>You caught {s.caught} of {s.trays} trays</h2>
      <p>
        {missed === 0 ? 'None missed' : `${missed} missed`}, {s.extra === 0 ? 'no extra taps' : `${s.extra} extra tap${s.extra > 1 ? 's' : ''}`}.{' '}
        {s.guessOff === null
          ? 'You did not look at the line. A real count needs that to work out the waiting.'
          : `Your looks at the line were off by ${s.guessOff.toFixed(1)} people on average.`}
      </p>
      <p>
        How good is good enough? In our checks, missing 1 tray in 10 moved the result by less than {careless.today} points in 9 of 10 lunches.
      </p>
    </section>
  );
}
