// Liederliste: Sortierung und Erkennen doppelter Lieder.

import { collator, foldText } from './text.js';

export const SORT_MODES = {
  title: 'Titel',
  artist: 'Interpret',
  updated: 'Zuletzt geändert',
  played: 'Zuletzt gespielt',
  often: 'Oft gespielt',
  number: 'Nummer',
  year: 'Jahr',
  book: 'Liederbuch', // nur in der Gesamtansicht „Alle Liederbücher“
};

const titleOf = (s) => (s.sortTitle || s.title || '').trim();
const byTitle = (a, b) => (!titleOf(a) - !titleOf(b)) || collator.compare(titleOf(a), titleOf(b));

/**
 * Lieder sortieren (neues Array).
 * @param songs  Liste aus repo.list()
 * @param mode   title | artist | updated | played | number | often | book (Gesamtansicht: nach Liederbuch,
 *               darin nach Titel – bookIndex aus storage/all-books.js)
 * @param played Lied-ID -> Zeitpunkt (ISO oder ms) des letzten Spielens
 * @param reverse umgekehrt (Z–A bzw. älteste zuerst); Lieder ohne Titel/Interpret bzw. nie gespielte
 *                bleiben am Ende
 * @param counts Lied-ID -> wie oft gespielt (für „Oft gespielt“)
 */
export function sortSongs(songs, mode = 'title', played = {}, reverse = false, counts = {}) {
  const sorted = sortForward(songs, mode, played, counts);
  if (!reverse) return sorted;
  const missing = (s) => (mode === 'artist' ? !s.artist : mode === 'played' ? !played[s.id] : mode === 'title' ? !titleOf(s)
    : mode === 'number' ? !s.number : mode === 'year' ? Number.isNaN(yearNumber(s.year)) : mode === 'often' ? !playCount(s.id, counts, played) : false);
  return [...sorted.filter((s) => !missing(s)).reverse(), ...sorted.filter(missing)];
}

/**
 * Sortierrichtung als Schlüssel für die Sprachdateien (list.dir.…): az/za (Titel, Interpret),
 * newest/oldest (Datum, Jahr), up/down (Nummer), often/rare (Oft gespielt).
 * @param {string} mode  Schlüssel aus SORT_MODES
 * @param {boolean} [reverse]
 * @returns {string}
 */
export function sortDirectionKey(mode, reverse = false) {
  if (mode === 'updated' || mode === 'played') return reverse ? 'oldest' : 'newest';
  if (mode === 'number') return reverse ? 'down' : 'up';
  if (mode === 'year') return reverse ? 'newest' : 'oldest';
  if (mode === 'often') return reverse ? 'rare' : 'often';
  return reverse ? 'za' : 'az';
}

const DIRECTION_DE = { az: 'A–Z', za: 'Z–A', newest: 'neueste zuerst', oldest: 'älteste zuerst', up: '1–9', down: '9–1', often: 'oft zuerst', rare: 'selten zuerst' };

/**
 * Beschriftung der Sortierrichtung auf Deutsch: „A–Z“/„Z–A“ (Titel, Interpret) bzw. „neueste zuerst“/„älteste zuerst“.
 * Die Oberfläche nimmt sortDirectionKey und die Sprachdateien.
 * @returns {string}
 */
export function sortDirectionLabel(mode, reverse = false) {
  return DIRECTION_DE[sortDirectionKey(mode, reverse)];
}

/**
 * Jahreszahl aus der Angabe {year:} lesen – erste drei- oder vierstellige Zahl („um 1880“ -> 1880,
 * „1965/1990“ -> 1965).
 * @param {string} [text]
 * @returns {number} NaN, wenn keine Jahreszahl darin steht
 */
export function yearNumber(text) {
  const m = /(?:^|\D)(\d{3,4})(?!\d)/.exec(String(text || ''));
  return m ? Number(m[1]) : NaN;
}

/**
 * Zwischenüberschrift für die Sortierung nach Jahr: das Jahrzehnt („1970er“), ohne Jahr „–“.
 * @param {string} [text]
 * @returns {string}
 */
export function decadeOf(text) {
  const y = yearNumber(text);
  return Number.isNaN(y) ? '–' : `${Math.floor(y / 10) * 10}er`;
}

