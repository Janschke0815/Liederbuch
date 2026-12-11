// Gitarrengriffe (Standardstimmung EADGBE) für Griffbilder und die Capo-Hilfe; Ukulele-Griffe (GCEA)
// werden aus den Tönen des Akkords gesucht.
//
// Ein Griff: frets = 6 Werte von tiefer E- bis hoher e-Saite; -1 = nicht anschlagen, 0 = leer.
// Bekannte offene Griffe stehen in OPEN; alles andere wird aus den verschiebbaren
// Barré-Formen (E-Form: Grundton auf der 6. Saite, A-Form: auf der 5. Saite) berechnet.

import { parseChord, noteIndex } from './chords.js';

// In den Tabellen: X = nicht anschlagen; negative Zahlen = Bünde unter dem Grundton-Bund.
// Im Ergebnis steht für "nicht anschlagen" -1.
const X = 'x';
const MUTED = -1;

/** Akkordtyp vereinheitlichen; null = (noch) kein Griff bekannt. */
export function chordType(quality) {
  const q = String(quality || '').replace(/[()]/g, '');
  const map = {
    '': 'maj', M: 'maj', maj: 'maj',
    m: 'm', mi: 'm', min: 'm', '-': 'm',
    7: '7', dom7: '7',
    maj7: 'maj7', M7: 'maj7', 'Δ': 'maj7', 'Δ7': 'maj7', j7: 'maj7',
    m7: 'm7', mi7: 'm7', min7: 'm7', '-7': 'm7',
    sus4: 'sus4', sus: 'sus4',
    sus2: 'sus2',
    '7sus4': '7sus4', '7sus': '7sus4',
    dim: 'dim', '°': 'dim', o: 'dim',
    dim7: 'dim7', '°7': 'dim7', o7: 'dim7',
    m7b5: 'm7b5', 'ø': 'm7b5', 'ø7': 'm7b5', 'm7-5': 'm7b5',
    aug: 'aug', '+': 'aug',
    6: '6', m6: 'm6',
    9: '9', add9: 'add9', add2: 'add9',
    5: '5',
  };
  return map[q] ?? null;
}

// Offene Griffe, die nicht aus den Barré-Formen mit Bund 0 entstehen
const OPEN = {
  C: { maj: [X, 3, 2, 0, 1, 0], 7: [X, 3, 2, 3, 1, 0], maj7: [X, 3, 2, 0, 0, 0], add9: [X, 3, 2, 0, 3, 0], 6: [X, 3, 2, 2, 1, 0], sus2: [X, 3, 0, 0, 1, 3], sus4: [X, 3, 3, 0, 1, 1] },
  D: { maj: [X, X, 0, 2, 3, 2], m: [X, X, 0, 2, 3, 1], 7: [X, X, 0, 2, 1, 2], m7: [X, X, 0, 2, 1, 1], maj7: [X, X, 0, 2, 2, 2], sus4: [X, X, 0, 2, 3, 3], sus2: [X, X, 0, 2, 3, 0], 6: [X, X, 0, 2, 0, 2], '7sus4': [X, X, 0, 2, 1, 3] },
  G: { maj: [3, 2, 0, 0, 0, 3], 7: [3, 2, 0, 0, 0, 1], maj7: [3, 2, 0, 0, 0, 2], 6: [3, 2, 0, 0, 0, 0], sus4: [3, X, 0, 0, 1, 3], add9: [3, X, 0, 2, 0, 3] },
  F: { maj7: [X, X, 3, 2, 1, 0] },
  B: { 7: [X, 2, 1, 2, 0, 2] },
  E: { add9: [0, 2, 2, 1, 0, 2] },
  A: { add9: [X, 0, 2, 4, 2, 0], 6: [X, 0, 2, 2, 2, 2] },
};

// Verschiebbare Formen relativ zum Grundton-Bund r (null = gibt es in dieser Form nicht)
const E_SHAPE = {
  maj: [0, 2, 2, 1, 0, 0], m: [0, 2, 2, 0, 0, 0], 7: [0, 2, 0, 1, 0, 0], m7: [0, 2, 0, 0, 0, 0],
  maj7: [0, X, 1, 1, 0, X], sus4: [0, 2, 2, 2, 0, 0], '7sus4': [0, 2, 0, 2, 0, 0], 5: [0, 2, 2, X, X, X],
  m6: [0, X, -1, 0, 0, X], 9: null, add9: null, sus2: null, dim: null, dim7: [0, X, -1, 0, -1, X], m7b5: [0, X, 0, 0, -1, X], aug: null, 6: [0, X, -1, 1, 0, X],
};
const A_SHAPE = {
  maj: [X, 0, 2, 2, 2, 0], m: [X, 0, 2, 2, 1, 0], 7: [X, 0, 2, 0, 2, 0], m7: [X, 0, 2, 0, 1, 0],
  maj7: [X, 0, 2, 1, 2, 0], sus4: [X, 0, 2, 2, 3, 0], sus2: [X, 0, 2, 2, 0, 0], '7sus4': [X, 0, 2, 0, 3, 0],
  dim: [X, 0, 1, 2, 1, X], dim7: [X, 0, 1, -1, 1, X], m7b5: [X, 0, 1, 0, 1, X], aug: [X, 0, 3, 2, 2, X],
  6: [X, 0, 2, 2, 2, 2], m6: [X, 0, 2, -1, 1, 0], 9: [X, 0, -1, 0, 0, 0], add9: [X, 0, 2, 4, 2, 0], 5: [X, 0, 2, 2, X, X],
};

