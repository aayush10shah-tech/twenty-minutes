import { memo, useEffect, useRef, useState, type PointerEvent } from 'react';
import { clock } from '../engine/numbers';
import { lastTray, reachedGoal } from '../engine/rebuild';
import { GOAL, type Setup } from '../engine/types';

/** One student's lunch. `late` moves the whole lunch back, for a second wave. */
export interface Row {
  arrive: number | null;
  served: number | null;
  seat: number;
  late?: number;
}

interface Props {
  rows: readonly Row[];
  setup: Setup;
  title: string;
  extra?: number; // minutes the lunch is longer than today
  span?: number; // minutes on the axis, so that two charts can share one scale
  small?: boolean;
}

const TOP = 26;
const BOTTOM = 40;
const LABEL = 222; // width of the "last tray" label

function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const box = ref.current;
    if (!box) return;
    const watch = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)));
    watch.observe(box);
    return () => watch.disconnect();
  }, []);
  return [ref, width] as const;
}

/** Thin lines stay separate up to about 200 students. Beyond that they touch and read as one shape. */
function rowHeight(students: number, small: boolean): number {
  const room = small ? 190 : 360;
  return Math.max(small ? 0.8 : 1.2, Math.min(4, Math.floor((room / students) * 4) / 4));
}

const Bars = memo(function Bars({ rows, setup, extra, pitch, x }: { rows: readonly Row[]; setup: Setup; extra: number; pitch: number; x: (s: number) => number }) {
  // Separate lines while there is room. Below that they overlap a little, or the screen draws pale seams between them.
  const thick = pitch >= 1.75 ? pitch - 0.4 : pitch + 0.6;
  const end = (setup.length - setup.cleanup + extra) * 60;
  return (
    <g>
      {rows.map((row, i) => {
        const y = TOP + i * pitch;
        const stop = end + (row.late ?? 0);
        const from = row.arrive ?? row.served ?? 0;
        const sat = (row.served ?? stop) + setup.walk * 60;
        return (
          <g key={i}>
            <rect className="wait" x={x(from)} y={y} height={thick} width={Math.max(0, x(row.served ?? stop) - x(from))} />
            {row.seat > 0 && <rect className={reachedGoal(row.seat) ? 'enough' : 'short'} x={x(sat)} y={y} height={thick} width={x(stop) - x(sat)} />}
          </g>
        );
      })}
    </g>
  );
});

/** Every line is one student, first in line at the top: gray while waiting, then blue or red while eating. */
export function LunchChart({ rows, setup, title, extra = 0, span = setup.length + extra, small = false }: Props) {
  const [box, width] = useWidth();
  const [picked, setPicked] = useState<number | null>(null);
  const pitch = rowHeight(rows.length, small);
  const height = TOP + rows.length * pitch + BOTTOM;
  const floor = height - BOTTOM;
  const x = (seconds: number) => (seconds / (span * 60)) * (width - 2) + 1;
  const reached = rows.filter((r) => reachedGoal(r.seat)).length;
  const cut = lastTray(setup) + extra * 60;
  const waves = rows.some((r) => r.late);
  const ticks = Array.from({ length: Math.floor(span / 5) + 1 }, (_, i) => i * 5).filter((m) => width > 520 || m % 10 === 0);
  const row = picked === null ? null : rows[picked];
  // The label sits right of its line, or ends at the line when there is no room, or starts at the edge.
  const fits = x(cut) + 6 + LABEL <= width;
  const labelAt = fits ? x(cut) + 6 : Math.max(LABEL, x(cut) - 6);

  const point = (e: PointerEvent<SVGSVGElement>) => {
    const i = Math.floor((e.clientY - e.currentTarget.getBoundingClientRect().top - TOP) / pitch);
    setPicked(i >= 0 && i < rows.length ? i : null);
  };

  return (
    <figure className={`lunch ${small ? 'small' : ''}`}>
      <figcaption>{title}</figcaption>
      <ul className="legend" aria-hidden="true">
        <li><i className="wait" />waiting in line</li>
        <li><i className="enough" />eating, {GOAL} minutes or more</li>
        <li><i className="short" />eating, less than {GOAL}</li>
        <li><i className="other" />finding a seat, cleaning up</li>
      </ul>
      <div ref={box} className="plot" style={{ minHeight: height }}>
        {width > 0 && (
          <svg
            width={width}
            height={height}
            viewBox={`0 0 ${width} ${height}`}
            role="img"
            aria-label={`${title}. ${reached} of ${rows.length} students had ${GOAL} minutes or more to eat.`}
            onPointerMove={point}
            onPointerDown={point}
          >
            {ticks.map((m) => (
              <g key={m} className="tick">
                <line x1={x(m * 60)} x2={x(m * 60)} y1={TOP} y2={floor} />
                <text x={x(m * 60)} y={floor + 16} textAnchor={m === 0 ? 'start' : m === span ? 'end' : 'middle'}>{m}</text>
              </g>
            ))}
            <text className="axis" x={1} y={floor + 34}>minutes after the first bell</text>
            <Bars rows={rows} setup={setup} extra={extra} pitch={pitch} x={x} />
            {cut > 0 && !waves && (
              <g className="cut">
                <line x1={x(cut)} x2={x(cut)} y1={TOP - 6} y2={floor} />
                <text x={labelAt} y={14} textAnchor={fits ? 'start' : 'end'}>
                  last tray for {GOAL} minutes: {clock(cut)}
                </text>
              </g>
            )}
            {picked !== null && <rect className="picked" x={0} y={TOP + picked * pitch - 1} width={width} height={Math.max(3, pitch + 2)} />}
          </svg>
        )}
      </div>
      {!small && rows.length > 0 && (
        <div className="reader">
          <label>
            <span>Pick a student</span>
            <input type="range" min={0} max={rows.length - 1} value={picked ?? 0} onChange={(e) => setPicked(Number(e.target.value))} />
          </label>
          <output>
            {row === null
              ? 'Slide, or point at a line in the chart.'
              : `Number ${(picked ?? 0) + 1} of ${rows.length}: ` +
                (row.arrive !== null && row.served !== null ? `waited ${clock(row.served - row.arrive)}, ` : '') +
                (row.served === null ? 'still in line at the last bell.' : `tray at ${clock(row.served)}, ${clock(row.seat)} to eat.`)}
          </output>
        </div>
      )}
    </figure>
  );
}
