// Cloud-Anbieter Dropbox: jedes Liederbuch ist eine JSON-Datei im App-Ordner (Dropbox → Apps →
// <Name der Dropbox-App> → Liederbuch.json, weitere Bücher „Liederbuch – Name.json“). Die App sieht
// nur diesen Ordner. Jedes Liederbuch kann ein eigenes Dropbox-Konto haben (tokenKey, siehe bookKey).
//
// Anmeldung ohne eigenen Server: OAuth mit PKCE. Die Seite leitet zu Dropbox weiter und kommt mit
// ?code=… zurück (startLogin / finishLogin). Dropbox gibt ein Langzeit-Token (refresh_token) –
// danach muss man sich nicht mehr anmelden; das kurzlebige Zugangstoken wird still erneuert.
//
// Versionen: Dropbox vergibt jeder Dateifassung eine „rev“. Geschrieben wird nur, wenn die Datei
// noch die erwartete rev hat (mode update + strict_conflict) – sonst ConflictError, die Sync-Engine
// liest neu und führt zusammen.

import { t } from '../i18n/index.js';
import { AuthError, ConflictError } from './sync-engine.js';
import { toFileJson } from '../formats/file-format.js';

const AUTH_URL = 'https://www.dropbox.com/oauth2/authorize';
const TOKEN_URL = 'https://api.dropboxapi.com/oauth2/token';
const API = 'https://api.dropboxapi.com/2';
const CONTENT = 'https://content.dropboxapi.com/2';
export const DROPBOX_FILE = '/Liederbuch.json';
const TOKEN_KEY = 'dropbox.token';
const PKCE_KEY = 'dropbox.pkce';

