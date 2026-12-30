// Eigenes Konto für die App: Anmelden mit Name und Passwort am Kontoserver (Ordner server/), ohne dass der
// Server Passwort oder Lieder erfährt.
//
// Alles hängt an 12 Wörtern (dem Evolu-Schlüssel): Damit sind die Lieder verschlüsselt. Der Server bewahrt die
// Wörter nur verschlüsselt auf. Aus dem Passwort entstehen hier im Browser zwei Schlüssel (PBKDF2 + HKDF):
//   auth      weist die Anmeldung nach (geht an den Server, der nur die Prüfsumme speichert)
//   wrapKey   ver- und entschlüsselt die 12 Wörter (verlässt das Gerät nie)
// Passwort vergessen: Aus den 12 Wörtern entsteht ein Nachweis (recovery), mit dem man ein neues setzen darf.
//
// Ohne Kontoserver genügen die 12 Wörter allein; abgeglichen wird dann über das kostenlose Evolu-Relay.

import { t } from '../i18n/index.js';
import { FREE_RELAY } from './config.js';

const ITERATIONS = 600_000; // PBKDF2-SHA256, Empfehlung von OWASP
export const MIN_PASSWORD = 10;

const utf8 = (s) => new TextEncoder().encode(s);
const toBase64 = (bytes) => btoa(String.fromCharCode(...bytes));
const fromBase64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

/** Fehler vom Kontoserver; code: Kennung (login, taken, name, code, recovery, wait, …). */
export class AccountError extends Error {
  constructor(code) {
    super(messageFor(code));
    this.name = 'AccountError';
    this.code = code;
  }
}

function messageFor(code) {
  if (code === 'login') return t('sync.account.login');
  if (code === 'taken') return t('sync.account.taken');
  if (code === 'name') return t('sync.account.name');
  if (code === 'code') return t('sync.account.code');
  if (code === 'recovery') return t('sync.account.recovery');
  if (code === 'wait') return t('sync.account.wait');
  if (code === 'offline') return t('sync.account.offline');
  return t('sync.account.server');
}

/** Anmeldename vereinheitlichen; null, wenn er nicht erlaubt ist (3–40 Buchstaben, Ziffern, . _ -). */
export function normalizeName(name) {
  const n = String(name ?? '').normalize('NFC').trim().toLowerCase();
  return /^[\p{L}\p{N}._-]{3,40}$/u.test(n) ? n : null;
}

/** Eingegebene Wörter vereinheitlichen (Großschreibung, Zeilenumbrüche, Kommas, Nummern davor). */
export const normalizeWords = (words) => String(words ?? '').toLowerCase().replace(/[^a-z]+/g, ' ').trim();

/**
 * Adresse des Kontoservers vereinheitlichen („konto.example.de“ -> „https://konto.example.de“).
 * @returns {string|null} ohne / am Ende; null, wenn sie ungültig oder unverschlüsselt ist (http nur auf diesem Gerät)
 */
export function normalizeServer(input) {
  const text = String(input ?? '').trim();
  if (!text) return null;
  try {
    const url = new URL(/^[a-z]+:\/\//i.test(text) ? text : `https://${text}`);
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
    if (url.protocol !== 'https:' && !(local && url.protocol === 'http:')) return null;
    if (url.username || url.password) return null;
    return url.origin + url.pathname.replace(/\/+$/, '');
  } catch {
    return null;
  }
}

/** Adresse des Relays: beim Kontoserver unter /relay, ohne Server das kostenlose von Evolu. */
export const relayUrl = (server) => (server ? `${server.replace(/^http/, 'ws')}/relay` : FREE_RELAY);

async function hkdf(secret, info) {
  const key = await crypto.subtle.importKey('raw', secret, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits(
    { name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(), info: utf8(info) }, key, 256,
  ));
}

/** Aus dem Passwort: Nachweis für den Server (auth) und Schlüssel für die 12 Wörter (wrapKey). */
async function deriveKeys(password, salt, iterations) {
  const base = await crypto.subtle.importKey('raw', utf8(password.normalize('NFC')), 'PBKDF2', false, ['deriveBits']);
  const master = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: fromBase64(salt), iterations }, base, 256);
  return {
    auth: toBase64(await hkdf(master, 'liederbuch-auth-v1')),
    wrapKey: await crypto.subtle.importKey('raw', await hkdf(master, 'liederbuch-wrap-v1'), 'AES-GCM', false, ['encrypt', 'decrypt']),
  };
}

