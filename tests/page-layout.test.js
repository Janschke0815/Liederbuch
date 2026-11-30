import { describe, it, expect } from './runner.js';
import { groupLines, layoutLines, layoutPages, splitWords } from '../src/formats/page-layout.js';
import { pastedToSongs } from '../src/formats/paste-import.js';

// Proportionalschrift nachbilden: schmale und breite Buchstaben
const W = (ch) => (/[iljtf.,' ]/.test(ch) ? 3 : /[mwMW]/.test(ch) ? 9 : 6);
const xAt = (text, i, left = 20) => left + [...text.slice(0, i)].reduce((s, c) => s + W(c), 0);

/** Textzeile als Wörter mit Lage. */
function textLine(text, y, left = 20) {
  return [...text.matchAll(/\S+/g)].map((m) => ({
    text: m[0],
    x0: xAt(text, m.index, left),
    x1: xAt(text, m.index + m[0].length, left),
    y0: y,
    y1: y + 10,
  }));
}
/** Akkordzeile: jeder Akkord über dem Buchstaben an Stelle i der Textzeile. */
function chordLine(text, chords, y, left = 20) {
  return chords.map(([name, i]) => ({ text: name, x0: xAt(text, i, left), x1: xAt(text, i, left) + name.length * 6, y0: y, y1: y + 10 }));
}

describe('Bild/PDF: Text mit Positionen setzen', () => {
  const LYRIC = 'I will always love you';
  it('Akkorde landen über dem richtigen Buchstaben, auch bei Proportionalschrift', () => {
    const lines = [chordLine(LYRIC, [['C', 0], ['Am', 7], ['G', 19]], 0), textLine(LYRIC, 12)];
    const text = layoutLines(lines);
    const [chords, lyric] = text.split('\n');
    expect(lyric).toBe(LYRIC);
    expect([chords.indexOf('C'), chords.indexOf('Am'), chords.indexOf('G')]).toEqual([0, 7, 19]);
    expect(pastedToSongs(text)[0].chordpro.includes('[C]I will [Am]always love [G]you')).toBe(true);
  });

  it('Akkordzeile ganz oben behält ihre Einrückung', () => {
    const lines = [chordLine(LYRIC, [['Am', 7]], 0), textLine(LYRIC, 12)];
    expect(layoutLines(lines).split('\n')[0]).toBe('       Am');
  });

  it('Akkord links vor dem Text: Textzeile wird eingerückt', () => {
    const lines = [chordLine(LYRIC, [['D', 0]], 0, 8), textLine(LYRIC, 12, 20)];
    lines[0][0].x0 = 2;
    lines[0][0].x1 = 8;
    const [chords, lyric] = layoutLines(lines).split('\n');
    expect(chords.indexOf('D') < lyric.indexOf('I')).toBe(true);
  });

  it('großer Abstand wird Leerzeile, Akkordzeile ohne Text bleibt für sich', () => {
    const lines = [
      textLine('Strophe eins', 0),
      textLine('Zeile zwei', 12),
      [{ text: 'Am', x0: 20, x1: 32, y0: 40, y1: 50 }, { text: 'G', x0: 80, x1: 86, y0: 40, y1: 50 }],
      textLine('Refrain hier', 70),
    ];
    const out = layoutLines(lines).split('\n');
    expect([out[0], out[1], out[2], out[4], out[5]]).toEqual(['Strophe eins', 'Zeile zwei', '', '', 'Refrain hier']);
    expect(/^Am {6,}G$/.test(out[3])).toBe(true); // Abstand nach Zeichenbreite
  });

  it('Harp-Zeile zwischen Akkord- und Textzeile wird ebenso ausgerichtet', () => {
    const t = 'Oh my darling';
    const lines = [chordLine(t, [['C', 0]], 0), chordLine(t, [['4', 0], ['-4', 6]], 11), textLine(t, 22)];
    const out = layoutLines(lines).split('\n');
    expect(out.length).toBe(3);
    expect(out[1].indexOf('-4')).toBe(6);
  });

  it('Seitenzahl unten fällt weg, Seiten werden aneinandergehängt', () => {
    const page = [textLine('Erste Seite', 0), textLine('2', 300)];
    expect(layoutPages([page, [textLine('Zweite Seite', 0)]])).toBe('Erste Seite\n\nZweite Seite');
  });

  it('PDF: Textstücke in Wörter teilen und zu Zeilen bündeln', () => {
    const words = splitWords({ text: 'Am     G', x0: 0, x1: 80, y0: 0, y1: 10 });
    expect(words.map((w) => [w.text, w.x0])).toEqual([['Am', 0], ['G', 70]]);
    const lines = groupLines([
      { text: 'zwei', x0: 0, x1: 20, y0: 21, y1: 31 },
      { text: 'Welt', x0: 40, x1: 60, y0: 1, y1: 11 },
      { text: 'Hallo', x0: 0, x1: 30, y0: 0, y1: 10 },
    ]);
    expect(lines.map((l) => l.map((w) => w.text).join(' '))).toEqual(['Hallo Welt', 'zwei']);
  });
});
