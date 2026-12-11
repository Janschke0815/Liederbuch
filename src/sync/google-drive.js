// Speicherschicht Google Drive: jedes Liederbuch ist eine JSON-Datei in Drive (Format liederbuch-sync).
//   eigen:       "Liederbuch.json" (persönliches Liederbuch) bzw. "Liederbuch – <Name>.json" (weitere
//                eigene Bücher) im eigenen Drive – wird gesucht bzw. angelegt; teilen geht trotzdem
//   gemeinsam:   Datei eines anderen (oder vor 2.2 angelegt), fest über ihre ID verbunden
//
// Hier stehen nur die Drive-Zugriffe. Die Anmeldung kommt von außen (auth, siehe google-auth.js) –
// so lässt sich die Speicherung austauschen und mit einer Attrappe testen.
//
// Rechte: Wer eine Datei nur lesen darf (Drive-Freigabe „Betrachter“), dem verweigert Google das
// Schreiben – unabhängig davon, was die App anzeigt. role() fragt die eigenen Rechte ab, die App
// schaltet das Liederbuch dann auf „nur lesen“.
//
// Berechtigung "drive.file": Die App sieht ausschließlich Dateien, die sie selbst angelegt hat oder
// die man ihr über die Google-Dateiauswahl (Picker) gibt – nicht den Rest des Drives.
//
// Geteilte Ordner und geteilte Ablagen (Shared Drives): Liegt die Datei in einem Ordner, den mehrere
// nutzen, gelten dessen Rechte – wer im Ordner bearbeiten darf, darf auch das Liederbuch bearbeiten,
// ohne eigene Einladung. Er öffnet die Datei einmal über die Dateiauswahl (drive.file). Alle Aufrufe
// tragen supportsAllDrives=true, sonst meldet Google Dateien in geteilten Ablagen als „nicht gefunden“.
// Rechte, die vom Ordner kommen (inherited), lassen sich nur im Ordner ändern, nicht an der Datei.

import { t } from '../i18n/index.js';
import { lang } from '../i18n/index.js';
import { AuthError, ConflictError, ReadOnlyError } from './sync-engine.js';
import { loadScript } from './google-auth.js';
import { toFileJson } from '../formats/file-format.js';

const GAPI_URL = 'https://apis.google.com/js/api.js';
const API = 'https://www.googleapis.com/drive/v3/files';
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files';
const FOLDER = 'application/vnd.google-apps.folder';
export const PERSONAL_FILE = 'Liederbuch.json';
const MARK_KEY = 'liederbuch';
const MARK_PERSONAL = 'sync';
const MARK_SHARED = 'shared';
const BOOK_KEY = 'liederbuchBook'; // Kennung des persönlichen Liederbuchs (unabhängig vom Dateinamen)
const BOOK_PERSONAL = 'personal';

/** Fehler: Auf ein gemeinsames Liederbuch gibt es keinen Zugriff mehr (gelöscht oder Freigabe entfernt). */
export class NoAccessError extends Error {
  constructor() {
    super(t('sync.google-drive.keinZugriffMehrAuf'));
    this.name = 'NoAccessError';
  }
}

/** Grund eines Drive-Fehlers (z. B. insufficientFilePermissions) und Meldung. */
async function driveError(res) {
  try {
    const e = (await res.clone().json()).error || {};
    return { reason: e.errors?.[0]?.reason || e.status || '', message: e.message || '' };
  } catch {
    return { reason: '', message: '' };
  }
}

/** Drive-Adresse mit supportsAllDrives=true (nötig für Dateien in geteilten Ablagen). */
export function withAllDrives(url) {
  const u = String(url);
  if (!u.startsWith(API) && !u.startsWith(UPLOAD)) return u;
  if (/[?&]supportsAllDrives=/.test(u)) return u;
  return `${u}${u.includes('?') ? '&' : '?'}supportsAllDrives=true`;
}

/**
 * Adresse in Google Drive, an der man die Datei findet: der Ordner, in dem sie liegt – nennt Google ihn
 * nicht (mit der Berechtigung drive.file fehlt er oft), die Drive-Suche nach ihrem Namen. Beides zeigt
 * die Datei in einer Liste, in der man sie verschieben kann (anders als die Vorschau).
 * @param {{name?: string, parents?: string[]}} info  aus GoogleDriveProvider.info()
 */
