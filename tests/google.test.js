import { describe, it, expect } from './runner.js';
import { SongRepository } from '../src/storage/repository.js';
import { createMemoryStore } from '../src/storage/stores.js';
import { SyncEngine, AuthError, ConflictError, ReadOnlyError } from '../src/sync/sync-engine.js';
import { GoogleAuth, DRIVE_SCOPE, authMessage, googleRedirectUri } from '../src/sync/google-auth.js';
import { GoogleDriveProvider, withAllDrives, driveLocationUrl } from '../src/sync/google-drive.js';
import { BookNameStore, slimName, driveFileName } from '../src/sync/book-name.js';
import { addBook, adoptDriveBook, bookKey, personalBookName, renameBook, unknownDriveBooks } from '../src/books.js';

const memory = () => {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
};
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const fails = async (fn) => {
  try {
    await fn();
  } catch (e) {
    return e;
  }
  return null;
};

/** Attrappe der Google-Anmeldung (Google Identity Services). */
function fakeGis({ error = null, scope = DRIVE_SCOPE, token = 'tok-a' } = {}) {
  const gis = { prompts: [], hints: [] };
  gis.google = {
    accounts: {
      oauth2: {
        initTokenClient: (cfg) => ({
          requestAccessToken: ({ prompt }) => {
            gis.prompts.push(prompt);
            gis.hints.push(cfg.login_hint || '');
            if (error) cfg.error_callback({ type: error });
            else cfg.callback({ access_token: token, expires_in: 3599, scope });
          },
        }),
        hasGrantedAllScopes: (resp, s) => resp.scope.split(' ').includes(s),
      },
    },
  };
  return gis;
}

/**
 * Attrappe von Google Drive: Dateien mit Version und Freigaben; jedes Token gehört einer Person.
 * tokens: { 'tok-a': 'anna', 'tok-b': 'ben' } – anna besitzt, was sie anlegt.
 */
