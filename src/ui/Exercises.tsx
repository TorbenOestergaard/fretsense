import { MODE_ORDER, MODE_TITLES, type Mode } from '../game/progress';
import { hrefOf } from './route';

/** What the overview says about each exercise. `dots` (what is asked) and `ghosts` (the box around it) are [string, fret] on the small neck. */
const CARDS: Record<Mode, { blurb: string; dots: [number, number][]; ghosts?: [number, number][] }> = {
  sweep: {
    blurb: 'One note on every string, low to high. The classic “find every C” drill.',
    dots: [[0, 8], [1, 3], [2, 10], [3, 5], [4, 1], [5, 8]],
  },
  notes: {
    blurb: '“Play C on the G string.” Random notes, weighted toward the ones you are slow on.',
    dots: [[3, 5]],
  },
  positions: {
    blurb: '“G major, position 2: play the 5th.” Short phrases or single degrees, moved from box to box.',
    dots: [[0, 3], [2, 5], [5, 3]],
    ghosts: [[0, 2], [0, 5], [1, 2], [1, 3], [1, 5], [2, 2], [2, 4], [3, 2], [3, 4], [3, 5], [4, 3], [4, 5], [5, 2], [5, 5]],
  },
};

/** The start page: every exercise as a card. A new exercise needs an entry in CARDS and MODE_ORDER. */
export function Exercises() {
  return (
    <main className="page-body">
      <h1 className="visually-hidden">Exercises</h1>
      <div className="cards">
        {MODE_ORDER.map((mode) => (
          <a key={mode} className="card" href={hrefOf(mode)}>
            <MiniNeck {...CARDS[mode]} />
            <strong>{MODE_TITLES[mode]}</strong>
            <span>{CARDS[mode].blurb}</span>
          </a>
        ))}
      </div>
    </main>
  );
}

const FRETS = 10;

function MiniNeck({ dots, ghosts = [] }: { dots: [number, number][]; ghosts?: [number, number][] }) {
  const x = (fret: number) => 4 + (fret - 0.5) * 23;
  const y = (string: number) => 8 + (5 - string) * 14;
  return (
    <svg className="mini-neck" viewBox="0 0 238 86" aria-hidden="true">
      <rect x="4" y="2" width={FRETS * 23} height="82" rx="4" className="fb-board" />
      {Array.from({ length: FRETS - 1 }, (_, i) => (
        <line key={i} x1={4 + (i + 1) * 23} x2={4 + (i + 1) * 23} y1="2" y2="84" className="fb-fret" />
      ))}
      {[0, 1, 2, 3, 4, 5].map((s) => (
        <line key={s} x1="4" x2={4 + FRETS * 23} y1={y(s)} y2={y(s)} className="fb-string" />
      ))}
      <rect x="2" y="2" width="4" height="82" rx="1" className="fb-nut" />
      {ghosts.map(([s, f]) => (
        <circle key={`${s}:${f}`} cx={x(f)} cy={y(s)} r="5" className="mini-ghost" />
      ))}
      {dots.map(([s, f]) => (
        <circle key={`${s}:${f}`} cx={x(f)} cy={y(s)} r="6" className="mini-dot" />
      ))}
    </svg>
  );
}
