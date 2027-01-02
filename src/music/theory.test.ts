import { describe, expect, it } from 'vitest';
import { POSITION_MAX_FRET, SCALES, SCALE_IDS, buildScale, scaleSteps, fretsFor, freqToMidi, midiName, midiToFreq, pcName, positionsOf, targetMidis } from './theory';

describe('fretboard', () => {
  it('places notes on the right frets', () => {
    expect(fretsFor(0, 0)).toEqual([8]); // C on the low E string
    expect(fretsFor(1, 0)).toEqual([3]); // C on the A string
    expect(fretsFor(3, 0)).toEqual([5]); // C on the G string
    expect(fretsFor(4, 0)).toEqual([1]); // C on the B string
    expect(fretsFor(2, 2)).toEqual([0, 12]); // D on the D string: open and fret 12
  });

  it('accepts only the pitches of that string', () => {
    expect(targetMidis(0, 0).map(midiName)).toEqual(['C3']);
    expect(targetMidis(3, 0).map(midiName)).toEqual(['C4']);
    expect(targetMidis(5, 4).map(midiName)).toEqual(['E4', 'E5']);
  });

  it('converts between frequency and note', () => {
    expect(midiToFreq(40)).toBeCloseTo(82.41, 2);
    expect(freqToMidi(440)).toBe(69);
    expect(midiName(64)).toBe('E4');
  });

  it('names accidentals both ways unless asked', () => {
    expect(pcName(6)).toBe('F♯/G♭');
    expect(pcName(6, 'flat')).toBe('G♭');
    expect(pcName(7)).toBe('G');
  });
});

describe('scales', () => {
  const names = (tonic: string, id: Parameters<typeof buildScale>[1]) => buildScale(tonic, id).notes.map((n) => n.name);

  it('spells major keys with the right accidentals', () => {
    expect(names('C', 'major')).toEqual(['C', 'D', 'E', 'F', 'G', 'A', 'B']);
    expect(names('G', 'major')).toEqual(['G', 'A', 'B', 'C', 'D', 'E', 'F♯']);
    expect(names('Eb', 'major')).toEqual(['E♭', 'F', 'G', 'A♭', 'B♭', 'C', 'D']);
    expect(names('F#', 'major')).toEqual(['F♯', 'G♯', 'A♯', 'B', 'C♯', 'D♯', 'E♯']);
  });

  it('spells minor and pentatonic scales', () => {
    expect(names('A', 'minor')).toEqual(['A', 'B', 'C', 'D', 'E', 'F', 'G']);
    expect(names('C', 'minor')).toEqual(['C', 'D', 'E♭', 'F', 'G', 'A♭', 'B♭']);
    expect(names('A', 'minorPent')).toEqual(['A', 'C', 'D', 'E', 'G']);
    expect(names('G', 'majorPent')).toEqual(['G', 'A', 'B', 'D', 'E']);
  });

  it('labels degrees', () => {
    const scale = buildScale('A', 'minor');
    expect(scale.name).toBe('A minor');
    expect(scale.notes.map((n) => n.ordinal)).toEqual(['root', '2nd', '♭3rd', '4th', '5th', '♭6th', '♭7th']);
  });

  it('never needs a double accidental in the offered keys', () => {
    for (const id of SCALE_IDS) {
      for (const tonic of SCALES[id].tonics) {
        for (const note of buildScale(tonic, id).notes) expect(note.name.length, `${tonic} ${id}`).toBeLessThanOrEqual(2);
      }
    }
  });
});

