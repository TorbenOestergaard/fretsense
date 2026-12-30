import { describe, expect, it } from 'vitest';
import { SCALE_IDS, buildScale } from '../music/theory';
import { mergeProgress } from '../sync/merge';
import { bucketOf } from './analytics';
import { buildPhrase, phraseRoundSize } from './phrase';
import { DEFAULT_SETTINGS, applyAnswer, emptyProgress, levelOf, normaliseSettings, positionKey, type Settings } from './progress';
import { Scheduler } from './scheduler';
import { FEEDBACK_OK_MS, REVEAL_AFTER_MS, Session } from './session';
import { introWords, promptWords, repeatWords } from './spoken';

function seededRng(seed = 42) {
  let s = seed;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0), s / 0x100000000);
}

const settings = (patch: Partial<Settings> = {}): Settings => ({
  ...DEFAULT_SETTINGS,
  mode: 'positions',
  tonic: 'G',
  scaleId: 'major',
  positions: [true, false, true, false, false],
  ...patch,
});
const makeScheduler = (patch: Partial<Settings> = {}, seed = 3) => new Scheduler(settings(patch), () => undefined, seededRng(seed), () => 0);
const makeSession = (patch: Partial<Settings> = {}) => {
  const scheduler = makeScheduler(patch);
  return new Session(scheduler, scheduler.roundLength(), 0);
};

describe('phrases', () => {
  it('land on the 3rd or 5th, never open on the root and never repeat a note in a row', () => {
    const rng = seededRng(9);
    for (const id of SCALE_IDS) {
      const scale = buildScale('A', id);
      for (const kind of ['arpeggio', 'lick'] as const) {
        let previous: string[] = [];
        for (let n = 0; n < 200; n++) {
          const phrase = buildPhrase(scale, kind, previous, rng);
          expect(phrase).toHaveLength(kind === 'arpeggio' ? 4 : 5);
          expect(phrase).not.toEqual(previous);
          expect(['3', '♭3', '5']).toContain(phrase[phrase.length - 1]);
          expect(phrase[0]).not.toBe('1');
          for (let i = 1; i < phrase.length; i++) expect(phrase[i]).not.toBe(phrase[i - 1]);
          for (const d of phrase) expect(scale.notes.some((note) => note.degree === d)).toBe(true);
          previous = phrase;
        }
      }
    }
  });

  it('are repeated in every selected box before a new one comes', () => {
    const scheduler = makeScheduler({ length: 20 });
    expect(scheduler.roundLength()).toBe(24); // three phrases of four notes in two boxes
    const asked = Array.from({ length: 24 }, () => scheduler.next());
    expect(asked.map((q) => q.position!.index)).toEqual([0, 2, 0, 2, 0, 2].flatMap((p) => new Array(4).fill(p)));
    const played = [0, 1, 2, 3, 4, 5].map((i) => asked.slice(i * 4, i * 4 + 4).map((q) => q.degree));
    expect(played[1]).toEqual(played[0]);
    expect(played[3]).toEqual(played[2]);
    expect(played[2]).not.toEqual(played[0]);
    expect(asked.map((q) => q.phrase!.repeat)).toEqual([false, true, false, true, false, true].flatMap((r) => new Array(4).fill(r)));
  });

  it('are never cut short by a small round length', () => {
    expect(phraseRoundSize(10, 'lick', 5)).toEqual({ phrases: 1, notes: 5, questions: 25 });
    expect(phraseRoundSize(20, 'arpeggio', 1)).toEqual({ phrases: 5, notes: 4, questions: 20 });
  });

  it('can be played as a line: no pause between the notes, and a ringing note is not a wrong answer', () => {
    const s = makeSession();
    s.noteOn(43, 1000); // the root opens the box
    s.noteHeld(43, 1260, 1000);
    let t = 1000;
    for (let i = 0; i < 4; i++) {
      expect(s.phase).toBe('asking');
      const target = s.question.targets[0];
      s.noteOn(target, (t += 400));
      s.noteHeld(target, t + 260, t); // the next question is already up
    }
    expect(s.results.map((r) => r.firstTry)).toEqual([true, true, true, true]);
    expect(s.phase).toBe('feedback');
    s.tick(t + FEEDBACK_OK_MS);
    expect(s.phase).toBe('intro');
    expect(s.question.position!.index).toBe(2);
  });

  it('still counts a wrong note that is held, and keeps the order after a miss', () => {
    const s = makeSession();
    s.skip(0);
    const total = s.total;
    const wrong = s.question.targets[0] + 1;
    s.noteOn(wrong, 500);
    s.noteHeld(wrong, 760);
    expect(s.hint?.kind).toBe('wrong');
    s.noteOn(s.question.targets[0], 1500);
    expect(s.results[0].firstTry).toBe(false);
    expect(s.question.phrase!.step).toBe(1);
    expect(s.total).toBe(total);
  });

  it('show the answer only on request', () => {
    const s = makeSession();
    s.skip(0);
    s.tick(REVEAL_AFTER_MS * 5);
    expect(s.phase).toBe('asking');
    s.skip(REVEAL_AFTER_MS * 5);
    expect(s.phase).toBe('revealed');
  });

  it('start from the root each time, also when only one box is selected', () => {
    const s = makeSession({ positions: [true, false, false, false, false], length: 10 });
    const intros: number[] = [];
    let t = 0;
    while (s.phase !== 'done') {
      if (s.phase === 'intro') {
        intros.push(s.index);
        s.skip(t);
      }
      s.noteOn(s.question.targets[0], (t += 1000));
      s.tick((t += FEEDBACK_OK_MS));
    }
    expect(intros).toEqual([0, 4, 8]);
  });

  it('are spoken once per box', () => {
    const scheduler = makeScheduler();
    const asked = Array.from({ length: 5 }, () => scheduler.next());
    expect(introWords(asked[0], true).join(' ')).toMatch(/^G major\. Position 1\. Root, then (\w+\. ){3}(Third|Fifth)\.$/);
    expect(introWords(asked[4], false).join(' ')).toMatch(/^Position 3\. Same phrase\. Root, then /);
    expect(promptWords(asked[0], null)).toBeNull();
    expect(repeatWords(asked[3], null)[0]).toMatch(/^(Third|Fifth)\.$/);
  });
});

