import { useRef, useState, type ChangeEvent } from 'react';
import { longDate } from '../engine/brief';
import { rebuild, summarize } from '../engine/rebuild';
import type { Count } from '../engine/types';
import { readCount, type Saved } from '../store';
import { Board, Letters } from '../ui/Board';

interface Props {
  saved: Saved;
  setSaved: (change: (saved: Saved) => Saved) => void;
  missing: boolean; // the address names a count that is not on this device
}

/** Saves a count as a file, to move it to another phone or keep a copy. */
function download(count: Count) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([JSON.stringify(count)], { type: 'application/json' }));
  link.download = `${count.setup.name.replace(/[^\w-]+/g, '-')}-${count.setup.date}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

export function Home({ saved, setSaved, missing }: Props) {
  const file = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState('');

  const open = async (e: ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0];
    e.target.value = '';
    if (!picked) return;
    let count: Count | null = null;
    try {
      count = readCount(JSON.parse(await picked.text()));
    } catch {
      count = null;
    }
    if (!count) {
      setMessage(`${picked.name} is not a count saved by this app.`);
      return;
    }
    const opened = { ...count, id: crypto.randomUUID() };
    setSaved((s) => ({ ...s, counts: [opened, ...s.counts] }));
    setMessage(`Opened ${opened.setup.name}.`);
  };

  return (
    <>
      <Board className="hero">
        <h1><Letters>TWENTY MINUTES</Letters></h1>
        <p className="under"><Letters>TO SIT DOWN AND EAT</Letters></p>
        <nav className="menu" aria-label="Start">
          <a className="item" href="#/count">
            <span className="name">{saved.live ? 'Go back to your count' : 'Count a lunch line'}</span>
            <span className="dots" />
            <span className="price">one lunch</span>
          </a>
          <a className="item" href="#/seat/sample">
            <span className="name">Look at a sample day</span>
            <span className="dots" />
            <span className="price">1 min</span>
          </a>
          <a className="item" href="#/practice">
            <span className="name">Practice counting</span>
            <span className="dots" />
            <span className="price">1 min</span>
          </a>
        </nav>
      </Board>

      {missing && (
        <p className="warning" role="status">
          That count is not on this device. Counts stay on the phone that made them.
        </p>
      )}

      <section className="sheet intro">
        <p className="lead">
          The bell schedule says how long lunch is. It doesn’t say how long anyone gets to eat.
        </p>
        <p>
          The CDC recommends at least 20 minutes to eat once students are sitting down with their food. Waiting in line doesn’t
          count. To find out who gets them, stand where you can see the registers and use your phone:
        </p>
        <ol className="steps">
          <li><b>Tap once for every tray</b> that comes out.</li>
          <li><b>Once a minute, look at the line</b> and say about how many people are in it.</li>
          <li><b>After the bell</b>, see how many students had 20 minutes, try out fixes on the same lunch, and print one page for the principal.</li>
        </ol>
      </section>

      <section className="sheet">
        <h2>Your counts</h2>
        {saved.counts.length === 0 ? (
          <p>None yet on this device.</p>
        ) : (
          <ul className="counts">
            {saved.counts.map((count) => {
              const s = summarize(rebuild(count));
              return (
                <li key={count.id}>
                  <a href={`#/seat/${count.id}`}>
                    <b>{count.setup.name}</b>
                    <span>{longDate(count.setup.date)}</span>
                    <span>{s.reached} of {s.total} had 20 minutes</span>
                  </a>
                  <button type="button" className="quiet" onClick={() => download(count)}>Download</button>
                  <button
                    type="button"
                    className="quiet"
                    onClick={() => {
                      if (window.confirm(`Delete ${count.setup.name}, ${longDate(count.setup.date)}? This cannot be undone.`)) {
                        setSaved((all) => ({ ...all, counts: all.counts.filter((c) => c.id !== count.id) }));
                      }
                    }}
                  >
                    Delete
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        <p>
          <button type="button" className="quiet" onClick={() => file.current?.click()}>Open a downloaded count</button>
          <input ref={file} type="file" accept="application/json,.json" className="sr" tabIndex={-1} aria-label="Downloaded count" onChange={open} />
        </p>
        <p role="status">{message}</p>
      </section>
    </>
  );
}
