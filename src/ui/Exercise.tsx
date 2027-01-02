import { useState } from 'react';
import { MODE_TITLES, noteChoice, noteFlags, progressStore, type Mode, type PhraseKind, type PositionHelp } from '../game/progress';
import { phraseRoundSize } from '../game/phrase';
import { enabledPositions, positionRoundSize } from '../game/scheduler';
import { SCALES, SCALE_IDS, STRING_NAMES, buildScale, parseNote, positionsOf } from '../music/theory';
import { Choices } from './Choices';
import { useMicState, useProgress } from './hooks';
import { hrefOf } from './route';
import { ScaleBoard } from './ScaleBoard';
import { ScaleSteps } from './ScaleSteps';
import { MasteryMap, PositionGrid } from './MasteryMap';

const HELP: { value: PositionHelp; label: string }[] = [
  { value: 'shape', label: 'Scale shape' },
  { value: 'roots', label: 'Roots only' },
  { value: 'none', label: 'Nothing' },
];

const PHRASES: { value: PhraseKind; label: string; tip: string }[] = [
  { value: 'arpeggio', label: 'Arpeggio', tip: 'Root, 3rd and 5th in a new order, the same in every selected position. Ends on the 3rd or the 5th.' },
  { value: 'lick', label: 'Lick', tip: 'Five notes through the scale, the same in every selected position. Ends on the 3rd or the 5th.' },
  { value: 'random', label: 'Random degrees', tip: 'Every degree of a position once in random order, against the clock.' },
];

const NOTES: { value: 'naturals' | 'accidentals'; label: string }[] = [
  { value: 'naturals', label: 'Naturals' },
  { value: 'accidentals', label: 'Sharps and flats' },
];

const LENGTHS = [10, 20, 40];

interface Props {
  mode: Mode;
  onStart: () => void;
}

/** The page of one exercise: its settings, the start button and its status. */
export function Exercise({ mode, onStart }: Props) {
  const data = useProgress();
  const micState = useMicState();
  const { settings } = data;
  // Nothing answered yet in any exercise: point a first-time user at the mic check.
  const firstTime = data.events.length === 0;
  const scaleType = SCALES[settings.scaleId];
  const tonic = scaleType.tonics.includes(settings.tonic) ? settings.tonic : scaleType.tonics[0];
  const scale = buildScale(tonic, settings.scaleId);
  const set = progressStore.updateSettings;
  const inPositions = mode === 'positions';
  const boxes = positionsOf(scale);
  const selectedBoxes = enabledPositions(settings).length;
  const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
  /** What a round of this length comes to, since it is rounded to whole phrases or boxes. */
  const roundTip = (length: number) => {
    if (settings.phrase !== 'random') {
      const { questions, phrases, notes } = phraseRoundSize(length, settings.phrase, selectedBoxes);
      return `${questions} notes: ${plural(phrases, 'phrase')} of ${notes} notes, each in ${plural(selectedBoxes, 'position')}.`;
    }
    const { questions, passes } = positionRoundSize(length, scale.notes.length, selectedBoxes);
    return `${questions} questions: ${plural(passes, 'pass', 'passes')} of ${scale.notes.length} degrees over ${plural(selectedBoxes, 'position')}.`;
  };
  /** The position lit up on the board: the one pointed at or focused. */
  const [litBox, setLitBox] = useState<number | null>(null);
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

  const roundLength = (tip?: (length: number) => string) => (
    <Choices
      label="Round length"
      choices={LENGTHS.map((n) => ({ value: n, label: `${n} notes`, tip: tip?.(n) }))}
      isOn={(n) => settings.length === n}
      onPick={(length) => set({ length })}
    />
  );

  return (
    <main className="page-body">
      <section className="panel">
        <header className="crumbs">
          <a href={hrefOf('exercises')}>Exercises</a>
          <span aria-hidden="true">/</span>
          <h1>{MODE_TITLES[mode]}</h1>
        </header>

        <div className="options">
          {inPositions ? (
            <>
              <div className="key-row">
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
                  </div>
                </div>
                <ScaleSteps scale={scale} />
              </div>
              <ScaleBoard scale={scale} boxes={boxes} selected={settings.positions} lit={litBox} onLight={setLitBox} onToggle={togglePosition} />
              <div className="option-row">
                <Choices label="What to play" choices={PHRASES} isOn={(phrase) => settings.phrase === phrase} onPick={(phrase) => set({ phrase })} />
                <Choices label="Show on the board while asking" choices={HELP} isOn={(help) => settings.positionHelp === help} onPick={(positionHelp) => set({ positionHelp })} />
                {roundLength(roundTip)}
              </div>
            </>
          ) : (
            <div className="option-row">
              <Choices label="Strings" choices={STRING_NAMES.map((label, value) => ({ value, label }))} isOn={(s) => settings.strings[s]} onPick={toggleString} />
              <Choices label="Notes" choices={NOTES} isOn={(which) => notes[which]} onPick={toggleNotes} />
              {roundLength()}
            </div>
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
        {mode === 'positions' ? <PositionGrid data={data} scaleId={settings.scaleId} /> : <MasteryMap data={data} mode={mode} />}
      </section>
    </main>
  );
}