describe('phrase statistics', () => {
  const key = positionKey('major', 0, '3');
  const play = (ms: number, untimed: boolean) => {
    let data = emptyProgress();
    for (let i = 0; i < 4; i++) data = applyAnswer(data, { mode: 'positions', key, pc: 11, firstTry: true, ms, untimed }, 1e12 + i * 20000).data;
    return data;
  };

  it('a slow right answer is Solid, not Shaky, and stays out of the average time', () => {
    const data = play(15000, true);
    expect(levelOf(data.stats.positions[key])).toBe(3);
    expect(data.stats.positions[key].ms).toBe(0);
    expect(bucketOf(data.events)).toEqual({ n: 4, ok: 4, avgMs: null });
    expect(levelOf(play(15000, false).stats.positions[key])).toBe(1);
    expect(levelOf(play(1500, true).stats.positions[key])).toBe(4);
  });

  it('gets the same status when two browsers are merged', () => {
    const merged = mergeProgress(emptyProgress(), play(15000, true));
    expect(levelOf(merged.stats.positions[key])).toBe(3);
  });

  it('settings from before phrases existed start on the arpeggio', () => {
    const { phrase: _phrase, ...old } = DEFAULT_SETTINGS;
    expect(normaliseSettings(old).phrase).toBe('arpeggio');
    expect(normaliseSettings({ ...old, phrase: 'nonsense' as never }).phrase).toBe('arpeggio');
  });
});