/** JSON für Dropbox-API-Arg: Header dürfen nur ASCII enthalten, alles andere als \uXXXX. */
export function headerJson(value) {
  return JSON.stringify(value).replace(/[\u007f-￿]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`);
}

const base64url = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

/** Zufälliger Prüfschlüssel (code_verifier) für PKCE, 64 Zeichen. */
export function randomVerifier() {
  return base64url(crypto.getRandomValues(new Uint8Array(48)));
}

/** code_challenge = base64url(SHA-256(verifier)) */
export async function pkceChallenge(verifier) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  return base64url(new Uint8Array(hash));
}

/** Rücksprung-Adresse: diese Seite ohne Abfrage und Anker (muss so bei Dropbox eingetragen sein). */
export const dropboxRedirectUri = (loc = location) => loc.origin + loc.pathname;

/** Cloud-Anbieter Dropbox: eine JSON-Datei im App-Ordner, Anmeldung per PKCE. */
export class DropboxProvider {
  id = 'dropbox';
  name = 'Dropbox';

  /**
   * @param {{appKey: string, fetch?: typeof fetch, storage?: Storage, redirectUri?: string,
   *          path?: string, tokenKey?: string}} opts
   *   path: Datei im App-Ordner (Standard /Liederbuch.json); tokenKey: wo die Anmeldung liegt
   */
  constructor({
    appKey, fetch: f = globalThis.fetch?.bind(globalThis), storage = globalThis.localStorage, redirectUri,
    path = DROPBOX_FILE, tokenKey = TOKEN_KEY,
  } = {}) {
    this.appKey = appKey;
    this.path = path.startsWith('/') ? path : `/${path}`;
    this.tokenKey = tokenKey;
    this.fetch = f;
    this.storage = storage;
    this.redirectUri = redirectUri || (typeof location !== 'undefined' ? dropboxRedirectUri() : '');
  }

  // ---------- Anmeldung ----------

  #tokens() {
    try {
      return JSON.parse(this.storage.getItem(this.tokenKey) || 'null');
    } catch {
      return null;
    }
  }

  #saveTokens(resp, old = {}) {
    this.storage.setItem(this.tokenKey, JSON.stringify({
      accessToken: resp.access_token,
      expiresAt: Date.now() + Number(resp.expires_in || 14400) * 1000,
      refreshToken: resp.refresh_token || old.refreshToken || '',
    }));
  }

  /** Ist die App mit Dropbox verbunden (Langzeit-Token vorhanden)? */
  get signedIn() {
    const tv = this.#tokens();
    return Boolean(tv?.refreshToken || (tv?.accessToken && tv.expiresAt > Date.now()));
  }

  /**
   * Anmeldung beginnen: Prüfschlüssel merken und zu Dropbox weiterleiten.
   * @param {object} [extra] wird bis zur Rückkehr aufbewahrt (z. B. welches Liederbuch)
   * @param {{choose?: boolean}} [opts] choose: Dropbox fragt nach dem Konto (anderes Konto möglich)
   * @returns {Promise<string>} Adresse der Dropbox-Anmeldeseite
   */
  async loginUrl(extra = {}, { choose = false } = {}) {
    if (!this.appKey) throw new Error(t('sync.dropbox.keinDropboxAppSchluessel'));
    const verifier = randomVerifier();
    const state = randomVerifier().slice(0, 16);
    sessionStorage.setItem(PKCE_KEY, JSON.stringify({ verifier, state, redirectUri: this.redirectUri, ...extra }));
    const params = new URLSearchParams({
      client_id: this.appKey,
      response_type: 'code',
      code_challenge: await pkceChallenge(verifier),
      code_challenge_method: 'S256',
      redirect_uri: this.redirectUri,
      token_access_type: 'offline',
      state,
    });
    if (choose) params.set('force_reauthentication', 'true');
    return `${AUTH_URL}?${params}`;
  }

  /**
   * Rückkehr von Dropbox auswerten (?code=…&state=… oder ?error=…).
   * @param {URLSearchParams} query
   * @returns {Promise<null | object>} null, wenn die Adresse keine Dropbox-Rückkehr ist; sonst
   *   die bei loginUrl() aufbewahrten Angaben. Wirft AuthError bei Abbruch oder Fehler.
   */
  async finishLogin(query) {
    const saved = JSON.parse(sessionStorage.getItem(PKCE_KEY) || 'null');
    if (!saved || query.get('state') !== saved.state) return null;
    sessionStorage.removeItem(PKCE_KEY);
    if (query.get('error')) {
      throw new AuthError(query.get('error') === 'access_denied' ? t('sync.dropbox.anmeldungBeiDropboxAbgebrochen') : query.get('error_description') || query.get('error'));
    }
    const resp = await this.#token({
      grant_type: 'authorization_code',
      code: query.get('code') || '',
      code_verifier: saved.verifier,
      redirect_uri: saved.redirectUri,
    });
    this.#saveTokens(resp);
    return saved;
  }

  async #token(fields) {
    let res;
    try {
      res = await this.fetch(TOKEN_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ client_id: this.appKey, ...fields }),
      });
    } catch {
      throw new Error(t('sync.dropbox.dropboxNichtErreichbarOffline'));
    }
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      if (res.status === 400 || res.status === 401) throw new AuthError(t('sync.dropbox.dropboxAnmeldungUngueltigX', { x: body.error_description ? `: ${body.error_description}` : '' }));
      throw new Error(t('sync.dropbox.dropboxMeldetFehlerStatus', { status: res.status }));
    }
    return body;
  }

  /** Gültiges Zugangstoken; erneuert es bei Bedarf mit dem Langzeit-Token. */
  async #accessToken(force = false) {
    const tv = this.#tokens();
    if (!tv) throw new AuthError(t('sync.dropbox.bitteMitDropboxVerbinden'));
    if (!force && tv.accessToken && tv.expiresAt - 60_000 > Date.now()) return tv.accessToken;
    if (!tv.refreshToken) throw new AuthError(t('content.dropboxExpired'));
    try {
      const resp = await this.#token({ grant_type: 'refresh_token', refresh_token: tv.refreshToken });
      this.#saveTokens(resp, tv);
      return resp.access_token;
    } catch (err) {
      if (err instanceof AuthError) this.storage.removeItem(this.tokenKey);
      throw err;
    }
  }

  /** Abmelden (Zugang bei Dropbox widerrufen); die Datei in Dropbox bleibt erhalten. */
  signOut() {
    const tv = this.#tokens();
    this.storage.removeItem(this.tokenKey);
    if (tv?.accessToken) {
      this.fetch(`${API}/auth/token/revoke`, { method: 'POST', headers: { Authorization: `Bearer ${tv.accessToken}` } }).catch(() => {});
    }
  }

  // ---------- Dateizugriffe ----------

  /** Anfrage mit Token; bei abgelaufenem Token einmal erneuern und wiederholen. */
  async #call(url, opts = {}, retry = true) {
    const token = await this.#accessToken();
    let res;
    try {
      res = await this.fetch(url, { method: 'POST', ...opts, headers: { Authorization: `Bearer ${token}`, ...opts.headers } });
    } catch {
      throw new Error(t('sync.dropbox.dropboxNichtErreichbarOffline'));
    }
    if (res.status === 401) {
      if (retry) {
        await this.#accessToken(true);
        return this.#call(url, opts, false);
      }
      this.storage.removeItem(this.tokenKey);
      throw new AuthError(t('content.dropboxExpired'));
    }
    return res;
  }

  /** Fehlertext von Dropbox (409 = fachlicher Fehler, z. B. path/not_found). */
  static async #summary(res) {
    try {
      return (await res.clone().json()).error_summary || '';
    } catch {
      return '';
    }
  }

  async #fail(res) {
    const summary = await DropboxProvider.#summary(res);
    if (res.status === 429) throw new Error(t('sync.dropbox.dropboxZuVieleAnfragen'));
    if (res.status === 507 || /insufficient_space/.test(summary)) throw new Error(t('sync.dropbox.dropboxIstVoll'));
    throw new Error(t('sync.dropbox.dropboxMeldetFehlerStatus2', { status: res.status, x: summary ? `: ${summary}` : '' }));
  }

  /** rev der Datei oder null, wenn es sie (noch) nicht gibt. */
  async #rev() {
    const res = await this.#call(`${API}/files/get_metadata`, {
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: this.path }),
    });
    if (res.status === 409 && /not_found/.test(await DropboxProvider.#summary(res))) return null;
    if (!res.ok) await this.#fail(res);
    return (await res.json()).rev;
  }

  /**
   * Liederbuch aus Dropbox lesen.
   * @param {string} [knownVersion]  zuletzt gelesene rev – ist sie gleich, wird nichts geladen
   * @returns {Promise<null | {unchanged: true} | {data: object, version: string}>}
   */
  async read(knownVersion) {
    const rev = await this.#rev();
    if (rev === null) return null;
    if (knownVersion && rev === knownVersion) return { unchanged: true };
    const res = await this.#call(`${CONTENT}/files/download`, { headers: { 'Dropbox-API-Arg': headerJson({ path: this.path }) } });
    if (res.status === 409) return null; // inzwischen gelöscht
    if (!res.ok) await this.#fail(res);
    let version = rev;
    try {
      version = JSON.parse(res.headers.get('Dropbox-API-Result') || '{}').rev || rev;
    } catch {
      /* rev aus den Metadaten */
    }
    let data;
    try {
      data = JSON.parse(await res.text());
    } catch {
      throw new Error(t('sync.dropbox.xInDropboxIst', { x: this.path.slice(1) }));
    }
    return { data, version };
  }

  /**
   * Liederbuch nach Dropbox schreiben (nur, wenn die Datei noch die erwartete rev hat).
   * @returns {Promise<string>} neue rev
   */
  async write(data, expectedVersion) {
    const mode = expectedVersion ? { '.tag': 'update', update: expectedVersion } : { '.tag': 'add' };
    const res = await this.#call(`${CONTENT}/files/upload`, {
      headers: {
        'Content-Type': 'application/octet-stream',
        'Dropbox-API-Arg': headerJson({ path: this.path, mode, autorename: false, mute: true, strict_conflict: true }),
      },
      body: toFileJson(data),
    });
    if (res.status === 409) {
      const summary = await DropboxProvider.#summary(res);
      if (/conflict|not_found/.test(summary)) throw new ConflictError();
      await this.#fail(res);
    }
    if (!res.ok) await this.#fail(res);
    return (await res.json()).rev;
  }
}
