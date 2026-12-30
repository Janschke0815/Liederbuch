// Konten der Liederbuch-App: Name -> verschlüsselter Evolu-Schlüssel. Ohne fremde Pakete (node:sqlite).
//
// Der Server erfährt weder Passwort noch Lieder: Die App leitet aus dem Passwort zwei Schlüssel ab. Einer
// (auth) weist die Anmeldung nach – hier liegt nur seine Prüfsumme. Mit dem anderen ist der Evolu-Schlüssel
// verschlüsselt (wrapped); er verlässt das Gerät nie. Siehe src/sync/account.js.

import { createHash, timingSafeEqual } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';

/** Fehler mit HTTP-Status und Kennung, die die App in einen Text übersetzt. */
export class AccountError extends Error {
  constructor(status, code) {
    super(code);
    this.status = status;
    this.code = code;
  }
}

const sha = (text) => createHash('sha256').update(text).digest();
const matches = (text, hash) => timingSafeEqual(sha(text), hash);

/** Anmeldename vereinheitlichen; null, wenn er nicht erlaubt ist (wie normalizeName in src/sync/account.js). */
export function normalizeName(name) {
  const n = String(name ?? '').normalize('NFC').trim().toLowerCase();
  return /^[\p{L}\p{N}._-]{3,40}$/u.test(n) ? n : null;
}

const KEY = /^[A-Za-z0-9+/]{43}=$/; // 32 Byte, base64
const SALT = /^[A-Za-z0-9+/]{22}==$/; // 16 Byte, base64
const WRAPPED = /^[A-Za-z0-9+/]{40,1000}={0,2}$/;
const OWNER = /^[A-Za-z0-9_-]{22}$/;

/** Eingabe prüfen: jedes Feld muss Text im erwarteten Format sein. */
function check(input, fields) {
  for (const [field, pattern] of Object.entries(fields)) {
    if (typeof input?.[field] !== 'string' || !pattern.test(input[field])) throw new AccountError(400, 'invalid');
  }
}

function checkIterations(n) {
  if (!Number.isInteger(n) || n < 100_000 || n > 10_000_000) throw new AccountError(400, 'invalid');
}

/** Kontenspeicher in einer SQLite-Datei. */
export class Accounts {
  /**
   * @param {string} file  Pfad oder ':memory:'
   * @param {{code?: string}} opts  code: Einladungscode, der zum Anlegen eines Kontos nötig ist (leer: offen für alle)
   */
  constructor(file, { code = '' } = {}) {
    this.code = code;
    this.db = new DatabaseSync(file);
    this.db.exec(`CREATE TABLE IF NOT EXISTS account (
      name TEXT PRIMARY KEY, salt TEXT NOT NULL, iterations INTEGER NOT NULL, auth BLOB NOT NULL,
      wrapped TEXT NOT NULL, owner TEXT NOT NULL UNIQUE, recovery BLOB NOT NULL, created TEXT NOT NULL
    ) STRICT`);
  }

  #find(name) {
    const n = normalizeName(name);
    return n ? this.db.prepare('SELECT * FROM account WHERE name = ?').get(n) : undefined;
  }

  #login(input) {
    const a = this.#find(input?.name);
    if (!a || typeof input.auth !== 'string' || !matches(input.auth, a.auth)) throw new AccountError(401, 'login');
    return a;
  }

  #setPassword(name, input) {
    this.db.prepare('UPDATE account SET salt = ?, iterations = ?, auth = ?, wrapped = ? WHERE name = ?')
      .run(input.salt, input.iterations, sha(input.newAuth), input.wrapped, name);
  }

  /** Gehört dieser Evolu-Schlüssel zu einem Konto? (Nur dann nimmt das Relay Daten an.) */
  hasOwner(owner) {
    return Boolean(this.db.prepare('SELECT 1 FROM account WHERE owner = ?').get(owner));
  }

  /** Salz und Runden, die die App zum Ableiten der Schlüssel aus dem Passwort braucht. */
  salt(input) {
    const a = this.#find(input?.name);
    if (!a) throw new AccountError(401, 'login');
    return { salt: a.salt, iterations: a.iterations };
  }

  /** Neues Konto anlegen. */
  register(input) {
    const name = normalizeName(input?.name);
    if (!name) throw new AccountError(400, 'name');
    if (this.code && (typeof input.code !== 'string' || !matches(input.code, sha(this.code)))) throw new AccountError(403, 'code');
    check(input, { salt: SALT, auth: KEY, wrapped: WRAPPED, owner: OWNER, recovery: KEY });
    checkIterations(input.iterations);
    if (this.#find(name) || this.hasOwner(input.owner)) throw new AccountError(409, 'taken');
    this.db.prepare('INSERT INTO account VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(
      name, input.salt, input.iterations, sha(input.auth), input.wrapped, input.owner, sha(input.recovery), new Date().toISOString(),
    );
    return { name };
  }

  /** Anmelden: liefert den verschlüsselten Evolu-Schlüssel. */
  login(input) {
    const a = this.#login(input);
    return { name: a.name, wrapped: a.wrapped };
  }

  /** Passwort ändern (mit dem alten angemeldet). */
  password(input) {
    const a = this.#login(input);
    check(input, { salt: SALT, newAuth: KEY, wrapped: WRAPPED });
    checkIterations(input.iterations);
    this.#setPassword(a.name, input);
    return { name: a.name };
  }

  /** Passwort vergessen: neues setzen, nachgewiesen mit den 12 Wörtern (recovery ist daraus abgeleitet). */
  reset(input) {
    const a = this.#find(input?.name);
    if (!a || typeof input.recovery !== 'string' || !matches(input.recovery, a.recovery)) throw new AccountError(401, 'recovery');
    check(input, { salt: SALT, newAuth: KEY, wrapped: WRAPPED });
    checkIterations(input.iterations);
    this.#setPassword(a.name, input);
    return { name: a.name };
  }

  /** Konto löschen; liefert den Evolu-Schlüssel-Namen, damit das Relay seine Daten ebenfalls löscht. */
  remove(input) {
    const a = this.#login(input);
    this.db.prepare('DELETE FROM account WHERE name = ?').run(a.name);
    return { owner: a.owner };
  }

  close() {
    this.db.close();
  }
}