function fakeDrive(tokens = { 'tok-a': 'anna', 'tok-b': 'ben', 'tok-c': 'carla', 'tok-d': 'dora' }) {
  const d = { files: new Map(), next: 1, calls: [], online: true };
  // Rechte: Besitzer, direkte Freigabe oder – in einer geteilten Ablage – Mitglied der Ablage
  const roleOf = (f, who) => (f.owner === who ? 'owner'
    : f.perms.find((p) => p.who === who)?.role || f.drive?.find((p) => p.who === who)?.role
      || f.folder?.find((p) => p.who === who)?.role || null);
  d.fetch = async (url, opts = {}) => {
    if (!d.online) throw new TypeError('Failed to fetch');
    const u = new URL(url);
    const method = opts.method || 'GET';
    d.calls.push(`${method} ${u.pathname}`);
    if (u.hostname === 'oauth2.googleapis.com') return json({});
    const who = tokens[String(opts.headers?.Authorization || '').replace('Bearer ', '')];
    if (!who) return json({ error: { code: 401, message: 'Invalid Credentials' } }, 401);
    if (u.pathname.endsWith('/about')) return json({ user: { emailAddress: `${who}@x.de` } });
    const m = /\/files(?:\/([^/]+))?(\/permissions(?:\/([^/]+))?)?$/.exec(u.pathname);
    const id = m?.[1];
    const f = id ? d.files.get(id) : null;
    if (id && (!f || !roleOf(f, who))) return json({ error: { code: 404, message: 'File not found' } }, 404);
    // wie Google: Dateien in geteilten Ablagen nur mit supportsAllDrives=true
    if (f?.drive && u.searchParams.get('supportsAllDrives') !== 'true') return json({ error: { code: 404, message: 'File not found' } }, 404);
    // Datei anlegen
    if (method === 'POST' && !id) {
      const meta = JSON.parse(await opts.body.get('metadata').text());
      const nf = { id: `f${d.next++}`, name: meta.name, appProperties: meta.appProperties, owner: who, perms: [], version: '1', content: await opts.body.get('file').text() };
      d.files.set(nf.id, nf);
      return json({ id: nf.id, version: nf.version, name: nf.name });
    }
    // Suchen (nur eigene, von der App angelegte Dateien)
    if (method === 'GET' && !id) {
      const q = u.searchParams.get('q') || '';
      const name = /name='((?:[^'\\]|\\.)*)'/.exec(q)?.[1];
      const tag = /key='liederbuchBook' and value='([^']*)'/.exec(q)?.[1];
      const marks = [...q.matchAll(/key='liederbuch' and value='([^']*)'/g)].map((x) => x[1]);
      const files = [...d.files.values()].filter((x) => x.owner === who && marks.includes(x.appProperties?.liederbuch)
        && (!name || x.name === name) && (!tag || x.appProperties?.liederbuchBook === tag));
      return json({ files: files.map((x) => ({ id: x.id, name: x.name, appProperties: x.appProperties })) });
    }
    // Metadaten ändern (Name, appProperties) – nicht der Inhalt (der geht über /upload/)
    if (method === 'PATCH' && id && !u.pathname.startsWith('/upload/') && !m[2]) {
      if (roleOf(f, who) === 'reader') return json({ error: { code: 403, errors: [{ reason: 'insufficientFilePermissions' }] } }, 403);
      const b = JSON.parse(opts.body);
      if (b.name) f.name = b.name;
      if (b.appProperties) f.appProperties = { ...f.appProperties, ...b.appProperties };
      return json({ id: f.id, name: f.name });
    }
    const role = roleOf(f, who);
    if (m[2]) {
      // Freigaben
      if (method === 'GET') {
        const inherited = (f.drive || []).map((p, i) => ({ id: `d${i}`, type: 'user', role: p.role, emailAddress: `${p.who}@x.de`, permissionDetails: [{ inherited: true }] }));
        const owner = f.owner ? [{ id: 'p0', type: 'user', role: 'owner', emailAddress: `${f.owner}@x.de` }] : [];
        const direct = f.perms.map((p) => ({ id: p.id, type: 'user', role: p.role, emailAddress: `${p.who}@x.de`, ...(f.drive ? { permissionDetails: [{ inherited: false }] } : {}) }));
        // „Meine Ablage“: vom Ordner geerbte Rechte ohne Kennzeichnung (wie Google es nicht immer liefert)
        const folder = (f.folder || []).map((p, i) => ({ id: `o${i}`, type: 'user', role: p.role, emailAddress: `${p.who}@x.de` }));
        const all = [...owner, ...direct, ...inherited, ...folder];
        const start = Number(u.searchParams.get('pageToken') || 0);
        const size = Number(u.searchParams.get('pageSize') || 100);
        const next = start + size < all.length ? String(start + size) : undefined;
        return json({ permissions: all.slice(start, start + size), ...(next ? { nextPageToken: next } : {}) });
      }
      if (!['owner', 'writer', 'organizer', 'fileOrganizer'].includes(role)) return json({ error: { errors: [{ reason: 'insufficientFilePermissions' }] } }, 403);
      if (method !== 'POST' && /^d/.test(m[3])) return json({ error: { code: 403, errors: [{ reason: 'cannotModifyInheritedPermission' }], message: 'inherited' } }, 403);
      if (method !== 'POST' && /^o/.test(m[3])) return json({ error: { code: 403, errors: [{ reason: 'cannotDeletePermission' }], message: 'The permission cannot be removed.' } }, 403);
      if (method === 'POST') {
        const b = JSON.parse(opts.body);
        // Ablage erlaubt kein Teilen mit Nicht-Mitgliedern
        if (f.membersOnly && !f.drive.some((p) => `${p.who}@x.de` === b.emailAddress)) {
          return json({ error: { code: 403, errors: [{ reason: 'teamDriveTeamMembersOnlyRestriction' }], message: 'restricted' } }, 403);
        }
        const p = { id: `p${f.perms.length + 1}`, who: b.emailAddress.split('@')[0], role: b.role, message: u.searchParams.get('emailMessage') };
        f.perms.push(p);
        return json({ id: p.id });
      }
      if (method === 'PATCH') {
        f.perms.find((p) => p.id === m[3]).role = JSON.parse(opts.body).role;
        return json({});
      }
      if (method === 'DELETE') {
        f.perms = f.perms.filter((p) => p.id !== m[3]);
        return new Response(null, { status: 204 });
      }
    }
    if (method === 'GET' && u.searchParams.get('alt') === 'media') return new Response(f.content);
    if (method === 'GET') {
      // in geteilten Ablagen: driveId statt Besitzer (ownedByMe liefert Google dort nicht)
      return json({ id: f.id, name: f.name, version: f.version, trashed: false, ...(f.drive ? { driveId: 'drv' } : { ownedByMe: role === 'owner' }), capabilities: { canEdit: role !== 'reader', canShare: role !== 'reader' } });
    }
    if (method === 'PATCH') {
      if (role === 'reader') return json({ error: { code: 403, errors: [{ reason: 'insufficientFilePermissions' }], message: 'no write' } }, 403);
      f.content = opts.body;
      f.version = String(Number(f.version) + 1);
      return json({ version: f.version });
    }
    return json({}, 400);
  };
  /** Datei in eine geteilte Ablage verschieben: gehört dann der Ablage, ihre Mitglieder erben die Rechte. */
  d.moveToSharedDrive = (fileId, members) => {
    const f = d.files.get(fileId);
    f.owner = null;
    f.drive = Object.entries(members).map(([who, role]) => ({ who, role }));
  };
  /** Datei liegt in einem geteilten Ordner in „Meine Ablage“: who erbt die Rechte vom Ordner. */
  d.shareViaFolder = (fileId, who, role) => {
    const f = d.files.get(fileId);
    (f.folder ||= []).push({ who, role });
  };
  /** Datei für eine Person freigeben (wie über Drive). */
  d.share = (fileId, who, role) => d.files.get(fileId).perms.push({ id: `p${Math.random()}`, who, role });
  return d;
}

/** Angemeldete Person mit eigenem Gerätespeicher. */
function person(drive, token, { book } = {}) {
  const storage = memory();
  storage.setItem('gdrive.token', JSON.stringify({ accessToken: token, expiresAt: Date.now() + 3600_000 }));
  const auth = new GoogleAuth({ clientId: 'cid', storage, session: memory(), fetch: drive.fetch });
  const provider = new GoogleDriveProvider({ auth, book, storage, fetch: drive.fetch });
  return { storage, auth, provider };
}

const titles = async (repo) => (await repo.list()).map((s) => s.title).sort();

