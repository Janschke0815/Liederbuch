// Live-Modus: Dialog (Vorsingen / Mitsingen), „LIVE“-Anzeige in der Kopfleiste, Mitsinger-Ansicht
// im Spielmodus. Verbindung und Verschlüsselung: live/live.js, live/live-crypto.js.
//
// Vorsinger: Jedes Lied, das er öffnet oder im Spielmodus zeigt (auch Änderungen und Tonart), geht an
// alle. Der Raum-Code bleibt beim Neuladen erhalten (sessionStorage 'liveLead').
// Mitsinger: Beitritt per Link „…#live=CODE“ (QR-Code) oder Code-Eingabe; das Lied erscheint im
// Spielmodus, mit eigener Zusatz-Tonart und „Übernehmen“ ins eigene Liederbuch.

import { t } from './i18n/index.js';
import { LiveRoom } from './live/live.js';
import { newCode, normalizeCode, formatCode } from './live/live-crypto.js';
import { parseChordPro } from './core/chordpro.js';
import { shareUrl } from './core/share-url.js';
import { readOnly, repo, services, state } from './ui/app-state.js';
import { $, closeOnBackdrop, toast } from './ui/dom.js';

const LEAD_KEY = 'liveLead';

/** Live-Modus einrichten (nach setupPlayMode, braucht services.play). */
export function setupLive() {
  const dlg = $('#live-dialog');
  let room = null;
  let offset = 0; // eigene Zusatz-Tonart als Mitsinger
  let lastSong = null; // zuletzt empfangene Lied-Nachricht (Mitsinger)

  const joinLink = (code) => `${shareUrl()}#live=${code}`;

  function showSection(which) {
    for (const id of ['live-start', 'live-leading', 'live-waiting']) $(`#${id}`).hidden = id !== which;
    const stop = $('#live-stop');
    stop.hidden = which === 'live-start';
    stop.textContent = room?.role === 'lead' ? t('live.liveBeenden') : t('live-ui.verlassen');
  }

  function statusText() {
    if (!room) return '';
    if (room.status === 'connecting') return t('live-ui.verbinde');
    if (room.status === 'offline') return t('live-ui.keineVerbindungBitteInternet');
    if (room.role === 'lead') {
      const n = room.count || 0;
      return t('live-ui.verbundenX', { x: n === 0 ? t('live-ui.nochNiemandDabei') : t('live-ui.singers', { count: n }) });
    }
    return lastSong ? t('live-ui.verbunden') : t('live-ui.verbundenWarteAufDas');
  }

  function refresh() {
    $('#live-status').textContent = statusText();
    $('#live-wait-status').textContent = statusText();
    const pill = $('#live-pill');
    pill.hidden = !room;
    if (!room) return;
    pill.classList.toggle('offline', room.status !== 'online');
    $('#live-pill-text').textContent = room.role === 'lead' && room.count ? `LIVE · ${room.count}` : 'LIVE';
  }

  function listen(r) {
    r.addEventListener('status', refresh);
    r.addEventListener('listeners', (e) => {
      r.count = e.detail;
      refresh();
    });
  }

  /** Raum verlassen (Vorsinger: für alle beenden). */
  async function leave({ quiet = false } = {}) {
    const r = room;
    if (!r) return;
    room = null;
    lastSong = null;
    if (r.role === 'lead') sessionStorage.removeItem(LEAD_KEY);
    refresh();
    showSection('live-start');
    await r.stop();
    if (!quiet) toast(r.role === 'lead' ? t('live-ui.liveModusBeendet') : t('live-ui.liveModusVerlassen'));
  }

  // ---------- Vorsingen ----------

  async function startLead(code = newCode()) {
    await leave({ quiet: true });
    room = new LiveRoom(code, 'lead');
    room.count = 0;
    listen(room);
    sessionStorage.setItem(LEAD_KEY, code);
    await room.start();
    renderLeading();
    sendCurrent();
    refresh();
  }

  async function renderLeading() {
    $('#live-code-show').textContent = formatCode(room.code);
    $('#live-share').hidden = !navigator.share;
    showSection('live-leading');
    // QR-Code-Paket erst beim Vorsingen laden (Mitsinger und alle anderen brauchen es nicht)
    const { default: qrcode } = await import('qrcode-generator');
    const qr = qrcode(0, 'M');
    qr.addData(joinLink(room.code));
    qr.make();
    $('#live-qr').innerHTML = qr.createSvgTag({ cellSize: 6, margin: 2, scalable: true });
  }

  $('#live-copy').onclick = async () => {
    const link = joinLink(room.code);
    try {
      await navigator.clipboard.writeText(link);
      toast(t('live-ui.linkKopiertZB'));
    } catch {
      prompt(t('live-ui.linkZumBeitreten'), link);
    }
  };
  $('#live-share').onclick = () => navigator.share({
    title: t('live-ui.liederbuchLiveMitsingen'),
    text: t('live-ui.singMitCodeFormatcode', { formatCode: formatCode(room.code) }),
    url: joinLink(room.code),
  }).catch(() => {});

  /** Lied an alle (nur als Vorsinger). */
  const send = (s) => room?.role === 'lead' && s?.chordpro && room.sendSong(s);
  const songState = (s) => ({ chordpro: s.chordpro, transpose: s.transpose || 0, accidentals: s.accidentals || 'auto' });
  const sendCurrent = () => state.current && send(songState(state.current));

  addEventListener('songopened', () => !services.play.isOpen && sendCurrent());
  addEventListener('playsong', (e) => send(e.detail)); // Spielmodus, auch Setlisten mit eigener Tonart
  // Text oder Tonart geändert: kurz warten (Tippen), dann den frischen Stand schicken
  let changeTimer = 0;
  repo.addEventListener('change', () => {
    if (room?.role !== 'lead') return;
    clearTimeout(changeTimer);
    changeTimer = setTimeout(async () => {
      if (services.play.isOpen || !state.current) return;
      const fresh = await repo.get(state.current.id);
      if (fresh) send(songState(fresh));
    }, 700);
  });

  // ---------- Mitsingen ----------

  async function join(code) {
    await leave({ quiet: true });
    offset = 0;
    lastSong = null;
    const r = new LiveRoom(code, 'follow');
    room = r;
    listen(r);
    r.addEventListener('song', (e) => {
      lastSong = e.detail;
      if (dlg.open) dlg.close();
      showSong();
      refresh();
    });
    r.addEventListener('end', () => {
      toast(t('live-ui.derVorsingerHatDen'));
      services.play.liveEnded();
      if (room === r) {
        room = null;
        refresh();
        showSection('live-start');
      }
      r.stop();
    });
    showSection('live-waiting');
    if (!dlg.open) dlg.showModal();
    await r.start();
    refresh();
  }

  function showSong() {
    const m = lastSong;
    const { meta } = parseChordPro(m.song.chordpro);
    services.play.showLive({
      song: { chordpro: m.song.chordpro, title: meta.title, accidentals: m.accidentals },
      transpose: (m.transpose || 0) + offset,
    }, {
      offset,
      onLeave: () => leave(),
      onOffset: (d) => {
        offset = Math.max(-11, Math.min(11, offset + d));
        showSong();
      },
      onAdopt: adopt,
    });
  }

  async function adopt() {
    if (!lastSong) return;
    if (readOnly) {
      toast(t('live-ui.diesesLiederbuchIstNur'));
      return;
    }
    const { chordpro } = lastSong.song;
    const title = parseChordPro(chordpro).meta.title || t('books-ui.lied');
    if ((await repo.list()).some((s) => s.chordpro === chordpro)) {
      toast(t('live-ui.titleIstSchonIn', { title }));
      return;
    }
    await repo.create(chordpro, { transpose: lastSong.transpose || 0, accidentals: lastSong.accidentals || 'auto' });
    toast(t('live-ui.titleIstJetztIn', { title }));
  }

  // ---------- Dialog ----------

  function openDialog() {
    if (room?.role === 'lead') renderLeading();
    else showSection(room ? 'live-waiting' : 'live-start');
    refresh();
    dlg.showModal();
  }
  $('#btn-live').onclick = openDialog;
  $('#live-pill').onclick = openDialog;
  closeOnBackdrop('#live-dialog');

  $('#live-lead').onclick = () => startLead();
  const tryJoin = () => {
    const code = normalizeCode($('#live-code').value);
    if (!code) {
      toast(t('live-ui.bitteDen8Stelligen'));
      $('#live-code').focus();
      return;
    }
    join(code);
  };
  $('#live-join').onclick = tryJoin;
  $('#live-code').addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault(); // sonst schließt das Formular den Dialog
    tryJoin();
  });
  $('#live-stop').onclick = () => {
    dlg.close();
    if (room?.role === 'follow' && services.play.isLive) services.play.close(); // ruft leave()
    else leave();
  };

  // ---------- Start: Beitritts-Link oder laufender Vorsinger-Raum ----------

  const fromHash = /^#live=([\w-]+)/i.exec(location.hash);
  if (fromHash) {
    history.replaceState(null, '', location.href.split('#')[0]);
    const code = normalizeCode(fromHash[1]);
    if (code) join(code);
    else toast(t('live-ui.derLiveLinkIst'));
  } else {
    const code = normalizeCode(sessionStorage.getItem(LEAD_KEY));
    // services.started setzt app.js erst nach setupLive() – darum einen Takt später darauf warten
    if (code) Promise.resolve().then(() => services.started).then(() => startLead(code)).then(() => toast(t('live-ui.liveModusLaeuftWeiter')));
  }
  return { open: openDialog };
}
