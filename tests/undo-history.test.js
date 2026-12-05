import { describe, it, expect } from './runner.js';
import { UndoHistory, changedRange } from '../src/core/undo-history.js';

describe('Rückgängig: Verlauf', () => {
  it('zurück und wieder vor', () => {
    const h = new UndoHistory('a');
    h.record('ab');
    h.record('abc');
    expect(h.undo()).toBe('ab');
    expect(h.undo()).toBe('a');
    expect(h.undo()).toBe(null);
    expect(h.redo()).toBe('ab');
    expect(h.canRedo).toBe(true);
  });

  it('neue Änderung nach Rückgängig verwirft das Wiederholen', () => {
    const h = new UndoHistory('a');
    h.record('ab');
    h.undo();
    h.record('ax');
    expect(h.canRedo).toBe(false);
    expect(h.undo()).toBe('a');
  });

  it('Tippen am Stück wird ein Schritt, nach einer Pause ein neuer', () => {
    const h = new UndoHistory('');
    h.record('H', { group: 'type', now: 1000 });
    h.record('Ha', { group: 'type', now: 1200 });
    h.record('Hal', { group: 'type', now: 1400 });
    h.record('Hallo', { group: 'type', now: 5000 });
    expect(h.undo()).toBe('Hal');
    expect(h.undo()).toBe('');
  });

  it('Änderungen per Knopf sind je ein eigener Schritt, gleicher Text zählt nicht', () => {
    const h = new UndoHistory('x');
    h.record('[G]x', { now: 1000 });
    h.record('[G]x', { now: 1001 });
    h.record('[G]x[C]', { now: 1002 });
    expect(h.undo()).toBe('[G]x');
    expect(h.undo()).toBe('x');
  });

  it('andere Gruppe beginnt einen neuen Schritt', () => {
    const h = new UndoHistory('');
    h.record('ab', { group: 'type', now: 0 });
    h.record('a', { group: 'delete', now: 100 });
    expect(h.undo()).toBe('ab');
  });
});

describe('Rückgängig: geänderte Stelle', () => {
  it('eingefügt, gelöscht, ersetzt', () => {
    expect(changedRange('Hallo Welt', 'Hallo [G]Welt')).toEqual({ start: 6, end: 9 });
    expect(changedRange('Hallo [G]Welt', 'Hallo Welt')).toEqual({ start: 6, end: 6 });
    expect(changedRange('aXa', 'aYYa')).toEqual({ start: 1, end: 3 });
  });
});