/**
 * Wie oft ein Lied im Spielmodus gespielt wurde. Lieder, die vor der Zählung schon gespielt wurden
 * (nur „zuletzt gespielt“ bekannt), zählen einmal.
 * @param {string} id
 * @param {Record<string, number>} counts
 * @param {Record<string, string>} [played]
 */
export function playCount(id, counts = {}, played = {}) {
  return Number(counts[id]) || (played[id] ? 1 : 0);
}

/** Wieder gespielt erst nach dieser Pause – Hin- und Herblättern im Spielmodus zählt nicht mehrfach. */
export const PLAY_GAP = 60 * 60 * 1000;

/**
 * Zählt das Öffnen im Spielmodus als neues Spielen?
 * @param {string} [last]  zuletzt gespielt (ISO)
 * @param {number} [now]
 */
export function countsAsPlay(last, now = Date.now()) {
  return !last || now - Date.parse(last) >= PLAY_GAP || Number.isNaN(Date.parse(last));
}

function sortForward(songs, mode, played, counts = {}) {
  const list = [...songs];
  switch (mode) {
    case 'artist':
      return list.sort((a, b) => (!a.artist - !b.artist) || collator.compare(a.artist || '', b.artist || '') || byTitle(a, b));
    case 'updated':
      return list.sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')) || byTitle(a, b));
    case 'number': {
      // Liednummern wie im Liederbuch: 2 vor 10, „12a“ nach 12; ohne Nummer ans Ende
      const n = (s) => (s.number ? parseFloat(s.number) : NaN);
      return list.sort((a, b) => (Number.isNaN(n(a)) - Number.isNaN(n(b))) || (n(a) - n(b)) || collator.compare(a.number || '', b.number || '') || byTitle(a, b));
    }
    case 'year': {
      // Erscheinungsjahr, älteste zuerst; ohne Jahr ans Ende
      const y = (s) => yearNumber(s.year);
      return list.sort((a, b) => (Number.isNaN(y(a)) - Number.isNaN(y(b))) || (y(a) - y(b)) || byTitle(a, b));
    }
    case 'played': {
      const t = (s) => (played[s.id] ? new Date(played[s.id]).getTime() : 0);
      return list.sort((a, b) => t(b) - t(a) || byTitle(a, b));
    }
    case 'book':
      return list.sort((a, b) => (a.bookIndex ?? 0) - (b.bookIndex ?? 0) || byTitle(a, b));
    case 'often': {
      const n = (s) => playCount(s.id, counts, played);
      return list.sort((a, b) => n(b) - n(a) || byTitle(a, b));
    }
    default:
      return list.sort(byTitle);
  }
}

/**
 * Tags für die rechte Seite eines Listeneintrags: der gewählte Filter-Tag zuerst, dann die übrigen
 * in ihrer Reihenfolge; höchstens `max` sichtbar, der Rest wird gezählt („+2“).
 * @param {string[]} tags
 * @param {{max?: number, active?: string}} [opts]
 * @returns {{shown: string[], more: number}}
 */
export function listTags(tags = [], { max = 3, active = '' } = {}) {
  const ordered = active && tags.includes(active) ? [active, ...tags.filter((t) => t !== active)] : [...tags];
  const shown = ordered.slice(0, max);
  return { shown, more: ordered.length - shown.length };
}

/** Anfangsbuchstabe für Zwischenüberschriften der Liste ("#" für Ziffern, Zeichen, leer). */
export function letterOf(text) {
  const first = String(text || '').trim().charAt(0).toLocaleUpperCase('de');
  return /[A-ZÄÖÜ]/.test(first) ? first.normalize('NFD').charAt(0) : '#';
}

/** Titel/Interpret vergleichbar machen: klein, ohne Akzente, Satzzeichen und Klammerzusätze. */
export function songKey(text) {
  return foldText(text)
    .replace(/\s*[([].*?[)\]]\s*/g, ' ') // „(Live)“, „[Acoustic]“
    .replace(/^(the|der|die|das)\s+/, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * Vorhandene Lieder mit gleichem Titel (und, falls beide einen haben, gleichem Interpreten).
 * @returns {object[]} Treffer aus songs
 */
export function findDuplicates(songs, { title, artist }) {
  const t = songKey(title);
  if (!t) return [];
  const a = songKey(artist);
  return songs.filter((s) => songKey(s.title) === t && (!a || !s.artist || songKey(s.artist) === a));
}
