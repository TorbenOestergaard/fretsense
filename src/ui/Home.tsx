import { useState, type PointerEvent } from 'react';
import { noteChoice, noteFlags, progressStore, type Mode, type PhraseKind, type PositionHelp } from '../game/progress';
import { phraseRoundSize } from '../game/phrase';
import { enabledPositions, positionRoundSize } from '../game/scheduler';
import { SCALES, SCALE_IDS, STRING_NAMES, buildScale, parseNote, positionsOf } from '../music/theory';
import { positionFrets } from './Game';
import { useMicState, useProgress } from './hooks';
import { hrefOf } from './route';
import { ScaleBoard } from './ScaleBoard';
import { MasteryMap, PositionGrid } from './MasteryMap';

const MODES: { id: Mode; title: string; blurb: string }[] = [
  { id: 'sweep', title: 'String sweep', blurb: 'One note on every string, low to high. The classic “find every C” drill.' },
  { id: 'notes', title: 'Note finder', blurb: '“Play C on the G string.” Random notes, weighted toward the ones you are slow on.' },
  { id: 'positions', title: 'Scale positions', blurb: '“G major, position 2: play the 5th.” The same short phrase in one box after the other, or every degree in random order.' },
];

const HELP: { id: PositionHelp; label: string }[] = [
  { id: 'shape', label: 'Scale shape' },
  { id: 'roots', label: 'Roots only' },
  { id: 'none', label: 'Nothing' },
];

const PHRASES: { id: PhraseKind; label: string; blurb: string }[] = [
  { id: 'arpeggio', label: 'Arpeggio', blurb: 'Root, 3rd and 5th in a new order, the same in every selected position. Ends on the 3rd or the 5th.' },
  { id: 'lick', label: 'Lick', blurb: 'Five notes through the scale, the same in every selected position. Ends on the 3rd or the 5th.' },
  { id: 'random', label: 'Random degrees', blurb: 'Every degree of a position once in random order, against the clock.' },
];

interface Props {
  onStart: () => void;
}