describe('Google: Anmeldung', () => {
  it('Anmelden mit Fenster speichert das Token; still = ohne Rückfrage', async () => {
    const gis = fakeGis();
    const storage = memory();
    const auth = new GoogleAuth({ clientId: 'cid', storage, session: memory(), gis: async () => gis.google });
    expect(auth.signedIn).toBe(false);
    await auth.signIn();
    expect(auth.signedIn).toBe(true);
    expect(auth.token()).toBe('tok-a');
    await auth.signIn({ silent: true });
    expect(gis.prompts).toEqual(['', 'none']);
  });

  it('Abbruch, blockiertes Fenster und fehlende Zustimmung: verständliche Meldung', async () => {
    for (const [error, text] of [['popup_closed', 'abgebrochen'], ['popup_failed_to_open', 'blockiert']]) {
      const gis = fakeGis({ error });
      const auth = new GoogleAuth({ clientId: 'cid', storage: memory(), session: memory(), gis: async () => gis.google });
      const err = await fails(() => auth.signIn());
      expect(err instanceof AuthError).toBe(true);
      expect(err.message).toContain(text);
    }
    const gis = fakeGis({ scope: 'email' });
    const auth = new GoogleAuth({ clientId: 'cid', storage: memory(), session: memory(), gis: async () => gis.google });
    expect((await fails(() => auth.signIn())).message).toContain('nicht erlaubt');
  });

  it('ohne Client-ID: Hinweis auf die Einrichtung', async () => {
    const auth = new GoogleAuth({ clientId: '', storage: memory(), session: memory(), gis: async () => fakeGis().google });
    const err = await fails(() => auth.signIn());
    expect(err instanceof AuthError).toBe(true);
    expect(err.message).toContain('Einrichtung');
  });

  it('abgelaufenes Token zählt nicht; expire() vergisst es, das Gerät bleibt „bekannt“', () => {
    const storage = memory();
    const auth = new GoogleAuth({ clientId: 'cid', storage, session: memory() });
    storage.setItem('gdrive.token', JSON.stringify({ accessToken: 'alt', expiresAt: Date.now() + 30_000 }));
    expect(auth.signedIn).toBe(false); // weniger als eine Minute übrig
    storage.setItem('gdrive.token', JSON.stringify({ accessToken: 'neu', expiresAt: Date.now() + 3600_000 }));
    expect(auth.signedIn).toBe(true);
    auth.expire();
    expect(auth.signedIn).toBe(false);
    expect(auth.known).toBe(true);
  });

  it('Weiterleitung: Anmeldeseite, Rückkehr mit Token, fremde Rückkehr wird ignoriert', () => {
    const storage = memory();
    const auth = new GoogleAuth({ clientId: 'cid', storage, session: memory(), redirectUri: 'https://x.de/app/' });
    const url = new URL(auth.loginUrl({ silent: true, extra: { bookId: 'personal' } }));
    expect(url.origin + url.pathname).toBe('https://accounts.google.com/o/oauth2/v2/auth');
    expect(url.searchParams.get('response_type')).toBe('token');
    expect(url.searchParams.get('scope')).toBe(DRIVE_SCOPE);
    expect(url.searchParams.get('redirect_uri')).toBe('https://x.de/app/');
    expect(url.searchParams.get('prompt')).toBe('none');
    expect(auth.finishLogin('#abo=https%3A%2F%2Fx.de')).toBe(null);
    expect(auth.finishLogin('#access_token=t&state=falsch')).toBe(null);
    const state = url.searchParams.get('state');
    const saved = auth.finishLogin(`#access_token=tok-r&expires_in=3599&scope=${encodeURIComponent(DRIVE_SCOPE)}&state=${state}`);
    expect(saved.bookId).toBe('personal');
    expect(auth.token()).toBe('tok-r');
  });

  it('Weiterleitung: still nicht möglich -> noch einmal mit Rückfrage; Ablehnen -> Meldung', () => {
    const auth = new GoogleAuth({ clientId: 'cid', storage: memory(), session: memory(), redirectUri: 'https://x.de/' });
    let state = new URL(auth.loginUrl({ silent: true })).searchParams.get('state');
    let err = null;
    try {
      auth.finishLogin(`#error=interaction_required&state=${state}`);
    } catch (e) {
      err = e;
    }
    expect(err.retry).toBe(true);
    state = new URL(auth.loginUrl()).searchParams.get('state');
    try {
      auth.finishLogin(`#error=access_denied&state=${state}`);
    } catch (e) {
      err = e;
    }
    expect(err instanceof AuthError).toBe(true);
    expect(err.retry).toBe(false);
    expect(err.message).toContain('nicht erlaubt');
  });

  it('Abmelden widerruft den Zugang bei Google', () => {
    const drive = fakeDrive();
    const { auth } = person(drive, 'tok-a');
    auth.signOut();
    expect(auth.signedIn).toBe(false);
    expect(auth.known).toBe(false);
    expect(drive.calls).toEqual(['POST /revoke']);
  });

  it('Rücksprung-Adresse und Meldungen', () => {
    expect(googleRedirectUri({ origin: 'https://x.de', pathname: '/Liederbuch/' })).toBe('https://x.de/Liederbuch/');
    expect(authMessage('redirect_uri_mismatch')).toContain('Weiterleitung');
  });
});

describe('Google: Speicherschicht', () => {
  it('legt die Datei an, liest, erkennt „unverändert“; veralteter Stand überschreibt nie', async () => {
    const drive = fakeDrive();
    const { provider } = person(drive, 'tok-a');
    expect(await provider.read()).toBe(null);
    const v1 = await provider.write({ format: 'liederbuch-sync', version: 2, songs: [] }, null);
    const r = await provider.read();
    expect(r.version).toBe(v1);
    expect(r.data.format).toBe('liederbuch-sync');
    expect(await provider.read(v1)).toEqual({ unchanged: true });
    const v2 = await provider.write({ format: 'liederbuch-sync', version: 2, songs: [] }, v1);
    expect(await fails(() => provider.write({ songs: [] }, v1)) instanceof ConflictError).toBe(true);
    expect((await provider.read()).version).toBe(v2);
  });

  it('Datei wird auf einem zweiten Gerät wiedergefunden', async () => {
    const drive = fakeDrive();
    await person(drive, 'tok-a').provider.write({ format: 'liederbuch-sync', version: 2, songs: [] }, null);
    const r = await person(drive, 'tok-a').provider.read();
    expect(r.data.format).toBe('liederbuch-sync');
    expect(drive.files.size).toBe(1);
  });

  it('abgelaufenes oder widerrufenes Token: AuthError, Token wird vergessen', async () => {
    const drive = fakeDrive();
    const { provider, auth } = person(drive, 'tok-widerrufen');
    const err = await fails(() => provider.read());
    expect(err instanceof AuthError).toBe(true);
    expect(err.message).toContain('neu anmelden');
    expect(auth.signedIn).toBe(false);
    expect(await fails(() => provider.read()) instanceof AuthError).toBe(true); // ohne Netz-Anfrage
  });

  it('offline: verständliche Meldung, keine Abmeldung', async () => {
    const drive = fakeDrive();
    const { provider, auth } = person(drive, 'tok-a');
    drive.online = false;
    expect((await fails(() => provider.read())).message).toContain('offline');
    expect(auth.signedIn).toBe(true);
  });
});

