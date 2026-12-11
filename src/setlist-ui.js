// Setlisten in der linken Spalte: Übersicht, Bearbeiten (Reihenfolge, Notiz, eigene
// Transposition), Spielen und Drucken in Setlisten-Reihenfolge.

import { lang, t } from './i18n/index.js';
import { allBooks } from './ui/app-state.js';
import { attachContextMenu } from './context-menu.js';
import { $ } from './ui/dom.js';
import { prefs } from './prefs.js';
import { isTextItem, shuffled } from './storage/setlists.js';

const h = (tag, className, text) => {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
};
const icon = (name) => {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'icon');
  const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
  use.setAttribute('href', `#i-${name}`);
  svg.append(use);
  return svg;
};
const fmtT = (tv) => (tv > 0 ? `+${tv}` : String(tv));
const count = (n) => `${t('list.count.songs', { count: n })}`;
/** Anzahl der Lieder (Einträge ohne Lied wie „Pause“ zählen nicht). */
const songCount = (items) => items.filter((i) => !isTextItem(i)).length;
/** „2026-12-05“ -> „5.12.2026“ */
const fmtDate = (d) => {
  const [y, m, day] = d.split('-');
  return `${Number(day)}.${Number(m)}.${y}`;
};

/**
 * Setlisten-Reiter in der Liste einrichten (Übersicht, Bearbeiten, Spielen, Drucken).
 * @param {{repo, sets, getCurrentId: () => string|null, openSong: (id) => Promise<void>,
 *          play, printSongs: (songs, options) => Promise<void>, toast: Function}} opts
 */
