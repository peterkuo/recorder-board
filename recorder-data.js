'use strict';

// Standard Soprano / Descant Recorder fingering table (sounding C5-D7, written C4-D6).
// Reference: Yamaha YRS-24B (Baroque / English, stamped "B") vs YRS-23 (German, stamped "G").
// Hole array order: [0: back thumb, 1: L1, 2: L2, 3: L3, 4: R1, 5: R2, 6: R3 (double), 7: R4 (double)]
// State values: 0 = open, 0.5 = half-hole (thumb pinch or single sub-hole of double hole), 1 = closed.
const RECORDER_NOTES = Object.freeze([
  { id: 'C5',  midi: 72, sharp: 'C',  flat: 'C',  oct: 5, solS: 'Do',  solF: 'Do',  acc: false, stepS: 0,  stepF: 0,  exam: false, diff: false, baroque: [1,1,1,1, 1,1,1,1],     german: [1,1,1,1, 1,1,1,1] },
  { id: 'C#5', midi: 73, sharp: 'C#', flat: 'Db', oct: 5, solS: '#Do', solF: 'bRe', acc: true,  stepS: 0,  stepF: 1,  exam: false, diff: false, baroque: [1,1,1,1, 1,1,1,0.5],   german: [1,1,1,1, 1,1,1,0.5] },
  { id: 'D5',  midi: 74, sharp: 'D',  flat: 'D',  oct: 5, solS: 'Re',  solF: 'Re',  acc: false, stepS: 1,  stepF: 1,  exam: false, diff: false, baroque: [1,1,1,1, 1,1,1,0],     german: [1,1,1,1, 1,1,1,0] },
  { id: 'D#5', midi: 75, sharp: 'D#', flat: 'Eb', oct: 5, solS: '#Re', solF: 'bMi', acc: true,  stepS: 1,  stepF: 2,  exam: false, diff: false, baroque: [1,1,1,1, 1,1,0.5,0],   german: [1,1,1,1, 1,1,0.5,0] },
  { id: 'E5',  midi: 76, sharp: 'E',  flat: 'E',  oct: 5, solS: 'Mi',  solF: 'Mi',  acc: false, stepS: 2,  stepF: 2,  exam: false, diff: false, baroque: [1,1,1,1, 1,1,0,0],     german: [1,1,1,1, 1,1,0,0] },
  { id: 'F5',  midi: 77, sharp: 'F',  flat: 'F',  oct: 5, solS: 'Fa',  solF: 'Fa',  acc: false, stepS: 3,  stepF: 3,  exam: true,  diff: true,  baroque: [1,1,1,1, 1,0,1,1],     german: [1,1,1,1, 1,0,0,0] },
  { id: 'F#5', midi: 78, sharp: 'F#', flat: 'Gb', oct: 5, solS: '#Fa', solF: 'bSol',acc: true,  stepS: 3,  stepF: 4,  exam: true,  diff: true,  baroque: [1,1,1,1, 0,1,1,0],     german: [1,1,1,1, 0,1,1,1] },
  { id: 'G5',  midi: 79, sharp: 'G',  flat: 'G',  oct: 5, solS: 'Sol', solF: 'Sol', acc: false, stepS: 4,  stepF: 4,  exam: false, diff: false, baroque: [1,1,1,1, 0,0,0,0],     german: [1,1,1,1, 0,0,0,0] },
  { id: 'G#5', midi: 80, sharp: 'G#', flat: 'Ab', oct: 5, solS: '#Sol',solF: 'bLa', acc: true,  stepS: 4,  stepF: 5,  exam: false, diff: false, baroque: [1,1,1,0, 1,1,0.5,0],   german: [1,1,1,0, 1,1,0.5,0] },
  { id: 'A5',  midi: 81, sharp: 'A',  flat: 'A',  oct: 5, solS: 'La',  solF: 'La',  acc: false, stepS: 5,  stepF: 5,  exam: false, diff: false, baroque: [1,1,1,0, 0,0,0,0],     german: [1,1,1,0, 0,0,0,0] },
  { id: 'A#5', midi: 82, sharp: 'A#', flat: 'Bb', oct: 5, solS: '#La', solF: 'bSi', acc: true,  stepS: 5,  stepF: 6,  exam: true,  diff: false, baroque: [1,1,0,1, 1,0,0,0],     german: [1,1,0,1, 1,0,0,0], preferFlat: true },
  { id: 'B5',  midi: 83, sharp: 'B',  flat: 'B',  oct: 5, solS: 'Si',  solF: 'Si',  acc: false, stepS: 6,  stepF: 6,  exam: false, diff: false, baroque: [1,1,0,0, 0,0,0,0],     german: [1,1,0,0, 0,0,0,0] },
  { id: 'C6',  midi: 84, sharp: 'C',  flat: 'C',  oct: 6, solS: "Do'", solF: "Do'", acc: false, stepS: 7,  stepF: 7,  exam: false, diff: false, baroque: [1,0,1,0, 0,0,0,0],     german: [1,0,1,0, 0,0,0,0] },
  { id: 'C#6', midi: 85, sharp: 'C#', flat: 'Db', oct: 6, solS: "#Do'",solF: "bRe'",acc: true,  stepS: 7,  stepF: 8,  exam: true,  diff: false, baroque: [0,1,1,0, 0,0,0,0],     german: [0,1,1,0, 0,0,0,0] },
  { id: 'D6',  midi: 86, sharp: 'D',  flat: 'D',  oct: 6, solS: "Re'", solF: "Re'", acc: false, stepS: 8,  stepF: 8,  exam: false, diff: false, baroque: [0,0,1,0, 0,0,0,0],     german: [0,0,1,0, 0,0,0,0] },
  { id: 'D#6', midi: 87, sharp: 'D#', flat: 'Eb', oct: 6, solS: "#Re'",solF: "bMi'",acc: true,  stepS: 8,  stepF: 9,  exam: false, diff: false, baroque: [0,0,1,1, 1,1,1,0],     german: [0,0,1,1, 1,1,1,0] },
  { id: 'E6',  midi: 88, sharp: 'E',  flat: 'E',  oct: 6, solS: "Mi'", solF: "Mi'", acc: false, stepS: 9,  stepF: 9,  exam: false, diff: false, baroque: [0.5,1,1,1, 1,1,0,0],   german: [0.5,1,1,1, 1,1,0,0] },
  { id: 'F6',  midi: 89, sharp: 'F',  flat: 'F',  oct: 6, solS: "Fa'", solF: "Fa'", acc: false, stepS: 10, stepF: 10, exam: true,  diff: true,  baroque: [0.5,1,1,1, 1,0,1,0],   german: [0.5,1,1,1, 1,0,0,0] },
  { id: 'F#6', midi: 90, sharp: 'F#', flat: 'Gb', oct: 6, solS: "#Fa'",solF: "bSol'",acc: true, stepS: 10, stepF: 11, exam: true,  diff: true,  baroque: [0.5,1,1,1, 0,1,0,0],   german: [0.5,1,1,1, 0,1,1,0] },
  { id: 'G6',  midi: 91, sharp: 'G',  flat: 'G',  oct: 6, solS: "Sol'",solF: "Sol'",acc: false, stepS: 11, stepF: 11, exam: false, diff: false, baroque: [0.5,1,1,1, 0,0,0,0],   german: [0.5,1,1,1, 0,0,0,0] },
  { id: 'G#6', midi: 92, sharp: 'G#', flat: 'Ab', oct: 6, solS: "#Sol'",solF:"bLa'",acc: true,  stepS: 11, stepF: 12, exam: false, diff: false, baroque: [0.5,1,1,0, 1,0,0,0],   german: [0.5,1,1,0, 1,0,0,0] },
  { id: 'A6',  midi: 93, sharp: 'A',  flat: 'A',  oct: 6, solS: "La'", solF: "La'", acc: false, stepS: 12, stepF: 12, exam: false, diff: false, baroque: [0.5,1,1,0, 0,0,0,0],   german: [0.5,1,1,0, 0,0,0,0] },
  { id: 'A#6', midi: 94, sharp: 'A#', flat: 'Bb', oct: 6, solS: "#La'",solF: "bSi'",acc: true,  stepS: 12, stepF: 13, exam: true,  diff: false, baroque: [0.5,1,1,0, 1,1,1,0],   german: [0.5,1,1,0, 1,1,1,0], preferFlat: true },
  { id: 'B6',  midi: 95, sharp: 'B',  flat: 'B',  oct: 6, solS: "Si'", solF: "Si'", acc: false, stepS: 13, stepF: 13, exam: false, diff: false, baroque: [0.5,1,1,0, 1,1,0,0],   german: [0.5,1,1,0, 1,1,0,0] },
  { id: 'C7',  midi: 96, sharp: 'C',  flat: 'C',  oct: 7, solS: "Do''",solF: "Do''",acc: false, stepS: 14, stepF: 14, exam: true,  diff: false, baroque: [0.5,1,0,0, 1,1,0,0],   german: [0.5,1,0,0, 1,1,0,0] },
  { id: 'C#7', midi: 97, sharp: 'C#', flat: 'Db', oct: 7, solS: "#Do''",solF:"bRe''",acc: true, stepS: 14, stepF: 15, exam: false, diff: false, baroque: [0.5,1,0,1, 1,0,1,0.5], german: [0.5,1,0,1, 1,0,1,0.5] },
  { id: 'D7',  midi: 98, sharp: 'D',  flat: 'D',  oct: 7, solS: "Re''",solF: "Re''",acc: false, stepS: 15, stepF: 15, exam: true,  diff: false, baroque: [0.5,1,0,1, 1,0,1,0],   german: [0.5,1,0,1, 1,0,1,0] }
]);

