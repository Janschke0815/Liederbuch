import { describe, it, expect } from './runner.js';
import { copyNote, describeNote, noteChord, setNoteChord, editNote, lenText, lenValue, noteStep, parseNote, stepNote, unitLength } from '../src/core/abc-edit.js';

describe('Noten im ABC-Text ändern', () => {
  it('Note zerlegen: Akkord und Verzierung davor, Bindebogen danach bleiben', () => {
    expect(parseNote('"Am"!fermata!^c\'3/2-')).toEqual({ before: '"Am"!fermata!', acc: '^', letter: 'c', octave: "'", len: '3/2', after: '-' });
    expect(parseNote('"G"z2').letter).toBe('z');
    expect(parseNote('|')).toBe(null);
  });

  it('Stufen und Längen umrechnen', () => {
    expect([noteStep('C'), noteStep('c'), noteStep('B', ','), noteStep('d', "'")]).toEqual([0, 7, -1, 15]);
    expect([stepNote(7), stepNote(-1), stepNote(15)]).toEqual([{ letter: 'c', octave: '' }, { letter: 'B', octave: ',' }, { letter: 'd', octave: "'" }]);
    expect(['', '3', '/2', '3/2', '//', '/'].map(lenValue)).toEqual([1, 3, 0.5, 1.5, 0.25, 0.5]);
    expect([1, 2, 0.5, 1.5, 0.25, 6].map(lenText)).toEqual(['', '2', '/2', '3/2', '/4', '6']);
    expect([unitLength('X:1\nL:1/4\nK:G'), unitLength('X:1\nK:G')]).toEqual([0.25, 0.125]);
  });

  it('höher, tiefer, über die Oktave', () => {
    expect([editNote('B', 'up'), editNote('c', 'down'), editNote("b'", 'up'), editNote('C,', 'down')]).toEqual(['c', 'B', "c''", 'B,,']);
    expect(editNote('"D"F2', 'up')).toBe('"D"G2');
  });

  it('Länge, Punkt, Vorzeichen, Pause', () => {
    const L = 1 / 8;
    expect([editNote('A', 'len:0.5', L), editNote('A2', 'len:0.0625', L), editNote('A2', 'dot', L), editNote('A3', 'dot', L)]).toEqual(['A4', 'A/2', 'A3', 'A2']);
    expect([editNote('F', 'sharp'), editNote('^F', 'sharp'), editNote('^F', 'flat'), editNote('B', 'natural')]).toEqual(['^F', 'F', '_F', '=B']);
    expect([editNote('^c2', 'rest'), editNote('z2', 'rest')]).toEqual(['z2', 'B2']);
    expect(editNote('z2', 'up')).toBe('z2');
  });

  it('Beschreibung und Kopie', () => {
    expect([describeNote('^F2', 1 / 8), describeNote('B3', 1 / 8), describeNote('z', 1 / 4)]).toEqual(['Fis – Viertelnote', 'H – punktierte Viertelnote', 'Viertelpause']);
    expect(copyNote('"G"!trill!^c2-')).toBe('^c2');
  });

  it('Akkord über einer Note lesen, setzen, ändern, entfernen; Anmerkungen bleiben', () => {
    expect([noteChord('"Am"!trill!c2'), noteChord('"^Text"c2'), noteChord('c2')]).toEqual(['Am', null, null]);
    expect(setNoteChord('"Am"!trill!c2', 'G')).toBe('"G"!trill!c2');
    expect(setNoteChord('"^Text"c2', 'D')).toBe('"D""^Text"c2');
    expect(setNoteChord('"Am"c2', null)).toBe('c2');
    expect(setNoteChord(' G4', 'C')).toBe(' "C"G4');
  });
});
