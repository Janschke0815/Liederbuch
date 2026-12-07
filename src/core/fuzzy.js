// Fehlertolerante Suche: findet „Amazng Grase“, „Haleluja“ oder „Bohemien Rapsody“ trotzdem. Jedes
// Suchwort darf je nach Länge ein bis zwei Tippfehler haben (Buchstabe falsch, fehlt, zu viel oder zwei
// vertauscht); kurze Wörter müssen stimmen. Ein Suchwort darf auch der Anfang eines Wortes sein
// (man tippt noch). Reine Logik, kein DOM; Texte vorher mit foldText vereinfachen.

/** Wie viele Tippfehler ein Suchwort dieser Länge haben darf. */
export function tolerance(length) {
  return length < 4 ? 0 : length < 8 ? 1 : 2;
}

/**
 * Abstand zweier Wörter (Damerau-Levenshtein, vertauschte Nachbarn zählen 1); bricht ab, sobald er
 * über max liegt (dann max + 1).
 */
export function editDistance(a, b, max = Infinity) {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev2 = null;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let d = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      if (prev2 && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d = Math.min(d, prev2[j - 2] + 1);
      cur[j] = d;
      if (d < best) best = d;
    }
    if (best > max) return max + 1;
    prev2 = prev;
    prev = cur;
  }
  return prev[b.length];
}

let rows = [0, 1, 2].map(() => new Int32Array(32)); // wiederverwendete Zeilen für wordDistance

/**
 * Wie weit liegt ein Suchwort von einem Wort im Text entfernt? Auch gegen den Anfang des Wortes
 * (man tippt noch: „amazi“ trifft „amazing“). Liefert max + 1, wenn es nicht passt.
 */
export function wordDistance(query, word, max = tolerance(query.length)) {
  if (word.startsWith(query)) return 0;
  if (!max) return 1;
  // Ein Durchgang: die letzte Zeile der Tabelle sagt, wie weit die Suche von jedem Wortanfang
  // entfernt ist – das Minimum ist der beste Anfang (auch das ganze Wort). Längere Anfänge als
  // Suchwort + max können nicht passen.
  const m = query.length;
  const n = Math.min(word.length, m + max);
  // schneller Ausschluss: Buchstaben der Suche, die im Wortanfang gar nicht vorkommen, sind sicher Fehler
  let missing = 0;
  const head = word.slice(0, n);
  for (let i = 0; i < m && missing <= max; i++) if (!head.includes(query[i])) missing++;
  if (missing > max) return max + 1;
  if (rows[0].length < n + 1) rows = [0, 1, 2].map(() => new Int32Array(n + 32));
  let [prev2, prev, cur] = rows;
  for (let j = 0; j <= n; j++) prev[j] = j;
  for (let i = 1; i <= m; i++) {
    cur[0] = i;
    let rowBest = i;
    for (let j = 1; j <= n; j++) {
      const cost = query[i - 1] === word[j - 1] ? 0 : 1;
      let d = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      if (i > 1 && j > 1 && query[i - 1] === word[j - 2] && query[i - 2] === word[j - 1]) d = Math.min(d, prev2[j - 2] + 1);
      cur[j] = d;
      if (d < rowBest) rowBest = d;
    }
    if (rowBest > max) return max + 1;
    [prev2, prev, cur] = [prev, cur, prev2];
  }
  let best = max + 1;
  for (let j = Math.max(1, m - max); j <= n; j++) best = Math.min(best, prev[j]);
  return best;
}

/**
 * Passt die Suche ungefähr zu diesen Wörtern? Jedes Suchwort muss in der Nähe eines Wortes liegen.
 * @param {string[]} queryWords  vereinfachte Suchwörter
 * @param {string[]} words       vereinfachte Wörter des Liedes (Titel, Interpret, Tags, erste Zeile)
 * @returns {number|null}  Summe der Tippfehler (kleiner = besser) oder null, wenn ein Wort nicht passt
 */
export function fuzzyScore(queryWords, words) {
  let sum = 0;
  for (const q of queryWords) {
    const max = tolerance(q.length);
    let best = max + 1;
    for (const w of words) {
      best = Math.min(best, wordDistance(q, w, max));
      if (!best) break;
    }
    if (best > max) return null;
    sum += best;
  }
  return sum;
}

