import { useEffect, useMemo, useRef, useState } from 'react';
import { sampleCount } from './engine/pretend';
import type { Count } from './engine/types';
import { BriefScreen } from './screens/BriefScreen';
import { CountScreen } from './screens/CountScreen';
import { FixScreen } from './screens/FixScreen';
import { Home } from './screens/Home';
import { HowScreen } from './screens/HowScreen';
import { PracticeScreen } from './screens/PracticeScreen';
import { SeatScreen } from './screens/SeatScreen';
import { load, save, type Saved } from './store';

/** Addresses look like #/seat/<id of the count>. The made-up day is always at #/seat/sample. */
function readRoute() {
  const [screen = '', id = ''] = window.location.hash.replace(/^#\/?/, '').split('/');
  return { screen, id };
}

const TABS = [
  { screen: 'seat', label: 'Time to eat' },
  { screen: 'fix', label: 'Fixes' },
  { screen: 'brief', label: 'Brief' },
];

export function App() {
  const [route, setRoute] = useState(readRoute);
  const [saved, setSaved] = useState<Saved>(load);
  const [stored, setStored] = useState(true);
  const main = useRef<HTMLElement>(null);
  const first = useRef(true);

  useEffect(() => {
    const onChange = () => setRoute(readRoute());
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);

  useEffect(() => setStored(save(saved)), [saved]);

  // A new screen starts at the top, and a screen reader starts reading there too.
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    window.scrollTo(0, 0);
    main.current?.focus();
  }, [route]);

  const count: Count | undefined = useMemo(
    () => (route.id === 'sample' ? sampleCount() : saved.counts.find((c) => c.id === route.id)),
    [route.id, saved.counts],
  );
  const onTab = TABS.some((t) => t.screen === route.screen);
  const counting = route.screen === 'count' && saved.live !== null; // the whole phone belongs to the tray button then

  const screen = () => {
    if (route.screen === 'count') return <CountScreen saved={saved} setSaved={setSaved} />;
    if (route.screen === 'practice') return <PracticeScreen />;
    if (route.screen === 'how') return <HowScreen />;
    if (onTab && count) {
      if (route.screen === 'seat') return <SeatScreen count={count} />;
      if (route.screen === 'fix') return <FixScreen count={count} />;
      return <BriefScreen count={count} others={saved.counts} />;
    }
    return <Home saved={saved} setSaved={setSaved} missing={onTab} />;
  };

  return (
    <>
      <a className="skip" href="#main" onClick={(e) => { e.preventDefault(); main.current?.focus(); }}>
        Skip to the content
      </a>
      {!counting && (
        <header className="top">
          <a className="brand" href="#/">Twenty Minutes</a>
          <nav aria-label="Main">
            <a href="#/count">Count</a>
            <a href="#/seat/sample">Sample day</a>
            <a href="#/how">How it works</a>
          </nav>
        </header>
      )}
      {onTab && count && (
        <nav className="tabs" aria-label={count.setup.name}>
          {TABS.map((t) => (
            <a key={t.screen} href={`#/${t.screen}/${count.id}`} aria-current={t.screen === route.screen ? 'page' : undefined}>
              {t.label}
            </a>
          ))}
        </nav>
      )}
      {!stored && (
        <p className="warning" role="status">
          This browser is not letting the app save. Counts disappear when the page closes, so download them.
        </p>
      )}
      <main id="main" ref={main} tabIndex={-1}>
        {onTab && count?.sample && (
          <p className="made-up">
            <b>Sample day.</b> These numbers are made up, so you can look around without counting anything.
          </p>
        )}
        {screen()}
      </main>
      {!counting && (
        <footer>
          <p>
            Counts trays, not people. No names, no photos, no account, and nothing leaves this device.{' '}
            <a href="https://github.com/aayush10shah-tech/twenty-minutes">Code</a>
          </p>
        </footer>
      )}
    </>
  );
}