describe('Google: Rollen', () => {
  async function bookOfAnna(drive) {
    const anna = person(drive, 'tok-a');
    await anna.provider.write({ format: 'liederbuch-sync', version: 2, songs: [] }, null);
    return anna;
  }

  it('Besitzer, Bearbeiter und Leser werden erkannt', async () => {
    const drive = fakeDrive();
    const anna = await bookOfAnna(drive);
    const fileId = anna.provider.fileId;
    expect(await anna.provider.role()).toBe('owner');
    drive.share(fileId, 'ben', 'reader');
    const ben = person(drive, 'tok-b', { book: { shared: true, fileId } });
    expect(await ben.provider.role()).toBe('reader');
    drive.files.get(fileId).perms[0].role = 'writer';
    expect(await ben.provider.role()).toBe('writer');
  });

  it('Leser kann nicht schreiben – Google lehnt ab, die App meldet „nur lesen“', async () => {
    const drive = fakeDrive();
    const anna = await bookOfAnna(drive);
    const fileId = anna.provider.fileId;
    drive.share(fileId, 'ben', 'reader');
    const ben = person(drive, 'tok-b', { book: { shared: true, fileId } });
    const { version } = await ben.provider.read();
    const err = await fails(() => ben.provider.write({ songs: [] }, version));
    expect(err instanceof ReadOnlyError).toBe(true);
    expect(drive.files.get(fileId).version).toBe(version);
    // als „nur lesen“ bekannt: schreibt gar nicht erst
    const ro = person(drive, 'tok-b', { book: { shared: true, fileId, readOnly: true } });
    drive.calls = [];
    expect(await fails(() => ro.provider.write({ songs: [] }, version)) instanceof ReadOnlyError).toBe(true);
    expect(drive.calls).toEqual([]);
  });

  it('Leser kann niemanden einladen', async () => {
    const drive = fakeDrive();
    const anna = await bookOfAnna(drive);
    drive.share(anna.provider.fileId, 'ben', 'reader');
    const ben = person(drive, 'tok-b', { book: { shared: true, fileId: anna.provider.fileId } });
    expect(await fails(() => ben.provider.invite('carla@x.de', 'Hallo')) instanceof ReadOnlyError).toBe(true);
  });

  it('Einladung per E-Mail: standardmäßig nur lesen, Rolle änderbar, entfernen', async () => {
    const drive = fakeDrive();
    const anna = await bookOfAnna(drive);
    await anna.provider.invite('ben@x.de', 'Komm dazu: https://x.de/#drive=…');
    let members = await anna.provider.members();
    const ben = members.find((p) => p.emailAddress === 'ben@x.de');
    expect(ben.role).toBe('reader');
    expect(drive.files.get(anna.provider.fileId).perms[0].message).toContain('#drive=');
    await anna.provider.setMemberRole(ben.id, 'writer');
    members = await anna.provider.members();
    expect(members.find((p) => p.emailAddress === 'ben@x.de').role).toBe('writer');
    await anna.provider.removeMember(ben.id);
    expect((await anna.provider.members()).length).toBe(1);
  });

  it('Abonnent mit Leserechten bekommt alles, schreibt aber nie zurück', async () => {
    const drive = fakeDrive();
    const editor = new SongRepository(createMemoryStore());
    await editor.create('{title: Alpha}');
    const anna = person(drive, 'tok-a');
    const eA = new SyncEngine(editor, anna.provider);
    eA.state = 'idle';
    await eA.sync();
    const fileId = anna.provider.fileId;
    drive.share(fileId, 'ben', 'reader');

    const reader = new SongRepository(createMemoryStore());
    const ben = person(drive, 'tok-b', { book: { shared: true, fileId, readOnly: true } });
    const eB = new SyncEngine(reader, ben.provider, { readOnly: true });
    eB.state = 'idle';
    await eB.sync();
    expect(await titles(reader)).toEqual(['Alpha']);
    expect(eB.state).toBe('idle');

    // Editor ändert -> Abonnent bekommt es; die Datei schreibt nur der Editor
    const song = (await editor.list())[0];
    await editor.update(song.id, { chordpro: '{title: Alpha (neu)}', transpose: 2 });
    await eA.sync();
    const version = drive.files.get(fileId).version;
    await eB.sync();
    expect(await titles(reader)).toEqual(['Alpha (neu)']);
    expect((await reader.list())[0].transpose).toBe(2);
    expect(drive.files.get(fileId).version).toBe(version);
    expect(drive.calls.filter((c) => c.startsWith('PATCH')).length).toBe(1); // nur die Änderung des Editors (Anlegen ist POST)
  });
});

