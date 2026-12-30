import type { Scale } from '../music/theory';
import type { PhraseKind } from './progress';

// Short phrases for Scale positions: the same degrees, in the same order, in one box after the
// other. Every phrase follows the root (the untimed step that opens a box) and ends on the 3rd or
// the 5th, because landing on a chord tone is what ties a line to the chord underneath.

export interface PhraseStep {
  /** The whole phrase as degree labels, e.g. ["3", "5", "1", "5"]. */
  degrees: string[];
  /** Which note of the phrase this is, from 0. */
  step: number;
  /** The phrase was already played in another box. */
  repeat: boolean;
}

type Phrased = Exclude<PhraseKind, 'random'>;

/** Orders of root (0), 3rd (1) and 5th (2). None starts on the root: it was just played. */
const ARPEGGIOS = [
  [1, 2, 0, 2],
  [2, 1, 0, 1],
  [1, 0, 2, 1],
  [2, 0, 1, 2],
  [1, 2, 0, 1],
  [2, 1, 0, 2],
];

export const PHRASE_LENGTH: Record<Phrased, number> = { arpeggio: 4, lick: 5 };

const pick = <T>(items: T[], rng: () => number): T => items[Math.min(items.length - 1, Math.floor(rng() * items.length))];

/** Root, 3rd and 5th as the scale spells them ("1", "♭3", "5"). */
function chordTones(scale: Scale): string[] {
  return ['1', '3', '5'].map((num) => scale.notes.find((n) => n.degree.replace('♭', '') === num)!.degree);
}

/** A line that moves by one or two scale steps and lands on the 3rd or the 5th. */
function buildLick(scale: Scale, rng: () => number): string[] {
  const degrees = scale.notes.map((n) => n.degree);
  const [root, third, fifth] = chordTones(scale);
  // Built backwards from the note it lands on.
  const line = [degrees.indexOf(pick([third, fifth], rng))];
  while (line.length < PHRASE_LENGTH.lick) {
    const steps = [-2, -1, 1, 2].map((d) => (line[0] + d + degrees.length) % degrees.length);
    const opening = line.length === PHRASE_LENGTH.lick - 1;
    // No bouncing between two notes, and no root at the start: it was just played.
    const allowed = steps.filter((i) => i !== line[1] && !(opening && degrees[i] === root));
    line.unshift(pick(allowed, rng));
  }
  return line.map((i) => degrees[i]);
}

/** A new phrase, different from the previous one. */
export function buildPhrase(scale: Scale, kind: Phrased, previous: string[], rng: () => number): string[] {
  const make = () => {
    if (kind === 'lick') return buildLick(scale, rng);
    const tones = chordTones(scale);
    return pick(ARPEGGIOS, rng).map((i) => tones[i]);
  };
  let phrase = make();
  for (let tries = 0; tries < 10 && phrase.join() === previous.join(); tries++) phrase = make();
  return phrase;
}

/** Size of a phrase round: whole phrases, each played once in every selected box. */
export function phraseRoundSize(length: number, kind: Phrased, boxes: number): { phrases: number; notes: number; questions: number } {
  const perPhrase = PHRASE_LENGTH[kind] * boxes;
  const phrases = Math.max(1, Math.round(length / perPhrase));
  return { phrases, notes: PHRASE_LENGTH[kind], questions: phrases * perPhrase };
}
