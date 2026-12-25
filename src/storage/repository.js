// Lieder verwalten: anlegen, ändern, löschen, suchen, Export/Import.
// Kennt nur die Store-Schnittstelle (siehe stores.js), nicht IndexedDB selbst.
//
// Datensatz:
// {
//   id, chordpro,
//   title, artist, sortTitle,          – aus dem ChordPro-Text abgeleitet (für Liste/Suche)
//   transpose, accidentals,            – gespeicherte Ansicht pro Lied
//   createdAt, updatedAt, deletedAt    – ISO-Zeitstempel; deletedAt = gelöscht (für späteren Sync)
// }

import { t } from '../i18n/index.js';
import { DeepMatcher, fuzzyScore, fuzzyWords, withPairs } from '../core/fuzzy.js';
import { parseChordPro } from '../core/chordpro.js';
import { collator, foldText } from '../core/text.js';
import { playedKey, sameKey, splitKeyQuery, writtenKey } from '../core/song-key.js';

export const EXPORT_FORMAT = 'liederbuch';
export const EXPORT_VERSION = 2; // 2: zusätzlich Papierkorb (trash); Setlisten stehen in der Sicherungsdatei der App


/** Für die Suche vereinfachen (siehe core/text.js) – alter Name, bleibt für bestehende Aufrufer. */
export const normalize = foldText;

const fuzzyOf = (tv) => (tv.words ??= fuzzyWords(`${tv.head} ${tv.first}`));

/**
 * Titel, Interpret, Sortiertitel, Tags, Liednummer, Jahr und Tonart aus dem ChordPro-Text ableiten (für Liste und Suche).
 * @param {string} chordpro
 * @returns {{title: string, artist: string, sortTitle: string, tags: string[], number: string, year: string, key: string}}
 *   key: {key:} oder ersatzweise der erste Akkord (ohne Transposition)
 */
export function deriveSummary(chordpro) {
  const song = parseChordPro(chordpro || '');
  const { meta } = song;
  const title = (meta.title || '').trim();
  return {
    title,
    artist: (meta.artist || []).join(', '),
    sortTitle: (meta.sorttitle || title).trim(),
    tags: [...new Set((meta.tag || []).map((tv) => tv.trim()).filter(Boolean))],
    number: String(meta.number || '').trim(), // {meta: number 34}
    year: String(meta.year || '').trim(), // {year: 1972}
    key: writtenKey(song),
  };
}