describe('Google: Umzug der vorhandenen Lieder', () => {
  it('Lieder vom Gerät landen beim ersten Verbinden in Drive', async () => {
    const drive = fakeDrive();
    const repo = new SongRepository(createMemoryStore());
    await repo.create('{title: Vom Gerät}');
    await repo.create('{title: Aus der Sicherung}');
    const anna = person(drive, 'tok-a');
    const e = new SyncEngine(repo, anna.provider);
    e.state = 'idle';
    await e.sync();
    const file = JSON.parse([...drive.files.values()][0].content);
    expect(file.songs.map((s) => s.chordpro).sort()).toEqual(['{title: Aus der Sicherung}', '{title: Vom Gerät}']);
  });

  it('liegt schon eine Datei in Drive, wird zusammengeführt – nichts geht verloren', async () => {
    const drive = fakeDrive();
    const old = new SongRepository(createMemoryStore());
    await old.create('{title: Schon in Drive}');
    const e1 = new SyncEngine(old, person(drive, 'tok-a').provider);
    e1.state = 'idle';
    await e1.sync();

    const device = new SongRepository(createMemoryStore());
    await device.create('{title: Nur auf dem Gerät}');
    const e2 = new SyncEngine(device, person(drive, 'tok-a').provider);
    e2.state = 'idle';
    await e2.sync();
    expect(await titles(device)).toEqual(['Nur auf dem Gerät', 'Schon in Drive']);
    const file = JSON.parse([...drive.files.values()][0].content);
    expect(file.songs.length).toBe(2);
    expect(drive.files.size).toBe(1);
  });
});

describe('Google: mehrere Liederbücher mit eigenem Konto (2.2)', () => {
  it('jedes Buch hat seine eigene Anmeldung; das Konto wird gemerkt und beim nächsten Mal vorgeschlagen', async () => {
    const drive = fakeDrive();
    const storage = memory();
    const gisA = fakeGis({ token: 'tok-a' });
    const gisB = fakeGis({ token: 'tok-b' });
    const mine = new GoogleAuth({ clientId: 'cid', storage, session: memory(), fetch: drive.fetch, gis: async () => gisA.google });
    const band = new GoogleAuth({
      clientId: 'cid', storage, session: memory(), fetch: drive.fetch, gis: async () => gisB.google,
      tokenKey: 'gdrive.token:book-1', accountKey: 'gdrive.account:book-1',
    });
    await mine.signIn();
    expect(band.signedIn).toBe(false); // sieht die Anmeldung des persönlichen Buchs nicht
    await band.signIn({ choose: true });
    expect(gisB.prompts).toEqual(['select_account']);
    expect(mine.token()).toBe('tok-a');
    expect(band.token()).toBe('tok-b');
    expect(mine.account).toBe('anna@x.de');
    expect(band.account).toBe('ben@x.de');
    await band.signIn({ silent: true });
    expect(gisB.hints).toEqual(['', 'ben@x.de']);
  });

  it('Konto nachtragen für ältere Anmeldungen (Anzeige im Cloud-Dialog)', async () => {
    const drive = fakeDrive();
    const { auth } = person(drive, 'tok-b');
    expect(auth.account).toBe('');
    expect(await auth.ensureAccount()).toBe('ben@x.de');
    expect(auth.account).toBe('ben@x.de');
    const calls = drive.calls.length;
    await auth.ensureAccount(); // schon bekannt: keine weitere Anfrage
    expect(drive.calls.length).toBe(calls);
    const out = new GoogleAuth({ clientId: 'cid', storage: memory(), session: memory(), fetch: drive.fetch });
    expect(await out.ensureAccount()).toBe(''); // nicht angemeldet: nichts nachzutragen
  });

  it('Weiterleitung: Token landet beim Buch, das die Anmeldung begonnen hat', () => {
    const storage = memory();
    const session = memory();
    const join = new GoogleAuth({ clientId: 'cid', storage, session, redirectUri: 'https://x.de/', tokenKey: 'gdrive.token:join', accountKey: 'gdrive.account:join' });
    const url = new URL(join.loginUrl({ choose: true, extra: { join: 'f9' } }));
    expect(url.searchParams.get('prompt')).toBe('select_account');
    // zurück auf der Seite: dort ist ein anderes Buch geöffnet (eigene GoogleAuth)
    const other = new GoogleAuth({ clientId: 'cid', storage, session, redirectUri: 'https://x.de/' });
    const saved = other.finishLogin(`#access_token=tok-j&expires_in=3599&scope=${encodeURIComponent(DRIVE_SCOPE)}&state=${url.searchParams.get('state')}`);
    expect(saved.join).toBe('f9');
    expect(other.signedIn).toBe(false);
    expect(join.token()).toBe('tok-j');
  });

  it('Weiterleitung mit gemerktem Konto: login_hint', () => {
    const storage = memory();
    storage.setItem('gdrive.account', 'anna@x.de');
    const auth = new GoogleAuth({ clientId: 'cid', storage, session: memory(), redirectUri: 'https://x.de/' });
    expect(new URL(auth.loginUrl({ silent: true })).searchParams.get('login_hint')).toBe('anna@x.de');
    expect(new URL(auth.loginUrl({ choose: true })).searchParams.has('login_hint')).toBe(false);
  });

  it('weiteres eigenes Buch: eigene Datei neben Liederbuch.json, eigene gemerkte ID', async () => {
    const drive = fakeDrive();
    const { storage, auth } = person(drive, 'tok-a');
    const personal = new GoogleDriveProvider({ auth, storage, fetch: drive.fetch });
    const band = new GoogleDriveProvider({ auth, storage, fetch: drive.fetch, fileName: 'Liederbuch – Band.json', fileIdKey: 'gdrive.fileId:book-1' });
    await personal.write({ songs: [{ id: 'p' }] }, null);
    expect(await band.read()).toBe(null); // findet nicht die persönliche Datei
    await band.write({ songs: [{ id: 'b' }] }, null);
    expect([...drive.files.values()].map((f) => f.name).sort()).toEqual(['Liederbuch – Band.json', 'Liederbuch.json']);
    expect(storage.getItem('gdrive.fileId:book-1') === storage.getItem('gdrive.fileId')).toBe(false);
    // neues Gerät: findet die Datei über den Namen
    const other = person(drive, 'tok-a');
    const again = new GoogleDriveProvider({ auth: other.auth, storage: other.storage, fetch: drive.fetch, fileName: 'Liederbuch – Band.json', fileIdKey: 'gdrive.fileId:book-1' });
    expect((await again.read()).data.songs[0].id).toBe('b');
  });
});

