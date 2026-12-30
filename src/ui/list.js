// Liederliste links: Suche, Tag-Filter, Sortierung, Einträge, Kopf weggleiten lassen.
// Die Liste zeichnet sich selbst neu, wenn sich Lieder ändern oder ein anderes Lied geöffnet wird.
// „Was kann ich spielen?“ steht in chord-filter.js, die Mehrfachauswahl in list-select.js (Zustand)
// und selection.js (Leiste, Aktionen).

import { SORT_MODES, sortSongs, sortDirectionKey, letterOf, listTags, playCount, decadeOf } from '../core/song-list.js';
import { t } from '../i18n/index.js';
import { prefs } from '../prefs.js';
import { allBooks, book, repo, state } from './app-state.js';
import { applyChordFilter, capoFor, chordFilterActive, onChordFilterChange } from './chord-filter.js';
import { $, $$, el, isMobile } from './dom.js';
import { selection, selectRange, toggleSelected } from './list-select.js';
import { openSong } from './song.js';
import { setView } from './view.js';

export const listEl = $('#song-list');
const search = $('#search');

// ---------- Tag-Filter ----------

let activeTag = prefs.get('activeTag');

/** Tag-Filter über der Liste (nur sichtbar, wenn es Tags gibt). */
async function renderTagFilter() {
  const tags = await repo.tags();
  if (activeTag && !tags.some((tv) => tv.tag === activeTag)) activeTag = '';
  const box = $('#tag-filter');
  box.hidden = !tags.length;
  const scrolled = box.scrollLeft; // Neuaufbau setzt die Leiste sonst an den Anfang zurück
  box.replaceChildren(...tags.map(({ tag, count }) => {
    const b = el('button', { type: 'button', className: 'tag-chip' }, tag, el('small', { textContent: count }));
    b.setAttribute('aria-pressed', String(tag === activeTag));
    b.onclick = () => {
      activeTag = activeTag === tag ? '' : tag;
      prefs.set('activeTag', activeTag);
      refreshList();
    };
    return b;
  }));
  $('#dl-tags').replaceChildren(...tags.map((tv) => new Option(tv.tag)));
  // Gewählten Tag in der einzeiligen Leiste sichtbar halten
  // (nur seitwärts – scrollIntoView würde auch die Liste verschieben)
  box.scrollLeft = scrolled;
  const chip = box.querySelector('[aria-pressed="true"]');
  if (chip) {
    const left = chip.offsetLeft - box.offsetLeft;
    if (left < box.scrollLeft) box.scrollLeft = left - 8;
    else if (left + chip.offsetWidth > box.scrollLeft + box.clientWidth) box.scrollLeft = left + chip.offsetWidth - box.clientWidth + 8;
  }
}

// Mausrad über der Tag-Leiste blättert seitwärts (Touch und Touchpad scrollen ohnehin seitwärts)
$('#tag-filter').addEventListener('wheel', (e) => {
  const box = e.currentTarget;
  if (e.deltaX || e.ctrlKey || box.scrollWidth <= box.clientWidth) return;
  const before = box.scrollLeft;
  box.scrollLeft += e.deltaY;
  if (box.scrollLeft !== before) e.preventDefault(); // am Rand angekommen: Liste normal weiterscrollen
}, { passive: false });

// ---------- Sortierung (gilt ohne Suchbegriff; Suchtreffer bleiben nach Relevanz) ----------

