import { POSITION_MAX_FRET, fretMidi, pcOf, scaleNoteFor, type PositionCell, type Scale, type ScalePosition } from '../music/theory';
import { Fretboard, type CellStyle } from './Fretboard';
import { positionFrets, positionTitle } from './Game';

interface Props {
  scale: Scale;
  boxes: ScalePosition[];
  /** Which positions are switched on for the round. */
  selected: boolean[];
  /** The position to light up, or null. */
  lit: number | null;
  onLight: (index: number | null) => void;
  onToggle: (index: number) => void;
}

// Colours live in styles.css, so that they can follow the theme.
const ROOT = 'var(--note-root)';
const ROOT_INK = 'var(--note-root-ink)';

/** The chosen scale from the open strings to fret 15, every note as interval and name. */
export function ScaleBoard({ scale, boxes, selected, lit, onLight, onToggle }: Props) {
  const litBox = lit === null ? null : boxes[lit];
  const keys = (cells: PositionCell[] = []) => cells.map((c) => `${c.string}:${c.fret}`);
  const litCells = new Set(keys(litBox?.cells));
  const litOctave = new Set(keys(litBox?.octaveUp));
  const inRound = new Set(boxes.filter((b) => selected[b.index]).flatMap((b) => keys([...b.cells, ...b.octaveUp])));

  const cell = (string: number, fret: number): CellStyle | null => {
    const note = scaleNoteFor(scale, pcOf(fretMidi(string, fret)));
    if (!note) return null;
    const key = `${string}:${fret}`;
    const root = note.degree === '1';
    const style: CellStyle = {
      shape: 'note',
      label: note.degree,
      sub: note.name,
      fill: root ? ROOT : 'var(--note)',
      text: root ? ROOT_INK : 'var(--text)',
      stroke: root ? ROOT : 'var(--note-edge)',
    };
    // At rest, notes outside every position in the round step back.
    if (!litBox) return inRound.has(key) ? style : { ...style, opacity: 0.3 };
    if (!litCells.has(key)) return { ...style, opacity: litOctave.has(key) ? 0.6 : 0.22 };
    return { ...style, stroke: root ? ROOT : 'var(--accent)', strokeWidth: 2.5 };
  };

  return (
    <div className="scale-board">
      <div className="scale-scroll">
        <div>
          <Zones boxes={boxes} selected={selected} lit={lit} onLight={onLight} onToggle={onToggle} />
          <Fretboard
            label={`${scale.name} from the open strings to fret ${POSITION_MAX_FRET}${litBox ? `, position ${litBox.index + 1} lit up` : ''}`}
            row={46}
            maxFret={POSITION_MAX_FRET}
            band={litBox ? { lo: litBox.lo, hi: litBox.hi } : null}
            cell={cell}
          />
        </div>
      </div>
      <p className="muted small scale-caption">
        {litBox ? (
          <span>
            {positionTitle(litBox)} · {litBox.shape} · {positionFrets(litBox)}
            {litBox.octaveUp.length > 0 && '. The fainter notes higher up are the same shape an octave above.'}
          </span>
        ) : (
          `${selected.filter(Boolean).length} of ${boxes.length} positions selected`
        )}
      </p>
    </div>
  );
}

const BAR = 33;

/** Each position as a bar over the frets it covers, which switches it on or off for the round. Bars that overlap go in rows of their own. */
function Zones({ boxes, selected, lit, onLight, onToggle }: Pick<Props, 'boxes' | 'selected' | 'lit' | 'onLight' | 'onToggle'>) {
  // The board's own geometry: the nut at 9.6 %, the last fret at 99 % of the width.
  const pct = (fret: number) => 9.6 + (fret * 89.4) / POSITION_MAX_FRET;
  const rowEnds: number[] = [];
  const bars = [...boxes]
    .sort((a, b) => a.lo - b.lo)
    .map((box) => {
      const free = rowEnds.findIndex((end) => end < box.lo);
      const row = free < 0 ? rowEnds.length : free;
      rowEnds[row] = box.hi;
      return { box, row };
    });
  return (
    <div className="scale-zones" role="group" aria-label="Positions" style={{ height: rowEnds.length * BAR + 2 }}>
      {bars.map(({ box, row }) => {
        const left = box.lo === 0 ? 4 : pct(box.lo - 1);
        return (
          <button
            key={box.index}
            className={`scale-zone${selected[box.index] ? ' scale-zone-on' : ''}${lit === box.index ? ' scale-zone-lit' : ''}`}
            style={{ left: `${left}%`, width: `calc(${pct(box.hi) - left}% - 3px)`, top: row * BAR }}
            aria-pressed={selected[box.index]}
            aria-label={`${positionTitle(box)}, ${box.shape}, ${positionFrets(box)}`}
            onClick={() => onToggle(box.index)}
            onFocus={() => onLight(box.index)}
            onBlur={() => onLight(null)}
            onPointerEnter={() => onLight(box.index)}
            onPointerLeave={(e) => e.pointerType !== 'touch' && onLight(null)}
          >
            {box.index + 1} · {box.shape}
          </button>
        );
      })}
    </div>
  );
}