describe('Google: weitere eigene Liederbücher finden (2.4.3)', () => {
  it('neues Gerät findet die am Laptop angelegten Bücher, ohne das persönliche', async () => {
    const drive = fakeDrive();
    const laptop = person(drive, 'tok-a');
    await new GoogleDriveProvider({ auth: laptop.auth, storage: laptop.storage, fetch: drive.fetch }).write({ songs: [] }, null);
    await new GoogleDriveProvider({ auth: laptop.auth, storage: laptop.storage, fetch: drive.fetch, fileName: 'Liederbuch – Band.json', fileIdKey: 'x' }).write({ songs: [{ id: 'b' }] }, null);
    const sharedId = (await laptop.provider.createShared('Liederbuch – Chor.json', { songs: [] })).id;
    await person(drive, 'tok-b').provider.listOwnBooks().then((l) => expect(l).toEqual([])); // fremdes Konto
    const phone = person(drive, 'tok-a');
    const found = await phone.provider.listOwnBooks();
    expect(found.map((f) => [f.name, f.shared])).toEqual([['Liederbuch – Band.json', false], ['Liederbuch – Chor.json', true]]);
    expect(found[1].fileId).toBe(sharedId);
    // eintragen: Band wird eigenes Buch mit gemerkter Datei-ID und liest die Lieder des Laptops
    const unknown = unknownDriveBooks(found, phone.storage);
    expect(unknown.length).toBe(2);
    const token = phone.storage.getItem('gdrive.token');
    const band = adoptDriveBook(unknown[0], { token, global: true }, phone.storage);
    const chor = adoptDriveBook(unknown[1], { token, global: true }, phone.storage);
    expect([band.name, band.file, chor.name, chor.shared, Boolean(chor.ownAuth)]).toEqual(['Band', 'Liederbuch – Band.json', 'Chor', true, false]);
    expect(phone.storage.getItem(bookKey(band, 'sync.provider'))).toBe('gdrive');
    const auth = new GoogleAuth({ clientId: 'cid', storage: phone.storage, session: memory(), fetch: drive.fetch, tokenKey: bookKey(band, 'gdrive.token') });
    const p = new GoogleDriveProvider({ auth, storage: phone.storage, fetch: drive.fetch, fileName: band.file, fileIdKey: bookKey(band, 'gdrive.fileId') });
    expect((await p.read()).data.songs[0].id).toBe('b');
    expect(unknownDriveBooks(found, phone.storage)).toEqual([]); // nicht noch einmal anbieten
  });

  it('selbst in Drive gewählt: fremdes Buch ohne Schreibrecht wird „nur lesen“', () => {
    const st = memory();
    const b = adoptDriveBook({ fileId: 'f7', name: 'Liederbuch – Chor.json', shared: true, readOnly: true }, { global: true }, st);
    expect([b.shared, Boolean(b.readOnly), b.name]).toEqual([true, true, 'Chor']);
  });

  it('bekannt per Dateiname, solange die Datei-ID noch fehlt', () => {
    const st = memory();
    const b = addBook({ name: 'Band' }, st);
    expect(unknownDriveBooks([{ fileId: 'f9', name: b.file }], st)).toEqual([]);
  });
});

describe('Google: Name des Liederbuchs gleicht mit ab (2.3.10)', () => {
  const device = (drive, name = null) => {
    const p = person(drive, 'tok-a');
    if (name) p.storage.setItem('personalName', name);
    const book = { id: 'personal', name: name || 'Mein Liederbuch' };
    const store = new BookNameStore(book, p.storage);
    const repo = new SongRepository(createMemoryStore());
    const engine = new SyncEngine(repo, p.provider, { extra: [{ key: 'book', repo: store, slim: slimName }] });
    engine.state = 'idle';
    return { ...p, book, store, repo, engine };
  };

  it('Handy „DPSG Liederbuch“, Laptop Standardname: danach heißen beide „DPSG Liederbuch“', async () => {
    const drive = fakeDrive();
    const phone = device(drive, 'DPSG Liederbuch');
    const laptop = device(drive);
    await phone.engine.sync();
    await laptop.engine.sync();
    expect(laptop.book.name).toBe('DPSG Liederbuch');
    expect(personalBookName(laptop.storage)).toBe('DPSG Liederbuch');
    expect(drive.files.size).toBe(1);
  });

  it('spätere Umbenennung gewinnt, auch gegen einen schon gewählten Namen', async () => {
    const drive = fakeDrive();
    const phone = device(drive, 'DPSG Liederbuch');
    const laptop = device(drive);
    await phone.engine.sync();
    await laptop.engine.sync();
    renameBook('personal', 'Lagerfeuer', laptop.storage);
    laptop.book.name = 'Lagerfeuer';
    laptop.store.renamed('Lagerfeuer');
    await laptop.engine.sync();
    await phone.engine.sync();
    expect(phone.book.name).toBe('Lagerfeuer');
    expect(personalBookName(phone.storage)).toBe('Lagerfeuer');
  });

  it('Drive-Datei heißt wie das Buch; alte „Liederbuch.json“ wird gefunden, gekennzeichnet und nicht doppelt angelegt', async () => {
    const drive = fakeDrive();
    // Datei aus der Zeit vor der Kennung
    drive.files.set('old', { id: 'old', name: 'Liederbuch.json', appProperties: { liederbuch: 'sync' }, owner: 'anna', perms: [], version: '1', content: JSON.stringify({ format: 'liederbuch-sync', version: 2, songs: [], setlists: [] }) });
    const phone = device(drive, 'DPSG Liederbuch');
    await phone.engine.sync();
    expect(drive.files.get('old').appProperties.liederbuchBook).toBe('personal');
    await phone.provider.ensureName(driveFileName(phone.book, phone.book.name));
    expect(drive.files.get('old').name).toBe('Liederbuch – DPSG Liederbuch.json');
    // neues Gerät ohne gemerkte Datei-ID findet sie trotz neuem Namen
    const tablet = device(drive);
    await tablet.engine.sync();
    expect(drive.files.size).toBe(1);
    expect(tablet.book.name).toBe('DPSG Liederbuch');
  });

  it('neu angelegte persönliche Datei trägt die Kennung; Standardname bleibt „Liederbuch.json“', async () => {
    const drive = fakeDrive();
    const laptop = device(drive);
    await laptop.engine.sync();
    const f = [...drive.files.values()][0];
    expect(f.appProperties.liederbuchBook).toBe('personal');
    expect(driveFileName(laptop.book, laptop.book.name)).toBe('Liederbuch.json');
  });
});