function defaultId() {
  if (globalThis.crypto?.randomUUID) return crypto.randomUUID();
  return 'id-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}

/**
 * Anfangsbuchstaben der Wörter („Country Roads, Take Me Home“ -> „crtmh“) – für die Suche nach Kürzeln.
 * @param {string} text  bereits vereinfacht (normalize)
 */
export function initials(text) {
  return String(text).split(/[^a-z0-9]+/).filter(Boolean).map((w) => w[0]).join('');
}

/** Erste Zeile Liedtext (ohne Akkorde, Direktiven, Kommentare). */
function firstLine(chordpro) {
  for (const line of String(chordpro || '').split('\n')) {
    if (/^\s*(\{|#)/.test(line)) continue;
    const tv = line.replace(/\[[^\]]*\]/g, '').trim();
    if (tv) return tv;
  }
  return '';
}

/** Nur Zeichen aus dem Liedtext, ohne Akkorde und Direktiven – für die Volltextsuche. */
function lyricsText(chordpro) {
  return chordpro.replace(/^\s*\{.*\}\s*$/gm, ' ').replace(/\[[^\]]*\]/g, '');
}

/** Felder, die gespeichert und synchronisiert werden (der Rest wird abgeleitet). */
// note: private Notiz zum Lied (nicht im Druck)
export const SYNC_FIELDS = ['id', 'chordpro', 'transpose', 'accidentals', 'note', 'createdAt', 'updatedAt', 'deletedAt'];

/** Nur die Felder, die abgeglichen und gesichert werden (SYNC_FIELDS). */
export function slimRecord(r) {
  const out = {};
  for (const k of SYNC_FIELDS) out[k] = r[k] ?? (k === 'deletedAt' ? null : r[k]);
  // Zeilenenden vereinheitlichen: Dateien auf dem Server haben CR LF, die App LF –
  // sonst gälte ein Lied nach jedem Abgleich als geändert
  if (typeof out.chordpro === 'string') out.chordpro = out.chordpro.replace(/\r\n?/g, '\n');
  return out;
}

/** Vollständiger Datensatz aus einem schlanken (z. B. aus der Cloud). */
export function fullRecord(r) {
  return {
    ...slimRecord(r),
    ...deriveSummary(r.chordpro),
    transpose: Number.isInteger(r.transpose) ? r.transpose : 0,
    accidentals: ['auto', 'sharp', 'flat'].includes(r.accidentals) ? r.accidentals : 'auto',
    note: typeof r.note === 'string' ? r.note : '',
  };
}

/**
 * Welche Fassung gewinnt? Die mit dem späteren updatedAt; bei Gleichstand entscheidet der
 * Inhalt, damit alle Geräte zum selben Ergebnis kommen.
 */
export function isNewer(a, b, slim = slimRecord) {
  if (!a) return false;
  if (!b) return true;
  if (a.updatedAt !== b.updatedAt) return a.updatedAt > b.updatedAt;
  return JSON.stringify(slim(a)) > JSON.stringify(slim(b));
}

/** Felder, die in der Liederliste zu sehen sind oder ihre Reihenfolge bestimmen (Titel, Tags, Tonart …). */
const LIST_FIELDS = ['title', 'artist', 'sortTitle', 'number', 'year', 'key', 'transpose', 'deletedAt'];

/** Ändert sich durch die Änderung etwas, das die Liederliste zeigt? */
const listFieldsChanged = (a, b) =>
  LIST_FIELDS.some((k) => (a?.[k] ?? null) !== (b?.[k] ?? null)) || (a?.tags || []).join('\n') !== (b?.tags || []).join('\n');

const STORE_WRITES = new Set(['put', 'putMany', 'delete', 'clear']);

/**
 * Ereignisse: "change" bei eigenen Änderungen (detail bei update: {id, listChanged} – listChanged false,
 * wenn sich nur Liedtext, Notiz o. Ä. geändert hat, nicht was die Liste zeigt), "remote-change" (detail: ids)
 * wenn Änderungen von anderen Geräten übernommen wurden.
 *
 * Die Lieder bleiben nach dem ersten Lesen im Speicher (bei großen Liederbüchern sonst bei jedem Neuzeichnen
 * der Liste alle aus IndexedDB); jeder Schreibvorgang verwirft den Zwischenspeicher, invalidate() ebenso.
 */
export class SongRepository extends EventTarget {
  #cache = null; // Lieder ohne Grabsteine, wie #live sie liefert
  #gen = 0; // zählt Schreibvorgänge – ein Lesen, das einen überlappt, wird nicht gemerkt
  #search = new WeakMap(); // Datensatz -> vorbereiteter Suchtext

  constructor(store, { now = () => new Date().toISOString(), newId = defaultId } = {}) {
    super();
    this.now = now;
    this.newId = newId;
    // Schreiben über den Store (auch aus Methoden dieser Klasse) verwirft den Zwischenspeicher
    this.store = new Proxy(store, {
      get: (target, prop) => {
        const v = target[prop];
        if (typeof v !== 'function') return v;
        if (!STORE_WRITES.has(prop)) return v.bind(target);
        return (...args) => {
          this.invalidate();
          return Promise.resolve(v.apply(target, args)).finally(() => this.invalidate());
        };
      },
    });
  }

  /** Zwischenspeicher verwerfen – z. B. wenn ein anderer Tab dieselbe Datenbank geändert haben kann. */
  invalidate() {
    this.#gen++;
    this.#cache = null;
  }

  async #live() {
    if (this.#cache) return this.#cache;
    const gen = this.#gen;
    // ältere Datensätze haben noch keine Tags, Liednummer, Jahr bzw. Tonart -> aus dem Text ableiten
    const songs = (await this.store.getAll())
      .filter((s) => !s.deletedAt)
      .map((s) => (Array.isArray(s.tags) && typeof s.number === 'string' && typeof s.year === 'string' && typeof s.key === 'string' ? s : { ...s, ...deriveSummary(s.chordpro) }));
    if (gen === this.#gen) this.#cache = songs;
    return songs;
  }

  /** Gründliche Suche (core/fuzzy.js, DeepMatcher) über alle Lieder, die noch nicht gefunden sind. */
  #deepSearch(songs, words, result, found) {
    const matcher = new DeepMatcher(words);
    const hits = [];
    for (const s of songs) {
      if (found.has(s)) continue;
      const tv = this.#searchText(s);
      tv.deep ??= {
        head: withPairs(fuzzyWords(`${tv.head} ${tv.first}`)),
        body: fuzzyWords((tv.body ??= normalize(lyricsText(s.chordpro)))),
      };
      const score = matcher.score(tv.deep);
      if (score !== null) hits.push({ s, score });
    }
    const order = new Map(SongRepository.sort(hits.map((h) => h.s)).map((s, i) => [s, i]));
    hits.sort((a, b) => a.score - b.score || order.get(a.s) - order.get(b.s));
    // nur, was fast so gut passt wie der beste Treffer – sonst stehen viele Zufallstreffer darunter
    const good = hits.filter((h) => h.score <= hits[0].score + 1.5).slice(0, 50);
    return Object.assign([...result, ...good.map((h) => h.s)], { fuzzyFrom: result.length, deep: true });
  }

  /** Suchtext eines Liedes (vereinfacht), einmal berechnet und gemerkt. */
  #searchText(s) {
    let tv = this.#search.get(s);
    if (!tv) {
      const title = normalize(s.title);
      const first = normalize(firstLine(s.chordpro));
      tv = {
        head: normalize(`${s.title} ${s.artist} ${s.tags.join(' ')}`),
        first,
        abbrev: [initials(title), initials(first)],
        words: null, // Wörter für die fehlertolerante Suche, erst bei Bedarf
        body: null, // Liedtext erst bei Bedarf (nur wenn Titel usw. nicht passen)
      };
      this.#search.set(s, tv);
    }
    return tv;
  }

  /** Alle verwendeten Tags mit Anzahl, alphabetisch. */
  async tags() {
    const count = new Map();
    for (const s of await this.#live()) for (const tv of s.tags) count.set(tv, (count.get(tv) || 0) + 1);
    return [...count].map(([tag, n]) => ({ tag, count: n })).sort((a, b) => collator.compare(a.tag, b.tag));
  }

  /** Gelöschte Lieder (Papierkorb), zuletzt gelöschte zuerst. */
  async trash() {
    return (await this.store.getAll())
      .filter((s) => s.deletedAt && s.chordpro)
      .sort((a, b) => (a.deletedAt < b.deletedAt ? 1 : -1));
  }

  /**
   * Endgültig leeren: Inhalt entfernen. Der Grabstein bleibt (ohne Text), damit andere
   * Geräte beim Abgleich die Löschung weiter kennen.
   */
  purge(id) {
    return this.#serial(async () => {
      const old = await this.store.get(id);
      if (!old?.deletedAt) return;
      await this.store.put({ ...old, chordpro: '', note: '', title: '', artist: '', tags: [], updatedAt: this.#stamp(old) });
      this.#changed();
    });
  }

  /** Lieder nach Sortiertitel, dann Interpret sortieren (ändert das Array). */
  static sort(songs) {
    return songs.sort(
      (a, b) =>
        collator.compare(a.sortTitle || a.title || '￿', b.sortTitle || b.title || '￿') ||
        collator.compare(a.artist || '', b.artist || ''),
    );
  }

  /** Alle verwendeten Tonarten (wie gespielt, also mit gespeicherter Transposition) mit Anzahl. */
  async keys() {
    const count = new Map();
    for (const s of await this.#live()) {
      const k = s.key && playedKey(s.key, s.transpose || 0);
      if (k) count.set(k, (count.get(k) || 0) + 1);
    }
    return [...count].map(([key, n]) => ({ key, count: n })).sort((a, b) => collator.compare(a.key, b.key));
  }

  /**
   * Alle Lieder alphabetisch; optional gefiltert (Titel/Interpret, sonst Liedtext).
   * „Tonart G“ in der Suche filtert nach der Tonart, wie gespielt (mit gespeicherter Transposition).
   * Passt kein Titel, Interpret oder Tag, kommen ähnlich geschriebene dazu (Tippfehler, core/fuzzy.js) –
   * sie stehen am Ende, ab der Stelle fuzzyFrom des Ergebnisses.
   * deep (Enter im Suchfeld): gründlicher – mehr Tippfehler, nach Klang, im ganzen Liedtext; höchstens 50,
   * die besten zuerst (Ergebnis mit deep: true).
   * @param {{query?: string, tag?: string, deep?: boolean}} [opts]
   * @returns {Promise<object[] & {fuzzyFrom?: number, deep?: boolean}>}
   */
  async list({ query = '', tag = '', deep = false } = {}) {
    let songs = await this.#live();
    if (tag) songs = songs.filter((s) => s.tags.includes(tag));
    const byKey = splitKeyQuery(query);
    if (byKey.key) {
      songs = songs.filter((s) => s.key && sameKey(playedKey(s.key, s.transpose || 0), byKey.key));
      query = byKey.rest;
    }
    const q = normalize(query.trim());
    if (!q) return SongRepository.sort([...songs]); // Kopie: songs ist der Zwischenspeicher
    const words = q.split(/\s+/);
    const matches = (text) => words.every((w) => text.includes(w));
    const head = [];
    const short = [];
    const body = [];
    // ein Wort aus 2+ Buchstaben kann auch ein Kürzel sein: „ctf“ findet „Come Thou Fount“ (Titel oder erste Zeile)
    const abbrev = words.length === 1 && /^[a-z]{2,}$/.test(q);
    // Liednummer genau getroffen („34“): ganz oben
    const exact = songs.filter((s) => s.number && normalize(s.number) === q);
    for (const s of songs) {
      if (exact.includes(s)) continue;
      const tv = this.#searchText(s);
      if (matches(tv.head)) head.push(s);
      else if (abbrev && tv.abbrev.some((a) => a.startsWith(q))) short.push(s);
      else if (matches((tv.body ??= normalize(lyricsText(s.chordpro))))) body.push(s);
    }
    const result = [...exact, ...SongRepository.sort(head), ...SongRepository.sort(short), ...SongRepository.sort(body)];
    if (exact.length || head.length || short.length) return result;
    if (deep) return this.#deepSearch(songs, words, result, new Set(body));
    // Tippfehler: ähnlich geschriebene Titel, Interpreten, Tags und erste Zeilen, die besten zuerst
    const found = new Set(body);
    const fuzzy = [];
    for (const s of songs) {
      if (found.has(s)) continue;
      const score = fuzzyScore(words, fuzzyOf(this.#searchText(s)));
      if (score !== null) fuzzy.push({ s, score });
    }
    if (!fuzzy.length) return result;
    const order = new Map(SongRepository.sort(fuzzy.map((f) => f.s)).map((s, i) => [s, i]));
    fuzzy.sort((a, b) => a.score - b.score || order.get(a.s) - order.get(b.s));
    return Object.assign([...result, ...fuzzy.map((f) => f.s)], { fuzzyFrom: result.length });
  }

  /**
   * Lied mit dieser ID (gelöschte nicht).
   * @returns {Promise<object|undefined>}
   */
  async get(id) {
    const s = await this.store.get(id);
    return s && !s.deletedAt ? s : undefined;
  }

  /**
   * Neues Lied anlegen.
   * @param {string} chordpro  Liedtext
   * @param {object} [extra]   weitere Felder, z. B. {transpose, accidentals, note}
   * @returns {Promise<object>} der neue Datensatz
   */
  create(chordpro = '', extra = {}) {
    return this.#serial(async () => {
      const tv = this.now();
      const rec = {
        id: this.newId(),
        chordpro,
        ...deriveSummary(chordpro),
        transpose: 0,
        accidentals: 'auto',
        ...extra,
        createdAt: tv,
        updatedAt: tv,
        deletedAt: null,
      };
      await this.store.put(rec);
      this.#changed();
      return rec;
    });
  }

  #changed(detail = null) {
    this.dispatchEvent(new CustomEvent('change', { detail }));
  }

  // Schreibvorgänge nacheinander ausführen: sonst lesen zwei gleichzeitige Änderungen
  // (z. B. Text und Notiz) denselben alten Stand und die zweite überschreibt die erste.
  #queue = Promise.resolve();
  #serial(fn) {
    const run = this.#queue.then(fn, fn);
    this.#queue = run.catch(() => {});
    return run;
  }

  /** Zeitstempel, der sicher nach dem bisherigen liegt (auch bei falsch gehender Uhr). */
  #stamp(old) {
    const tv = this.now();
    if (!old?.updatedAt || tv > old.updatedAt) return tv;
    return new Date(Date.parse(old.updatedAt) + 1).toISOString();
  }

  /** Ändert chordpro, transpose und/oder accidentals. */
  update(id, changes) {
    return this.#serial(async () => {
      const old = await this.get(id);
      if (!old) throw new Error(t('storage.repository.liedIdNichtGefunden', { id }));
      const rec = { ...old, updatedAt: this.#stamp(old) };
      if ('chordpro' in changes) Object.assign(rec, { chordpro: changes.chordpro }, deriveSummary(changes.chordpro));
      if ('transpose' in changes) rec.transpose = ((Math.trunc(changes.transpose) % 12) + 12 + 6) % 12 - 6; // -6 … +5
      if ('accidentals' in changes) rec.accidentals = changes.accidentals;
      if ('note' in changes) rec.note = String(changes.note ?? '').slice(0, 2000);
      await this.store.put(rec);
      this.#changed({ id, listChanged: listFieldsChanged(old, rec) });
      return rec;
    });
  }

  /**
   * Text automatisch umschreiben (neue Schreibweise beim Start) – keine Bearbeitung durch den Nutzer.
   * Der Zeitstempel rückt deshalb nur um 1 ms weiter und nicht auf jetzt: Sonst gälte die alte Fassung
   * eines lange nicht benutzten Geräts als die neueste und überschriebe beim Abgleich alle anderen.
   * @param {string} id
   * @param {(chordpro: string) => string} rewrite  liefert denselben Text, wenn nichts zu tun ist
   * @returns {Promise<boolean>}  true: Text hat sich geändert
   */
  rewriteText(id, rewrite) {
    return this.#serial(async () => {
      const old = await this.get(id);
      if (!old) return false;
      const chordpro = rewrite(old.chordpro);
      if (chordpro === old.chordpro) return false;
      const time = Date.parse(old.updatedAt) || 0;
      const rec = { ...old, chordpro, ...deriveSummary(chordpro), updatedAt: new Date(time + 1).toISOString() };
      await this.store.put(rec);
      this.#changed({ id, listChanged: listFieldsChanged(old, rec) });
      return true;
    });
  }

  /** Löscht weich: Datensatz bleibt als Grabstein für einen späteren Sync erhalten. */
  remove(id) {
    return this.#serial(async () => {
      const old = await this.store.get(id);
      if (!old || old.deletedAt) return;
      const tv = this.#stamp(old);
      await this.store.put({ ...old, deletedAt: tv, updatedAt: tv });
      this.#changed();
    });
  }

  /** Holt ein (weich) gelöschtes Lied zurück – für "Rückgängig". */
  restore(id) {
    return this.#serial(async () => {
      const old = await this.store.get(id);
      if (!old || !old.deletedAt) return old;
      const rec = { ...old, deletedAt: null, updatedAt: this.#stamp(old) };
      await this.store.put(rec);
      this.#changed();
      return rec;
    });
  }

  /** Alle Datensätze einschließlich gelöschter (Grabsteine) – für den Sync. */
  async allRecords() {
    return this.store.getAll();
  }

  /**
   * Übernimmt Fassungen von anderen Geräten, aber nur, wenn sie neuer sind als die lokale
   * (falls hier inzwischen weiter bearbeitet wurde, bleibt die lokale Fassung).
   * @returns {Promise<string[]>} geänderte IDs
   */
  applyRemote(records) {
    return this.#serial(async () => {
      const toPut = [];
      for (const r of records) {
        const local = await this.store.get(r.id);
        if (!isNewer(r, local)) continue;
        // Löschung ohne Text (z. B. Datei auf dem Server gelöscht): eigenen Text behalten, damit das
        // Lied im Papierkorb wiederherstellbar bleibt. Ein bewusst geleertes Lied hat chordpro ''.
        const keepText = r.deletedAt && r.chordpro === undefined && local?.chordpro;
        toPut.push(fullRecord(keepText ? { ...r, chordpro: local.chordpro } : r));
      }
      if (toPut.length) {
        await this.store.putMany(toPut);
        this.dispatchEvent(new CustomEvent('remote-change', { detail: toPut.map((r) => r.id) }));
      }
      return toPut.map((r) => r.id);
    });
  }

  /**
   * Stand eines Abos übernehmen: Was im Abo steht, gilt; was fehlt, wird entfernt (endgültig – ein
   * Abo hat keinen Papierkorb). Die eigene Notiz bleibt. Transposition und Schreibweise kommen vom
   * Herausgeber, sobald er sie ändert (bzw. beim ersten Mal); bis dahin bleibt, was man selbst
   * eingestellt hat. Abo-Dateien ohne diese Angaben (vor 2.1) lassen die eigene Einstellung stehen.
   * @param {{id: string, chordpro: string, transpose?: number, accidentals?: string,
   *          createdAt?: string, updatedAt?: string}[]} records
   * @returns {Promise<{added: number, changed: number, removed: number}>}
   */
  replaceFromAbo(records) {
    return this.#serial(async () => {
      const now = this.now();
      const local = new Map((await this.store.getAll()).map((r) => [r.id, r]));
      const toPut = [];
      let added = 0;
      let changed = 0;
      for (const r of records) {
        const old = local.get(r.id);
        local.delete(r.id);
        // Herausgeber-Werte; aboTranspose/aboAccidentals: zuletzt vom Abo übernommen
        const hasT = Number.isInteger(r.transpose);
        const hasA = ['auto', 'sharp', 'flat'].includes(r.accidentals);
        const newT = hasT && (!old || old.deletedAt || r.transpose !== old.aboTranspose);
        const newA = hasA && (!old || old.deletedAt || r.accidentals !== old.aboAccidentals);
        if (old && !old.deletedAt && old.chordpro === r.chordpro && !newT && !newA) continue;
        if (old && !old.deletedAt) changed++;
        else added++;
        toPut.push({
          ...old,
          id: r.id,
          chordpro: r.chordpro,
          ...deriveSummary(r.chordpro),
          transpose: newT ? r.transpose : old?.transpose ?? 0,
          accidentals: newA ? r.accidentals : old?.accidentals ?? 'auto',
          aboTranspose: hasT ? r.transpose : old?.aboTranspose,
          aboAccidentals: hasA ? r.accidentals : old?.aboAccidentals,
          note: old?.note ?? '',
          createdAt: r.createdAt || old?.createdAt || now,
          updatedAt: r.updatedAt || now,
          deletedAt: null,
        });
      }
      const removed = [...local.values()].filter((r) => !r.deletedAt);
      for (const r of local.values()) await this.store.delete(r.id);
      if (toPut.length) await this.store.putMany(toPut);
      const ids = [...toPut.map((r) => r.id), ...removed.map((r) => r.id)];
      if (ids.length) {
        this.dispatchEvent(new CustomEvent('remote-change', { detail: ids }));
        this.#changed();
      }
      return { added, changed, removed: removed.length };
    });
  }

  /** Alle Lieder und den Papierkorb als Sicherung ({format, version, songs, trash}). */
  async exportData() {
    const songs = SongRepository.sort([...(await this.#live())]).map(
      ({ id, chordpro, transpose, accidentals, note, createdAt, updatedAt }) =>
        ({ id, chordpro, transpose, accidentals, note: note || '', createdAt, updatedAt }),
    );
    // Papierkorb (gelöschte Lieder mit Text) – damit auch er wiederherstellbar ist
    const trash = (await this.trash()).map(
      ({ id, chordpro, transpose, accidentals, note, createdAt, updatedAt, deletedAt }) =>
        ({ id, chordpro, transpose, accidentals, note: note || '', createdAt, updatedAt, deletedAt }),
    );
    return { format: EXPORT_FORMAT, version: EXPORT_VERSION, exportedAt: this.now(), songs, trash };
  }

  /**
   * Führt eine Sicherung zusammen: neue Lieder kommen dazu, vorhandene werden nur
   * überschrieben, wenn die Sicherung neuer ist.
   */
  importData(data) {
    return this.#serial(async () => {
      if (!data || data.format !== EXPORT_FORMAT || !Array.isArray(data.songs)) {
        throw new Error(t('storage.repository.keineGueltigeLiederbuchSicherung'));
      }
      if (data.version > EXPORT_VERSION) {
        throw new Error(t('storage.repository.dieSicherungStammtAus'));
      }
      const result = { added: 0, updated: 0, skipped: 0 };
      const toPut = [];
      const tv = this.now();
      for (const s of data.songs) {
        if (typeof s?.chordpro !== 'string') {
          result.skipped++;
          continue;
        }
        const incoming = {
          id: typeof s.id === 'string' && s.id ? s.id : this.newId(),
          chordpro: s.chordpro,
          ...deriveSummary(s.chordpro),
          transpose: Number.isInteger(s.transpose) ? s.transpose : 0,
          accidentals: ['auto', 'sharp', 'flat'].includes(s.accidentals) ? s.accidentals : 'auto',
          note: typeof s.note === 'string' ? s.note.slice(0, 2000) : '',
          createdAt: s.createdAt || tv,
          updatedAt: s.updatedAt || tv,
          deletedAt: null,
        };
        const existing = await this.store.get(incoming.id);
        if (!existing) {
          result.added++;
          toPut.push(incoming);
        } else if (existing.deletedAt) {
          // Hier gelöscht, die Sicherung holt es zurück: bewusste Wiederherstellung mit jetziger Zeit –
          // sonst gewänne beim Abgleich der (neuere) Gelöscht-Vermerk und das Lied verschwände wieder
          result.added++;
          toPut.push({ ...incoming, updatedAt: this.#stamp(existing) });
        } else if (incoming.updatedAt > existing.updatedAt) {
          result.updated++;
          toPut.push(incoming);
        } else {
          result.skipped++;
        }
      }
      // Papierkorb der Sicherung: nur Lieder, die es hier noch gar nicht gibt (löscht nie etwas)
      result.trash = 0;
      for (const s of Array.isArray(data.trash) ? data.trash : []) {
        if (typeof s?.chordpro !== 'string' || !s.chordpro || typeof s.id !== 'string' || !s.id) continue;
        if (await this.store.get(s.id)) continue;
        toPut.push(fullRecord({ ...s, createdAt: s.createdAt || tv, updatedAt: s.updatedAt || tv, deletedAt: s.deletedAt || tv }));
        result.trash++;
      }
      await this.store.putMany(toPut);
      if (toPut.length) this.#changed();
      return result;
    });
  }
}
