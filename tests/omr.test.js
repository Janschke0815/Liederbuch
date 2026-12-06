import { describe, it, expect } from './runner.js';
import { abcLyrics, alignVoices, binarize, clefShift, findStaffPaths, groupStaves, guessMeter, lenToAbc, lineDarkness, readStaff, stepToAbc, toAbc, topAt } from '../src/formats/omr.js';
import { findStaves } from '../src/formats/page-layout.js';
import { pastedToSongs } from '../src/formats/paste-import.js';

/** Gezeichnetes Notensystem: Linienabstand 10, unterste Linie y = 80, Noten als [Stufe, Art, x]. */
function drawStaff(notes, { bars = [], width = 420 } = {}) {
  const W = width;
  const H = 140;
  const data = new Uint8Array(W * H);
  const dot = (x, y) => {
    if (x >= 0 && x < W && y >= 0 && y < H) data[Math.round(y) * W + Math.round(x)] = 1;
  };
  for (let k = 0; k < 5; k++) for (let x = 10; x < W - 10; x++) dot(x, 40 + k * 10);
  // Schlüssel: hoher Strich am Anfang
  for (let y = 25; y < 100; y++) for (let x = 14; x < 20; x++) dot(x, y);
  for (const [step, kind, x] of notes) {
    const y = 80 - step * 5;
    // Kopf: Ellipse 12 × 9 (hohl: nur Rand)
    for (let dy = -5; dy <= 5; dy++) {
      for (let dx = -7; dx <= 7; dx++) {
        const r = (dx / 6.5) ** 2 + (dy / 4.6) ** 2;
        if (r <= 1 && (kind !== 'half' || r >= 0.35)) dot(x + dx, y + dy);
      }
    }
    // Hals aufwärts rechts, 35 hoch; Achtel mit Fähnchen
    for (let yy = y - 35; yy <= y; yy++) dot(x + 6, yy);
    if (kind === 'eighth') for (let k = 0; k < 10; k++) for (let t = 0; t < 3; t++) dot(x + 7 + k * 0.6, y - 35 + k + t);
  }
  for (const x of bars) for (let y = 40; y <= 80; y++) dot(x, y);
  return { width: W, height: H, data };
}

