import { describe, expect, it } from 'vitest';
import { hasClip } from '../audio/voice';
import { DEFAULT_SETTINGS, applyAnswer, emptyProgress, itemKey, type Settings } from './progress';
import { Scheduler, toQuestion } from './scheduler';
import { FEEDBACK_OK_MS, REVEAL_AFTER_MS, Session } from './session';
import { introWords, promptWords, repeatWords, revealWords, sayDegree, sayNote, spokenPhrases, summaryWords } from './spoken';
import { SCALES, SCALE_IDS, buildScale, positionsOf } from '../music/theory';

const settings = (patch: Partial<Settings> = {}): Settings => ({ ...DEFAULT_SETTINGS, ...patch });
const note = (string: number, pc: number, mode: 'notes' | 'sweep' = 'notes') => toQuestion({ string, pc }, mode, null);

describe('spoken wording', () => {
  it('says the string first and the note last in the Note finder', () => {
    expect(promptWords(note(3, 0), null)).toEqual({ context: ['G string.'], target: 'C.' });
    expect(promptWords(note(0, 9), null)).toEqual({ context: ['Low E string.'], target: 'A.' });
    expect(promptWords(note(5, 4), null)).toEqual({ context: ['High E string.'], target: 'E.' });
  });

  it('says a sharp or flat under one of its two names, chosen per question', () => {
    expect(sayNote(1, () => 0.1)).toBe('C sharp');
    expect(sayNote(1, () => 0.9)).toBe('D flat');
    expect(sayNote(10, () => 0.9)).toBe('B flat');
    expect(sayNote(7, () => 0.9)).toBe('G');
  });

  it('announces a sweep once per note and stays silent for the strings that follow', () => {
    const first = note(0, 6, 'sweep');
    expect(promptWords(first, null, () => 0)).toEqual({ context: ['Every'], target: 'F sharp.' });
    const second = note(1, 6, 'sweep');
    expect(promptWords(second, first)).toBeNull();
    expect(promptWords(note(0, 2, 'sweep'), note(5, 6, 'sweep'))).toEqual({ context: ['Every'], target: 'D.' });
    // Asked to say it again mid-sweep, it names the string that is due.
    expect(repeatWords(second, null)).toEqual(['A string.']);
  });

  it('asks scale degrees by name, with the root step and the key only at the start', () => {
    const scale = buildScale('G', 'minor');
    const box = positionsOf(scale)[1];
    const q = (degree: string) => toQuestion({ string: null, pc: scale.notes.find((n) => n.degree === degree)!.pc, degree, position: box }, 'positions', scale);
    expect(promptWords(q('5'), null)).toEqual({ context: [], target: 'Fifth.' });
    expect(promptWords(q('♭7'), null)).toEqual({ context: [], target: 'Flat seventh.' });
    expect(sayDegree('1')).toBe('root');
    expect(introWords(q('1'), true)).toEqual(['G minor.', 'Position 2.', 'Play the root.']);
    expect(introWords(q('1'), false)).toEqual(['Position 2.', 'Play the root.']);
    const flat = toQuestion({ string: null, pc: 10, degree: '1', position: positionsOf(buildScale('B♭', 'major'))[0] }, 'positions', buildScale('B♭', 'major'));
    expect(introWords(flat, true)).toEqual(['B flat major.', 'Position 1.', 'Play the root.']);
  });

  it('says a phrase as one part per degree, and repeats only what is left of it', () => {
    const scale = buildScale('G', 'minor');
    const position = positionsOf(scale)[2];
    const degrees = ['♭3', '5', '1', '5'];
    const q = (step: number, repeat: boolean) => toQuestion({ string: null, pc: 10, degree: degrees[step], position, phrase: { degrees, step, repeat } }, 'positions', scale);
    expect(introWords(q(0, false), true)).toEqual(['G minor.', 'Position 3.', 'Root, then', 'Flat third.', 'Fifth.', 'Root.', 'Fifth.']);
    expect(introWords(q(0, true), false)).toEqual(['Position 3.', 'Same phrase.', 'Root, then', 'Flat third.', 'Fifth.', 'Root.', 'Fifth.']);
    expect(promptWords(q(0, false), null)).toBeNull();
    expect(repeatWords(q(2, false), null)).toEqual(['Root.', 'Fifth.']);
  });

  it('gives the answer as a fret, or as note, string and fret inside a box', () => {
    expect(revealWords(note(1, 0))).toEqual(['Fret 3.']);
    expect(revealWords(note(1, 9))).toEqual(['Open or fret 12.']);
    const scale = buildScale('G', 'major');
    const box = positionsOf(scale)[0];
    const fifth = toQuestion({ string: null, pc: 2, degree: '5', position: box }, 'positions', scale);
    const lowest = [...fifth.cells].sort((a, b) => a.string - b.string)[0];
    expect(revealWords(fifth).join(' ')).toMatch(/^D\. (Low E|A|D|G|B|High E) string\. (Open|Fret \d+)\.$/);
    expect(revealWords(fifth)).toContain(lowest.fret === 0 ? 'Open.' : `Fret ${lowest.fret}.`);
  });

  it('sums up the round', () => {
    expect(summaryWords(20, 18, 2440)).toEqual(['Round done.', '18', 'of', '20', 'first try.', 'Average', '2', 'point 4 seconds.']);
    expect(summaryWords(5, 0, 0)).toEqual(['Round done.', '0', 'of', '5', 'first try.']);
    // A phrase round has no average time.
    expect(summaryWords(20, 18, 0)).toEqual(['Round done.', '18', 'of', '20', 'first try.']);
  });
});