export function driveLocationUrl(info) {
  const parent = info?.parents?.[0];
  if (parent) return `https://drive.google.com/drive/folders/${encodeURIComponent(parent)}`;
  const name = String(info?.name || '').replace(/\.json$/i, '').trim();
  return name ? `https://drive.google.com/drive/search?q=${encodeURIComponent(name)}` : 'https://drive.google.com/drive/my-drive';
}

/** Speicherschicht Google Drive: eine JSON-Datei pro Liederbuch, Teilen über Drive-Freigaben. */
export class GoogleDriveProvider {
  id = 'gdrive';
  name = 'Google Drive';

  /**
   * @param {{auth: import('./google-auth.js').GoogleAuth, apiKey?: string, appId?: string,
   *          book?: {shared?: boolean, fileId?: string|null, readOnly?: boolean},
   *          storage?: Storage, fetch?: typeof fetch, fileName?: string, fileIdKey?: string}} opts
   *   apiKey/appId: nur für die Google-Dateiauswahl (Einladung öffnen); nicht geheim
   *   fileName/fileIdKey: eigene Datei dieses Liederbuchs und wo ihre ID gemerkt wird
   *   fixedIdKey: wo die ID gemerkt wird, sobald die eigene Datei in einer geteilten Ablage liegt oder
   *   nicht mehr mir gehört (Standard: aus fileIdKey abgeleitet, „gdrive.fixedFileId…“)
   */
  constructor({
    auth, apiKey = '', appId = '', book = { shared: false, fileId: null },
    storage = globalThis.localStorage, fetch: f = globalThis.fetch?.bind(globalThis),
    fileName = PERSONAL_FILE, fileIdKey = 'gdrive.fileId',
    fixedIdKey = fileIdKey.replace(/^gdrive\.fileId/, 'gdrive.fixedFileId'),
  } = {}) {
    this.fileName = fileName;
    this.fileIdKey = fileIdKey;
    // Liegt die eigene Datei in einer geteilten Ablage (oder gehört sie jemand anderem), findet die Suche
    // ('me' in owners) sie nicht mehr – ohne diese feste ID entstünde nach dem Abmelden oder auf einem
    // neuen Anmeldestand still eine zweite Datei. Bleibt auch beim Abmelden erhalten.
    this.fixedIdKey = fixedIdKey === fileIdKey ? `${fileIdKey}.fixed` : fixedIdKey;
    this.auth = auth;
    this.apiKey = apiKey;
    this.appId = appId;
    this.shared = Boolean(book.shared);
    this.readOnly = Boolean(book.readOnly);
    this.storage = storage;
    this.fetch = f;
    this.fileId = this.shared ? book.fileId : storage.getItem(fileIdKey) || storage.getItem(this.fixedIdKey) || null;
    // Persönliches Liederbuch: an einer unsichtbaren Kennung erkennbar, nicht am Namen – so darf die
    // Datei in Drive den Namen des Buchs tragen („Liederbuch – DPSG Liederbuch.json“)
    this.personal = !this.shared && fileName === PERSONAL_FILE;
    this.knownName = null; // Dateiname in Drive, soweit bekannt (ensureName)
  }

  // ---------- Anmeldung (weitergereicht) ----------

  /** Gibt es ein gültiges Zugangstoken? */
  get signedIn() {
    return this.auth.signedIn;
  }

  /** Anmelden (kleines Google-Fenster, siehe GoogleAuth.signIn). */
  signIn(opts) {
    return this.auth.signIn(opts);
  }

  /** Abmelden; die Dateien in Drive bleiben erhalten. */
  signOut() {
    this.auth.signOut();
    this.storage.removeItem(this.fileIdKey);
    if (!this.shared) this.fileId = null;
  }

  // ---------- Drive-Zugriffe ----------