/** Text in Wörter für fuzzyScore zerlegen (Text schon vereinfacht). */
export const fuzzyWords = (text) => [...new Set(String(text).split(/[^a-z0-9]+/).filter(Boolean))];

// ---------- Gründliche Suche (Enter im Suchfeld) ----------
// Darf länger dauern: mehr Tippfehler, Vergleich nach Klang, ganzer Liedtext, fehlende Leerzeichen,
// bei drei und mehr Suchwörtern darf eins ganz fehlen.

/** Erlaubte Tippfehler je Wortlänge in der gründlichen Suche. */
export function deepTolerance(length) {
  return length < 3 ? 0 : length < 5 ? 1 : length < 8 ? 2 : 3;
}

const phoneticCache = new Map();

/**
 * Wort nach Klang vereinfacht (deutsch und englisch grob): „Rhapsody“ und „Rapsodie“, „Phantom“ und
 * „Fantom“, „Walzer“ und „Valser“ werden gleich. Wort schon mit foldText vereinfacht.
 */
export function phonetic(word) {
  let p = phoneticCache.get(word);
  if (p !== undefined) return p;
  p = word
    .replace(/sch/g, 's').replace(/ph/g, 'f').replace(/th/g, 't').replace(/ck/g, 'k').replace(/qu/g, 'kw')
    .replace(/c(?=[eiy])/g, 's').replace(/c/g, 'k').replace(/x/g, 'ks').replace(/z/g, 's')
    .replace(/[wv]/g, 'f').replace(/ie|ee|y/g, 'i').replace(/ou|oo/g, 'u').replace(/e[iy]|a[iy]/g, 'ai')
    .replace(/dt\b|d\b/g, 't').replace(/(?<=.)h/g, '')
    .replace(/(.)\1+/g, '$1');
  if (phoneticCache.size > 50000) phoneticCache.clear();
  phoneticCache.set(word, p);
  return p;
}

/** Wörter eines Liedkopfs (Titel, Interpret …) plus je zwei zusammengeschrieben („countryroads“). */
export function withPairs(words) {
  const out = [...words];
  for (let i = 1; i < words.length; i++) out.push(words[i - 1] + words[i]);
  return out;
}

/** Vergleicht die Suchwörter der gründlichen Suche mit Liedern; merkt sich jeden Wortvergleich. */
export class DeepMatcher {
  /** @param {string[]} queryWords  vereinfachte Suchwörter */
  constructor(queryWords) {
    const make = (q) => ({ q, p: phonetic(q), max: deepTolerance(q.length), memo: new Map() });
    this.parts = queryWords.map(make);
    // alles zusammen: „hallelu jah“ -> „hallelujah“
    this.joined = queryWords.length > 1 && queryWords.join('').length >= 5 ? make(queryWords.join('')) : null;
    this.allowMissing = queryWords.length >= 3 ? 1 : 0;
  }

  /** Abstand eines Suchworts zu einem Wort: buchstäblich oder nach Klang (der kleinere). */
  #distance(part, word) {
    let d = part.memo.get(word);
    if (d !== undefined) return d;
    d = wordDistance(part.q, word, part.max);
    if (d > 0 && part.max > 0) d = Math.min(d, wordDistance(part.p, phonetic(word), part.max));
    part.memo.set(word, d);
    return d;
  }

  #best(part, words) {
    let best = part.max + 1;
    for (const w of words) {
      const d = this.#distance(part, w);
      if (d < best && !(best = d)) break;
    }
    return best;
  }

  /**
   * Wie gut passt ein Lied? Kleiner = besser, null = gar nicht.
   * @param {{head: string[], body: string[]}} song  head: Titel, Interpret, Tags, erste Zeile (mit withPairs); body: Liedtext
   */
  score({ head, body }) {
    let sum = 0;
    let missing = 0;
    for (const part of this.parts) {
      let best = this.#best(part, head);
      if (best > 0) {
        const b = this.#best(part, body) + 0.5; // nur im Liedtext: etwas schlechter
        if (b < best) best = b;
      }
      if (best > part.max + 0.5) missing++;
      else sum += best;
    }
    if (this.joined) {
      const j = this.#best(this.joined, head);
      if (j <= this.joined.max && (missing || j < sum)) return j;
    }
    if (missing > this.allowMissing) return null;
    return sum + missing * 3;
  }
}
