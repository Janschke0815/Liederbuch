// Abgleich der lokalen Datenbank mit einer gemeinsamen Datei in der Cloud.
//
// Prinzip: Jedes Gerät hat eine vollständige lokale Kopie (offline nutzbar). Beim Abgleich
// wird pro Lied die neuere Fassung genommen (updatedAt), Löschungen sind Grabsteine.
// Dadurch ist das Zusammenführen in jeder Reihenfolge und beliebig oft wiederholbar:
// Überschreibt ein Gerät versehentlich eine fremde Änderung in der Cloud, lädt das andere
// Gerät sie beim nächsten Abgleich einfach wieder hoch.
// Zusätzlich merkt sich jedes Gerät je Lied den letzten gemeinsamen Stand und hebt ersetzte Fassungen auf
// (song-versions.js): So fallen gleichzeitige Änderungen auf, und nichts geht verloren.
//
// Ein Anbieter (Provider) braucht nur:
//   read(knownVersion) -> null (noch keine Datei) | {unchanged: true} | {data, version, rewrite?}
//   write(data, expectedVersion) -> neue version; wirft ConflictError, wenn sich die Datei
//                                   inzwischen geändert hat

import { t } from '../i18n/index.js';
import { isNewer, slimRecord } from '../storage/repository.js';
import { fingerprint } from './song-versions.js';

export const SYNC_FORMAT = 'liederbuch-sync';
// 2: zusätzlich Setlisten ("setlists"); Version-1-Dateien werden weiter gelesen
export const SYNC_VERSION = 2;

/** Fehler: Die Datei in der Cloud wurde inzwischen geändert – neu lesen und zusammenführen. */
export class ConflictError extends Error {
  constructor() {
    super(t('sync.sync-engine.dieDateiInDer'));
    this.name = 'ConflictError';
  }
}

/** Fehler: Nur Leserechte – dieses Liederbuch darf hier nicht geändert werden. */
export class ReadOnlyError extends Error {
  constructor(msg = t('sync.sync-engine.nurLesenFuerDieses')) {
    super(msg);
    this.name = 'ReadOnlyError';
  }
}

/** Fehler: Anmeldung nötig oder abgelaufen (die Oberfläche zeigt dann „Neu anmelden“). */
export class AuthError extends Error {
  constructor(msg = t('sync.state.auth')) {
    super(msg);
    this.name = 'AuthError';
  }
}



/** Zeitpunkt nach beiden Fassungen – damit die Entscheidung auch auf allen anderen Geräten gilt. */
const after = (a, b) => new Date(Math.max(Date.parse(a.updatedAt) || 0, Date.parse(b.updatedAt) || 0) + 1).toISOString();

/**
 * Führt lokale und entfernte Datensätze zusammen. Es gewinnt die neuere Fassung.
 *
 * Mit bases (zuletzt abgeglichener Stand je Lied, song-versions.js) erkennt der Abgleich außerdem, wer seitdem
 * etwas geändert hat: Nur eine Seite – sie gewinnt, auch wenn die andere (ohne echte Änderung) den späteren
 * Zeitstempel trägt. Beide – Konflikt: Die neuere gewinnt, die andere steht in lost.
 * Steht in der Cloud etwas anderes, das aber nicht jünger ist als der gemeinsame Stand, hat ein Gerät eine
 * Änderung versehentlich überschrieben (gleichzeitiges Schreiben) – das zählt nicht als Änderung.
 * @param {object[]} local
 * @param {object[]} remote
 * @param {(r: object) => object} [slim]
 * @param {Map<string, {hash: string, updatedAt: string, mine: boolean}> | null} [bases]
 * @returns {{merged: object[], toLocal: object[], remoteChanged: boolean, mine: Set<string>,
 *            lost: {record: object, conflict: boolean, keep: boolean}[]}}
 *   mine: IDs, deren Fassung von hier kommt; lost: ersetzte Fassungen (nur mit bases)
 */