const sortSelect = $('#sort-select');
const sortDir = $('#sort-dir');
// Gesamtansicht „Alle Liederbücher“: eigene Sortierung (Standard: nach Liederbuch), „Liederbuch“ nur dort
const sortPref = allBooks ? 'listSortAll' : 'listSort';
sortSelect.replaceChildren(...Object.entries(SORT_MODES).filter(([v]) => allBooks || v !== 'book').map(([v]) => new Option(t(`list.sortBy.${v}`), v)));
sortSelect.value = SORT_MODES[prefs.get(sortPref)] && (allBooks || prefs.get(sortPref) !== 'book') ? prefs.get(sortPref) : 'title';
/** Knopf für die Richtung: zeigt die aktuelle („A–Z“, „neueste zuerst“), Klick kehrt sie um. */
function syncSortDir() {
  const reverse = prefs.get('listSortReverse');
  const now = t(`list.dir.${sortDirectionKey(sortSelect.value, reverse)}`);
  const other = t(`list.dir.${sortDirectionKey(sortSelect.value, !reverse)}`);
  sortDir.textContent = now;
  sortDir.setAttribute('aria-label', t('list.dir.aria', { now, other }));
  sortDir.title = t('list.dir.title', { other });
}
sortSelect.onchange = () => {
  prefs.set(sortPref, sortSelect.value);
  syncSortDir();
  refreshList();
};
sortDir.onclick = () => {
  prefs.set('listSortReverse', !prefs.get('listSortReverse'));
  syncSortDir();
  refreshList();
};
syncSortDir();

// ---------- Liste ----------

let beforeChordFilter = 0; // Anzahl vor dem Griff-Filter – für „Gefiltert: 12 von 40“ über der Liste
let deepFor = ''; // gründlich gesucht (Enter) nach diesem Suchtext
const deepActive = () => Boolean(deepFor) && deepFor === search.value;
let lastShown = { count: 0, fuzzyFrom: undefined }; // was die Liste gerade zeigt (für Enter)

/** Lieder in der Reihenfolge der Liste (Suche, Tag, Griff-Filter, Sortierung) – auch fürs Blättern im Spielmodus. */
export async function listedSongs() {
  const all = await repo.list({ query: search.value, tag: activeTag, deep: deepActive() });
  const songs = applyChordFilter(all);
  beforeChordFilter = all.length;
  // Ähnlich geschriebene Treffer (Tippfehler) stehen am Ende – die Stelle nach dem Griff-Filter merken
  if (all.fuzzyFrom !== undefined) {
    const fuzzy = new Set(all.slice(all.fuzzyFrom));
    const at = songs.findIndex((s) => fuzzy.has(s));
    if (at >= 0) songs.fuzzyFrom = at;
  }
  songs.deep = all.deep;
  return search.value ? songs : sortSongs(songs, sortSelect.value, prefs.get('playedAt'), prefs.get('listSortReverse'), prefs.get('playCount'));
}

/** Wie viele Tags neben einem Lied Platz haben – je nach Breite der Liste 1 bis 3. */
const tagRoom = () => {
  const w = listEl.clientWidth || 300;
  return w < 260 ? 1 : w < 440 ? 2 : 3;
};
// Wird die Liste breiter oder schmaler (Trenner ziehen, Fenster), passt sich die Zahl der Tags an
let lastRoom = 0;
new ResizeObserver(() => {
  const room = tagRoom();
  if (lastRoom && room !== lastRoom) refreshList();
  lastRoom = room;
}).observe(listEl);