  async #api(url, opts = {}) {
    const token = this.auth.token();
    if (!token) throw new AuthError(t('sync.google-drive.dieGoogleAnmeldungIst'));
    let res;
    try {
      res = await this.fetch(withAllDrives(url), { ...opts, headers: { Authorization: `Bearer ${token}`, ...opts.headers } });
    } catch {
      throw new Error(t('sync.google-drive.googleDriveNichtErreichbar'));
    }
    if (res.status === 401) {
      this.auth.expire();
      throw new AuthError(t('sync.google-drive.dieGoogleAnmeldungIst2'));
    }
    return res;
  }

  async #fail(res) {
    const { reason, message } = await driveError(res);
    if (res.status === 403 && /insufficientFilePermissions|forbidden/i.test(reason)) throw new ReadOnlyError();
    if (/storageQuotaExceeded/.test(reason)) throw new Error(t('sync.google-drive.deinGoogleSpeicherIst'));
    if (res.status === 429 || /rateLimitExceeded|userRateLimitExceeded/.test(reason)) {
      throw new Error(t('sync.google-drive.googleDriveZuViele'));
    }
    throw new Error(t('sync.google-drive.googleDriveMeldetFehler', { status: res.status, x: message ? `: ${message}` : '' }));
  }

  async #json(url, opts) {
    const res = await this.#api(url, opts);
    if (!res.ok) await this.#fail(res);
    return res.status === 204 ? null : res.json();
  }

  async #search(extra) {
    const q = `'me' in owners and trashed=false and appProperties has { key='${MARK_KEY}' and value='${MARK_PERSONAL}' } and ${extra}`;
    const r = await this.#json(`${API}?spaces=drive&orderBy=createdTime&fields=files(id)&q=${encodeURIComponent(q)}`);
    return r.files?.[0]?.id || null;
  }

  /**
   * Alle eigenen Liederbuch-Dateien dieses Google-Kontos (ohne das persönliche Liederbuch) –
   * damit ein anderes Gerät Liederbücher findet, die es noch nicht kennt.
   * shared: von hier aus mit anderen geteiltes Liederbuch (wird dort als gemeinsames Liederbuch geöffnet).
   * @returns {Promise<{fileId: string, name: string, shared: boolean}[]>}
   */
  async listOwnBooks() {
    const q = `'me' in owners and trashed=false and (appProperties has { key='${MARK_KEY}' and value='${MARK_PERSONAL}' }`
      + ` or appProperties has { key='${MARK_KEY}' and value='${MARK_SHARED}' })`;
    const r = await this.#json(`${API}?spaces=drive&orderBy=createdTime&pageSize=100&fields=files(id,name,appProperties)&q=${encodeURIComponent(q)}`);
    return (r.files || [])
      .filter((f) => f.appProperties?.[BOOK_KEY] !== BOOK_PERSONAL && !/^Liederbuch\.json$/i.test(f.name))
      .map((f) => ({ fileId: f.id, name: f.name, shared: f.appProperties?.[MARK_KEY] === MARK_SHARED }));
  }

  async #findFile() {
    if (this.fileId || this.shared) return this.fileId;
    // Datei liegt in einer geteilten Ablage: nicht suchen (die Suche fände sie nicht), sondern die feste ID
    const fixed = this.storage.getItem(this.fixedIdKey);
    if (fixed) {
      this.fileId = fixed;
      this.storage.setItem(this.fileIdKey, fixed);
      return fixed;
    }
    const byName = () => this.#search(`name='${this.fileName.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`);
    if (this.personal) {
      this.fileId = await this.#search(`appProperties has { key='${BOOK_KEY}' and value='${BOOK_PERSONAL}' }`);
      if (!this.fileId) {
        // Datei aus der Zeit vor der Kennung (heißt noch „Liederbuch.json“): finden und kennzeichnen
        this.fileId = await byName();
        if (this.fileId) {
          await this.#json(`${API}/${this.fileId}?fields=id`, {
            method: 'PATCH', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ appProperties: { [BOOK_KEY]: BOOK_PERSONAL } }),
          }).catch(() => {}); // klappt es nicht, wird beim nächsten Mal wieder über den Namen gesucht
        }
      }
    } else {
      this.fileId = await byName();
    }
    if (this.fileId) this.storage.setItem(this.fileIdKey, this.fileId);
    return this.fileId;
  }

  /**
   * Datei in Drive umbenennen, falls sie noch anders heißt (z. B. nach dem Umbenennen des Liederbuchs).
   * Ohne Datei oder mit Leserechten passiert nichts.
   */
  async ensureName(name) {
    if (this.readOnly || !name || this.knownName === name) return;
    const id = await this.#findFile();
    if (!id) return;
    if (this.knownName === null) this.knownName = (await this.#json(`${API}/${id}?fields=name`)).name;
    if (this.knownName === name) return;
    await this.#json(`${API}/${id}?fields=name`, {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name }),
    });
    this.knownName = name;
  }

  /** Version der Datei oder null, wenn sie fehlt/im Papierkorb ist/kein Zugriff besteht. */
  async #version() {
    const res = await this.#api(`${API}/${this.fileId}?fields=version,trashed,driveId,ownedByMe`);
    if (res.status === 404 || res.status === 403) return null;
    if (!res.ok) await this.#fail(res);
    const meta = await res.json();
    if (meta.trashed) return null;
    // Eigene Datei wurde in eine geteilte Ablage verschoben (oder gehört nicht mehr mir): ID festhalten
    if (!this.shared && (meta.driveId || meta.ownedByMe === false)) this.storage.setItem(this.fixedIdKey, this.fileId);
    return meta.version;
  }

  #forget() {
    if (this.shared) throw new NoAccessError();
    this.fileId = null;
    this.knownName = null;
    this.storage.removeItem(this.fileIdKey);
    this.storage.removeItem(this.fixedIdKey);
  }

  /**
   * Liederbuch aus Drive lesen.
   * @param {string} [knownVersion]  zuletzt gelesene Version – ist sie gleich, wird nichts geladen
   * @returns {Promise<null | {unchanged: true} | {data: object, version: string}>}
   */
  async read(knownVersion) {
    if (!(await this.#findFile())) return null;
    const version = await this.#version();
    if (version === null) {
      this.#forget();
      return this.read(null);
    }
    if (knownVersion && version === knownVersion) return { unchanged: true };
    const data = await this.#json(`${API}/${this.fileId}?alt=media`);
    return { data, version };
  }

  async #create(name, mark, data) {
    const props = { [MARK_KEY]: mark, ...(this.personal && mark === MARK_PERSONAL ? { [BOOK_KEY]: BOOK_PERSONAL } : {}) };
    const meta = { name, mimeType: 'application/json', appProperties: props };
    const form = new FormData();
    form.append('metadata', new Blob([JSON.stringify(meta)], { type: 'application/json' }));
    form.append('file', new Blob([toFileJson(data)], { type: 'application/json' }));
    return this.#json(`${UPLOAD}?uploadType=multipart&fields=id,version,name`, { method: 'POST', body: form });
  }

  /**
   * Liederbuch nach Drive schreiben – nur, wenn die Datei noch die erwartete Version hat
   * (sonst ConflictError: neu lesen und zusammenführen; ein veralteter Stand überschreibt nie
   * einen neueren). Mit Leserechten: ReadOnlyError.
   * @returns {Promise<string>} neue Version
   */
  async write(data, expectedVersion) {
    if (this.readOnly) throw new ReadOnlyError();
    if (!(await this.#findFile())) {
      if (this.shared) throw new NoAccessError();
      if (expectedVersion) throw new ConflictError();
      const r = await this.#create(this.fileName, MARK_PERSONAL, data);
      this.fileId = r.id;
      this.storage.setItem(this.fileIdKey, r.id);
      return r.version;
    }
    const current = await this.#version();
    if (current === null) {
      this.#forget();
      throw new ConflictError();
    }
    if (current !== expectedVersion) throw new ConflictError();
    const r = await this.#json(`${UPLOAD}/${this.fileId}?uploadType=media&fields=version`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: toFileJson(data),
    });
    return r.version;
  }

  // ---------- Rechte und Teilen ----------

  /** Neue gemeinsame Datei anlegen. @returns {Promise<{id, name}>} */
  async createShared(fileName, data) {
    const r = await this.#create(fileName, MARK_SHARED, data);
    return { id: r.id, name: r.name };
  }

  /**
   * Name, eigene Rechte und Besitzer der aktuellen Datei (null, wenn es noch keine gibt).
   * driveId: gesetzt, wenn die Datei in einer geteilten Ablage liegt (dann gibt es keinen Besitzer).
   * webViewLink: die Datei in Google Drive; parents: Ordner, in dem sie liegt (für „Ordner öffnen“).
   */
  async info() {
    if (!(await this.#findFile())) return null;
    return this.#json(`${API}/${this.fileId}?fields=id,name,driveId,parents,webViewLink,ownedByMe,owners(displayName,emailAddress),capabilities(canShare,canEdit)`);
  }

  /**
   * Eigene Rolle für die aktuelle Datei: 'owner' | 'writer' | 'reader' | null (keine Datei).
   * Google setzt sie beim Schreiben selbst durch; die App richtet danach nur die Anzeige.
   */
  async role() {
    const i = await this.info();
    if (!i) return null;
    if (i.ownedByMe) return 'owner';
    return i.capabilities?.canEdit ? 'writer' : 'reader';
  }

  /**
   * Wer Zugriff auf das Liederbuch hat (Personen und Gruppen).
   * inherited: Zugriff kommt vom Ordner bzw. der geteilten Ablage – ändern oder entfernen geht nur dort.
   * @returns {Promise<{id: string, type: string, emailAddress: string, displayName: string, role: string,
   *   inherited: boolean}[]>}
   */
  async members() {
    if (!(await this.#findFile())) return [];
    // In einer geteilten Ablage können es viele sein: Google liefert höchstens 100 pro Seite
    const all = [];
    let page = '';
    for (let i = 0; i < 20; i++) {
      const r = await this.#json(`${API}/${this.fileId}/permissions?pageSize=100${page ? `&pageToken=${encodeURIComponent(page)}` : ''}`
        + '&fields=nextPageToken,permissions(id,type,role,emailAddress,displayName,permissionDetails(inherited))');
      all.push(...(r.permissions || []));
      page = r.nextPageToken;
      if (!page) break;
    }
    return all
      .filter((p) => p.type === 'user' || p.type === 'group')
      .map((p) => {
        const details = p.permissionDetails || [];
        const { permissionDetails, ...rest } = p;
        return { ...rest, inherited: details.length > 0 && details.every((d) => d.inherited) };
      });
  }

  /**
   * Person per E-Mail einladen; Google verschickt die Einladung (mit message und dem Link zur Datei).
   * @param {string} email
   * @param {string} message
   * @param {'reader'|'writer'} [role='reader']  reader: nur lesen (Abonnent), writer: darf bearbeiten
   */
  async invite(email, message, role = 'reader') {
    if (!(await this.#findFile())) throw new Error(t('sync.google-drive.dasLiederbuchWurdeNoch'));
    const params = new URLSearchParams({ sendNotificationEmail: 'true', emailMessage: message, fields: 'id' });
    const res = await this.#api(`${API}/${this.fileId}/permissions?${params}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'user', role: role === 'writer' ? 'writer' : 'reader', emailAddress: email }),
    });
    if (res.ok) return res.json();
    // Einschränkungen der geteilten Ablage bzw. der Organisation verständlich erklären
    const { reason } = await driveError(res);
    if (/DomainUsersOnly|MembersOnly|shareOutNotPermitted|shareInNotPermitted|publishOutNotPermitted/i.test(reason)) {
      throw new Error(t('sync.google-drive.dieseAblageErlaubtKein')
        + t('sync.google-drive.ablageInGoogleDrive'));
    }
    if (/NonGoogleAccounts|invalidSharingRequest/i.test(reason)) {
      throw new Error(t('sync.google-drive.emailGehoertZuKeinem', { email }));
    }
    return this.#fail(res);
  }

  /** Rechte einer Person ändern ('reader' oder 'writer'). */
  async setMemberRole(permissionId, role) {
    await this.#changePermission(permissionId, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role: role === 'writer' ? 'writer' : 'reader' }),
    });
  }

  /** Zugriff einer Person entfernen. */
  async removeMember(permissionId) {
    await this.#changePermission(permissionId, { method: 'DELETE' });
  }

  /**
   * Freigabe ändern oder entfernen. Rechte, die vom Ordner geerbt sind, lehnt Google ab (403) – auch in
   * „Meine Ablage“, wo Google sie nicht immer als geerbt kennzeichnet. Dann eine verständliche Meldung
   * statt des englischen Google-Texts.
   */
  async #changePermission(permissionId, opts) {
    const res = await this.#api(`${API}/${this.fileId}/permissions/${permissionId}`, opts);
    if (res.ok) return;
    const { reason, message } = await driveError(res);
    if (res.status === 403 && !/insufficientFilePermissions|rateLimit/i.test(reason)) {
      throw new Error(t('sync.google-drive.dasGehtHierNicht', { x: /inherit/i.test(`${reason} ${message}`) ? '' : t('sync.google-drive.vermutlich') })
        + t('sync.google-drive.dieserZugriffKommtVom'));
    }
    await this.#fail(res);
  }

  /**
   * Google-Dateiauswahl für Liederbücher, die mit mir geteilt wurden.
   * Erst durch die Auswahl darf die App (Berechtigung drive.file) die Datei öffnen.
   * @param {{fileId?: string, mine?: boolean, onForcedClose?: () => void}} [opts]  fileId: genau diese Datei
   *   vorauswählen (aus dem Einladungslink); mine: zuerst die eigene Ablage zum Durchklicken (selbst im Drive
   *   suchen, auch eigene Liederbücher); onForcedClose: wird aufgerufen, wenn die Auswahl über den eigenen
   *   „✕ Schließen“-Knopf geschlossen wurde – meist, weil Google darin einen Fehler zeigt
   * @returns {Promise<{id, name} | null>}
   */
  async pickShared({ fileId = '', mine = false, onForcedClose = null } = {}) {
    if (!this.apiKey || !this.appId) {
      throw new Error(t('sync.google-drive.fuerGeteiltesLiederbuchOeffnen'));
    }
    const token = this.auth.token();
    if (!token) throw new AuthError(t('sync.google-drive.bitteZuerstBeiGoogle'));
    await loadScript(GAPI_URL);
    await new Promise((resolve, reject) => gapi.load('picker', { callback: resolve, onerror: reject }));
    return new Promise((resolve) => {
      let picker = null;
      let closeBtn = null;
      const finish = (result) => {
        closeBtn?.remove();
        removeEventListener('keydown', onKey, true);
        try {
          picker?.setVisible(false);
          picker?.dispose();
        } catch {
          /* schon zu */
        }
        resolve(result);
      };
      const onKey = (e) => e.key === 'Escape' && finish(null);
      // folders: Ordner zeigen (zum Hineinklicken, nicht zum Auswählen). Der Typfilter gilt laut Google
      // auch für Ordner – daher deren Typ mit erlauben.
      const docs = (folders = false) => {
        const v = new google.picker.DocsView(google.picker.ViewId.DOCS)
          .setMimeTypes(folders ? `application/json,${FOLDER}` : 'application/json')
          .setMode(google.picker.DocsViewMode.LIST);
        if (folders) v.setIncludeFolders(true).setSelectFolderEnabled(false);
        return v;
      };
      // Mit Datei-ID (Einladungslink): genau diese Datei. Sonst drei Reiter: mit mir geteilte Dateien und
      // Ordner (geteilten Ordner öffnen, Datei darin wählen), „Suchen“ über alle Liederbücher, auf die ich
      // Zugriff habe, und die geteilten Ablagen (Shared Drives) zum Durchklicken. setEnableDrives verträgt
      // sich laut Google nicht mit setOwnedByMe/setParent/setFileIds – daher ein eigener Reiter.
      // Geteilte Ablagen zeigt die Auswahl inzwischen immer (Feature.SUPPORT_DRIVES ist veraltet).
      const views = fileId
        ? [docs().setFileIds(fileId)]
        : [
          ...(mine ? [docs(true).setOwnedByMe(true).setLabel(t('sync.google-drive.meineAblage'))] : []),
          docs(true).setOwnedByMe(false).setLabel(t('sync.google-drive.fuerMichFreigegeben')),
          docs().setLabel(t('shortcuts.suchen')), // nicht „Alle Liederbücher“ – so heißt schon die Gesamtansicht der App
          docs(true).setEnableDrives(true).setLabel(t('sync.google-drive.geteilteAblagen')),
        ];
      const builder = new google.picker.PickerBuilder();
      for (const v of views) builder.addView(v);
      picker = builder
        .setOAuthToken(token)
        .setDeveloperKey(this.apiKey)
        .setAppId(this.appId)
        // Eigene Adresse ausdrücklich angeben: Manche Browser (z. B. Chrome auf Android) melden Google
        // sonst eine andere Herkunft, und der Schlüssel gilt als „ungültig“.
        .setOrigin(location.origin)
        .setLocale(lang)
        .setTitle(fileId ? t('sync.google-drive.liederbuchBestaetigen') : mine ? t('sync.google-drive.liederbuchDateiWaehlen') : t('sync.google-drive.geteiltesLiederbuchWaehlen'))
        .setCallback((d) => {
          if (d.action === google.picker.Action.PICKED) {
            const f = d.docs[0];
            // Ordner sind nicht auswählbar (setSelectFolderEnabled(false)) – falls doch: wie Abbrechen
            finish(f.mimeType === FOLDER ? null : { id: f.id, name: f.name });
          } else if (d.action === google.picker.Action.CANCEL) {
            finish(null);
          }
        })
        .build();
      picker.setVisible(true);
      // Zeigt die Google-Auswahl einen Fehler (z. B. „API-Entwicklerschlüssel ist ungültig“), hat sie
      // keinen eigenen Knopf zum Schließen – daher ein eigener, der immer darüber liegt (auch Esc).
      closeBtn = Object.assign(document.createElement('button'), {
        type: 'button', className: 'picker-close', textContent: t('sync.google-drive.schliessen'), title: t('sync.google-drive.googleDateiauswahlSchliessenEsc'),
      });
      closeBtn.onclick = () => {
        finish(null);
        onForcedClose?.();
      };
      document.body.append(closeBtn);
      addEventListener('keydown', onKey, true);
    });
  }
}