export function mergeRecords(local, remote, slim = slimRecord, bases = null) {
  const same = (a, b) => JSON.stringify(slim(a)) === JSON.stringify(slim(b));
  const L = new Map(local.map((r) => [r.id, r]));
  const R = new Map(remote.filter((r) => r && typeof r.id === 'string').map((r) => [r.id, r]));
  const merged = [];
  const toLocal = [];
  const lost = [];
  const mine = new Set();
  let remoteChanged = false;
  for (const id of new Set([...L.keys(), ...R.keys()])) {
    const l = L.get(id);
    const r = R.get(id);
    let remoteWins = isNewer(r, l, slim);
    let win = remoteWins ? r : l;
    if (bases && l && r && !same(l, r)) {
      const [hl, hr] = [fingerprint(l), fingerprint(r)];
      if (hl !== hr) {
        const base = bases.get(id);
        const localNew = !base || hl !== base.hash;
        const remoteNew = !base || (hr !== base.hash && r.updatedAt > base.updatedAt);
        if (base && localNew !== remoteNew && remoteNew !== remoteWins) {
          remoteWins = remoteNew;
          win = { ...(remoteWins ? r : l), updatedAt: after(l, r) };
        }
        const conflict = Boolean(base) && localNew && remoteNew;
        if (remoteWins) lost.push({ record: l, conflict, keep: localNew || Boolean(base?.mine) });
        else if (remoteNew) lost.push({ record: r, conflict, keep: true });
      }
    }
    if (!remoteWins) mine.add(id);
    merged.push(slim(win));
    if (win !== l && !(l && same(l, win))) toLocal.push(win);
    if (!r || !same(win, r)) remoteChanged = true;
  }
  return { merged, toLocal, remoteChanged, mine, lost };
}

/**
 * Status: 'off' | 'idle' | 'syncing' | 'offline' | 'auth' | 'error'
 * Ereignisse: "status" (bei jeder Änderung von state/lastSync/error), "conflict" (detail: IDs von Liedern, die
 * hier und woanders geändert wurden – die ersetzte Fassung liegt in versions)
 */
export class SyncEngine extends EventTarget {
  /**
   * @param repo      Lieder (SongRepository)
   * @param provider  Cloud-Anbieter
   * @param opts.extra weitere Sammlungen, z. B. [{ key: 'setlists', repo, slim }]
   * @param opts.versions gemeinsamer Stand und frühere Fassungen der Lieder (SongVersions)
   * @param opts.readOnly nur holen, nie schreiben (Liederbuch mit Leserechten)
   */
  constructor(repo, provider, { pollMs = 15000, debounceMs = 1500, beforeSync, extra = [], readOnly = false, versions = null } = {}) {
    super();
    this.repo = repo;
    this.collections = [{ key: 'songs', repo, slim: slimRecord, versions: readOnly ? null : versions }, ...extra];
    this.provider = provider;
    this.pollMs = pollMs;
    this.debounceMs = debounceMs;
    this.beforeSync = beforeSync;
    this.readOnly = readOnly;
    this.state = 'off';
    this.error = null;
    this.lastSync = null;
    this.knownVersion = null;
    this.dirty = true; // beim Start einmal vollständig abgleichen
    this.running = null;
    this.again = false;
    this.timer = null;
    this.poller = null;
    this.cleanup = [];
    // Eigene Änderungen immer vormerken, auch solange der Abgleich ruht
    for (const c of this.collections) {
      c.repo.addEventListener('change', () => {
        this.dirty = true;
        this.schedule();
      });
    }
  }

