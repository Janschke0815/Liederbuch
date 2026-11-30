import { describe, it, expect } from './runner.js';
import { bandChords, chordBand, findStaves, fixSpaceGlyphs, groupLines, isNoiseLine, joinSyllables, layoutLines, layoutPages, layoutSheet, repairChordLine, repairTextLine, splitTitleLine, splitWords } from '../src/formats/page-layout.js';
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

  it('zwei Spalten: erst links von oben nach unten, dann rechts; Titel über beide bleibt oben', () => {
    const L1 = 'Oh my darling, oh my darling';
    const L2 = 'Lost and gone forever';
    const R1 = 'In a cavern, in a canyon';
    const R2 = 'Dwelt a miner forty-niner';
    // Titel über die ganze Breite, darunter zwei Spalten auf gleicher Höhe
    const title = textLine('Clementine – ein sehr altes amerikanisches Volkslied aus dem Westen', 0);
    const rows = [
      [chordLine(L1, [['C', 3]], 30), chordLine(R1, [['G', 5]], 30, 330)],
      [textLine(L1, 42), textLine(R1, 42, 330)],
      [chordLine(L2, [['F', 0]], 54), chordLine(R2, [['D', 6]], 54, 330)],
      [textLine(L2, 66), textLine(R2, 66, 330)],
    ].map(([a, b]) => [...a, ...b]);
    const out = layoutLines([title, ...rows]).split('\n');
    expect(out[0].startsWith('Clementine')).toBe(true);
    expect(out.slice(2)).toEqual([
      '   C', L1, 'F', L2, '',
      '     G', R1, '      D', R2,
    ]);
  });

  it('zwei Spalten: Titel und Unterzeile über den Spalten bleiben zusammen', () => {
    const rows = [];
    for (let k = 0; k < 3; k++) rows.push([...textLine(`Links Zeile ${k + 1}`, 40 + k * 12), ...textLine(`Rechts Zeile ${k + 1}`, 40 + k * 12, 330)]);
    const out = layoutLines([textLine('Clementine', 0), textLine('Traditional, wie man es am Lagerfeuer in vielen Gruppen singt', 12), ...rows]);
    expect(out.split('\n').slice(0, 3)).toEqual(['Clementine', 'Traditional, wie man es am Lagerfeuer in vielen Gruppen singt', '']);
    expect(out.endsWith('Links Zeile 3\n\nRechts Zeile 1\nRechts Zeile 2\nRechts Zeile 3')).toBe(true);
  });

  it('Lesefehler in Akkordzeilen werden gerichtet, Text und Taktstriche bleiben', () => {
    const fix = (...t) => repairChordLine(t.map((text) => ({ text, x0: 0, x1: 1, y0: 0, y1: 1 }))).map((w) => w.text).join(' ');
    expect([fix('[0', 'G'), fix('am', 'G'), fix('C', '6'), fix('C', '|', 'G'), fix('C', '(2x)'), fix('A', 'day')]).toEqual([
      'C G', 'Am G', 'C G', 'C | G', 'C (2x)', 'A day',
    ]);
  });

  it('Lesefehler: „Cc“, zusammengelesene Akkorde, „Arn“; „|“ statt „I“ im Text', () => {
    const fix = (...t) => repairChordLine(t.map((text, i) => ({ text, x0: i * 100, x1: i * 100 + 30, y0: 0, y1: 1 })));
    expect(fix('Cc', 'G', 'Am').map((w) => w.text)).toEqual(['C', 'G', 'Am']);
    expect(fix('Cc').map((w) => w.text)).toEqual(['C']);
    const split = fix('FCF', 'Am');
    expect(split.map((w) => [w.text, w.x0])).toEqual([['F', 0], ['C', 10], ['F', 20], ['Am', 100]]);
    expect(fix('Arn', 'G').map((w) => w.text)).toEqual(['Am', 'G']);
    const t = (...x) => repairTextLine(x.map((text) => ({ text, x0: 0, x1: 1, y0: 0, y1: 1 }))).map((w) => w.text).join(' ');
    expect([t('And', '|', 'know'), t('|’m', 'yours', 'now'), t('A', '|', 'G')]).toEqual(['And I know', 'I’m yours now', 'A | G']);
  });

  it('Zeichenmüll aus Notenlinien fällt weg, Tabs und Akkorde bleiben', () => {
    const w = (...t) => t.map((text) => ({ text, x0: 0, x1: 1, y0: 0, y1: 1 }));
    expect([w('£3', ':', '=', '==='), w('©', '—'), w('a', 'e'), w('e|---3---|'), w('Al', '-', 'most')].map(isNoiseLine)).toEqual([
      true, true, false, false, false,
    ]);
  });

  it('PDF: Leerzeichen als „!“ oder „%“ (Schrift ohne Unicode-Zuordnung) werden gerichtet', () => {
    const items = [
      { text: 'Well!I!don’t!wanna!hang!around', font: 'a' },
      { text: '!!!!!!!!Bm!', font: 'a' },
      { text: 'Verse%1%-%', font: 'b' },
      { text: 'Hey! Ho! Let’s go!', font: 'c' },
    ];
    expect(fixSpaceGlyphs(items).map((i) => i.text)).toEqual(['Well I don’t wanna hang around', '        Bm ', 'Verse 1 - ', 'Hey! Ho! Let’s go!']);
  });

  it('Kopfzeile „Titel – Interpret“ wird zu zwei Zeilen (Titel zuerst)', () => {
    expect(splitTitleLine('\nLet it be – Beatles\n\nC G')).toBe('\nLet it be\nBeatles\n\nC G');
    expect(splitTitleLine('A-Team - Ed Sheeran\nx')).toBe('A-Team\nEd Sheeran\nx');
    expect(splitTitleLine('Holland Road – Mumford – TAB')).toBe('Holland Road\nMumford, TAB');
    expect(splitTitleLine('Am - G\nText')).toBe('Am - G\nText');
    const song = pastedToSongs(splitTitleLine('Babel – Mumford and Sons\n\n(Capo 2)\nAm\nCos I know'))[0];
    expect([song.title, song.artist]).toEqual(['Babel', 'Mumford and Sons']);
  });

  it('Notenblatt: Systeme finden, Akkordstreifen auswerten', () => {
    const dark = new Array(400).fill(0.02);
    for (const top of [100, 250]) for (let k = 0; k < 5; k++) dark[top + k * 15] = dark[top + k * 15 + 1] = 0.6;
    dark[380] = dark[381] = 0.5; // einzelne Linie: kein System
    const staves = findStaves(dark);
    expect(staves.map((s) => [s.top, s.bottom, s.s])).toEqual([[100.5, 160.5, 15], [250.5, 310.5, 15]]);
    expect(chordBand(staves[0])).toEqual({ y0: 53, y1: 95 });
    const staff = { ...staves[0], left: 20 };
    const w = (text, x0, conf = 90) => ({ text, x0, x1: x0 + 20, y0: 60, y1: 80, conf });
    const chords = bandChords([w('A', 25), w('G', 300), w('a', 400), w('Em', 500, 40), w('D,', 600), w('G', 302, 95), w('EM', 700)], staff);
    expect(chords.map((c) => c.text)).toEqual(['G', 'D', 'Em']);
  });

  it('Notenblatt: Silben werden Wörter, Buchstabenlage bleibt', () => {
    const words = [['1.', 0, 10], ['Al', 20, 40], ['-', 50, 55], ['most', 70, 110], ['Vir-', 130, 170], ['gin', 180, 210], ['-ia,__', 220, 280]];
    const joined = joinSyllables(words.map(([text, x0, x1]) => ({ text, x0, x1, y0: 0, y1: 10 })));
    expect(joined.map((j) => j.text)).toEqual(['1.', 'Almost', 'Virginia,']);
    expect(joined[1].edges.slice(0, 3)).toEqual([20, 30, 70]);
  });

  it('Notenblatt: zwei Strophen unter den Systemen werden nacheinander gesetzt, mit Akkorden', () => {
    const staff = (top) => ({ top, bottom: top + 60, s: 15, left: 0 });
    const chord = (text, x0, top) => ({ text, x0, x1: x0 + 12, y0: top - 40, y1: top - 25 });
    const systems = [
      { staff: staff(100), chords: [chord('G', 100, 100), chord('C', 300, 100)] },
      { staff: staff(300), chords: [chord('D', 100, 300)] },
    ];
    const lines = [
      textLine('Titel', 0, 100),
      textLine('1. Ein - mal hin und wie- der', 190, 40),
      textLine('2. Zwei - mal ganz von vorn', 205, 40),
      textLine('noch ein Stück', 390, 100),
      textLine('und wie- der weg', 405, 100),
    ];
    const out = layoutSheet(lines, systems).split('\n');
    expect(out.filter((l) => /\p{L}{3}/u.test(l) && !/^\s*[A-H]\s/.test(l))).toEqual(['Titel', 'Einmal hin und wieder', 'noch ein Stück', 'Zweimal ganz von vorn', 'und wieder weg']);
    expect(out[out.indexOf('Zweimal ganz von vorn') - 1].trim().split(/\s+/)).toEqual(['G', 'C']);
  });

  it('einspaltig mit weit auseinander stehenden Akkorden: keine Spalten', () => {
    const t = 'Oh my darling, oh my darling, oh my darling Clementine';
    const lines = [];
    for (let k = 0; k < 4; k++) {
      lines.push(chordLine(t, [['C', 0], ['G', 50]], k * 24), textLine(t, k * 24 + 12));
    }
    const out = layoutLines(lines).split('\n');
    expect(out.length).toBe(8);
    expect(out[1]).toBe(t);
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
