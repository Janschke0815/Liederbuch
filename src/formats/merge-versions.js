// Zwei Fassungen eines Liedes zusammenführen: eine mit Gitarren-Akkorden, eine mit Harp-Tabs
// (z. B. von Ultimate Guitar und von harptabs.com). Beide sind schon ChordPro (siehe paste-import.js).
// Reine Funktionen, kein DOM.
//
// So geht es:
//   1. Aus der Akkord-Fassung zählen nur die Akkorde, aus der Harp-Fassung nur die Harp-Tabs.
//   2. Grundlage ist die Fassung mit mehr Liedzeilen; die Zeilen der anderen werden ihr zugeordnet
//      (gleicher oder ähnlicher Text, in derselben Reihenfolge).
//   3. Zugeordnete Zeilen: Akkorde und Tabs stehen danach über denselben Silben. Alle Klammern rasten auf
//      Silbenanfänge ein (kopierte Lieder stehen oft eine Spalte daneben), Harp-Tabs je auf eine eigene Silbe.
//   4. Zeilen ohne Gegenstück (z. B. Strophe 3 gibt es nur in einer Fassung): Die fehlenden Akkorde bzw.
//      Tabs kommen nach dem Schema einer passenden Strophe dazu – gleiche Zeile, gleiche Silbe.
//   5. Reine Spielteile der anderen Fassung (z. B. „Intro“ nur mit Tabs) werden an ihrer Stelle eingefügt.

import { isHarpTab } from '../core/harp.js';

const DIRECTIVE = /^\s*\{\s*([\w-]+)\s*(?::\s*([\s\S]*?))?\s*\}\s*$/;
const SHORT = { soc: 'start_of_chorus', eoc: 'end_of_chorus', sov: 'start_of_verse', eov: 'end_of_verse',
  sob: 'start_of_bridge', eob: 'end_of_bridge', sot: 'start_of_tab', eot: 'end_of_tab', sog: 'start_of_grid',
  eog: 'end_of_grid', soa: 'start_of_abc', eoa: 'end_of_abc', t: 'title', st: 'subtitle', a: 'artist' };
// Abschnitte, deren Zeilen wörtlich bleiben (keine Akkorde in Klammern)
const RAW_SECTIONS = new Set(['tab', 'grid', 'abc']);
// Angaben im Liedkopf, die aus beiden Fassungen zusammenkommen dürfen
const HEADER = /^(?:title|subtitle|artist|composer|lyricist|album|year|key|capo|time|tempo|duration|harp|copyright|tag|meta|transpose|x_[\w-]+)$/;

const LETTER = /\p{L}/u;
// y vor einem Vokal ist ein Mitlaut („can-yon“, „be-yond“), sonst ein Vokal („fai-ry“, „my“)
const VOWELS = /(?:[aeiouäöüàáâèéêìíîòóôùúûæœø]|y(?![aeiouäöü]))+/giu;

/** Name einer Direktive (Kurzformen ausgeschrieben) oder null. */
function directive(line) {
  const m = DIRECTIVE.exec(line);
  if (!m) return null;
  const name = m[1].toLowerCase();
  return { name: SHORT[name] || name, value: m[2] ?? '' };
}

/**
 * Eine ChordPro-Zeile zerlegen: Text ohne Klammern und die Klammern mit ihrer Stelle im Text.
 * @param {string} line
 * @returns {{lyric: string, marks: {pos: number, text: string}[]}}
 */
