// Setlisten: geordnete Auswahl von Liedern, z. B. für einen Auftritt.
//
// Datensatz:
// {
//   id, name,
//   date: 'JJJJ-MM-TT' oder ''              – z. B. Tag des Auftritts (sortiert die Übersicht)
//   pinned: true/false                       – oben in der Übersicht angeheftet
//   items: [{ songId, transpose, note }]   – transpose: null = Transposition des Liedes,
//                                             sonst eigene Halbtöne nur für diese Setliste
//          oder [{ songId: '', text }]       – Eintrag ohne Lied, z. B. „Pause“ oder „Ansage“
//   createdAt, updatedAt, deletedAt          – wie bei Liedern (weiches Löschen für den Sync)
// }

import { t } from '../i18n/index.js';
import { collator } from '../core/text.js';
import { isNewer } from './repository.js';


function defaultId() {
  if (globalThis.crypto?.randomUUID) return crypto.randomUUID();
  return 'set-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}

const normTranspose = (tv) => (Number.isInteger(tv) ? ((tv % 12) + 12 + 6) % 12 - 6 : null);

/** Eintrag ohne Lied (Pause, Ansage …)? */
export const isTextItem = (i) => Boolean(i) && !i.songId && typeof i.text === 'string';

function cleanItems(items) {
  return (Array.isArray(items) ? items : [])
    .filter((i) => i && ((typeof i.songId === 'string' && i.songId) || (typeof i.text === 'string' && i.text.trim())))
    .map((i) => (i.songId
      ? { songId: i.songId, transpose: normTranspose(i.transpose), note: String(i.note || '').slice(0, 500) }
      : { songId: '', text: i.text.trim().replace(/\s+/g, ' ').slice(0, 200) }));
}

/** Alle gespeicherten bzw. synchronisierten Felder einer Setliste. */
export function slimSetlist(r) {
  return {
    id: r.id,
    name: String(r.name || '').trim(),
    date: /^\d{4}-\d{2}-\d{2}$/.test(r.date || '') ? r.date : '',
    pinned: r.pinned === true,
    items: cleanItems(r.items),
    createdAt: r.createdAt ?? null,
    updatedAt: r.updatedAt ?? null,
    deletedAt: r.deletedAt ?? null,
  };
}

/**
 * Reihenfolge der Übersicht: angeheftete zuerst, dann mit Datum (neueste zuerst), dann ohne Datum alphabetisch.
 * @param {object[]} list
 * @returns {object[]}  neues Array
 */
export function sortSetlists(list) {
  return [...list].sort((a, b) => (Boolean(b.pinned) - Boolean(a.pinned))
    || (Boolean(b.date) - Boolean(a.date))
    || String(b.date || '').localeCompare(String(a.date || ''))
    || collator.compare(a.name || '', b.name || ''));
}

/**
 * Einträge zufällig mischen (neues Array).
 * @param {any[]} items
 * @param {() => number} [random]  für Tests austauschbar
 */
export function shuffled(items, random = Math.random) {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Ereignisse wie SongRepository: "change" (eigene Änderung), "remote-change" (detail: ids). */
export class SetlistRepository extends EventTarget {
  constructor(store, { now = () => new Date().toISOString(), newId = defaultId } = {}) {
    super();
    this.store = store;
    this.now = now;
    this.newId = newId;
    this.slim = slimSetlist;
  }

  #changed() {
    this.dispatchEvent(new Event('change'));
  }

  // Schreibvorgänge nacheinander (siehe SongRepository)
  #queue = Promise.resolve();
  #serial(fn) {
    const run = this.#queue.then(fn, fn);
    this.#queue = run.catch(() => {});
    return run;
  }

  #stamp(old) {
    const tv = this.now();
    if (!old?.updatedAt || tv > old.updatedAt) return tv;
    return new Date(Date.parse(old.updatedAt) + 1).toISOString();
  }

  /** Alle Setlisten: angeheftete zuerst, dann mit Datum (neueste zuerst), dann alphabetisch. */
  async list() {
    const all = (await this.store.getAll()).filter((s) => !s.deletedAt);
    return sortSetlists(all);
  }

  /** Setliste mit dieser ID (gelöschte nicht). */
  async get(id) {
    const s = await this.store.get(id);
    return s && !s.deletedAt ? s : undefined;
  }

  /**
   * Neue Setliste anlegen.
   * @param {string} name
   * @param {{songId: string}[]} [items]
   * @returns {Promise<object>}
   */
  create(name, items = []) {
    return this.#serial(async () => {
      const tv = this.now();
      const rec = slimSetlist({ id: this.newId(), name: name || t('sets.new'), items, createdAt: tv, updatedAt: tv });
      await this.store.put(rec);
      this.#changed();
      return rec;
    });
  }

  /** changes: { name?, items?, date?, pinned? } */
  update(id, changes) {
    return this.#serial(async () => {
      const old = await this.get(id);
      if (!old) throw new Error(t('storage.setlists.setlisteIdNichtGefunden', { id }));
      const rec = slimSetlist({ ...old, ...changes, id, updatedAt: this.#stamp(old) });
      await this.store.put(rec);
      this.#changed();
      return rec;
    });
  }

  /** Setliste löschen (bleibt als Grabstein für den Abgleich). */
  remove(id) {
    return this.#serial(async () => {
      const old = await this.store.get(id);
      if (!old || old.deletedAt) return;
      const tv = this.#stamp(old);
      await this.store.put({ ...old, deletedAt: tv, updatedAt: tv });
      this.#changed();
    });
  }

  /** Gelöschte Setliste wiederherstellen. */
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

  /** Alle Datensätze, auch gelöschte (für Abgleich und Sicherung). */
  async allRecords() {
    return this.store.getAll();
  }

  /**
   * Setlisten aus dem Abgleich übernehmen – nur, was neuer ist als hier.
   * @returns {Promise<string[]>} IDs der übernommenen Setlisten
   */
  applyRemote(records) {
    return this.#serial(async () => {
      const toPut = [];
      for (const r of records) {
        const local = await this.store.get(r.id);
        if (isNewer(r, local, slimSetlist)) toPut.push(slimSetlist(r));
      }
      if (toPut.length) {
        await this.store.putMany(toPut);
        this.dispatchEvent(new CustomEvent('remote-change', { detail: toPut.map((r) => r.id) }));
      }
      return toPut.map((r) => r.id);
    });
  }

  /**
   * Setlisten eines Abos übernehmen: Abo-Setlisten werden ersetzt bzw. entfernt; eigene, hier
   * angelegte Setlisten (ohne Abo-Kennung) bleiben.
   * @param {object[]} records  Setlisten aus dem Abo
   */
  replaceFromAbo(records) {
    return this.#serial(async () => {
      const incoming = new Set(records.map((r) => r.id));
      for (const r of await this.store.getAll()) {
        if (r.fromAbo && !incoming.has(r.id)) await this.store.delete(r.id);
      }
      const now = this.now();
      await this.store.putMany(records.map((r) => slimSetlist({ ...r, createdAt: r.createdAt || now, updatedAt: r.updatedAt || now, deletedAt: null })).map((r) => ({ ...r, fromAbo: true })));
      this.dispatchEvent(new CustomEvent('remote-change', { detail: [...incoming] }));
      this.#changed();
    });
  }

  /**
   * Setlisten aus einer Sicherung übernehmen: neue kommen dazu, vorhandene nur, wenn die
   * Sicherung neuer ist. Zählt als eigene Änderung (wird also auch abgeglichen).
   */
  async importRecords(records) {
    const valid = (Array.isArray(records) ? records : [])
      .filter((r) => r && typeof r.id === 'string' && r.id && !r.deletedAt)
      .map((r) => slimSetlist({ ...r, updatedAt: r.updatedAt || this.now(), createdAt: r.createdAt || this.now() }));
    const ids = await this.applyRemote(valid);
    if (ids.length) this.#changed();
    return ids.length;
  }
}
