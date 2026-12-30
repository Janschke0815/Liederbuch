// Verbindung zu Evolu (https://evolu.dev): verschlüsselte Datenbank im Browser, die sich über ein Relay mit den
// anderen Geräten abgleicht. Wird nur geladen, wenn jemand den Speicherort „Direkt-Abgleich“ nutzt (import() in
// sync-ui.js) – Evolu bringt eine eigene SQLite-Datenbank mit und ist entsprechend groß.
//
// Die Lieder selbst bleiben wie bisher in der IndexedDB der App (SongRepository). Evolu ist nur der Weg zu den
// anderen Geräten; zusammengeführt wird weiter in sync-engine.js – mit früheren Fassungen und Konflikthinweis.

import {
  AppName, Mnemonic, RelayUrl, String as Text, createAppOwner, createEvolu, createIdFromString,
  createOwnerWebSocketTransport, createQueryBuilder, id, mnemonicToOwnerSecret, ownerSecretToMnemonic, ownerSecretToOwnerId,
} from '@evolu/common';
import { syncStateToOwnerSyncStatus, syncStateToRelaySyncStates } from '@evolu/common/local-first';
import { createEvoluDeps, createRun } from '@evolu/web';
import { t } from '../i18n/index.js';

const Schema = { record: { id: id('Record'), book: Text, kind: Text, rec: Text, data: Text } };
const allRecords = createQueryBuilder(Schema)((db) => db.selectFrom('record').select(['book', 'kind', 'rec', 'data'])
  .where('book', 'is not', null).where('data', 'is not', null).$narrowType());

const WAIT_MS = 30_000;

/** Neue 12 Wörter (128 Bit Zufall). */
export const newWords = () => ownerSecretToMnemonic(crypto.getRandomValues(new Uint8Array(16)));

/** Sind das gültige Wörter (richtige Wortliste und Prüfsumme)? */
export const validWords = (words) => Mnemonic.fromUnknown(words).ok;

/** Öffentliche Kennung zu den Wörtern – unter ihr speichert das Relay die verschlüsselten Daten. */
export const ownerIdOf = (words) => ownerSecretToOwnerId(mnemonicToOwnerSecret(Mnemonic.orThrow(words)));

let deps = null; // einmal je Seite

/** Datenbank des Kontos, abgeglichen über ein Relay. Anlegen mit openEvolu(). */
class EvoluDb {
  #evolu;
  #deps;

  constructor(evolu, evoluDeps, { onChange, waitMs }) {
    this.#evolu = evolu;
    this.#deps = evoluDeps;
    this.waitMs = waitMs;
    /** ändert sich mit jeder Änderung der Datenbank (eigene und von anderen Geräten) */
    this.version = 1;
    evolu.subscribeQuery(allRecords)(() => {
      this.version++;
      onChange?.();
    });
  }

  /** Alle Datensätze des Kontos. */
  rows() {
    return this.#evolu.getQueryRows(allRecords);
  }

  #status() {
    return syncStateToOwnerSyncStatus(this.#deps.syncState.get(), this.#evolu.name, this.#evolu.appOwner.id);
  }

  /** Warten, bis alles mit dem Relay ausgetauscht ist; since: erst eine Runde ab diesem Zeitpunkt zählt. */
  #synced(since = 0) {
    const done = () => {
      const relays = syncStateToRelaySyncStates(this.#deps.syncState.get(), this.#evolu.name, this.#evolu.appOwner.id);
      return relays.some(({ route }) => route.type === 'Complete' && route.lastSentAt >= since);
    };
    return new Promise((resolve, reject) => {
      let stop = () => {};
      const finish = (fn, value) => {
        clearTimeout(timer);
        stop();
        fn(value);
      };
      const look = () => {
        if (done()) return finish(resolve);
        const s = this.#status();
        if (s.type === 'Error' && s.error.at >= since) {
          finish(reject, new Error(s.error.type === 'ProtocolQuotaError' ? t('sync.account.full') : t('sync.account.sync', { type: s.error.type })));
        }
      };
      const timer = setTimeout(() => finish(reject, new Error(t('sync.account.offline'))), this.waitMs);
      stop = this.#deps.syncState.subscribe(look);
      look();
    });
  }

  /** Warten, bis der Stand der anderen Geräte geladen ist. */
  async ready() {
    await this.#synced();
    await this.#evolu.loadQuery(allRecords);
  }

  /** Datensätze schreiben und warten, bis das Relay sie hat. */
  async put(records) {
    const since = Date.now();
    await Promise.all(records.map((r) => new Promise((resolve, reject) => {
      this.#evolu.upsert('record', { id: createIdFromString(`${r.book}\n${r.kind}\n${r.rec}`), ...r }, {
        onSuccess: resolve, onError: () => reject(new Error(t('sync.account.store'))),
      });
    })));
    this.#evolu.requestSync(this.#evolu.appOwner.id);
    await this.#synced(since);
  }

  /** Abmelden: die Kopie des Kontos auf diesem Gerät löschen. */
  async deleteLocal() {
    await this.#evolu.deleteDatabase();
  }
}

/**
 * Datenbank eines Kontos öffnen.
 * @param {{words: string, relay: string, onChange?: () => void, reload?: () => void, onOneTab?: () => void, waitMs?: number}} opts
 *   onChange: bei jeder Änderung; reload: Evolu braucht ein Neuladen (neue Version der App in einem anderen Tab);
 *   onOneTab: Browser kann Evolu nur in einem Tab
 * @returns {Promise<EvoluDb>}
 */
export async function openEvolu({ words, relay, onChange, reload = () => location.reload(), onOneTab = () => {}, waitMs = WAIT_MS }) {
  deps ||= createEvoluDeps({ reloadApp: reload, onSharedWorkerUnsupported: onOneTab });
  const appOwner = createAppOwner(mnemonicToOwnerSecret(Mnemonic.orThrow(words)));
  const evolu = await createRun(deps).ok(createEvolu(Schema, {
    appName: AppName.orThrow('Liederbuch'),
    appOwner,
    transports: [createOwnerWebSocketTransport({ url: RelayUrl.orThrow(relay), ownerId: appOwner.id })],
    onDatabaseDeleted: () => {},
  }));
  return new EvoluDb(evolu, deps, { onChange, waitMs });
}
