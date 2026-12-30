// HTTP-Teil des Kontoservers: /api/account/* (Konten), /health und die Weiterleitung von /relay an das
// Evolu-Relay. So genügt nach außen ein einziger Port. Ohne fremde Pakete – das Relay startet index.js.

import { createServer } from 'node:http';
import { connect } from 'node:net';
import { AccountError } from './accounts.js';

const MAX_BODY = 8 * 1024;
const WINDOW_MS = 15 * 60 * 1000;

/** Bremse gegen Durchprobieren: höchstens max Fehlversuche je Schlüssel in 15 Minuten. */
export class Limiter {
  constructor(max, { windowMs = WINDOW_MS, now = Date.now } = {}) {
    Object.assign(this, { max, windowMs, now });
    this.hits = new Map();
  }

  #entry(key) {
    const e = this.hits.get(key);
    return e && e.until > this.now() ? e : null;
  }

  blocked(key) {
    return (this.#entry(key)?.count ?? 0) >= this.max;
  }

  hit(key) {
    const e = this.#entry(key);
    if (e) e.count++;
    else {
      if (this.hits.size > 10_000) for (const [k, v] of this.hits) if (v.until <= this.now()) this.hits.delete(k);
      this.hits.set(key, { count: 1, until: this.now() + this.windowMs });
    }
  }
}

async function readJson(req) {
  let size = 0;
  const parts = [];
  for await (const part of req) {
    size += part.length;
    if (size > MAX_BODY) throw new AccountError(413, 'invalid');
    parts.push(part);
  }
  try {
    return JSON.parse(Buffer.concat(parts).toString('utf8'));
  } catch {
    throw new AccountError(400, 'invalid');
  }
}

/**
 * @param {{accounts: import('./accounts.js').Accounts, relayPort?: number, trustProxy?: boolean, origins?: string[],
 *          deleteData?: (owner: string) => Promise<void>}} opts
 *   trustProxy: Adresse des Besuchers aus X-Forwarded-For nehmen (nur hinter dem eigenen Proxy);
 *   origins: Adressen, unter denen die App läuft (leer: alle); deleteData: Lieder eines Kontos im Relay löschen
 */
export function createApp({ accounts, relayPort = 0, trustProxy = false, origins = [], deleteData = async () => {} }) {
  const failures = new Limiter(20); // Fehlversuche je Adresse
  const signups = new Limiter(10); // neue Konten je Adresse
  const actions = new Set(['salt', 'register', 'login', 'password', 'reset', 'remove']);

  const addressOf = (req) => {
    // letzter Eintrag: den hat der eigene Proxy angehängt, davor kann der Besucher alles behaupten
    const via = trustProxy ? String(req.headers['x-forwarded-for'] || '').split(',').at(-1).trim() : '';
    return via || req.socket.remoteAddress || '';
  };

  async function handle(req) {
    const path = new URL(req.url, 'http://x').pathname;
    if (req.method === 'GET' && path === '/health') return { ok: true };
    const action = /^\/api\/account\/([a-z]+)$/.exec(path)?.[1];
    if (!action || !actions.has(action)) throw new AccountError(404, 'notfound');
    if (req.method !== 'POST') throw new AccountError(405, 'method');
    const from = addressOf(req);
    if (failures.blocked(from) || (action === 'register' && signups.blocked(from))) throw new AccountError(429, 'wait');
    const input = await readJson(req);
    try {
      const result = accounts[action](input);
      if (action === 'register') signups.hit(from);
      if (action !== 'remove') return result;
      await deleteData(result.owner);
      return {};
    } catch (err) {
      if (err instanceof AccountError && [401, 403].includes(err.status)) failures.hit(from);
      throw err;
    }
  }

  const server = createServer(async (req, res) => {
    const { origin } = req.headers;
    if (origin && (!origins.length || origins.includes(origin))) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
      res.setHeader('Access-Control-Max-Age', '86400');
    }
    if (req.method === 'OPTIONS') return res.writeHead(204).end();
    let status = 200;
    let body;
    try {
      body = await handle(req);
    } catch (err) {
      status = err instanceof AccountError ? err.status : 500;
      body = { error: err instanceof AccountError ? err.code : 'server' };
      if (status === 500) console.error(err);
    }
    res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }).end(JSON.stringify(body));
  });

  // WebSocket /relay?ownerId=… unverändert an das Evolu-Relay durchreichen
  server.on('upgrade', (req, socket, head) => {
    const url = new URL(req.url, 'http://x');
    if (!relayPort || !['/relay', '/relay/'].includes(url.pathname)) return socket.destroy();
    const relay = connect(relayPort, '127.0.0.1', () => {
      const headers = [];
      for (let i = 0; i < req.rawHeaders.length; i += 2) headers.push(`${req.rawHeaders[i]}: ${req.rawHeaders[i + 1]}`);
      relay.write(`GET /${url.search} HTTP/1.1\r\n${headers.join('\r\n')}\r\n\r\n`);
      if (head.length) relay.write(head);
      relay.pipe(socket).pipe(relay);
    });
    relay.on('error', () => socket.destroy());
    socket.on('error', () => relay.destroy());
    socket.on('close', () => relay.destroy());
  });
  return server;
}
