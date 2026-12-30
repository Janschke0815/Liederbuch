#!/usr/bin/env node
// Startet den Kontoserver samt Evolu-Relay. Einrichtung: docs/konto-server.md
//
//   PORT              Port nach außen (Standard 4100)
//   DATA_DIR          Ordner für die Datenbanken (Standard ./data)
//   SIGNUP_CODE       Einladungscode zum Anlegen eines Kontos (leer: jeder darf)
//   MAX_ACCOUNT_MB    Speicher je Konto (Standard 50)
//   ALLOWED_ORIGINS   Adressen der App, mit Komma getrennt (leer: alle)
//   TRUST_PROXY=1     hinter dem eigenen Proxy (Caddy): Adresse der Besucher aus X-Forwarded-For

import { mkdirSync } from 'node:fs';
import { installPolyfills } from '@evolu/common/polyfills';
import { createRelay, createRelayDeps, runMain } from '@evolu/nodejs';
import { ok, waitForAbort } from '@evolu/common';
import { Accounts } from './accounts.js';
import { createApp } from './app.js';

installPolyfills();

const { env } = process;
const port = Number(env.PORT || 4100);
const maxBytes = Number(env.MAX_ACCOUNT_MB || 50) * 1024 * 1024;
if (!Number.isInteger(port) || !(maxBytes > 0)) throw new Error('PORT oder MAX_ACCOUNT_MB ist keine gültige Zahl');
mkdirSync(env.DATA_DIR || 'data', { recursive: true });
process.chdir(env.DATA_DIR || 'data'); // das Relay legt seine Datenbank im aktuellen Ordner ab

const accounts = new Accounts('accounts.db', { code: env.SIGNUP_CODE || '' });

await runMain(createRelayDeps())(async (run) => {
  const started = await run(createRelay({
    port: Number(env.RELAY_PORT || 4101), // nur intern, siehe app.js
    isOwnerAllowed: (owner) => accounts.hasOwner(owner),
    // Zählt: Eine zugelassene Verbindung könnte auch für fremde Schlüssel schreiben – hier wird jeder geprüft
    isOwnerWithinQuota: (owner, bytes) => accounts.hasOwner(owner) && bytes <= maxBytes,
  }));
  if (!started.ok) return started;
  const relay = started.value;
  const app = createApp({
    accounts,
    relayPort: relay.port,
    trustProxy: env.TRUST_PROXY === '1',
    origins: (env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean),
    deleteData: async (owner) => {
      const r = await run(relay.deleteOwner(owner));
      if (!r.ok) throw new Error('Daten im Relay nicht gelöscht', { cause: r.error });
    },
  });
  app.listen(port, () => console.log(`Liederbuch-Kontoserver: Port ${port}, neue Konten ${env.SIGNUP_CODE ? 'mit Einladungscode' : 'offen für alle'}`));
  // Hier warten bis zum Beenden (docker stop): run – und damit deleteOwner – gilt nur, solange diese Aufgabe läuft
  await run(waitForAbort);
  app.close();
  app.closeAllConnections(); // sonst hält der offene Port den Prozess am Leben
  await relay[Symbol.asyncDispose]();
  accounts.close();
  return ok();
});