function songButton(s) {
  const btn = el('button', { type: 'button', className: 'song-item' + (s.id === state.current?.id ? ' active' : '') });
  btn.dataset.id = s.id;
  if (selection.active) btn.setAttribute('aria-pressed', String(selection.ids.has(s.id)));
  let artist = s.artist;
  if (capoFor(s.id)) artist += `${s.artist ? ' · ' : ''}${t('list.withCapo', { capo: capoFor(s.id) })}`;
  // Sortierung „Oft gespielt“: Anzahl dazuschreiben (Statistik)
  // Sortierung nach Jahr: Jahr dazuschreiben
  if (sortSelect.value === 'year' && s.year) artist += `${artist ? ' · ' : ''}${s.year}`;
  if (sortSelect.value === 'often' && !search.value) {
    const n = playCount(s.id, prefs.get('playCount'), prefs.get('playedAt'));
    artist += `${artist ? ' · ' : ''}${n ? t('list.played', { count: n }) : t('list.neverPlayed')}`;
  }
  // Gesamtansicht: aus welchem Liederbuch (außer die Liste ist schon nach Büchern gegliedert)
  if (s.bookName && (search.value || sortSelect.value !== 'book')) artist += `${artist ? ' · ' : ''}${s.bookName}`;
  if (s.number) btn.append(el('span', { className: 'song-item-num', textContent: s.number, title: t('list.number.title', { number: s.number }) }));
  btn.append(el('span', { className: 'song-item-text' },
    el('span', { className: 'song-item-title', textContent: s.title || t('list.untitled') }),
    el('span', { className: 'song-item-artist', textContent: artist }),
  ));
  // Tags rechts am Eintrag (der gewählte Filter-Tag zuerst, Rest als „+2“)
  const { shown, more } = listTags(s.tags, { active: activeTag, max: tagRoom() });
  if (shown.length) {
    const box = el('span', { className: 'song-item-tags' }, ...shown.map((tag) =>
      el('span', { className: 'song-tag' + (tag === activeTag ? ' active' : ''), textContent: tag })));
    if (more) box.append(el('span', { className: 'song-tag more', textContent: `+${more}` }));
    box.title = t('list.tags.title', { tags: s.tags.join(', ') });
    btn.append(box);
  }
  return el('li', { className: 'song-row' }, btn);
}

function emptyText() {
  if (chordFilterActive()) return t('list.empty.chords');
  if (search.value && deepActive()) return t('list.empty.deep');
  if (search.value) return t(allBooks ? 'list.empty.allBooks' : 'list.empty.search');
  return t(book.shared ? 'list.empty.shared' : 'list.empty');
}

async function render() {
  await renderTagFilter();
  const songs = await listedSongs();
  // „Nummer“ zum Sortieren nur anbieten, wenn Lieder Nummern haben
  sortSelect.querySelector('option[value=number]').hidden = !songs.some((s) => s.number) && sortSelect.value !== 'number';
  // ebenso „Jahr“ nur, wenn Lieder ein Jahr haben
  sortSelect.querySelector('option[value=year]').hidden = !songs.some((s) => s.year) && sortSelect.value !== 'year';
  const mode = sortSelect.value;
  const items = [];
  let letter = null;
  for (const [i, s] of songs.entries()) {
    if (i === songs.fuzzyFrom) {
      const label = t(songs.deep ? 'list.fuzzy.deep' : i ? 'list.fuzzy.similar' : 'list.fuzzy.didYouMean');
      items.push(el('li', { className: 'song-letter song-letter-fuzzy', textContent: label }));
    }
    // Zwischenüberschriften A, B, C … nur bei Sortierung nach Titel oder Interpret; nach Liederbuch: Buchname;
    // nach Jahr: Jahrzehnt
    if (!search.value && (mode === 'title' || mode === 'artist' || mode === 'book' || mode === 'year')) {
      const l = mode === 'book' ? s.bookName || '–' : mode === 'year' ? decadeOf(s.year) : mode === 'artist' ? (s.artist ? letterOf(s.artist) : '–') : letterOf(s.sortTitle || s.title);
      if (l !== letter) {
        letter = l;
        items.push(el('li', { className: 'song-letter' + (mode === 'book' ? ' song-letter-book' : ''), textContent: l }));
      }
    }
    items.push(songButton(s));
  }
  if (!songs.length) items.push(el('li', { className: 'list-empty', textContent: emptyText() }));
  // Nichts Genaues gefunden: gründlicher suchen (auch per Enter)
  if (search.value.trim() && !songs.deep && (!songs.length || songs.fuzzyFrom === 0)) {
    const btn = el('button', { type: 'button', className: 'link-btn deep-search', textContent: t('list.deepSearch') });
    btn.onclick = deepSearch;
    items.push(el('li', { className: 'list-deep' }, btn));
  }
  lastShown = { count: songs.length, fuzzyFrom: songs.fuzzyFrom, deep: songs.deep };
  listEl.replaceChildren(...items);
  const filtered = search.value || activeTag || chordFilterActive();
  $('#song-count').textContent = t(filtered ? 'list.count.hits' : 'list.count.songs', { count: songs.length });
  // „Was kann ich spielen?“ aktiv: deutlich sagen, dass die Liste gefiltert ist
  const note = $('#filter-note');
  note.hidden = !chordFilterActive();
  if (!note.hidden) {
    $('#filter-note-text').textContent = t('list.filtered', { shown: songs.length, count: beforeChordFilter });
  }
  // Erste Schritte, solange das Buch fast leer ist (nur das Beispiellied) – nicht in Abos
  $('#welcome').hidden = Boolean(filtered || songs.length > 1 || document.body.dataset.readonly || prefs.get('welcomeHidden'));
}

