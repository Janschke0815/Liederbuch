// Rückgängig/Wiederholen für den Liedtext: eine Folge von Ständen, ein Zeiger darauf. Getipptes wird
// zu einem Schritt zusammengefasst (wie im Textprogramm), Änderungen per Knopf (Akkord-Modus, Liedinfo,
// Bausteine) sind je ein eigener Schritt. Reine Logik, kein DOM.

const MAX_STEPS = 200;
const MERGE_MS = 1500;

/** Verlauf der Stände eines Textes. */
export class UndoHistory {
  /** @param {string} text  Ausgangsstand (z. B. beim Öffnen des Liedes) */
  constructor(text = '') {
    this.states = [String(text)];
    this.index = 0;
    this.lastGroup = null;
    this.lastTime = 0;
  }

  /** Aktueller Stand. */
  get current() {
    return this.states[this.index];
  }

  /** Gibt es einen Schritt zurück? */
  get canUndo() {
    return this.index > 0;
  }

  /** Gibt es einen rückgängig gemachten Schritt, der wiederhergestellt werden kann? */
  get canRedo() {
    return this.index < this.states.length - 1;
  }

  /**
   * Neuen Stand festhalten. Gleicher Text wird ignoriert. Mit group (z. B. 'type' oder 'meta:title')
   * werden schnell aufeinander folgende Änderungen derselben Gruppe zu einem Schritt.
   * @param {string} text
   * @param {{ group?: string|null, now?: number }} [opts]
   * @returns {boolean} ob sich der Verlauf geändert hat
   */
  record(text, { group = null, now = Date.now() } = {}) {
    text = String(text);
    if (text === this.current) return false;
    const merge = group && group === this.lastGroup && now - this.lastTime < MERGE_MS && this.index > 0 && !this.canRedo;
    if (merge) this.states[this.index] = text;
    else {
      this.states.splice(this.index + 1);
      this.states.push(text);
      if (this.states.length > MAX_STEPS) this.states.shift();
      this.index = this.states.length - 1;
    }
    this.lastGroup = group;
    this.lastTime = now;
    return true;
  }

  /** Einen Schritt zurück; liefert den Stand davor (oder null). */
  undo() {
    if (!this.canUndo) return null;
    this.index--;
    this.lastGroup = null;
    return this.current;
  }

  /** Einen rückgängig gemachten Schritt wiederherstellen; liefert den Stand (oder null). */
  redo() {
    if (!this.canRedo) return null;
    this.index++;
    this.lastGroup = null;
    return this.current;
  }
}

/**
 * Wo unterscheiden sich zwei Texte? Für den Cursor nach Rückgängig: Anfang und Ende der Änderung im
 * neuen Text.
 * @param {string} before
 * @param {string} after
 * @returns {{ start: number, end: number }}
 */
export function changedRange(before, after) {
  let start = 0;
  const max = Math.min(before.length, after.length);
  while (start < max && before[start] === after[start]) start++;
  let tail = 0;
  while (tail < max - start && before[before.length - 1 - tail] === after[after.length - 1 - tail]) tail++;
  return { start, end: after.length - tail };
}
