import { describe, it, expect } from './runner.js';
import { chordSource, copyBlockChords, keyChords, suggestChords } from '../src/core/chord-suggest.js';
import { syllableStarts } from '../src/formats/merge-versions.js';

describe('Akkorde schneller setzen: Vorschläge', () => {
  it('leitereigene Akkorde, häufigste zuerst – Dur, Moll, mit ♭', () => {
    expect(keyChords('G')).toEqual(['G', 'C', 'D', 'Em', 'Am', 'Bm', 'D7']);
    expect(keyChords('Am')).toEqual(['Am', 'Dm', 'Em', 'F', 'C', 'G', 'E7']);
    expect(keyChords('F').slice(0, 3)).toEqual(['F', 'Bb', 'C']);
    expect(keyChords('')).toEqual([]);
  });

  it('erst die Akkorde des Liedes, dann was aus der Tonart fehlt; ohne alles gängige Griffe', () => {
    expect(suggestChords('{key: G}\n[G]la [C]li')).toEqual({ used: ['G', 'C'], suggested: ['D', 'Em', 'Am', 'Bm', 'D7'] });
    expect(suggestChords('[Am]la').suggested[0]).toBe('Dm'); // Tonart aus dem ersten Akkord
    expect(suggestChords('la li').suggested.slice(0, 3)).toEqual(['G', 'C', 'D']);
  });
});

describe('Akkorde wie Strophe 1', () => {
  const song = '{start_of_verse: Strophe 1}\nIn a [C]cavern, in a [G]canyon\n[C]Excavating for a [G7]mine[C]\n{end_of_verse}\n'
    + '{start_of_verse: Strophe 2}\nLived a miner, forty-niner\nAnd his daughter Clementine\n{end_of_verse}';

  it('Vorlage: voriger Abschnitt derselben Art mit Akkorden, nur für einen ohne', () => {
    expect(chordSource(song, 6)).toEqual({ from: 0, label: 'Strophe 1', kind: 'verse' });
    expect(chordSource(song, 1)).toBe(null); // hat schon Akkorde
  });

  it('jeder Akkord an dieselbe Silbe der Zeile (passt zur Melodie), Zeilenende bleibt Zeilenende', () => {
    const r = copyBlockChords(song, 0, 1);
    expect(r.count).toBe(5);
    expect(r.text).toContain('Lived a [C]miner, forty-[G]niner\n[C]And his daughter Clemen[G7]tine[C]');
  });

  it('vorhandene Akkorde bleiben', () => {
    const own = song.replace('Lived a miner', 'Lived a [Am]miner');
    expect(copyBlockChords(own, 0, 1).text).toContain('Lived a [Am]miner');
  });

  it('Silben: stummes -ed und -e zählen nicht', () => {
    expect(syllableStarts('lived').length).toBe(1);
    expect(syllableStarts('wanted').length).toBe(2);
    expect(syllableStarts('Clementine').length).toBe(3);
  });
});