describe('Notenerkennung (einfach)', () => {
  it('Stufe -> ABC-Ton, Dauer -> ABC, Taktart schätzen', () => {
    expect([-2, -1, 0, 3, 5, 6, 9, 12].map(stepToAbc)).toEqual(['C', 'D', 'E', 'A', 'c', 'd', 'g', "c'"]);
    expect([1, 2, 3, 0.5, 1.5, 8].map(lenToAbc)).toEqual(['', '2', '3', '/2', '3/2', '8']);
    expect([guessMeter([2, 8, 8, 8, 3]), guessMeter([6, 6, 6]), guessMeter([4, 4, 4, 4])]).toEqual(['4/4', '3/4', '2/4']);
  });

  it('gezeichnetes System: Köpfe, Tonhöhe, Viertel/Achtel/Halbe, Taktstrich', () => {
    const mask = drawStaff(
      [[0, 'quarter', 80], [2, 'eighth', 120], [4, 'eighth', 150], [5, 'quarter', 210], [3, 'half', 250], [1, 'quarter', 320]],
      { bars: [190, 300] },
    );
    const dark = [];
    for (let y = 0; y < mask.height; y++) {
      let n = 0;
      for (let x = 0; x < mask.width; x++) n += mask.data[y * mask.width + x];
      dark.push(n / mask.width);
    }
    const staves = findStaves(dark, lineDarkness(mask));
    expect(staves.length).toBe(1);
    const { symbols } = readStaff(mask, { ...staves[0], left: 10 }, mask.width - 11);
    const abc = toAbc([{ symbols, key: 0, chords: [{ text: 'C', x: 75 }] }]).split('\n');
    expect(abc.slice(0, 4)).toEqual(['X:1', 'M:3/4', 'L:1/8', 'K:C']); // mittlerer Takt: 6 Achtel
    expect(abc[4]).toBe('"C"E2 GB | c2 A4 | F2');
  });

  it('Foto: Kontrast nach Umgebung, schräge Systeme finden, mehrstimmige Systeme bündeln', () => {
    const W = 600;
    const H = 360;
    // Graubild mit Helligkeitsverlauf (links dunkler), Linien etwas dunkler als die Umgebung
    const gray = new Uint8Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) gray[y * W + x] = 120 + Math.round((x / W) * 120);
    const line = (x0, x1, y0, slope) => {
      for (let x = x0; x <= x1; x++) for (let t = 0; t < 2; t++) gray[Math.round(y0 + slope * (x - x0) + t) * W + x] *= 0.5;
    };
    const staff = (top, slope) => {
      for (let k = 0; k < 5; k++) line(20, 580, top + k * 10, slope);
    };
    staff(40, 0.03); // schräg
    staff(110, 0.03); // gleiche Gruppe: Taktstrich verbindet
    staff(250, -0.02);
    for (const x of [20, 300]) for (let y = 40 + Math.round(0.03 * (x - 20)); y <= 150 + Math.round(0.03 * (x - 20)); y++) gray[y * W + x] *= 0.5;
    const mask = binarize(gray, W, H);
    expect(mask.data[40 * W + 20] === 1 && mask.data[60 * W + 400] === 0).toBe(true);
    const staves = findStaffPaths(mask);
    expect(staves.length).toBe(3);
    expect(Math.round(topAt(staves[0], 500))).toBe(Math.round(40 + 0.03 * 480 + 0.5));
    expect(groupStaves(mask, staves)).toEqual([[0, 1], [2]]);
  });

  it('dunkler Bildrand (Bildschirmfoto) verbindet keine Notenzeilen', () => {
    const W = 400;
    const H = 200;
    const data = new Uint8Array(W * H);
    for (const top of [30, 120]) for (let k = 0; k < 5; k++) for (let x = 10; x < W; x++) data[(top + k * 10) * W + x] = 1;
    for (let y = 0; y < H; y++) data[y * W + W - 1] = data[y * W] = 1; // Rahmen links und rechts
    const mask = { width: W, height: H, data };
    const staves = [30, 120].map((top) => ({ top, bottom: top + 40, s: 10, left: 10, right: W - 1 }));
    expect(groupStaves(mask, staves)).toEqual([[0], [1]]);
  });

  it('Liedtext unter den Noten: Silben den Noten zuordnen, getrennte Silben verbinden, Lücken mit *', () => {
    const n = (x) => ({ kind: 'note', x, step: 0, len: 2, acc: '' });
    const w = (text, x) => ({ text, x0: x - 5, x1: x + 5 });
    const notes = [100, 200, 300, 400, 500, 600, 700].map(n);
    const words = [w('1.I', 100), w('see', 200), w('bad', 300), w('a', 500), w('-', 550), w('ris', 600), w('-', 650), w('ing.____', 700)];
    expect(abcLyrics(notes, words, 10)).toBe('I see bad * a-ris-ing.');
    expect(abcLyrics([n(100), n(200)], [w('Refrain:', 40), w('Don’t', 100), w('go', 200)], 10)).toBe('Don’t go');
    const staff = { symbols: [n(100), n(200), { kind: 'bar', x: 250 }], key: 0, lyrics: [[w('Oh', 100), w('my', 200)], [w('in', 100), w('a', 200)]] };
    expect(toAbc([staff]).split('\n').slice(-3)).toEqual(['E2 E2 |', 'w: Oh my', 'w: in a']);
  });

  it('mehrere Stimmen: V:-Kopf, je System jede Stimme; Schlüssel bestimmt die Tonhöhe', () => {
    const n = (step, len = 2) => ({ kind: 'note', x: 0, step, len, acc: '' });
    const bar = { kind: 'bar', x: 0 };
    const staves = [
      { symbols: [n(3), n(1), bar], key: 2, voice: 0, clef: 'treble' },
      { symbols: [n(4), n(2), bar], key: 2, voice: 3, clef: 'bass' },
      { symbols: [n(3), bar], key: 2, voice: 0, clef: 'treble' },
      { symbols: [n(4), bar], key: 2, voice: 3, clef: 'bass' },
    ];
    expect(toAbc(staves).split('\n').slice(4)).toEqual([
      '%%score [1 2]', 'V:1 clef=treble', 'V:2 clef=bass',
      '[V:1] A2 F2 |', '[V:2] D,2 B,,2 |', '[V:1] A2 |', '[V:2] D,2 |',
    ]);
    // eine Stimme im Bass- bzw. Altschlüssel: Schlüssel steht bei K:
    expect(toAbc([{ symbols: [n(4), bar], key: 0, voice: 3, clef: 'bass' }]).split('\n').slice(3)).toEqual(['K:C clef=bass', 'D,2 |']);
    expect(toAbc([{ symbols: [n(4), bar], key: 0, clef: 'alto' }]).split('\n')[4]).toBe('C2 |');
    expect([clefShift('treble'), clefShift('alto'), clefShift('bass')]).toEqual([0, -6, -12]);
  });

  it('mehrstimmig: gemeinsame Taktstriche, zu kurze Takte mit unsichtbarer Pause aufgefüllt', () => {
    const n = (x, step, len = 2) => ({ kind: 'note', x, step, len, acc: '' });
    const bar = (x) => ({ kind: 'bar', x });
    // Stimme 2 hat den Taktstrich bei 100 nicht erkannt und im 1. Takt eine Note zu wenig
    const staves = [
      { symbols: [n(10, 3), n(50, 1), bar(100), n(120, 2), n(160, 2)], key: 0, voice: 0, group: 0, s: 10 },
      { symbols: [n(10, 3), n(122, 2), n(158, 2)], key: 0, voice: 1, group: 0, s: 10 },
    ];
    const aligned = alignVoices(staves);
    expect(aligned[1].symbols.map((x) => x.kind)).toEqual(['note', 'bar', 'note', 'note']);
    expect(aligned[0].pads).toEqual([4, 4]);
    expect(toAbc(staves).split('\n').slice(-2)).toEqual(['[V:1] A2 F2 | G2 G2', '[V:2] A2 x2 | G2 G2']);
  });

  it('Notenabschnitt im eingefügten Text bleibt unverändert, der Rest wird umgewandelt', () => {
    const text = 'Lied\nJemand\n\nAm      G\nOh my darling\n\n{start_of_abc: label="Melodie"}\nX:1\nK:C\nCDEF GABc |]\n{end_of_abc}';
    const song = pastedToSongs(text)[0];
    expect(song.title).toBe('Lied');
    expect(song.chordpro.includes('[Am]Oh my da[G]rling')).toBe(true);
    expect(song.chordpro.includes('{start_of_abc: label="Melodie"}\nX:1\nK:C\nCDEF GABc |]\n{end_of_abc}')).toBe(true);
  });
});
