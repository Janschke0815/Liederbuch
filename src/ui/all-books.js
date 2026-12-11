// Gesamtansicht „Alle Liederbücher“ (ab 2.14): Leiste über der Liste mit Anzahl und „In … öffnen“, und der
// Sprung vom Lied in sein eigenes Liederbuch (dort lässt es sich bearbeiten). Die Lieder liefert
// storage/all-books.js; die Ansicht ist nur zum Lesen (readOnly in app-state.js), Setlisten gibt es hier nicht.

import { t } from '../i18n/index.js';
import { listBooks, myBook, setActiveBook } from '../books.js';
import { prefs } from '../prefs.js';
import { splitAllBooksId } from '../storage/all-books.js';
import { allBooks, repo, state } from './app-state.js';
import { $ } from './dom.js';

/**
 * Lied in seinem eigenen Liederbuch öffnen: Buch wechseln (die Seite lädt neu) und das Lied dort öffnen.
 * @param {{id: string, bookId?: string}} song  Lied der Gesamtansicht
 */
export function openInOwnBook(song) {
  const parts = song && splitAllBooksId(song.id);
  if (!parts) return;
  setActiveBook(parts.bookId);
  prefs.set('lastSong', parts.songId);
  location.reload();
}

/**
 * Menüeintrag „In ‚Band' öffnen“ für ein Lied der Gesamtansicht (sonst null).
 * @param {{id: string, bookName?: string}} song
 */
export function openInBookItem(song) {
  if (!allBooks || !song?.bookName) return null;
  return { label: t('all-books.inBooknameOeffnen', { bookName: song.bookName }), icon: 'open', action: () => openInOwnBook(song) };
}

/** Leiste über der Liste: wie viele Bücher und Lieder, Knopf zum Buch des geöffneten Liedes. */
async function renderBar() {
  const n = listBooks().length;
  const songs = (await repo.list()).length;
  $('#abo-bar-status').textContent = t('all-books.nLiederbuecherSongsX', { n, x: t('list.count.songs', { count: songs }) });
  const home = $('#abo-home');
  const current = state.current;
  home.textContent = current?.bookName ? t('all-books.inBooknameOeffnen', { bookName: current.bookName }) : myBook().name;
  home.title = current?.bookName ? t('all-books.diesesLiedInSeinem') : t('abo.bar.home.title');
}

if (allBooks) {
  document.body.dataset.readonly = 'all';
  $('#abo-bar').hidden = false;
  $('#abo-bar-title').textContent = t('all-books.alleLiederbuecher');
  $('#abo-refresh').hidden = true;
  $('#abo-leave').hidden = true;
  $('#abo-home').onclick = () => {
    if (state.current?.bookName) openInOwnBook(state.current);
    else {
      setActiveBook(myBook().id);
      location.reload();
    }
  };
  renderBar();
  addEventListener('songopened', renderBar);
  repo.addEventListener('change', renderBar);
}
