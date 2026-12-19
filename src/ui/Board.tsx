import type { ReactNode } from 'react';

/** Push-in letters never sit quite straight. The tilt depends only on the position, so it does not jump around. */
const tilt = (i: number) => ({ transform: `translateY(${(((i * 37) % 5) - 2) * 0.6}%) rotate(${(((i * 53) % 7) - 3) * 0.22}deg)` });

/** Words set in letterboard letters. Screen readers get the plain words. */
export function Letters({ children }: { children: string }) {
  let at = 0;
  return (
    <>
      <span className="sr">{children}</span>
      <span aria-hidden="true" className="letters">
        {children.split(' ').map((word, w) => (
          <span className="word" key={w}>
            {[...word].map((letter, i) => (
              <span key={i} style={tilt(at++)}>{letter}</span>
            ))}
          </span>
        ))}
      </span>
    </>
  );
}

export function Board({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`board ${className}`}>{children}</div>;
}
