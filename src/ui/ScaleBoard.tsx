import { useEffect, useRef } from 'react';
import { MAX_FRET, fretMidi, pcOf, positionOnNeck, scaleNoteFor, type Scale, type ScalePosition } from '../music/theory';
import { Fretboard, type CellStyle } from './Fretboard';
import { positionFrets, positionTitle } from './Game';

/** Proposals under discussion; the ones not chosen go away again. */
export type ScaleBoardDesign = 'calm' | 'chord' | 'zones';

interface Props {
  scale: Scale;
  boxes: ScalePosition[];
  /** Which positions are switched on for the round. */
  selected: boolean[];
  /** The position to light up, or null. */
  lit: number | null;
  onLight: (index: number | null) => void;
  onToggle: (index: number) => void;
  design: ScaleBoardDesign;
}

// Colours live in styles.css, so that they can follow the theme.
const ROOT = 'var(--note-root)';
const ROOT_INK = 'var(--note-root-ink)';
const CHORD = 'var(--note-chord)';
const LIGHT = 'var(--note-lit)';

/** The chosen scale from the open strings to fret 12, every note as interval and name. */
export function ScaleBoard({ scale, boxes, selected, lit, onLight, onToggle, design }: Props) {
  const litBox = lit === null ? null : boxes[lit];
  const litCells = new Map(litBox ? positionOnNeck(litBox).map((c) => [`${c.string}:${c.fret}`, c]) : []);
  const inRound = new Set(boxes.filter((b) => selected[b.index]).flatMap((b) => positionOnNeck(b).map((c) => `${c.string}:${c.fret}`)));

  // On a narrow screen the neck scrolls: bring the lit position into view.
  const scroller = useRef<HTMLDivElement>(null);
  const middle = litBox && (Math.min(litBox.hi, MAX_FRET) + litBox.lo) / 2;
  useEffect(() => {
    const el = scroller.current;
    if (!el || middle === null) return;
    el.scrollTo({ left: el.scrollWidth * (0.1 + (0.9 * middle) / MAX_FRET) - el.clientWidth / 2, behavior: 'smooth' });
  }, [middle]);

  const cell = (string: number, fret: number): CellStyle | null => {
    const note = scaleNoteFor(scale, pcOf(fretMidi(string, fret)));
    if (!note) return null;
    const key = `${string}:${fret}`;
    const root = note.degree === '1';
    const chordTone = design === 'chord' && /[35]$/.test(note.degree);
    const style: CellStyle = {
      shape: 'note',
      label: note.degree,
      sub: note.name,
      fill: root ? ROOT : chordTone ? CHORD : 'var(--note)',
      text: root ? ROOT_INK : chordTone ? 'var(--note-chord-ink)' : design === 'chord' ? 'var(--muted)' : 'var(--text)',
      stroke: root ? ROOT : chordTone ? CHORD : 'var(--note-edge)',
    };
    if (!litBox) return design === 'zones' && !inRound.has(key) ? { ...style, opacity: 0.3 } : style;
    const hit = litCells.get(key);
    if (!hit) return { ...style, opacity: 0.22 };
    if (hit.copy) return { ...style, opacity: 0.6 };
    if (design === 'calm') return { ...style, stroke: LIGHT, strokeWidth: 4 };
    if (design === 'chord') return { ...style, glow: root ? ROOT : 'var(--note-glow)', stroke: root ? ROOT : LIGHT, strokeWidth: 2 };
    return { ...style, stroke: root ? ROOT : 'var(--accent)', strokeWidth: 2.5 };
  };

  const clipped = litBox && litBox.hi > MAX_FRET;
  return (
    <div className="scale-board">
      <div className="scale-scroll" ref={scroller}>
        <div>
          {design === 'zones' && <Zones boxes={boxes} selected={selected} lit={lit} onLight={onLight} onToggle={onToggle} />}
          <Fretboard
            label={`${scale.name} from the open strings to fret ${MAX_FRET}${litBox ? `, position ${litBox.index + 1} lit up` : ''}`}
            row={46}
            band={design === 'zones' && litBox ? { lo: litBox.lo, hi: Math.min(litBox.hi, MAX_FRET) } : null}
            cell={cell}
          />
        </div>
      </div>
      <p className="muted small scale-caption">
        {litBox ? (
          <span>
            {positionTitle(litBox)} · {litBox.shape} · {positionFrets(litBox)}
            {clipped && '. It runs past fret 12; the fainter notes by the nut are the same shape an octave lower.'}
          </span>
        ) : (
          <>
            <span className="scale-key">
              <i style={{ background: ROOT }} /> root
            </span>
            {design === 'chord' && (
              <span className="scale-key">
                <i style={{ background: CHORD }} /> 3rd and 5th
              </span>
            )}
          </>
        )}
      </p>
    </div>
  );
}

/** Each position as a bar over the frets it covers. Neighbours overlap, so they sit in two rows. */
function Zones({ boxes, selected, lit, onLight, onToggle }: Pick<Props, 'boxes' | 'selected' | 'lit' | 'onLight' | 'onToggle'>) {
  const pct = (fret: number) => 9.6 + (fret * 89.4) / MAX_FRET;
  const byFret = [...boxes].sort((a, b) => a.lo - b.lo);
  return (
    <div className="scale-zones">
      {byFret.map((b, i) => {
        const left = b.lo === 0 ? 4 : pct(b.lo - 1);
        return (
          <button
            key={b.index}
            className={`scale-zone${selected[b.index] ? ' scale-zone-on' : ''}${lit === b.index ? ' scale-zone-lit' : ''}`}
            style={{ left: `${left}%`, width: `${pct(Math.min(b.hi, MAX_FRET)) - left}%`, top: (i % 2) * 28 }}
            tabIndex={-1}
            onClick={() => onToggle(b.index)}
            onPointerEnter={() => onLight(b.index)}
            onPointerLeave={(e) => e.pointerType !== 'touch' && onLight(null)}
          >
            {b.index + 1} · {b.shape}
            {b.hi > MAX_FRET && ' →'}
          </button>
        );
      })}
    </div>
  );
}