const E_ROOT = 4; // E
const A_ROOT = 9; // A

function place(shape, r) {
  if (!shape) return null;
  // relative Werte können negativ sein (Bund unter dem Grundton) – darf nicht unter 0 fallen
  if (shape.some((f) => f !== X && f + r < 0)) return null;
  return shape.map((f) => (f === X ? MUTED : f + r));
}

/** Spannweite eines Griffs in Bünden (gegriffene Saiten). */
function span(frets) {
  const fretted = frets.filter((f) => f > 0);
  return fretted.length ? Math.max(...fretted) - Math.min(...fretted) : 0;
}

/**
 * Griff zu einem Akkordnamen (Bass bei Slash-Akkorden wird ignoriert).
 * @returns {{frets: number[], open: boolean} | null}
 */
export function chordShape(name) {
  const c = parseChord(String(name || '').trim());
  if (!c) return null;
  const type = chordType(c.quality);
  const root = noteIndex(c.root);
  if (type === null || root === undefined) return null;

  // offener Griff aus der Liste (über alle Schreibweisen des Grundtons)
  for (const [n, shapes] of Object.entries(OPEN)) {
    if (noteIndex(n) === root && shapes[type]) return { frets: shapes[type].map((f) => (f === X ? MUTED : f)), open: true };
  }
  const candidates = [];
  const rE = (root - E_ROOT + 12) % 12;
  const rA = (root - A_ROOT + 12) % 12;
  for (const [shape, r] of [[E_SHAPE[type], rE], [A_SHAPE[type], rA], [E_SHAPE[type], rE + 12], [A_SHAPE[type], rA + 12]]) {
    const frets = place(shape, r);
    if (frets && Math.max(...frets) <= 15) candidates.push({ frets, r });
  }
  if (!candidates.length) return null;
  candidates.sort((a, b) => a.r - b.r || span(a.frets) - span(b.frets));
  const best = candidates[0].frets;
  return { frets: best, open: best.every((f) => f <= 3) && best.includes(0) };
}

// Griffe, die Anfänger ohne Barré greifen können
const EASY = new Set([
  'C', 'D', 'E', 'G', 'A', 'Am', 'Dm', 'Em',
  'C7', 'D7', 'E7', 'G7', 'A7', 'B7', 'Am7', 'Dm7', 'Em7',
  'Cmaj7', 'Dmaj7', 'Emaj7', 'Fmaj7', 'Gmaj7', 'Amaj7',
  'Dsus4', 'Dsus2', 'Asus4', 'Asus2', 'Esus4', 'Cadd9', 'G6', 'D6', 'A6',
]);

/** Ist der Griff ohne Barré zu spielen? (Slash-Bass zählt nicht) */
export function isEasyChord(name) {
  const c = parseChord(String(name || '').trim());
  if (!c) return false;
  const type = chordType(c.quality);
  if (type === null) return false;
  const suffix = { maj: '', m: 'm' }[type] ?? type;
  const roots = ['C', 'D', 'E', 'F', 'G', 'A', 'B'].filter((n) => noteIndex(n) === noteIndex(c.root));
  return roots.some((r) => EASY.has(r + suffix));
}

/** Töne eines Akkordtyps als Halbtöne über dem Grundton (die Quinte darf bei vier Saiten fehlen). */
export const CHORD_TONES = {
  maj: [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10],
  sus4: [0, 5, 7], sus2: [0, 2, 7], '7sus4': [0, 5, 7, 10], dim: [0, 3, 6], dim7: [0, 3, 6, 9],
  m7b5: [0, 3, 6, 10], aug: [0, 4, 8], 6: [0, 4, 7, 9], m6: [0, 3, 7, 9], 9: [0, 4, 7, 10, 2],
  add9: [0, 4, 7, 2], 5: [0, 7],
};