describe('Google: geteilte Ablage (Shared Drive)', () => {
  // anna legt ein gemeinsames Liederbuch an und verschiebt es in die Ablage der Pfadfinder;
  // ben bearbeitet dort, carla darf dort nur lesen, dora ist nicht Mitglied
  async function stammesBook(drive) {
    const anna = person(drive, 'tok-a');
    const { id } = await anna.provider.createShared('Liederbuch – Stamm.json', { format: 'liederbuch-sync', version: 2, songs: [] });
    drive.moveToSharedDrive(id, { anna: 'organizer', ben: 'writer', carla: 'reader' });
    return id;
  }

  it('Mitglieder der Ablage lesen und schreiben ohne Einladung; Leser der Ablage bleiben Leser', async () => {
    const drive = fakeDrive();
    const fileId = await stammesBook(drive);
    const ben = person(drive, 'tok-b', { book: { shared: true, fileId } });
    expect(await ben.provider.role()).toBe('writer');
    const { version } = await ben.provider.read();
    const v2 = await ben.provider.write({ format: 'liederbuch-sync', version: 2, songs: [] }, version);
    expect(v2).toBe(String(Number(version) + 1));
    const carla = person(drive, 'tok-c', { book: { shared: true, fileId } });
    expect(await carla.provider.role()).toBe('reader');
    expect((await carla.provider.info()).driveId).toBe('drv');
  });

  it('wer in der Ablage bearbeitet, lädt Leser von außen ein und entfernt sie wieder', async () => {
    const drive = fakeDrive();
    const fileId = await stammesBook(drive);
    const ben = person(drive, 'tok-b', { book: { shared: true, fileId } });
    await ben.provider.invite('dora@x.de', 'Hallo', 'reader');
    const dora = person(drive, 'tok-d', { book: { shared: true, fileId } });
    expect(await dora.provider.role()).toBe('reader');
    const members = await ben.provider.members();
    const fromFolder = members.filter((m) => m.inherited).map((m) => m.emailAddress).sort();
    expect(fromFolder).toEqual(['anna@x.de', 'ben@x.de', 'carla@x.de']);
    const invited = members.find((m) => m.emailAddress === 'dora@x.de');
    expect(invited.inherited).toBe(false);
    await ben.provider.removeMember(invited.id);
    expect(await dora.provider.role().catch(() => 'kein Zugriff')).toBe('kein Zugriff');
  });

  it('Leser der Ablage kann niemanden einladen', async () => {
    const drive = fakeDrive();
    const fileId = await stammesBook(drive);
    const carla = person(drive, 'tok-c', { book: { shared: true, fileId } });
    expect(await fails(() => carla.provider.invite('dora@x.de', 'Hallo')) instanceof ReadOnlyError).toBe(true);
  });

  it('das eigene Gerät des Anlegers schreibt nach dem Verschieben weiter in dieselbe Datei', async () => {
    const drive = fakeDrive();
    const anna = person(drive, 'tok-a');
    await anna.provider.write({ format: 'liederbuch-sync', version: 2, songs: [] }, null);
    const fileId = anna.provider.fileId;
    drive.moveToSharedDrive(fileId, { anna: 'organizer' });
    const r = await anna.provider.read();
    await anna.provider.write({ format: 'liederbuch-sync', version: 2, songs: [] }, r.version);
    expect(anna.provider.fileId).toBe(fileId);
    expect(drive.files.size).toBe(1);
  });

  it('eigenes Buch in der Ablage: nach Abmelden und neu Anmelden entsteht keine zweite Datei', async () => {
    const drive = fakeDrive();
    const own = { fileName: 'Liederbuch – Stamm.json', fileIdKey: 'gdrive.fileId:book-s' };
    const anna = person(drive, 'tok-a');
    const p1 = new GoogleDriveProvider({ auth: anna.auth, storage: anna.storage, fetch: drive.fetch, ...own });
    await p1.write({ format: 'liederbuch-sync', version: 2, songs: [{ id: 'a' }] }, null);
    const fileId = p1.fileId;
    drive.moveToSharedDrive(fileId, { anna: 'organizer', ben: 'writer' });
    await p1.read(); // bemerkt die geteilte Ablage und merkt sich die ID fest
    expect(anna.storage.getItem('gdrive.fixedFileId:book-s')).toBe(fileId);
    p1.signOut();
    expect(anna.storage.getItem('gdrive.fileId:book-s')).toBe(null);
    // neu anmelden (neue Anmeldung, gleicher Gerätespeicher)
    anna.storage.setItem('gdrive.token', JSON.stringify({ accessToken: 'tok-a', expiresAt: Date.now() + 3600_000 }));
    const auth = new GoogleAuth({ clientId: 'cid', storage: anna.storage, session: memory(), fetch: drive.fetch });
    const p2 = new GoogleDriveProvider({ auth, storage: anna.storage, fetch: drive.fetch, ...own });
    const r = await p2.read();
    expect(r.data.songs[0].id).toBe('a');
    await p2.write({ format: 'liederbuch-sync', version: 2, songs: [{ id: 'b' }] }, r.version);
    expect(p2.fileId).toBe(fileId);
    expect(drive.files.size).toBe(1);
  });

  it('eigenes Buch, das gelöscht wurde: feste ID wird vergessen, neue Datei wie bisher', async () => {
    const drive = fakeDrive();
    const anna = person(drive, 'tok-a');
    await anna.provider.write({ format: 'liederbuch-sync', version: 2, songs: [] }, null);
    const fileId = anna.provider.fileId;
    drive.moveToSharedDrive(fileId, { anna: 'organizer' });
    await anna.provider.read();
    expect(anna.storage.getItem('gdrive.fixedFileId')).toBe(fileId);
    drive.files.delete(fileId);
    expect(await anna.provider.read()).toBe(null);
    expect(anna.storage.getItem('gdrive.fixedFileId')).toBe(null);
  });

  it('vom Ordner geerbtes Recht entfernen: verständliche Meldung', async () => {
    const drive = fakeDrive();
    const fileId = await stammesBook(drive);
    const ben = person(drive, 'tok-b', { book: { shared: true, fileId } });
    const carla = (await ben.provider.members()).find((m) => m.emailAddress === 'carla@x.de');
    const err = await fails(() => ben.provider.removeMember(carla.id));
    expect(/kommt vom Ordner/.test(err.message)).toBe(true);
    expect(/vermutlich/.test(err.message)).toBe(false);
  });

  it('geteilter Ordner in „Meine Ablage“ ohne Kennzeichnung: Entfernen scheitert verständlich', async () => {
    const drive = fakeDrive();
    const anna = person(drive, 'tok-a');
    const { id } = await anna.provider.createShared('Liederbuch – Chor.json', { format: 'liederbuch-sync', version: 2, songs: [] });
    drive.shareViaFolder(id, 'ben', 'writer');
    const annaBook = person(drive, 'tok-a', { book: { shared: true, fileId: id } });
    const ben = (await annaBook.provider.members()).find((m) => m.emailAddress === 'ben@x.de');
    expect(ben.inherited).toBe(false); // Google kennzeichnet es hier nicht
    const err = await fails(() => annaBook.provider.setMemberRole(ben.id, 'reader'));
    expect(/vermutlich.*kommt vom Ordner/.test(err.message)).toBe(true);
    expect(err instanceof ReadOnlyError).toBe(false);
  });

  it('Ablage erlaubt kein Teilen nach außen: verständliche Meldung beim Einladen', async () => {
    const drive = fakeDrive();
    const fileId = await stammesBook(drive);
    drive.files.get(fileId).membersOnly = true;
    const ben = person(drive, 'tok-b', { book: { shared: true, fileId } });
    const err = await fails(() => ben.provider.invite('dora@x.de', 'Hallo'));
    expect(/erlaubt kein Teilen mit Personen außerhalb/.test(err.message)).toBe(true);
  });

  it('große Ablage: Mitgliederliste wird seitenweise vollständig geladen', async () => {
    const drive = fakeDrive();
    const fileId = await stammesBook(drive);
    const many = Object.fromEntries(Array.from({ length: 230 }, (_, i) => [`m${i}`, 'writer']));
    drive.moveToSharedDrive(fileId, { anna: 'organizer', ben: 'writer', ...many });
    const ben = person(drive, 'tok-b', { book: { shared: true, fileId } });
    expect((await ben.provider.members()).length).toBe(232);
  });
});

