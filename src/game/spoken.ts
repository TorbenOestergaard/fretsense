import { POSITION_MAX_FRET, SCALES, SCALE_IDS, STRING_COUNT, STRING_NAMES, buildScale, fretMidi, isNatural, pcName } from '../music/theory';
import type { Question } from './scheduler';

// What the app says when prompts are spoken. Kept apart from the speech engine so that the
// wording can be tested, and short: every word delays the moment you can play.
//
// Speech is played from recorded clips, one per phrase, so everything said here is put together
// from the phrases in spokenPhrases(). A new wording needs new clips: see scripts/make-voice.py.
//
// The context comes first and the word to act on last ("G string." then "C sharp."). The
// reaction clock starts when that last word begins to sound.

export interface SpokenPrompt {
  /** Said first, untimed: which string, or "Every" for a sweep. */
  context: string[];
  /** The word to act on. The clock starts when it begins. */
  target: string;
}

const DEGREE_WORDS: Record<string, string> = {
  '1': 'root',
  '2': 'second',
  '3': 'third',
  '4': 'fourth',
  '5': 'fifth',
  '6': 'sixth',
  '7': 'seventh',
};

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** "C♯" -> "C sharp", "B♭ minor" -> "B flat minor". */
export function sayName(name: string): string {
  return name.replace(/♯/g, ' sharp').replace(/♭/g, ' flat');
}

/** "♭7" -> "flat seventh", "1" -> "root". */
export function sayDegree(degree: string): string {
  const flat = degree.startsWith('♭');
  const word = DEGREE_WORDS[degree.replace('♭', '')] ?? degree;
  return flat ? `flat ${word}` : word;
}

/** A degree as a phrase of its own, as there is a clip for it: "Flat seventh." */
const degreePhrase = (degree: string) => `${capital(sayDegree(degree))}.`;

export function sayString(string: number): string {
  return `${STRING_NAMES[string]} string`;
}

const sayFret = (fret: number) => (fret === 0 ? 'open' : `fret ${fret}`);

/**
 * A note name for speaking. A sharp or flat has two names and only one can be said, so it is
 * picked at random per question: both are worth knowing, and the item is the same either way.
 */
export function sayNote(pc: number, rng: () => number = Math.random): string {
  if (isNatural(pc)) return pcName(pc);
  return sayName(pcName(pc, rng() < 0.5 ? 'sharp' : 'flat'));
}

/**
 * The prompt for a question, or null when nothing needs saying.
 *
 * In a String sweep only the first string of a note is announced ("Every" "C sharp"): the
 * strings follow low to high, so you know the next one, and speaking it would only shut the
 * microphone while you are already playing. A phrase is said as a whole in the root step, for the
 * same reason.
 */
export function promptWords(q: Question, previous: Question | null, rng: () => number = Math.random): SpokenPrompt | null {
  if (q.phrase) return null;
  if (q.position && q.degree) return { context: [], target: degreePhrase(q.degree) };
  if (q.mode === 'sweep') {
    if (previous && previous.mode === 'sweep' && previous.pc === q.pc) return null;
    return { context: ['Every'], target: `${sayNote(q.pc, rng)}.` };
  }
  return { context: [`${capital(sayString(q.string ?? 0))}.`], target: `${sayNote(q.pc, rng)}.` };
}

/** The untimed step when a scale box starts. The key is only named at the start of the round. */
export function introWords(q: Question, firstBox: boolean): string[] {
  const position = `Position ${(q.position?.index ?? 0) + 1}.`;
  const key = firstBox && q.context ? [`${sayName(q.context)}.`] : [];
  if (q.phrase) {
    const { degrees, repeat } = q.phrase;
    return [...key, position, ...(repeat ? ['Same phrase.'] : []), 'Root, then', ...degrees.map(degreePhrase)];
  }
  return [...key, position, 'Play the root.'];
}

/** The answer, when it is shown after the time limit: "Fret 3." or "D." "A string." "Fret 5." */
export function revealWords(q: Question): string[] {
  if (q.position) {
    // A degree can sit in two places in a box, an octave apart; the lower one is enough.
    const cell = [...q.cells].sort((a, b) => fretMidi(a.string, a.fret) - fretMidi(b.string, b.fret))[0];
    if (!cell) return [`${sayName(q.noteName)}.`];
    return [`${sayName(q.noteName)}.`, `${capital(sayString(cell.string))}.`, `${capital(sayFret(cell.fret))}.`];
  }
  return [`${capital(q.cells.map((c) => sayFret(c.fret)).join(' or '))}.`];
}

/** Saying the prompt again on request. Unlike promptWords this always says the whole thing. */
export function repeatWords(q: Question, prompt: SpokenPrompt | null): string[] {
  if (q.phrase) return q.phrase.degrees.slice(q.phrase.step).map(degreePhrase);
  if (prompt) return [...prompt.context, prompt.target];
  return [`${capital(sayString(q.string ?? 0))}.`];
}

/** The highest number there is a clip for; a round is far shorter than this. */
export const MAX_SPOKEN_NUMBER = 80;

/** "Round done." "18" "of" "20" "first try." "Average" "2" "point 4 seconds." */
export function summaryWords(total: number, firstTries: number, avgMs: number): string[] {
  const words = ['Round done.'];
  if (total > MAX_SPOKEN_NUMBER) return words;
  words.push(`${firstTries}`, 'of', `${total}`, 'first try.');
  if (firstTries && avgMs) {
    const [whole, tenth] = (avgMs / 1000).toFixed(1).split('.');
    words.push('Average', whole, `point ${tenth} seconds.`);
  }
  return words;
}

const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

/** Every phrase the functions above can return. There is one clip for each of them. */
export function spokenPhrases(): string[] {
  const phrases = new Set<string>(['Every', 'Play the root.', 'Round done.', 'of', 'first try.', 'Average', 'Open or fret 12.']);
  // For the phrase exercise in Scale positions: "Same phrase." "Root, then" "Third." "Fifth."
  phrases.add('Same phrase.').add('Root, then');
  for (const string of range(0, STRING_COUNT - 1)) phrases.add(`${capital(sayString(string))}.`);
  for (const pc of range(0, 11)) for (const pick of [0, 1]) phrases.add(`${sayNote(pc, () => pick)}.`);
  for (const id of SCALE_IDS) {
    for (const tonic of SCALES[id].tonics) {
      const scale = buildScale(tonic, id);
      phrases.add(`${sayName(scale.name)}.`);
      for (const note of scale.notes) {
        phrases.add(`${sayName(note.name)}.`); // includes C flat and E sharp
        phrases.add(degreePhrase(note.degree));
      }
    }
  }
  for (const position of range(1, 5)) phrases.add(`Position ${position}.`);
  for (const fret of range(0, POSITION_MAX_FRET)) phrases.add(`${capital(sayFret(fret))}.`);
  for (const n of range(0, MAX_SPOKEN_NUMBER)) phrases.add(`${n}`);
  for (const tenth of range(0, 9)) phrases.add(`point ${tenth} seconds.`);
  return [...phrases];
}