export function splitMarks(line) {
  const marks = [];
  let lyric = '';
  for (const m of String(line).matchAll(/\[([^\]]*)\]|[^[]+|\[/g)) {
    if (m[1] !== undefined) marks.push({ pos: lyric.length, text: m[1] });
    else lyric += m[0];
  }
  return { lyric, marks };
}

/**
 * Text und Klammern wieder zu einer Zeile zusammensetzen. Stehen mehrere an derselben Stelle, kommen
 * Akkorde vor Harp-Tabs (so zeigt die App sie über- bzw. nebeneinander an).
 */
export function joinMarks(lyric, marks) {
  const sorted = marks
    .map((m, i) => ({ ...m, i, harp: isHarpTab(m.text) }))
    .sort((a, b) => a.pos - b.pos || a.harp - b.harp || a.i - b.i);
  let out = '';
  let at = 0;
  for (const m of sorted) {
    const pos = Math.max(at, Math.min(m.pos, lyric.length));
    out += lyric.slice(at, pos) + `[${m.text}]`;
    at = pos;
  }
  return out + lyric.slice(at);
}

/**
 * Wo beginnen die Silben einer Zeile? Grob nach Vokalgruppen geschätzt – genau genug, um Akkorde oder
 * Tabs aus einer Strophe in die nächste zu übertragen (gleiche Silbe, gleicher Ton).
 * @param {string} text
 * @returns {number[]}  Stellen im Text
 */
export function syllableStarts(text) {
  const starts = [];
  for (const w of String(text).matchAll(/[\p{L}'’]+/gu)) {
    const word = w[0];
    const groups = [...word.matchAll(VOWELS)];
    starts.push(w.index);
    for (let g = 1; g < groups.length; g++) {
      // die Silbe beginnt mit dem letzten Mitlaut vor der Vokalgruppe („dar-ling“, „Cle-men-tine“)
      const prevEnd = groups[g - 1].index + groups[g - 1][0].length;
      const at = groups[g].index;
      let s = at - prevEnd >= 1 ? at - 1 : at;
      // ch, sch, ck, th, ph, sh bleiben zusammen („ma-chen“, „with-out“)
      const cluster = word.slice(prevEnd, at).toLowerCase();
      if (/sch$/.test(cluster) && at - 3 >= prevEnd) s = at - 3;
      else if (/(?:ch|ph|sh)$/.test(cluster) && at - 2 >= prevEnd) s = at - 2;
      else if (/(?:ck|th)$/.test(cluster)) s = at;
      if (s > prevEnd - 1 && word.slice(s).match(LETTER)) starts.push(w.index + s);
    }
  }
  // stummes Schluss-e („Clementine“, „like“) bildet keine eigene Silbe
  return starts.filter((s, i) => {
    const next = starts[i + 1] ?? Infinity;
    const piece = text.slice(s, Math.min(next, text.length)).replace(/[^\p{L}].*$/su, '');
    const inWord = i > 0 && /[\p{L}]/u.test(text[s - 1] || '');
    // englisches „-ed“ nach Mitlaut außer t/d ist stumm („lived“, „turned“ – aber „want-ed“)
    return !(inWord && (/^[^aeiouyäöü]e$/i.test(piece) || /^[^aeiouyäöüdt]ed$/i.test(piece)));
  });
}

/** Index der Silbe, zu der eine Stelle gehört (nächster Silbenanfang). */
function syllableAt(starts, pos) {
  if (!starts.length) return 0;
  let best = 0;
  for (let i = 0; i < starts.length; i++) if (Math.abs(starts[i] - pos) < Math.abs(starts[best] - pos)) best = i;
  return best;
}

/**
 * Klammern von einer Zeile auf eine andere übertragen – gleiche Silbe. Am Zeilenende stehende
 * (nach dem letzten Wort) bleiben am Ende.
 */
export function transferMarks(fromLyric, marks, toLyric) {
  const a = syllableStarts(fromLyric);
  const b = syllableStarts(toLyric);
  const endA = fromLyric.trimEnd().length;
  return marks.map((m) => {
    if (m.pos >= endA && endA > 0) return { ...m, pos: toLyric.trimEnd().length };
    if (!a.length || !b.length) return { ...m, pos: Math.round((m.pos / Math.max(1, fromLyric.length)) * toLyric.length) };
    const s = syllableAt(a, m.pos);
    return { ...m, pos: s < b.length ? b[s] : toLyric.trimEnd().length };
  });
}

/**
 * Klammern auf Silbenanfänge setzen. In kopierten Liedern stehen Akkorde und Tabs oft eine Spalte neben der
 * Silbe („c[C]avern“, „daug[-4]hter“) – das wird hier gerichtet:
 *   - Akkorde: über einem Buchstaben an den Anfang seiner Silbe, über Leerzeichen oder Satzzeichen an die
 *     nächste Silbe; hinter dem Text bleibt hinten.
 *   - Harp-Tabs: in ihrer Reihenfolge je auf eine eigene Silbe, so nah wie möglich an der alten Stelle
 *     (ein Ton gehört meist zu einer Silbe). Gibt es mehr Töne als Silben, wie Akkorde.
 * @param {string} lyric
 * @param {{pos: number, text: string}[]} marks  Klammern einer Art
 */
export function snapMarks(lyric, marks) {
  const starts = syllableStarts(lyric);
  const end = lyric.trimEnd().length;
  if (!starts.length || !marks.length) return marks;
  const nearest = (pos) => {
    if (/[\p{L}'’]/u.test(lyric[pos] || '')) return starts.filter((s) => s <= pos).pop() ?? starts[0];
    return starts.find((s) => s >= pos) ?? end;
  };
  const sorted = marks.map((m, i) => ({ ...m, i })).sort((a, b) => a.pos - b.pos || a.i - b.i);
  const harp = sorted.every((m) => isHarpTab(m.text));
  const inside = sorted.filter((m) => !(m.pos >= end && !harp));
  const after = sorted.filter((m) => m.pos >= end && !harp).map((m) => ({ ...m, pos: end }));
  if (!harp || inside.length > starts.length) return [...inside.map((m) => ({ ...m, pos: nearest(m.pos) })), ...after];
  // Harp: jedem Ton eine eigene Silbe, Reihenfolge bleibt, Verschiebung insgesamt möglichst klein
  const m = inside.length;
  const n = starts.length;
  const cost = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(Infinity));
  for (let j = 0; j <= n; j++) cost[0][j] = 0;
  for (let i = 1; i <= m; i++)
    for (let j = i; j <= n; j++)
      cost[i][j] = Math.min(cost[i][j - 1], cost[i - 1][j - 1] + Math.abs(inside[i - 1].pos - starts[j - 1]));
  const out = new Array(m);
  for (let i = m, j = n; i > 0; j--) {
    if (cost[i][j] === cost[i][j - 1] && j > i) continue;
    out[i - 1] = { ...inside[i - 1], pos: starts[j - 1] };
    i--;
  }
  return out;
}

const words = (s) => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').match(/[\p{L}\d]+/gu) || [];

/** Wie ähnlich sind zwei Liedzeilen? 0 … 1 (Anteil gleicher Wörter in gleicher Reihenfolge). */
export function lineSimilarity(x, y) {
  const a = words(x);
  const b = words(y);
  if (!a.length || !b.length) return 0;
  const dp = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      dp[i][j] = a[i - 1] === b[j - 1] ? dp[i - 1][j - 1] + 1 : Math.max(dp[i - 1][j], dp[i][j - 1]);
  return (2 * dp[a.length][b.length]) / (a.length + b.length);
}

/**
 * ChordPro in Zeilen mit Rolle zerlegen.
 *   kind: 'header' (Angabe im Liedkopf), 'dir' (andere Direktive), 'blank', 'lyric' (Liedzeile),
 *         'inst' (nur Akkorde/Tabs), 'raw' (Tab, Noten, Kommentar)
 *   stanza: Nummer des Absatzes; section: Art des Abschnitts (verse, chorus …) und sein Name
 * @param {string} cp
 * @param {(mark: string) => boolean} keep  welche Klammern dieser Fassung zählen
 */
function analyze(cp, keep) {
  const out = [];
  let section = '';
  let label = '';
  let raw = false;
  let stanza = 0;
  let started = false; // nach dem Liedkopf
  for (const line of String(cp).replace(/\r\n?/g, '\n').split('\n')) {
    const d = directive(line);
    if (d) {
      if (d.name.startsWith('start_of_')) {
        section = d.name.slice(9);
        label = d.value.replace(/^label\s*=\s*"?|"$/g, '');
        raw = RAW_SECTIONS.has(section);
        stanza++;
        started = true;
      } else if (d.name.startsWith('end_of_')) {
        section = '';
        label = '';
        raw = false;
        stanza++;
      }
      const header = !started && HEADER.test(d.name);
      out.push({ kind: header ? 'header' : 'dir', line, d, stanza, section, label });
      continue;
    }
    if (!line.trim()) {
      if (started) stanza++;
      out.push({ kind: 'blank', line, stanza, section, label });
      continue;
    }
    started = true;
    if (raw || /^\s*#/.test(line)) {
      out.push({ kind: 'raw', line, stanza, section, label });
      continue;
    }
    const { lyric, marks } = splitMarks(line);
    const own = marks.filter((m) => keep(m.text));
    const kind = LETTER.test(lyric) ? 'lyric' : own.length ? 'inst' : 'raw';
    out.push({ kind, line, lyric, marks: own, stanza, section, label });
  }
  return out;
}

/** Zeilen zweier Fassungen einander zuordnen (gleiche Reihenfolge, ähnlicher Text). */
function alignLines(A, B) {
  const n = A.length;
  const m = B.length;
  const sim = A.map((a) => B.map((b) => lineSimilarity(a.lyric, b.lyric)));
  const dp = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--)
    for (let j = m - 1; j >= 0; j--) {
      const s = sim[i][j];
      dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1], s >= 0.6 ? s + dp[i + 1][j + 1] : 0);
    }
  const pairs = new Map(); // Index in A -> Index in B
  for (let i = 0, j = 0; i < n && j < m; ) {
    if (sim[i][j] >= 0.6 && dp[i][j] === sim[i][j] + dp[i + 1][j + 1]) pairs.set(i++, j++);
    else if (dp[i + 1][j] >= dp[i][j + 1]) i++;
    else j++;
  }
  return pairs;
}

const isChord = (t) => !isHarpTab(t);

/** Wie viele Akkorde bzw. Harp-Tabs stehen in einem ChordPro-Text? */
export function countMarks(cp) {
  let chords = 0;
  let harp = 0;
  for (const l of analyze(cp, () => true)) for (const m of l.marks || []) {
    if (isHarpTab(m.text)) harp++;
    else if (!m.text.startsWith('*')) chords++;
  }
  return { chords, harp };
}

/**
 * Akkord- und Harp-Fassung eines Liedes zusammenführen.
 * @param {string} chordCp  ChordPro mit Gitarren-Akkorden
 * @param {string} harpCp   ChordPro mit Harp-Tabs
 * @returns {{chordpro: string, base: 'chords'|'harp', matched: number, filled: string[], missing: number}}
 *   base: welche Fassung den Text vorgibt; matched: zugeordnete Zeilen; filled: Strophen, die nach dem
 *   Schema einer anderen ergänzt wurden; missing: Zeilen, für die es kein Schema gab
 */
export function mergeVersions(chordCp, harpCp) {
  const C = analyze(chordCp, isChord);
  const H = analyze(harpCp, isHarpTab);
  const lyricsC = C.filter((l) => l.kind === 'lyric');
  const lyricsH = H.filter((l) => l.kind === 'lyric');
  const baseIsHarp = lyricsH.length > lyricsC.length;
  const [base, other] = baseIsHarp ? [H, C] : [C, H];
  const baseLyrics = baseIsHarp ? lyricsH : lyricsC;
  const otherLyrics = baseIsHarp ? lyricsC : lyricsH;

  // 1. Zeilen zuordnen, Klammern der anderen Fassung übernehmen
  const pairs = alignLines(baseLyrics, otherLyrics);
  const added = new Map(); // Liedzeile der Grundlage -> übernommene Klammern
  for (const [i, j] of pairs) {
    const a = baseLyrics[i];
    const b = otherLyrics[j];
    const marks = a.lyric.trim() === b.lyric.trim()
      ? b.marks.map((m) => ({ ...m, pos: m.pos + a.lyric.indexOf(a.lyric.trim()) - b.lyric.indexOf(b.lyric.trim()) }))
      : transferMarks(b.lyric, b.marks, a.lyric);
    added.set(a, snapMarks(a.lyric, marks));
  }

  // 2. Strophen ohne Gegenstück nach dem Schema einer zugeordneten Strophe ergänzen
  const stanzas = [];
  for (const l of baseLyrics) {
    const last = stanzas[stanzas.length - 1];
    if (last && last.id === l.stanza) last.lines.push(l);
    else stanzas.push({ id: l.stanza, section: l.section, label: l.label, lines: [l] });
  }
  const filled = new Set();
  let missing = 0;
  /**
   * Zeilen ohne Klammern einer Art nach dem Schema einer anderen Strophe füllen.
   * @param {Map} store   Liedzeile -> Klammern
   * @param {(s) => any[]} openLines  welche Zeilen einer Strophe noch fehlen
   */
  const fill = (store, openLines, count) => {
    const isTemplate = (s) => s.lines.some((l) => store.get(l)?.length);
    stanzas.forEach((s, k) => {
      const open = openLines(s);
      if (!open.length) return;
      // Vorlage: gleiche Abschnittsart, möglichst gleich viele Zeilen, möglichst kurz davor
      const candidates = stanzas.filter((t) => t !== s && isTemplate(t) && !openLines(t).length);
      const pool = candidates.length ? candidates : stanzas.filter((t) => t !== s && isTemplate(t));
      const score = (t) => (t.section === s.section ? 0 : 100) + (t.lines.length === s.lines.length ? 0 : 10) +
        Math.abs(stanzas.indexOf(t) - k) / 1000 + (stanzas.indexOf(t) > k ? 0.5 : 0);
      const tpl = pool.sort((x, y) => score(x) - score(y))[0];
      if (!tpl) {
        if (count) missing += open.length;
        return;
      }
      let any = false;
      for (const l of open) {
        const t = tpl.lines[s.lines.indexOf(l) % tpl.lines.length];
        const marks = store.get(t);
        if (!marks?.length) continue;
        store.set(l, transferMarks(t.lyric, marks, l.lyric));
        any = true;
      }
      if (any) filled.add(s.label || `Absatz ${k + 1}`);
      else if (count) missing += open.length;
    });
  };
  // Akkorde bzw. Tabs der anderen Fassung: Zeilen ohne Gegenstück
  fill(added, (s) => s.lines.filter((l) => !added.has(l)), true);
  // Eigene Klammern der Grundlage: ganze Strophen ohne (z. B. Strophe 3 nur als Text bei Ultimate Guitar)
  const own = new Map(baseLyrics.map((l) => [l, snapMarks(l.lyric, l.marks)]));
  fill(own, (s) => (s.lines.some((l) => own.get(l).length) ? [] : s.lines), false);

  // 3. Reine Spielteile der anderen Fassung (ohne Liedtext) vor der passenden Stelle einfügen
  const inserts = new Map(); // Liedzeile der Grundlage (oder null = Ende) -> Zeilen
  const otherIndex = new Map(otherLyrics.map((l, j) => [l, j]));
  const baseOf = new Map([...pairs].map(([i, j]) => [j, baseLyrics[i]]));
  const byStanza = new Map();
  for (const l of other) if (l.kind !== 'header') (byStanza.get(l.stanza) || byStanza.set(l.stanza, []).get(l.stanza)).push(l);
  const blocks = [];
  for (const [id, lines] of byStanza) {
    if (!lines.some((l) => l.kind === 'inst') || lines.some((l) => l.kind === 'lyric')) continue;
    // Start- und Ende-Direktive des Abschnitts gehören dazu
    const all = other.filter((l) => l.stanza === id || (l.kind === 'dir' && l.stanza === id - 1 && l.d.name.startsWith('start_of_')) ||
      (l.kind === 'dir' && l.stanza === id + 1 && l.d.name.startsWith('end_of_') && l.section === '' && lines[0].section));
    blocks.push({ at: other.indexOf(lines[0]), lines: all.filter((l) => l.kind !== 'blank') });
  }
  for (const b of blocks) {
    const next = otherLyrics.find((l) => other.indexOf(l) > b.at && baseOf.has(otherIndex.get(l)));
    const key = next ? baseOf.get(otherIndex.get(next)) : null;
    // an den Anfang des Abschnitts der Grundlage, nicht mitten hinein
    const anchor = key ? base.find((l) => l.stanza === key.stanza && l.kind !== 'header') || key : null;
    let at = anchor ? base.indexOf(anchor) : base.length;
    while (anchor && at > 0 && base[at - 1].kind === 'dir' && base[at - 1].d.name.startsWith('start_of_') ) at--;
    const k = at < base.length ? base[at] : null;
    (inserts.get(k) || inserts.set(k, []).get(k)).push(...b.lines.map((l) => l.line), '');
  }

  // 4. Liedkopf aus beiden Fassungen (Akkord-Fassung zuerst), dann der Text der Grundlage
  const header = [];
  const seen = new Set();
  for (const l of [...C, ...H]) {
    if (l.kind !== 'header') continue;
    const key = /^(?:tag|meta)$/.test(l.d.name) ? l.line.trim() : l.d.name;
    if (seen.has(key)) continue;
    seen.add(key);
    header.push(l.line.trim());
  }
  const body = [];
  for (const l of base) {
    if (l.kind === 'header') continue;
    if (inserts.has(l)) body.push(...inserts.get(l));
    if (l.kind === 'lyric') body.push(joinMarks(l.lyric, [...own.get(l), ...(added.get(l) || [])]).trimEnd());
    else if (l.kind === 'inst') body.push(joinMarks(l.lyric, l.marks).trimEnd());
    else body.push(l.line);
  }
  if (inserts.has(null)) body.push('', ...inserts.get(null));
  const text = [...header, '', ...body].join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
  return { chordpro: text, base: baseIsHarp ? 'harp' : 'chords', matched: pairs.size, filled: [...filled], missing };
}