  #set(state, error = null) {
    this.state = state;
    this.error = error;
    this.dispatchEvent(new Event('status'));
  }

  /** Startet automatischen Abgleich (nach Änderungen, regelmäßig, beim Zurückkehren). */
  start() {
    if (this.state !== 'off') return;
    this.#set('idle');
    const on = (target, type, fn) => {
      target.addEventListener(type, fn);
      this.cleanup.push(() => target.removeEventListener(type, fn));
    };
    if (typeof window !== 'undefined') {
      on(window, 'online', () => this.sync());
      on(document, 'visibilitychange', () => !document.hidden && this.sync());
      this.poller = setInterval(() => {
        if (!document.hidden && navigator.onLine !== false) this.sync();
      }, this.pollMs);
    }
    this.sync();
  }

  /** Abgleich beenden (Verbindung trennen). */
  stop() {
    for (const fn of this.cleanup) fn();
    this.cleanup = [];
    clearInterval(this.poller);
    clearTimeout(this.timer);
    this.knownVersion = null;
    this.dirty = true;
    this.#set('off');
  }

  /** Abgleich bald ausführen (kurz gewartet, damit mehrere Änderungen zusammen übertragen werden). */
  schedule() {
    if (this.state === 'off') return;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.sync(), this.debounceMs);
  }

  /** Ein Abgleich; laufen schon einer, folgt direkt danach ein weiterer. */
  sync() {
    if (this.state === 'off') return Promise.resolve();
    if (this.running) {
      this.again = true;
      return this.running;
    }
    this.running = (async () => {
      do {
        this.again = false;
        await this.#syncOnce();
      } while (this.again && this.state !== 'off');
      this.running = null;
    })();
    return this.running;
  }

  async #syncOnce() {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      this.#set('offline');
      return;
    }
    this.#set('syncing', null);
    try {
      await this.beforeSync?.();
      for (let attempt = 0; ; attempt++) {
        try {
          await this.#exchange();
          break;
        } catch (err) {
          if (!(err instanceof ConflictError) || attempt >= 3) throw err;
          this.knownVersion = null; // neu lesen und erneut zusammenführen
        }
      }
      this.lastSync = new Date();
      this.#set('idle');
    } catch (err) {
      if (this.state === 'off') return;
      if (err instanceof AuthError) this.#set('auth', err);
      else if (typeof navigator !== 'undefined' && navigator.onLine === false) this.#set('offline');
      else {
        console.warn('Sync-Fehler:', err);
        this.#set('error', err);
      }
    }
  }

  async #exchange() {
    const hadLocalChanges = this.dirty;
    this.dirty = false;
    // Anbieter, die eigene Datensätze zum Wiedererkennen brauchen (z. B. Dateien ohne Verzeichnis)
    if (this.provider.prepare) {
      const local = {};
      for (const c of this.collections) local[c.key] = (await c.repo.allRecords()).map(c.slim);
      this.provider.prepare(local);
    }
    const remote = await this.provider.read(hadLocalChanges ? null : this.knownVersion);
    if (remote?.unchanged) return; // nichts Neues, nichts Eigenes
    if (remote?.data && remote.data.format !== SYNC_FORMAT) {
      throw new Error(t('sync.sync-engine.dieCloudDateiHat'));
    }
    if (remote?.data?.version > SYNC_VERSION) {
      throw new Error(t('sync.sync-engine.dieCloudDateiStammt'));
    }
    const data = { format: SYNC_FORMAT, version: SYNC_VERSION, updatedAt: new Date().toISOString() };
    let remoteChanged = false;
    const synced = []; // nach dem Schreiben: neuer gemeinsamer Stand
    for (const c of this.collections) {
      const theirs = Array.isArray(remote?.data?.[c.key]) ? remote.data[c.key] : [];
      const mine = await c.repo.allRecords();
      const bases = c.versions ? await c.versions.bases().catch(() => null) : null;
      const r = mergeRecords(mine, theirs, c.slim, bases);
      // Ohne lesbaren Versionsspeicher (bases null) läuft der Abgleich wie früher, nur nach Zeitpunkt
      if (bases) {
        // erst aufheben, dann ersetzen
        const conflicts = r.lost.length ? await c.versions.add(r.lost) : [];
        if (conflicts.length) this.dispatchEvent(new CustomEvent('conflict', { detail: conflicts }));
        synced.push(() => c.versions.setBases(r.merged, r.mine));
      }
      if (r.toLocal.length) await c.repo.applyRemote(r.toLocal);
      data[c.key] = r.merged;
      if (r.remoteChanged) remoteChanged = true;
    }
    // Nur lesen: holen, aber nie zurückschreiben (Google würde es ohnehin ablehnen)
    if (this.readOnly) {
      this.knownVersion = remote?.version ?? null;
      return;
    }
    // rewrite: der Anbieter möchte neu schreiben (z. B. altes Dateiformat umstellen oder
    // Änderungen übernehmen, die direkt auf dem Server gemacht wurden)
    if (remoteChanged || !remote || remote.rewrite || remote.data?.version !== SYNC_VERSION) {
      try {
        this.knownVersion = await this.provider.write(data, remote?.version ?? null);
      } catch (err) {
        this.dirty = true;
        throw err;
      }
    } else {
      this.knownVersion = remote.version;
    }
    // Der Abgleich selbst ist geschafft – lässt sich der Stand nicht merken, gilt beim nächsten Mal der alte
    for (const done of synced) await done().catch((err) => console.warn('Abgleich-Stand merken:', err));
  }
}