async function wrap(key, words) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, utf8(words)));
  return toBase64(new Uint8Array([...iv, ...ct]));
}

async function unwrap(key, wrapped) {
  const bytes = fromBase64(wrapped);
  return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.slice(0, 12) }, key, bytes.slice(12)));
}

const recoveryOf = async (words) => toBase64(await hkdf(utf8(normalizeWords(words)), 'liederbuch-recovery-v1'));

/** Verbindung zum Kontoserver. Alle Methoden werfen AccountError mit verständlicher Meldung. */
export class AccountClient {
  /**
   * @param {string} server  Adresse aus normalizeServer()
   * @param {{fetch?: typeof fetch, iterations?: number}} [opts]
   */
  constructor(server, { fetch: f = (...a) => fetch(...a), iterations = ITERATIONS } = {}) {
    this.server = server;
    this.fetch = f;
    this.iterations = iterations;
  }

  async #post(action, body) {
    let res;
    try {
      res = await this.fetch(`${this.server}/api/account/${action}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
      });
    } catch {
      throw new AccountError('offline');
    }
    const data = await res.json().catch(() => null);
    if (!res.ok || !data) throw new AccountError(data?.error || 'server');
    return data;
  }

  /** Neues Salz und die Schlüssel dazu. */
  async #fresh(password) {
    const salt = toBase64(crypto.getRandomValues(new Uint8Array(16)));
    return { salt, iterations: this.iterations, ...(await deriveKeys(password, salt, this.iterations)) };
  }

  async #keys(name, password) {
    const { salt, iterations } = await this.#post('salt', { name });
    // Ein fremder Server könnte wenige Runden verlangen, um das Passwort leichter zu erraten
    if (!(iterations >= Math.min(ITERATIONS, this.iterations))) throw new AccountError('server');
    return deriveKeys(password, salt, iterations);
  }

  /**
   * Konto anlegen.
   * @param {{name: string, password: string, words: string, owner: string, code?: string}} entry
   *   words: die 12 Wörter; owner: Evolu-Kennung dazu; code: Einladungscode, falls der Server einen verlangt
   */
  async register({ name, password, words, owner, code = '' }) {
    const { salt, iterations, auth, wrapKey } = await this.#fresh(password);
    await this.#post('register', { name, code, salt, iterations, auth, owner, wrapped: await wrap(wrapKey, words), recovery: await recoveryOf(words) });
  }

  /** Anmelden. @returns {Promise<string>} die 12 Wörter */
  async login(name, password) {
    const { auth, wrapKey } = await this.#keys(name, password);
    const { wrapped } = await this.#post('login', { name, auth });
    return unwrap(wrapKey, wrapped).catch(() => { throw new AccountError('server'); });
  }

  /** Passwort ändern. */
  async changePassword(name, oldPassword, newPassword) {
    const old = await this.#keys(name, oldPassword);
    const { wrapped } = await this.#post('login', { name, auth: old.auth });
    const words = await unwrap(old.wrapKey, wrapped);
    const { salt, iterations, auth, wrapKey } = await this.#fresh(newPassword);
    await this.#post('password', { name, auth: old.auth, salt, iterations, newAuth: auth, wrapped: await wrap(wrapKey, words) });
  }

  /** Passwort vergessen: mit den 12 Wörtern ein neues setzen. */
  async reset(name, words, newPassword) {
    const { salt, iterations, auth, wrapKey } = await this.#fresh(newPassword);
    await this.#post('reset', {
      name, recovery: await recoveryOf(words), salt, iterations, newAuth: auth, wrapped: await wrap(wrapKey, normalizeWords(words)),
    });
  }

  /** Konto samt Liedern auf dem Server löschen. */
  async remove(name, password) {
    const { auth } = await this.#keys(name, password);
    await this.#post('remove', { name, auth });
  }
}