const HOLE_META = Object.freeze([
  { index: 0, hand: 'back',  canHalf: true,  double: false, y: 156 },
  { index: 1, hand: 'left',  canHalf: false, double: false, y: 196 },
  { index: 2, hand: 'left',  canHalf: false, double: false, y: 242 },
  { index: 3, hand: 'left',  canHalf: false, double: false, y: 288 },
  { index: 4, hand: 'right', canHalf: false, double: false, y: 344 },
  { index: 5, hand: 'right', canHalf: false, double: false, y: 390 },
  { index: 6, hand: 'right', canHalf: true,  double: true,  y: 436 },
  { index: 7, hand: 'right', canHalf: true,  double: true,  y: 486 }
]);

const NOTE_BY_ID = new Map(RECORDER_NOTES.map(n => [n.id, n]));
const ENHARMONIC_ALIASES = Object.freeze({
  Db5: 'C#5', Eb5: 'D#5', Gb5: 'F#5', Ab5: 'G#5', Bb5: 'A#5',
  Db6: 'C#6', Eb6: 'D#6', Gb6: 'F#6', Ab6: 'G#6', Bb6: 'A#6',
  Db7: 'C#7', 'C♯5': 'C#5', 'D♯5': 'D#5', 'F♯5': 'F#5', 'G♯5': 'G#5', 'A♯5': 'A#5',
  'B♭5': 'A#5', 'E♭5': 'D#5', 'C♯6': 'C#6', 'D♯6': 'D#6', 'F♯6': 'F#6', 'G♯6': 'G#6',
  'A♯6': 'A#6', 'B♭6': 'A#6', 'E♭6': 'D#6', 'C♯7': 'C#7'
});