export function setupSetlists({ repo, sets, getCurrentId, openSong, play, printSongs, toast }) {
  const tabSongs = $('#tab-songs');
  const tabSets = $('#tab-sets');
  let openId = prefs.get('openSetlist') || null;
  let expanded = null; // songId-Index mit offenem Bearbeiten-Feld
  let songMap = new Map();

  // ---------- Reiter ----------

  function setTab(tab, remember = true) {
    for (const b of document.querySelectorAll('.list-tabs button')) b.setAttribute('aria-selected', String(b.dataset.tab === tab));
    tabSongs.hidden = tab !== 'songs';
    tabSets.hidden = tab !== 'sets';
    if (remember) prefs.set('listTab', tab);
    if (tab === 'sets') render();
  }
  for (const b of document.querySelectorAll('.list-tabs button')) b.onclick = () => setTab(b.dataset.tab);

  // ---------- Übersicht ----------

  async function renderOverview() {
    const all = await sets.list();
    const items = all.map((s) => {
      const li = h('li');
      const btn = h('button', 'song-item');
      btn.type = 'button';
      const title = h('span', 'song-item-title', `${s.pinned ? '📌 ' : ''}${s.name || t('setlist-ui.ohneNamen')}`);
      const sub = h('span', 'set-row-count', count(songCount(s.items)));
      if (s.date) sub.prepend(h('span', 'set-row-date', `${fmtDate(s.date)} · `));
      btn.append(title, sub);
      btn.dataset.set = s.id;
      btn.onclick = () => openSet(s.id);
      li.append(btn);
      return li;
    });
    if (!items.length) {
      items.push(h('li', 'list-empty', t('setlist-ui.nochKeineSetlistenEine')));
    }
    $('#set-list').replaceChildren(...items);
  }

  $('#set-new').onclick = async () => {
    const s = await sets.create(t('setlist-ui.setlisteX', { x: new Date().toLocaleDateString(lang) }));
    await openSet(s.id);
    $('#set-name').select();
    $('#set-name').focus();
  };

  // ---------- Einzelne Setliste ----------

  async function openSet(id) {
    openId = id;
    expanded = null;
    if (id) prefs.set('openSetlist', id);
    else prefs.remove('openSetlist');
    await render();
  }

  $('#set-back').onclick = () => openSet(null);

  let nameTimer;
  $('#set-name').addEventListener('input', () => {
    clearTimeout(nameTimer);
    const id = openId;
    nameTimer = setTimeout(() => sets.update(id, { name: $('#set-name').value }), 400);
  });

  $('#set-date').addEventListener('change', () => sets.update(openId, { date: $('#set-date').value }));
  $('#set-pin').onclick = async () => {
    const s = await current();
    if (s) await sets.update(s.id, { pinned: !s.pinned });
    await render();
  };

  /** Reihenfolge einer Setliste zufällig mischen – mit Rückgängig. */
  async function shuffleSet(s) {
    if (s.items.length < 2) return;
    const before = s.items;
    await sets.update(s.id, { items: shuffled(s.items) });
    await render();
    toast(t('setlist-ui.nameGemischt', { name: s.name }), {
      action: t('common.undo'),
      onAction: async () => {
        await sets.update(s.id, { items: before });
        await render();
      },
    });
  }

  $('#set-shuffle').onclick = async () => {
    const s = await current();
    if (s) await shuffleSet(s);
  };

  $('#set-delete').onclick = async () => {
    const s = await sets.get(openId);
    if (!s) return;
    await sets.remove(s.id);
    await openSet(null);
    toast(t('setlist-ui.setlisteNameGeloescht', { name: s.name }), {
      action: t('common.undo'),
      onAction: async () => {
        await sets.restore(s.id);
        await openSet(s.id);
      },
    });
  };

  async function current() {
    return openId ? sets.get(openId) : null;
  }

  async function saveItems(items) {
    await sets.update(openId, { items });
    await render();
  }

  function itemRow(item, index, all, activeId) {
    const text = isTextItem(item);
    const song = songMap.get(item.songId);
    const li = h('li', 'set-item');
    li.dataset.index = index;
    if (text) li.classList.add('set-item--text');
    else if (!song) li.classList.add('missing');
    if (song && song.id === activeId) li.classList.add('active');

    const row = h('div', 'set-item-row');
    const main = h('button', 'set-item-main');
    main.type = 'button';
    const sub = h('span', 'set-item-sub');
    if (item.transpose !== null) sub.append(h('span', 'chip', t('setlist-ui.transpFmtt', { fmtT: fmtT(item.transpose) })));
    sub.append(item.note || song?.artist || '');
    // Nummer zählt nur Lieder („Pause“ dazwischen bekommt keine)
    const nr = songCount(all.slice(0, index + 1));
    if (text) main.append(h('span', 'set-num', '–'), h('span', 'set-item-title', item.text));
    else main.append(h('span', 'set-num', `${nr}.`), h('span', 'set-item-title', song ? song.title || t('list.untitled') : t('setlist-ui.geloescht')), sub);
    main.onclick = () => (text ? toggle() : song && openSong(song.id));
    main.disabled = !text && !song;

    const more = h('button', 'set-item-more');
    more.type = 'button';
    more.title = t('setlist-ui.bearbeitenZiehenZumVerschieben');
    more.setAttribute('aria-expanded', String(expanded === index));
    more.append(icon('more'));
    const toggle = () => {
      expanded = expanded === index ? null : index;
      render();
    };
    more.onclick = toggle;
    row.append(main, more);
    li.append(row);

    // Ziehen zum Umsortieren
    li.draggable = true;
    li.addEventListener('dragstart', (e) => {
      e.dataTransfer.setData('text/x-set-index', String(index));
      e.dataTransfer.effectAllowed = 'move';
      li.classList.add('dragging');
    });
    li.addEventListener('dragend', () => li.classList.remove('dragging'));
    li.addEventListener('dragover', (e) => {
      if (![...e.dataTransfer.types].includes('text/x-set-index')) return;
      e.preventDefault();
      li.classList.add('drop-before');
    });
    li.addEventListener('dragleave', () => li.classList.remove('drop-before'));
    li.addEventListener('drop', (e) => {
      const from = Number(e.dataTransfer.getData('text/x-set-index'));
      li.classList.remove('drop-before');
      if (Number.isNaN(from) || from === index) return;
      e.preventDefault();
      e.stopPropagation();
      const items = [...all];
      const [moved] = items.splice(from, 1);
      items.splice(from < index ? index - 1 : index, 0, moved);
      expanded = null;
      saveItems(items);
    });

    if (expanded === index) li.append(itemPanel(item, index, all, song));
    return li;
  }

  function itemPanel(item, index, all, song) {
    const panel = h('div', 'set-item-panel');
    const update = (changes) => saveItems(all.map((it, i) => (i === index ? { ...it, ...changes } : it)));
    const tools = moveTools(index, all);
    if (isTextItem(item)) {
      // Eintrag ohne Lied: nur der Text
      const label = h('label', '', t('setlist-ui.textZBPause'));
      const input = h('input');
      input.value = item.text;
      input.maxLength = 200;
      input.addEventListener('change', () => {
        if (input.value.trim()) update({ text: input.value });
      });
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') input.blur();
      });
      label.append(input);
      panel.append(label, tools);
      return panel;
    }

    // Transposition nur für diese Setliste
    const tr = h('div', 'tools');
    const stepper = h('div', 'stepper');
    const effective = item.transpose ?? song?.transpose ?? 0;
    const down = h('button', '', '−');
    const val = h('output', 'set-tr', item.transpose === null ? t('setlist-ui.wieLiedFmtt', { fmtT: fmtT(song?.transpose || 0) }) : fmtT(item.transpose));
    const up = h('button', '', '+');
    down.type = up.type = 'button';
    down.onclick = () => update({ transpose: effective - 1 });
    up.onclick = () => update({ transpose: effective + 1 });
    stepper.append(down, val, up);
    tr.append(h('span', '', t('setlist-ui.transposition')), stepper);
    if (item.transpose !== null) {
      const reset = h('button', 'link-btn', t('setlist-ui.wieLied'));
      reset.type = 'button';
      reset.onclick = () => update({ transpose: null });
      tr.append(reset);
    }

    const noteLabel = h('label', '', t('setlist-ui.notizZBCapo'));
    const note = h('input');
    note.value = item.note;
    note.maxLength = 500;
    let tv;
    note.addEventListener('input', () => {
      clearTimeout(tv);
      tv = setTimeout(() => sets.update(openId, { items: all.map((it, i) => (i === index ? { ...it, note: note.value } : it)) }), 500);
    });
    note.addEventListener('change', () => update({ note: note.value }));
    noteLabel.append(note);

    panel.append(tr, noteLabel, tools);
    return panel;
  }

  /** Knöpfe nach oben, nach unten, Entfernen (für Lieder und Einträge ohne Lied). */
  function moveTools(index, all) {
    const tools = h('div', 'tools');
    const move = (delta) => {
      const j = index + delta;
      if (j < 0 || j >= all.length) return;
      const items = [...all];
      [items[index], items[j]] = [items[j], items[index]];
      expanded = j;
      saveItems(items);
    };
    const upBtn = h('button', '', t('setlist-ui.nachOben2'));
    const downBtn = h('button', '', t('setlist-ui.nachUnten2'));
    const del = h('button', 'danger', t('books-ui.entfernen2'));
    for (const b of [upBtn, downBtn, del]) b.type = 'button';
    upBtn.disabled = index === 0;
    downBtn.disabled = index === all.length - 1;
    upBtn.onclick = () => move(-1);
    downBtn.onclick = () => move(1);
    del.onclick = () => {
      expanded = null;
      saveItems(all.filter((_, i) => i !== index));
    };
    tools.append(upBtn, downBtn, del);
    return tools;
  }

  async function renderDetail(s) {
    if (document.activeElement !== $('#set-name')) $('#set-name').value = s.name;
    if (document.activeElement !== $('#set-date')) $('#set-date').value = s.date || '';
    $('#set-pin').setAttribute('aria-pressed', String(Boolean(s.pinned)));
    $('#set-pin').title = s.pinned ? t('setlist-ui.nichtMehrAnheften') : t('sets.pin.title');
    const activeId = getCurrentId();
    $('#set-items').replaceChildren(...s.items.map((it, i) => itemRow(it, i, s.items, activeId)));
    if (!s.items.length) {
      $('#set-items').append(h('li', 'list-empty', t('setlist-ui.nochLeerUntenLieder')));
    }
    const songs = songCount(s.items);
    const missing = s.items.filter((i) => !isTextItem(i) && !songMap.has(i.songId)).length;
    $('#set-count').textContent = count(songs) + (missing ? t('setlist-ui.missingGeloescht', { missing }) : '');
    $('#set-play').disabled = $('#set-print').disabled = songs === missing;
    $('#set-shuffle').disabled = s.items.length < 2;
  }

  // ---------- Lieder hinzufügen ----------

  const addSearch = $('#set-add-search');
  async function renderAddResults() {
    const q = addSearch.value.trim();
    if (!q) {
      $('#set-add-results').replaceChildren();
      return;
    }
    const s = await current();
    const inSet = new Set(s?.items.map((i) => i.songId));
    const found = (await repo.list({ query: q })).slice(0, 12);
    $('#set-add-results').replaceChildren(...found.map((song) => {
      const li = h('li');
      const b = h('button', '', song.title || t('list.untitled'));
      b.type = 'button';
      if (song.artist) b.append(h('small', '', song.artist));
      if (inSet.has(song.id)) b.append(h('small', '', t('setlist-ui.schonDrin')));
      b.onclick = async () => {
        const cur = await current();
        await sets.update(openId, { items: [...cur.items, { songId: song.id, transpose: null, note: '' }] });
        addSearch.value = '';
        renderAddResults();
        await render();
        toast(t('setlist-ui.titleHinzugefuegt', { title: song.title }));
        addSearch.focus();
      };
      li.append(b);
      return li;
    }));
    if (!found.length) $('#set-add-results').append(h('li', 'hint', t('setlist-ui.keinLiedGefunden')));
    // Eintrag ohne Lied, z. B. „Pause“ oder „Ansage“
    const li = h('li', 'set-add-text');
    const b = h('button', '', t('setlist-ui.qAlsEintragOhne', { q }));
    b.type = 'button';
    b.append(h('small', '', t('setlist-ui.zBPauseAnsage')));
    b.onclick = async () => {
      const cur = await current();
      await sets.update(openId, { items: [...cur.items, { songId: '', text: q }] });
      addSearch.value = '';
      renderAddResults();
      await render();
      addSearch.focus();
    };
    li.append(b);
    $('#set-add-results').append(li);
  }
  addSearch.addEventListener('input', renderAddResults);
  addSearch.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      $('#set-add-results button')?.click();
    } else if (e.key === 'Escape') {
      addSearch.value = '';
      renderAddResults();
    }
  });

  // ---------- Spielen / Drucken ----------

  async function entries() {
    return playList((await current())?.items || []);
  }

  /** Lieder zum Spielen; Einträge ohne Lied („Pause“) stehen als Hinweis beim nächsten Lied. */
  function playList(items) {
    const out = [];
    let before = [];
    for (const i of items) {
      if (isTextItem(i)) before.push(i.text);
      else if (songMap.has(i.songId)) {
        const note = [before.length && t('setlist-ui.davorX', { x: before.join(', ') }), i.note].filter(Boolean).join(' · ');
        out.push({ id: i.songId, transpose: i.transpose, note });
        before = [];
      }
    }
    return out;
  }

  $('#set-play').onclick = async () => {
    const list = await entries();
    if (!list.length) return;
    const cur = getCurrentId();
    play.open(list.some((e) => e.id === cur) ? cur : list[0].id, list);
  };

  $('#set-print').onclick = async () => {
    const s = await current();
    const list = (await entries()).map((e) => {
      const song = songMap.get(e.id);
      return { ...song, transpose: e.transpose ?? song.transpose };
    });
    await printSongs(list, { title: s.name, subtitle: t('setlist-ui.setliste'), useSavedTranspose: true });
  };

  // ---------- Darstellen ----------

  async function render() {
    if (tabSets.hidden) return;
    songMap = new Map((await repo.list()).map((s) => [s.id, s]));
    const s = await current();
    if (openId && !s) openId = null;
    $('#sets-overview').hidden = Boolean(s);
    $('#set-detail').hidden = !s;
    if (s) await renderDetail(s);
    else await renderOverview();
  }

  // ---------- Kontextmenüs ----------

  async function playFrom(songId) {
    const list = await entries();
    if (list.length) play.open(songId, list);
  }

  attachContextMenu($('#set-items'), '.set-item', async (li) => {
    const s = await current();
    if (!s) return null;
    const index = Number(li.dataset.index);
    const item = s.items[index];
    const song = songMap.get(item?.songId);
    const text = isTextItem(item);
    const move = async (to) => {
      const items = [...s.items];
      const [m] = items.splice(index, 1);
      items.splice(to, 0, m);
      expanded = null;
      await saveItems(items);
    };
    return [
      { label: t('toolbar.short.open'), icon: 'eye', disabled: !song, action: () => openSong(song.id) },
      { label: t('setlist-ui.abHierSpielen'), icon: 'stage', disabled: !song, action: () => playFrom(song.id) },
      '-',
      { label: t('setlist-ui.nachOben'), disabled: index === 0, action: () => move(index - 1) },
      { label: t('setlist-ui.nachUnten'), disabled: index === s.items.length - 1, action: () => move(index + 1) },
      { label: t('setlist-ui.anDenAnfang'), disabled: index === 0, action: () => move(0) },
      { label: t('setlist-ui.ansEnde'), disabled: index === s.items.length - 1, action: () => move(s.items.length - 1) },
      '-',
      { label: text ? t('setlist-ui.textAendern') : t('setlist-ui.notizTransposition'), icon: 'edit', action: () => { expanded = index; render(); } },
      { label: t('setlist-ui.ausSetlisteEntfernen'), icon: 'x', danger: true, action: () => { expanded = null; saveItems(s.items.filter((_, i) => i !== index)); } },
    ];
  }, { title: (li) => li.querySelector('.set-item-title')?.textContent || '' });

  attachContextMenu($('#set-list'), '.song-item[data-set]', async (btn) => {
    const s = await sets.get(btn.dataset.set);
    if (!s) return null;
    return [
      { label: t('toolbar.short.open'), icon: 'eye', action: () => openSet(s.id) },
      {
        label: t('sets.play'), icon: 'stage', disabled: !songCount(s.items),
        action: async () => {
          songMap = new Map((await repo.list()).map((x) => [x.id, x]));
          const list = playList(s.items);
          if (list.length) play.open(list[0].id, list);
        },
      },
      { label: s.pinned ? t('setlist-ui.nichtMehrAnheften') : t('setlist-ui.obenAnheften'), action: async () => { await sets.update(s.id, { pinned: !s.pinned }); await render(); } },
      { label: t('setlist-ui.mischenZufaelligeReihenfolge'), disabled: s.items.length < 2, action: () => shuffleSet(s) },
      {
        label: t('setlist-ui.duplizieren'), icon: 'paste',
        action: async () => {
          const copy = await sets.create(t('setlist-ui.nameKopie', { name: s.name }), s.items);
          await openSet(copy.id);
          toast(t('setlist-ui.kopieDerSetlisteAngelegt'));
        },
      },
      '-',
      {
        label: t('common.delete'), icon: 'trash', danger: true,
        action: async () => {
          await sets.remove(s.id);
          await render();
          toast(t('setlist-ui.setlisteNameGeloescht', { name: s.name }), {
            action: t('common.undo'),
            onAction: async () => {
              await sets.restore(s.id);
              await render();
            },
          });
        },
      },
    ];
  }, { title: (btn) => btn.querySelector('.song-item-title')?.textContent || '' });

  sets.addEventListener('remote-change', render);
  addEventListener('songopened', () => render());
  repo.addEventListener('remote-change', render);
  repo.addEventListener('change', () => {
    // Titel können sich geändert haben; nur neu zeichnen, wenn sichtbar
    clearTimeout(render.t);
    render.t = setTimeout(render, 300);
  });

  // Gesamtansicht „Alle Liederbücher“: keine Setlisten (der gemerkte Reiter bleibt für die Bücher)
  if (allBooks) setTab('songs', false);
  else setTab(prefs.get('listTab') === 'sets' ? 'sets' : 'songs');

  /** Liste neu zeichnen, z. B. wenn ein anderes Lied geöffnet wurde (Markierung). */
  return {
    refresh: render,
    /** Reiter "Setlisten" zeigen und eine Setliste öffnen */
    open: async (id) => {
      setTab('sets');
      await openSet(id);
    },
  };
}