// Erste Schritte ausblenden (die anderen Knöpfe der Karte verbindet app.js)
$('#welcome [data-welcome=hide]').onclick = () => {
  prefs.set('welcomeHidden', true);
  $('#welcome').hidden = true;
};

// Neu zeichnen: mehrere Anlässe kurz hintereinander ergeben nur einen Durchlauf
let pending = null;
/** Liste neu zeichnen (wartet, bis sie fertig ist). */
export function refreshList() {
  pending ||= Promise.resolve().then(() => {
    pending = null;
    return render();
  });
  return pending;
}
// Eigene Änderung an einem Lied (z. B. Speichern beim Tippen): nur neu zeichnen, wenn sich etwas ändert,
// das die Liste zeigt oder nach dem sie filtert bzw. sortiert – bei großen Liederbüchern sonst alle 0,5 s
// die ganze Liste
repo.addEventListener('change', (e) => {
  const quiet = e.detail?.listChanged === false && !search.value && !chordFilterActive() && sortSelect.value !== 'updated';
  if (!quiet) refreshList();
});
// Vom Abgleich: neue, geänderte oder gelöschte Lieder sofort zeigen (auch wenn gerade ein anderes Lied offen ist)
repo.addEventListener('remote-change', refreshList);
onChordFilterChange(refreshList);
// Anderes Lied geöffnet: nur die Markierung umsetzen (steht es nicht in der Liste, doch neu zeichnen)
addEventListener('songopened', () => {
  const id = state.current?.id;
  for (const b of $$('.song-item.active', listEl)) b.classList.remove('active');
  const btn = id && [...listEl.querySelectorAll('.song-item')].find((b) => b.dataset.id === id);
  if (btn) btn.classList.add('active');
  else if (id) refreshList();
});

/** Suche leeren (z. B. nach dem Anlegen eines Liedes, damit es sichtbar ist). */
export function clearSearch() {
  if (!search.value) return;
  search.value = '';
  refreshList();
}

/** In die Suche springen (Strg+K). */
export function focusSearch() {
  if (isMobile()) setView('list');
  search.focus();
  search.select();
}

/**
 * Zufälliges Lied aus der Liste, wie sie gerade gefiltert ist (Suche, Tag, „Was kann ich spielen?“) –
 * möglichst nicht das gerade offene.
 */
export async function openRandomSong() {
  const songs = await listedSongs();
  const pool = songs.length > 1 ? songs.filter((s) => s.id !== state.current?.id) : songs;
  if (!pool.length) return;
  await openSong(pool[Math.floor(Math.random() * pool.length)].id);
  if (isMobile()) setView('preview');
}
$('#btn-random').onclick = openRandomSong;

listEl.addEventListener('click', async (e) => {
  const btn = e.target.closest('.song-item');
  if (!btn) return;
  // Mehrfachauswahl: im Auswahlmodus markiert ein Klick; am PC auch Strg/⌘+Klick bzw. Umschalt+Klick (Bereich)
  if (selection.active || e.ctrlKey || e.metaKey || (e.shiftKey && selection.last)) {
    e.preventDefault();
    if (e.shiftKey && selection.last) selectRange(selection.last, btn.dataset.id);
    else toggleSelected(btn.dataset.id);
    return;
  }
  await openSong(btn.dataset.id);
  if (isMobile()) setView('preview');
});