function resolveNote(raw) {
  if (!raw || typeof raw !== 'string') return null;
  const key = raw.trim();
  return NOTE_BY_ID.get(key) || NOTE_BY_ID.get(ENHARMONIC_ALIASES[key]) || null;
}

function noteFrequency(midi, a4 = 440) {
  return a4 * Math.pow(2, (midi - 69) / 12);
}

function isSameFingering(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== 8 || b.length !== 8) return false;
  for (let i = 0; i < 8; i++) {
    if (Number(a[i]) !== Number(b[i])) return false;
  }
  return true;
}

function findNotesByFingering(holes, system = 'baroque') {
  const sys = system === 'german' ? 'german' : 'baroque';
  return RECORDER_NOTES.filter(note => isSameFingering(holes, note[sys]));
}

function formatPitch(note, pref = 'auto') {
  const useFlat = note.acc && (pref === 'flat' || (pref === 'auto' && note.preferFlat));
  const letter = useFlat ? note.flat : note.sharp;
  const displayLetter = letter.replace('#', '♯').replace('b', '♭');
  const solfege = (useFlat ? note.solF : note.solS).replace('#', '♯').replace('b', '♭');
  const step = useFlat ? note.stepF : note.stepS;
  const accidental = !note.acc ? '' : (useFlat ? '♭' : '♯');
  return {
    name: displayLetter + note.oct,
    writtenName: displayLetter + (note.oct - 1),
    solfege,
    step,
    accidental,
    useFlat
  };
}

function compareFingering(actual, expected) {
  const diffs = [];
  for (let i = 0; i < 8; i++) {
    if (Number(actual[i]) !== Number(expected[i])) {
      diffs.push({ index: i, actual: Number(actual[i]), expected: Number(expected[i]) });
    }
  }
  return diffs;
}

function getQuizPool(level = 'basic') {
  if (level === 'exam') return RECORDER_NOTES.filter(n => n.exam);
  if (level === 'all') return RECORDER_NOTES.slice();
  return RECORDER_NOTES.filter(n => !n.acc && n.midi <= 86); // C5 to D6 natural notes
}

if (typeof module !== 'undefined') {
  module.exports = {
    RECORDER_NOTES,
    HOLE_META,
    resolveNote,
    noteFrequency,
    isSameFingering,
    findNotesByFingering,
    formatPitch,
    compareFingering,
    getQuizPool
  };
}