const UKULELE = [7, 0, 4, 9]; // G C E A (hohe g-Saite)
const UKE_MAX_FRET = 10;

/**
 * Ukulele-Griff (Stimmung GCEA): alle vier Saiten klingen; gesucht wird der Griff mit allen Tönen des
 * Akkords (bei mehr als vier Tönen ohne Quinte), möglichst tiefen Bünden und kleiner Spannweite.
 * @returns {{frets: number[], open: boolean} | null}  frets: von der g- zur a-Saite
 */
export function ukuleleShape(name) {
  const c = parseChord(String(name || '').trim());
  if (!c) return null;
  const type = chordType(c.quality);
  const root = noteIndex(c.root);
  if (type === null || root === undefined) return null;
  let tones = CHORD_TONES[type].map((t) => (root + t) % 12);
  if (tones.length > 4) tones = tones.filter((t) => t !== (root + 7) % 12);
  // erst bequem (bis Bund 10, Spannweite 3), sonst weiter (z. B. Powerchords auf vier Saiten)
  const best = ukeSearch(tones, UKE_MAX_FRET, 3) || ukeSearch(tones, 12, 4);
  return best && { frets: best.frets, open: best.frets.every((f) => f <= 3) && best.frets.includes(0) };
}

/** Bester Ukulele-Griff mit allen Tönen: wenig Bünde, kleine Spannweite. */
function ukeSearch(tones, maxFret, maxSpan) {
  const options = UKULELE.map((open) => {
    const list = [];
    for (let f = 0; f <= maxFret; f++) if (tones.includes((open + f) % 12)) list.push(f);
    return list;
  });
  let best = null;
  const walk = (i, frets) => {
    if (i === options.length) {
      const pcs = new Set(frets.map((f, k) => (UKULELE[k] + f) % 12));
      if (!tones.every((t) => pcs.has(t))) return;
      const fretted = frets.filter((f) => f > 0);
      const sp = fretted.length ? Math.max(...fretted) - Math.min(...fretted) : 0;
      if (sp > maxSpan) return;
      const score = frets.reduce((a, b) => a + b, 0) + sp + (fretted.length ? Math.max(...fretted) : 0);
      if (!best || score < best.score) best = { frets: [...frets], score };
      return;
    }
    for (const f of options[i]) walk(i + 1, [...frets, f]);
  };
  walk(0, []);
  return best;
}

/**
 * Griff für ein Instrument.
 * @param {string} name
 * @param {'guitar'|'ukulele'} [instrument]
 */
export function instrumentShape(name, instrument = 'guitar') {
  return instrument === 'ukulele' ? ukuleleShape(name) : chordShape(name);
}

/**
 * Eigener Griff aus dem Lied: {define: Am base-fret 1 frets x 0 2 2 1 0} (ChordPro), auch die ältere Form
 * {define: Am 1 x 0 2 2 1 0} oder ohne base-fret. Bünde zählen ab base-fret (1 = erster Bund); x/X/N/-1 =
 * nicht anschlagen, 0 = leer. Fingerangaben (fingers …) werden überlesen. 6 Werte = Gitarre, 4 = Ukulele.
 * @param {string} value  Inhalt hinter „define:“
 * @returns {{name: string, frets: number[]} | null}  frets absolut wie bei chordShape
 */
export function parseDefine(value) {
  const words = String(value || '').trim().split(/\s+/).filter(Boolean);
  const name = words.shift();
  if (!name) return null;
  let base = 1;
  const raw = [];
  let mode = 'frets'; // ältere Form: erst base-fret als Zahl, dann die Bünde
  let legacyBase = true;
  for (let i = 0; i < words.length; i++) {
    const w = words[i].toLowerCase();
    if (w === 'base-fret') {
      base = Number(words[++i]) || 1;
      legacyBase = false;
      continue;
    }
    if (w === 'frets') {
      mode = 'frets';
      legacyBase = false;
      continue;
    }
    if (w === 'fingers' || w === 'keys' || w === 'copy' || w === 'display') {
      mode = 'skip';
      continue;
    }
    if (mode === 'skip') continue;
    raw.push(w);
  }
  // ältere Form „Am 1 x 0 2 2 1 0“: eine Zahl mehr als Saiten -> die erste ist base-fret
  if (legacyBase && (raw.length === 7 || raw.length === 5) && /^\d+$/.test(raw[0])) base = Number(raw.shift()) || 1;
  if (raw.length !== 6 && raw.length !== 4) return null;
  const frets = [];
  for (const r of raw) {
    if (/^(x|n|-1)$/.test(r)) frets.push(MUTED);
    else if (/^\d+$/.test(r)) frets.push(Number(r) === 0 ? 0 : Number(r) + base - 1);
    else return null;
  }
  return { name, frets };
}