// ---------- Kopf der Liste (Suche, Filter, Tags) weg- und hereingleiten lassen ----------
// Runterscrollen: Kopf gleitet nach oben weg, die Liste bekommt den Platz. Ein Stück hochscrollen: Kopf
// gleitet sofort wieder herein, an der aktuellen Stelle (kein Sprung nach oben).

{
  const scroller = $('#list-scroll');
  const head = $('#list-head');
  let last = scroller.scrollTop;
  let away = false;
  const setAway = (value) => {
    away = value;
    head.classList.toggle('away', away);
    // Buchstaben-Zeilen kleben unter dem sichtbaren Kopf bzw. ganz oben
    scroller.style.setProperty('--head-offset', `${away ? 0 : head.offsetHeight}px`);
  };
  scroller.addEventListener('scroll', () => {
    const y = scroller.scrollTop;
    const delta = y - last;
    last = y;
    if (y <= head.offsetHeight) setAway(false); // ganz oben: Kopf an seinem Platz
    else if (delta > 4 && !away && !head.contains(document.activeElement)) setAway(true);
    else if (delta < -4 && away) setAway(false);
  }, { passive: true });
  // Höhe ändert sich (Griffe-Feld auf/zu, Tags, Hinweis) – Abstand der Buchstaben-Zeilen nachziehen
  new ResizeObserver(() => setAway(away)).observe(head);
}

// Pfeiltasten in der Liste
listEl.addEventListener('keydown', (e) => {
  if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
  const btns = $$('.song-item', listEl);
  const next = btns[btns.indexOf(document.activeElement) + (e.key === 'ArrowDown' ? 1 : -1)];
  if (!next) return;
  e.preventDefault();
  next.focus();
  next.click();
});

/** Gründliche Suche (Enter): darf einen Moment dauern – solange steht „Suche gründlich …“ unten. */
async function deepSearch() {
  clearTimeout(searchTimer);
  deepFor = search.value;
  $('#song-count').textContent = t('list.searchingDeep');
  await new Promise((r) => requestAnimationFrame(() => setTimeout(r))); // Hinweis erst zeichnen
  await refreshList();
}

let searchTimer;
search.addEventListener('input', () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(refreshList, 150);
  suggestKeys();
});

// „Tonart G“ filtert nach Tonart: Vorschläge erst, wenn „Ton…“ getippt ist (sonst stören sie beim Suchen)
let keyList = '';
async function suggestKeys() {
  const first = search.value.trim().split(/\s+/)[0].toLowerCase();
  const wants = first.length >= 2 && ('tonart'.startsWith(first) || first.startsWith('tonart') || first.startsWith('key'));
  if (!wants) {
    search.removeAttribute('list');
    return;
  }
  const keys = await repo.keys();
  const options = keys.map(({ key, count }) => {
    const o = new Option(t('list.keyOption', { key }));
    o.label = t('list.count.songs', { count });
    return o;
  });
  const sig = options.map((o) => o.value + o.label).join();
  if (sig !== keyList) {
    $('#dl-search-keys').replaceChildren(...options);
    keyList = sig;
  }
  search.setAttribute('list', 'dl-search-keys');
}
search.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowDown') {
    e.preventDefault();
    $('.song-item', listEl)?.focus();
  } else if (e.key === 'Enter') {
    // Nur Ähnliches oder nichts gefunden: erst gründlich suchen, beim nächsten Enter das beste Lied öffnen
    if (search.value.trim() && !deepActive() && (!lastShown.count || lastShown.fuzzyFrom === 0)) deepSearch();
    else $('.song-item', listEl)?.click();
  } else if (e.key === 'Escape' && search.value) {
    clearSearch();
  }
});