describe('spoken clips', () => {
  // Fails after a change of wording: run scripts/make-voice.py (see the top of that file).
  it('has a clip for every phrase', () => {
    expect(spokenPhrases().filter((phrase) => !hasClip(phrase))).toEqual([]);
  });

  it('lists every phrase the prompts are made of', () => {
    const listed = new Set(spokenPhrases());
    const said = new Set<string>();
    const say = (words: string[]) => words.forEach((word) => said.add(word));
    for (const pick of [0, 0.9]) {
      for (let string = 0; string < 6; string++) {
        for (let pc = 0; pc < 12; pc++) {
          for (const mode of ['notes', 'sweep'] as const) {
            const q = note(string, pc, mode);
            say(repeatWords(q, promptWords(q, null, () => pick)));
            say(repeatWords(q, null));
            say(revealWords(q));
          }
        }
      }
    }
    for (const id of SCALE_IDS) {
      for (const tonic of SCALES[id].tonics) {
        const scale = buildScale(tonic, id);
        for (const position of positionsOf(scale)) {
          for (const { degree, pc } of scale.notes) {
            const q = toQuestion({ string: null, pc, degree, position }, 'positions', scale);
            say(introWords(q, true));
            say(repeatWords(q, promptWords(q, null)));
            say(revealWords(q));
            for (const repeat of [false, true]) {
              const phrase = toQuestion({ string: null, pc, degree, position, phrase: { degrees: [degree], step: 0, repeat } }, 'positions', scale);
              say(introWords(phrase, true));
              say(repeatWords(phrase, promptWords(phrase, null)));
            }
          }
        }
      }
    }
    for (let ms = 0; ms <= 12000; ms += 100) say(summaryWords(80, 40, ms));
    expect([...said].filter((phrase) => !listed.has(phrase))).toEqual([]);
  });
});

describe('session with spoken prompts', () => {
  const make = (patch: Partial<Settings> = {}) => {
    let s = 7;
    const rng = () => ((s = (s * 1664525 + 1013904223) >>> 0), s / 0x100000000);
    const scheduler = new Scheduler(settings({ mode: 'notes', ...patch }), () => undefined, rng, () => 0);
    return new Session(scheduler, scheduler.roundLength(), 0, () => {}, true);
  };

  it('holds a question until its clock is started: no answer, no miss, no time limit', () => {
    const s = make();
    expect(s.waiting).toBe(true);
    s.noteOn(s.question.targets[0], 500);
    s.noteHeld(s.question.targets[0] + 1, 800);
    s.tick(REVEAL_AFTER_MS + 5000);
    expect(s.phase).toBe('asking');
    expect(s.results).toHaveLength(0);

    // "G string." took 900 ms; the clock starts as the note name begins.
    s.startClock(20000, true);
    s.noteOn(s.question.targets[0], 21500);
    expect(s.lastResult).toMatchObject({ firstTry: true, ms: 1500, spoken: true });

    s.tick(21500 + FEEDBACK_OK_MS);
    expect(s.phase).toBe('asking');
    expect(s.waiting).toBe(true);
    s.startClock(23000);
    s.noteOn(s.question.targets[0], 24000);
    expect(s.lastResult).toMatchObject({ ms: 1000, spoken: false });
  });

  it('counts the time limit from the spoken word, and Space or a click never waits for the voice', () => {
    const s = make();
    s.startClock(3000, true);
    s.tick(3000 + REVEAL_AFTER_MS - 1);
    expect(s.phase).toBe('asking');
    s.tick(3000 + REVEAL_AFTER_MS);
    expect(s.phase).toBe('revealed');

    const t = make();
    t.skip(100);
    expect(t.phase).toBe('revealed');
    const u = make();
    const cell = u.question.cells[0];
    u.click(cell.string, cell.fret, 400);
    expect(u.phase).toBe('feedback');
  });

  it('waits again after the untimed root step of a scale box', () => {
    const s = make({ mode: 'positions', phrase: 'random', tonic: 'G', scaleId: 'majorPent', positions: [true, false, false, false, false] });
    expect(s.phase).toBe('intro');
    expect(s.waiting).toBe(false);
    s.noteOn(43, 5000);
    expect(s.phase).toBe('asking');
    expect(s.waiting).toBe(true);
    s.noteOn(s.question.targets[0], 5400); // played while "Fifth." is still being said
    expect(s.phase).toBe('asking');
    s.startClock(5200, true);
    s.noteOn(s.question.targets[0], 6600);
    expect(s.lastResult).toMatchObject({ ms: 1400, spoken: true });
  });

  it('marks spoken answers in the log and leaves the others as they were', () => {
    let data = applyAnswer(emptyProgress(), { mode: 'notes', key: itemKey(3, 0), pc: 0, string: 3, fret: 5, firstTry: true, ms: 1500, spoken: true }, 1000).data;
    data = applyAnswer(data, { mode: 'notes', key: itemKey(3, 2), pc: 2, string: 3, fret: 7, firstTry: true, ms: 1500 }, 2000).data;
    expect(data.events[0].sp).toBe(1);
    expect('sp' in data.events[1]).toBe(false);
  });
});