describe('scale positions', () => {
  const frets = (tonic: string, id: Parameters<typeof buildScale>[1]) => positionsOf(buildScale(tonic, id)).map((p) => [p.lo, p.hi]);

  it('places the five major boxes where guitarists expect them', () => {
    expect(frets('G', 'major')).toEqual([[2, 5], [4, 8], [7, 10], [9, 13], [0, 4]]);
    expect(positionsOf(buildScale('G', 'major')).map((p) => p.shape)).toEqual(['E shape', 'D shape', 'C shape', 'A shape', 'G shape']);
  });

  it('numbers minor boxes from the one with the root on the low E string', () => {
    expect(frets('A', 'minorPent')).toEqual([[5, 8], [7, 10], [9, 13], [0, 3], [2, 5]]);
    const first = positionsOf(buildScale('A', 'minorPent'))[0];
    // The familiar A minor pentatonic box: two notes per string between frets 5 and 8.
    expect(first.cells.map((c) => `${c.string}:${c.fret}`)).toEqual(['0:5', '0:8', '1:5', '1:7', '2:5', '2:7', '3:5', '3:7', '4:5', '4:8', '5:5', '5:8']);
    expect(first.cells.filter((c) => c.degree === '1').map((c) => `${c.string}:${c.fret}`)).toEqual(['0:5', '2:7', '5:5']);
  });

  it('spells out the E-shape box of G major', () => {
    const box = positionsOf(buildScale('G', 'major'))[0];
    const perString = [0, 1, 2, 3, 4, 5].map((s) => box.cells.filter((c) => c.string === s).map((c) => c.fret));
    expect(perString).toEqual([[2, 3, 5], [2, 3, 5], [2, 4, 5], [2, 4, 5], [3, 5], [2, 3, 5]]);
  });

  it('keeps every box on the board and complete, in every key and scale', () => {
    for (const id of SCALE_IDS) {
      for (const tonic of SCALES[id].tonics) {
        const scale = buildScale(tonic, id);
        for (const box of positionsOf(scale)) {
          expect(box.lo, `${tonic} ${id}`).toBeGreaterThanOrEqual(0);
          expect(box.hi, `${tonic} ${id}`).toBeLessThanOrEqual(POSITION_MAX_FRET);
          expect(new Set(box.cells.map((c) => c.degree)).size, `${tonic} ${id} box ${box.index}`).toBe(scale.notes.length);
          // No pitch occurs twice in a box, so a played pitch identifies one place.
          const pitches = box.cells.map((c) => [40, 45, 50, 55, 59, 64][c.string] + c.fret);
          expect(new Set(pitches).size, `${tonic} ${id} box ${box.index}`).toBe(pitches.length);
        }
      }
    }
  });

  it('plays a box by the open strings when it goes there, with fret -1 moved to the string below', () => {
    const box = (tonic: string, index: number) => positionsOf(buildScale(tonic, 'major'))[index];
    const perString = (b: ReturnType<typeof box>) => [0, 1, 2, 3, 4, 5].map((s) => b.cells.filter((c) => c.string === s).map((c) => c.fret));
    // The open position of E, C and G major, as every method book has it.
    expect(perString(box('E', 0))).toEqual([[0, 2, 4], [0, 2, 4], [1, 2, 4], [1, 2], [0, 2, 4], [0, 2]]);
    expect(perString(box('C', 2))).toEqual([[0, 1, 3], [0, 2, 3], [0, 2, 3], [0, 2], [0, 1, 3], [0, 1, 3]]);
    expect(perString(box('G', 4))).toEqual([[0, 2, 3], [0, 2, 3], [0, 2, 4], [0, 2], [0, 1, 3], [0, 2, 3]]);
  });

  it('keeps the shape of a pentatonic box that starts right behind the nut', () => {
    const first = positionsOf(buildScale('Eb', 'minorPent'))[0];
    expect([first.lo, first.hi]).toEqual([11, 14]);
    expect(first.cells[0]).toMatchObject({ string: 0, fret: 11, degree: '1' });
    // The usual open position of E major pentatonic keeps all its notes, and stays.
    expect(frets('E', 'majorPent')[0]).toEqual([0, 4]);
  });

  it('never gives two positions the same notes', () => {
    for (const id of SCALE_IDS) {
      for (const tonic of SCALES[id].tonics) {
        const shapes = positionsOf(buildScale(tonic, id)).map((b) => b.cells.map((c) => `${c.string}:${c.fret}`).join(' '));
        expect(new Set(shapes).size, `${tonic} ${id}`).toBe(5);
      }
    }
  });

  it('gives the same box an octave up only where all of it fits', () => {
    const boxes = positionsOf(buildScale('C', 'major'));
    expect(boxes.map((b) => b.octaveUp.length > 0)).toEqual([false, false, true, false, false]);
    expect(boxes[2].octaveUp).toEqual(boxes[2].cells.map((c) => ({ ...c, fret: c.fret + 12 })));
  });
});

describe('scale steps', () => {
  it('gives the distance to the next note, ending on the octave', () => {
    expect(scaleSteps(buildScale('G', 'major'))).toEqual([2, 2, 1, 2, 2, 2, 1]);
    expect(scaleSteps(buildScale('A', 'minor'))).toEqual([2, 1, 2, 2, 1, 2, 2]);
    expect(scaleSteps(buildScale('A', 'minorPent'))).toEqual([3, 2, 2, 3, 2]);
    expect(scaleSteps(buildScale('C', 'majorPent'))).toEqual([2, 2, 3, 2, 3]);
  });
});