describe('Google: „In Google Drive zeigen“ (2.14.11)', () => {
  it('öffnet den Ordner der Datei, sonst die Suche nach ihrem Namen – nie die Vorschau', () => {
    expect(driveLocationUrl({ name: 'Liederbuch – Stamm.json', parents: ['abc'] }))
      .toBe('https://drive.google.com/drive/folders/abc');
    expect(driveLocationUrl({ name: 'Liederbuch – Stamm.json', webViewLink: 'https://drive.google.com/file/d/x/view' }))
      .toBe('https://drive.google.com/drive/search?q=Liederbuch%20%E2%80%93%20Stamm');
    expect(driveLocationUrl({})).toBe('https://drive.google.com/drive/my-drive');
  });
});

describe('Google: supportsAllDrives', () => {
  it('wird an Drive-Adressen angehängt, sonst nichts', () => {
    expect(withAllDrives('https://www.googleapis.com/drive/v3/files/x?fields=id'))
      .toBe('https://www.googleapis.com/drive/v3/files/x?fields=id&supportsAllDrives=true');
    expect(withAllDrives('https://www.googleapis.com/upload/drive/v3/files'))
      .toBe('https://www.googleapis.com/upload/drive/v3/files?supportsAllDrives=true');
    expect(withAllDrives('https://www.googleapis.com/drive/v3/about?fields=user')).toBe('https://www.googleapis.com/drive/v3/about?fields=user');
  });
});
