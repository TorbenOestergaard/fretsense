import { hrefOf } from './route';

/**
 * The logo at the top left of every screen. It is a link to the Exercises page; during a round
 * it is given `onQuit` instead and leaves the round the same way the Quit button does.
 */
export function Brand({ onQuit }: { onQuit?: () => void }) {
  const mark = <span className="brand-mark" aria-hidden="true" />;
  return (
    <div className="brand">
      {onQuit ? (
        <button className="brand-home" onClick={onQuit} title="Quit the round">
          {mark}
          <span className="brand-name">Neckwhere</span>
        </button>
      ) : (
        <a className="brand-home" href={hrefOf('exercises')} onClick={() => window.scrollTo({ top: 0 })} title="Exercises">
          {mark}
          <span className="brand-name">Neckwhere</span>
        </a>
      )}
    </div>
  );
}
