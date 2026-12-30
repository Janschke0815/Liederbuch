import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { after, before, describe, it } from 'node:test';
import { Accounts, normalizeName } from '../accounts.js';
import { Limiter, createApp } from '../app.js';

const b64 = (n, len = 32) => Buffer.alloc(len, n).toString('base64');
const entry = (name, n = 1) => ({
  name, salt: b64(n, 16), iterations: 600_000, auth: b64(n), wrapped: b64(n, 90), owner: String(n).repeat(22).slice(0, 22), recovery: b64(n + 100),
});
const code = (fn) => {
  try {
    fn();
  } catch (err) {
    return err.code;
  }
  return null;
};

describe('Konten', () => {
  it('vereinheitlicht Namen und lehnt unpassende ab', () => {
    assert.equal(normalizeName('  Jörg.W '), 'jörg.w');
    for (const bad of ['ab', 'a b c', 'x'.repeat(41), '<b>', null]) assert.equal(normalizeName(bad), null);
  });

  it('legt an, meldet an und gibt nur mit richtigem Schlüssel etwas heraus', () => {
    const a = new Accounts(':memory:');
    a.register(entry('Anna'));
    assert.deepEqual(a.salt({ name: 'ANNA' }), { salt: b64(1, 16), iterations: 600_000 });
    assert.equal(a.login({ name: 'anna', auth: b64(1) }).wrapped, b64(1, 90));
    assert.equal(code(() => a.login({ name: 'anna', auth: b64(2) })), 'login');
    assert.equal(code(() => a.login({ name: 'niemand', auth: b64(1) })), 'login');
    assert.equal(code(() => a.login({ name: 'anna' })), 'login');
    assert.equal(a.hasOwner('1'.repeat(22)), true);
    assert.equal(a.hasOwner('2'.repeat(22)), false);
  });

  it('vergibt Namen und Evolu-Schlüssel nur einmal', () => {
    const a = new Accounts(':memory:');
    a.register(entry('anna'));
    assert.equal(code(() => a.register(entry('Anna', 2))), 'taken');
    assert.equal(code(() => a.register({ ...entry('bert', 2), owner: entry('x').owner })), 'taken');
  });

  it('prüft Einladungscode und Eingaben', () => {
    const a = new Accounts(':memory:', { code: 'lagerfeuer' });
    assert.equal(code(() => a.register(entry('anna'))), 'code');
    assert.equal(code(() => a.register({ ...entry('anna'), code: 'lagerfeuer', iterations: 1 })), 'invalid');
    assert.equal(code(() => a.register({ ...entry('anna'), code: 'lagerfeuer', wrapped: { $ne: 1 } })), 'invalid');
    assert.equal(a.register({ ...entry('anna'), code: 'lagerfeuer' }).name, 'anna');
  });

  it('ändert das Passwort, setzt es mit Wiederherstellung zurück und löscht', () => {
    const a = new Accounts(':memory:');
    a.register(entry('anna'));
    const next = { salt: b64(5, 16), iterations: 700_000, newAuth: b64(5), wrapped: b64(5, 90) };
    assert.equal(code(() => a.password({ name: 'anna', auth: b64(9), ...next })), 'login');
    a.password({ name: 'anna', auth: b64(1), ...next });
    assert.equal(code(() => a.login({ name: 'anna', auth: b64(1) })), 'login');
    assert.equal(a.login({ name: 'anna', auth: b64(5) }).wrapped, b64(5, 90));
    assert.equal(code(() => a.reset({ name: 'anna', recovery: b64(1), ...next })), 'recovery');
    a.reset({ name: 'anna', recovery: b64(101), ...next, newAuth: b64(6) });
    assert.equal(code(() => a.remove({ name: 'anna', auth: b64(5) })), 'login');
    assert.equal(a.remove({ name: 'anna', auth: b64(6) }).owner, '1'.repeat(22));
    assert.equal(a.hasOwner('1'.repeat(22)), false);
  });
});

describe('HTTP', () => {
  let app;
  let relay;
  let base;
  const deleted = [];
  const listen = (s) => new Promise((r) => s.listen(0, '127.0.0.1', () => r(s.address().port)));
  const post = (action, body, headers = {}) => fetch(`${base}/api/account/${action}`, { method: 'POST', body: JSON.stringify(body), headers });

  before(async () => {
    relay = createServer();
    relay.on('upgrade', (req, socket) => socket.end(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nX-Url: ${req.url}\r\n\r\n`));
    app = createApp({
      accounts: new Accounts(':memory:'), relayPort: await listen(relay), trustProxy: true, origins: ['https://app.example'],
      deleteData: async (o) => deleted.push(o),
    });
    base = `http://127.0.0.1:${await listen(app)}`;
  });
  after(() => {
    app.close();
    relay.close();
    app.closeAllConnections();
  });

  it('meldet sich, erlaubt nur die eigene App und kennt keine anderen Wege', async () => {
    assert.deepEqual(await (await fetch(`${base}/health`)).json(), { ok: true });
    const yes = await fetch(`${base}/health`, { headers: { Origin: 'https://app.example' } });
    assert.equal(yes.headers.get('access-control-allow-origin'), 'https://app.example');
    const no = await fetch(`${base}/health`, { headers: { Origin: 'https://boese.example' } });
    assert.equal(no.headers.get('access-control-allow-origin'), null);
    for (const a of ['close', 'constructor', 'hasOwner']) assert.equal((await post(a, {})).status, 404);
    assert.equal((await post('login', { x: 'y'.repeat(9000) })).status, 413);
  });

  it('legt an und löscht samt Daten im Relay', async () => {
    assert.equal((await post('register', entry('anna'))).status, 200);
    assert.deepEqual(await (await post('remove', { name: 'anna', auth: b64(1) })).json(), {});
    assert.deepEqual(deleted, ['1'.repeat(22)]);
  });

  it('bremst Durchprobieren je Adresse; davorgesetzte Angaben im Kopf helfen nicht', async () => {
    const wrong = (via) => post('login', { name: 'anna', auth: b64(9) }, { 'X-Forwarded-For': via }).then((r) => r.status);
    for (let i = 0; i < 20; i++) assert.equal(await wrong(`10.0.0.${i}, 1.2.3.4`), 401);
    assert.equal(await wrong('9.9.9.9, 1.2.3.4'), 429);
    assert.equal(await wrong('5.6.7.8'), 401);
  });

  it('reicht nur /relay an das Relay weiter', async () => {
    const { request } = await import('node:http');
    const up = (path) => new Promise((resolve) => {
      const r = request(`${base}${path}`, { headers: { Connection: 'Upgrade', Upgrade: 'websocket' } });
      r.on('upgrade', (res, socket) => {
        socket.destroy();
        resolve(res.headers['x-url']);
      });
      r.on('error', () => resolve('zu'));
      r.end();
    });
    assert.equal(await up('/relay?ownerId=abc'), '/?ownerId=abc');
    assert.equal(await up('/anderes'), 'zu');
  });
});

it('Die Bremse löst sich nach der Wartezeit', () => {
  let now = 0;
  const l = new Limiter(2, { windowMs: 100, now: () => now });
  l.hit('a');
  assert.equal(l.blocked('a'), false);
  l.hit('a');
  assert.equal(l.blocked('a'), true);
  now = 101;
  assert.equal(l.blocked('a'), false);
});