export function Home({ onStart }: Props) {
  const data = useProgress();
  const micState = useMicState();
  const { settings } = data;
  // Nothing answered yet in any exercise: point a first-time user at the mic check.
  const firstTime = data.events.length === 0;
  const scaleType = SCALES[settings.scaleId];
  const tonic = scaleType.tonics.includes(settings.tonic) ? settings.tonic : scaleType.tonics[0];
  const scale = buildScale(tonic, settings.scaleId);
  const set = progressStore.updateSettings;
  const inPositions = settings.mode === 'positions';
  const boxes = positionsOf(scale);
  const selectedBoxes = enabledPositions(settings).length;
  const positionRound = positionRoundSize(settings.length, scale.notes.length, selectedBoxes);
  const phraseRound = settings.phrase === 'random' ? null : phraseRoundSize(settings.length, settings.phrase, selectedBoxes);
  /** The position lit up on the board: the one pointed at or focused. */
  const [litBox, setLitBox] = useState<number | null>(null);
  /** It was lit by its button and not on the board, so the board may scroll to it. */
  const [reveal, setReveal] = useState(false);
  const lightFromButton = (p: number) => {
    setLitBox(p);
    setReveal(true);
  };
  const lightOnBoard = (p: number | null) => {
    setLitBox(p);
    setReveal(false);
  };
  // A finger has no hover: the position tapped last stays lit.
  const unlight = (e: PointerEvent) => {
    if (e.pointerType !== 'touch') setLitBox(null);
  };
  const togglePosition = (p: number) => {
    const positions = settings.positions.map((on, i) => (i === p ? !on : on));
    if (positions.some(Boolean)) set({ positions });
  };

  const notes = noteChoice(settings);
  // Like the strings: each can be switched on or off, but not both off.
  const toggleNotes = (which: 'naturals' | 'accidentals') => {
    const flags = noteFlags({ ...notes, [which]: !notes[which] });
    if (flags) set(flags);
  };

  const toggleString = (s: number) => {
    const strings = settings.strings.map((on, i) => (i === s ? !on : on));
    if (strings.some(Boolean)) set({ strings });
  };

  return (
    <main className="page-body">
      <section className="panel">
        <div className="modes" role="radiogroup" aria-label="Practice mode">
          {MODES.map((m) => (
            <button
              key={m.id}
              role="radio"
              aria-checked={settings.mode === m.id}
              className={settings.mode === m.id ? 'mode mode-on' : 'mode'}
              onClick={() => set({ mode: m.id })}
            >
              <strong>{m.title}</strong>
              <span>{m.blurb}</span>
            </button>
          ))}
        </div>

        <div className="options">
          {inPositions ? (
            <>
              <div className="option">
                <span className="option-label">Key</span>
                <div className="row">
                  <select value={tonic} onChange={(e) => set({ tonic: e.target.value })} aria-label="Key">
                    {scaleType.tonics.map((t) => (
                      <option key={t} value={t}>
                        {parseNote(t).display}
                      </option>
                    ))}
                  </select>
                  <select
                    value={settings.scaleId}
                    aria-label="Scale"
                    onChange={(e) => {
                      const scaleId = e.target.value as typeof settings.scaleId;
                      const tonics = SCALES[scaleId].tonics;
                      set({ scaleId, tonic: tonics.includes(tonic) ? tonic : tonics[0] });
                    }}
                  >
                    {SCALE_IDS.map((id) => (
                      <option key={id} value={id}>
                        {SCALES[id].name}
                      </option>
                    ))}
                  </select>
                  <button
                    className="ghost"
                    onClick={() => set({ tonic: scaleType.tonics[Math.floor(Math.random() * scaleType.tonics.length)] })}
                  >
                    Random key
                  </button>
                </div>
                <p className="muted small">{scale.notes.map((n) => `${n.degree} ${n.name}`).join('   ')}</p>
              </div>
              <div className="option">
                <span className="option-label">Positions</span>
                <div className="chips">
                  {boxes.map((box) => (
                    <button
                      key={box.index}
                      className={settings.positions[box.index] ? 'chip chip-on' : 'chip'}
                      aria-pressed={settings.positions[box.index]}
                      onClick={() => togglePosition(box.index)}
                      onPointerEnter={() => lightFromButton(box.index)}
                      onPointerLeave={unlight}
                      onFocus={() => lightFromButton(box.index)}
                      onBlur={() => setLitBox(null)}
                    >
                      {box.index + 1} <span className="chip-shape">{box.shape}</span> <span className="chip-sub">{positionFrets(box)}</span>
                    </button>
                  ))}
                </div>
              </div>
              <ScaleBoard scale={scale} boxes={boxes} selected={settings.positions} lit={litBox} reveal={reveal} onLight={lightOnBoard} onToggle={togglePosition} />
              <div className="option">
                <span className="option-label">What to play</span>
                <div className="chips">
                  {PHRASES.map((p) => (
                    <button
                      key={p.id}
                      className={settings.phrase === p.id ? 'chip chip-on' : 'chip'}
                      aria-pressed={settings.phrase === p.id}
                      onClick={() => set({ phrase: p.id })}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
                <p className="muted small">
                  {PHRASES.find((p) => p.id === settings.phrase)?.blurb}
                  {phraseRound && selectedBoxes === 1 ? ' Select two or more positions to repeat it across the neck.' : ''}
                </p>
              </div>
              <div className="option">
                <span className="option-label">Show on the board while asking</span>
                <div className="chips">
                  {HELP.map((h) => (
                    <button
                      key={h.id}
                      className={settings.positionHelp === h.id ? 'chip chip-on' : 'chip'}
                      aria-pressed={settings.positionHelp === h.id}
                      onClick={() => set({ positionHelp: h.id })}
                    >
                      {h.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="option">
                <span className="option-label">Round length</span>
                <div className="chips">
                  {[10, 20, 40].map((n) => (
                    <button key={n} className={settings.length === n ? 'chip chip-on' : 'chip'} aria-pressed={settings.length === n} onClick={() => set({ length: n })}>
                      {n} notes
                    </button>
                  ))}
                </div>
                <p className="muted small">
                  {phraseRound
                    ? `${phraseRound.questions} notes: ${phraseRound.phrases} ${phraseRound.phrases === 1 ? 'phrase' : 'phrases'} of ${phraseRound.notes} notes, each in ${selectedBoxes} ${selectedBoxes === 1 ? 'position' : 'positions'}.`
                    : `${positionRound.questions} questions: ${positionRound.passes} ${positionRound.passes === 1 ? 'pass' : 'passes'} of ${scale.notes.length} degrees`}
                  {phraseRound ? null : positionRound.passes > selectedBoxes
                    ? `, going round the selected ${selectedBoxes === 1 ? 'box' : 'boxes'} again in a new order.`
                    : selectedBoxes > 1
                      ? ', every selected box once.'
                      : '.'}
                </p>
              </div>
            </>
          ) : (
            <>
              <div className="option">
                <span className="option-label">Strings</span>
                <div className="chips">
                  {[0, 1, 2, 3, 4, 5].map((s) => (
                    <button
                      key={s}
                      className={settings.strings[s] ? 'chip chip-on' : 'chip'}
                      aria-pressed={settings.strings[s]}
                      onClick={() => toggleString(s)}
                    >
                      {STRING_NAMES[s]}
                    </button>
                  ))}
                </div>
              </div>
              <div className="option">
                <span className="option-label">Notes</span>
                <div className="chips">
                  <button className={notes.naturals ? 'chip chip-on' : 'chip'} aria-pressed={notes.naturals} onClick={() => toggleNotes('naturals')}>
                    Naturals
                  </button>
                  <button className={notes.accidentals ? 'chip chip-on' : 'chip'} aria-pressed={notes.accidentals} onClick={() => toggleNotes('accidentals')}>
                    Sharps and flats
                  </button>
                </div>
              </div>
              <div className="option">
                <span className="option-label">Round length</span>
                <div className="chips">
                  {[10, 20, 40].map((n) => (
                    <button key={n} className={settings.length === n ? 'chip chip-on' : 'chip'} aria-pressed={settings.length === n} onClick={() => set({ length: n })}>
                      {n} notes
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>

        <div className="start-row">
          <button className="primary" onClick={onStart}>
            Start round
          </button>
          <span className="muted small">
            {micState.status === 'running' ? (
              `Listening on ${micState.deviceLabel ?? 'microphone'}`
            ) : firstTime ? (
              <>
                First time? Do the <a href={hrefOf('mic')}>mic check</a> before your first round: tune up and see that all six open strings are heard.
              </>
            ) : null}
          </span>
        </div>
        {micState.message && <p className="warn">{micState.message}</p>}
      </section>

      <section className="panel">
        {settings.mode === 'positions' ? <PositionGrid data={data} scaleId={settings.scaleId} /> : <MasteryMap data={data} mode={settings.mode} />}
        <p className="muted small panel-foot">Each exercise keeps its own status. This is the one for the exercise selected above.</p>
      </section>
    </main>
  );
}
