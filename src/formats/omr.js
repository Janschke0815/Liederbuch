// Notenerkennung (einfach): aus dem Bild eines Notensystems die Melodie als ABC-Notation lesen.
// Gedacht für Liederbuch-Blätter: eine Stimme im Violinschlüssel, sauber gedruckt. Reine Logik auf einer
// Schwarz-Weiß-Maske, kein DOM (die Maske baut scan-import.js aus dem Bild).
//
// Ablauf je System (Staff aus page-layout.js findStaves):
//   1. Lage der fünf Linien je Bildstreifen genau bestimmen (Scans sind leicht schief) und die Linien
//      herausrechnen – nur dort, wo nichts darüber und darunter anschließt.
//   2. Senkrechte Striche finden: Notenhälse und Taktstriche.
//   3. Notenköpfe suchen (gefüllt: dichte Fläche in Kopfgröße; hohl: Ring mit leerer Mitte).
//   4. Zu jedem Kopf: Hals, Fähnchen bzw. Balken am Halsende (Achtel, Sechzehntel), Punkt, Vorzeichen.
//   5. Übrige Teile im System: Pausen; am Anfang Schlüssel, Tonart, Taktart.
//   6. Tonhöhe aus der Lage zu den Linien, Dauer aus Kopf/Hals/Fähnchen -> ABC.
// Das Ergebnis ist ein Vorschlag: Rhythmus und Vorzeichen prüft man in der Vorschau nach.

/**
 * Schwarz-Weiß-Maske: `data[y * width + x]` ist 1 für dunkel.
 * @typedef {{width: number, height: number, data: Uint8Array}} Mask
 */

/**
 * Ein erkanntes Zeichen im System.
 * @typedef {{kind: 'note'|'rest'|'bar', x: number, step?: number, len?: number, acc?: string,
 *   repeat?: string}} OmrSymbol
 */

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** Summenbild für schnelle Dichte in Rechtecken. */
function integral(mask, x0, y0, x1, y1) {
  const w = x1 - x0 + 1;
  const h = y1 - y0 + 1;
  const sum = new Int32Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) {
    let row = 0;
    for (let x = 0; x < w; x++) {
      row += mask.data[(y0 + y) * mask.width + x0 + x];
      sum[(y + 1) * (w + 1) + x + 1] = sum[y * (w + 1) + x + 1] + row;
    }
  }
  // Anzahl dunkler Punkte im Rechteck [ax, bx) × [ay, by) in Bildkoordinaten
  return (ax, ay, bx, by) => {
    ax = clamp(Math.round(ax) - x0, 0, w);
    bx = clamp(Math.round(bx) - x0, 0, w);
    ay = clamp(Math.round(ay) - y0, 0, h);
    by = clamp(Math.round(by) - y0, 0, h);
    if (bx <= ax || by <= ay) return 0;
    return sum[by * (w + 1) + bx] - sum[ay * (w + 1) + bx] - sum[by * (w + 1) + ax] + sum[ay * (w + 1) + ax];
  };
}

/**
 * Genaue Lage der fünf Linien je Streifen (für schiefe Scans): liefert y(x, k) für Linie k (0 = oben).
 * @param {Mask} mask
 * @param {{top: number, s: number, left: number}} staff
 * @param {number} right  rechter Rand des Systems
 */
function lineModel(mask, staff, right) {
  const chunk = Math.max(20, Math.round(staff.s * 4));
  const base = (x) => topAt(staff, x);
  const offsets = [];
  for (let x0 = staff.left; x0 < right; x0 += chunk) {
    const x1 = Math.min(right, x0 + chunk);
    let best = 0;
    let bestN = -1;
    const r = Math.round(staff.s * 0.4);
    for (let d = -r; d <= r; d++) {
      let n = 0;
      for (let k = 0; k < 5; k++) {
        const y = Math.round(base((x0 + x1) / 2) + k * staff.s + d);
        if (y < 0 || y >= mask.height) continue;
        for (let x = x0; x < x1; x++) n += mask.data[y * mask.width + x];
      }
      if (n > bestN) [best, bestN] = [d, n];
    }
    offsets.push(best);
  }
  return (x, k) => base(x) + k * staff.s + offsets[clamp(Math.floor((x - staff.left) / chunk), 0, offsets.length - 1)];
}

/**
 * Oberste Linie eines Systems an der Stelle x. Auf Fotos ist ein System schräg oder gewölbt; dann
 * trägt es die Lage je Streifen (`path`: [x, y] von links nach rechts), sonst gilt `top`.
 * @param {{top: number, path?: number[][]}} staff
 * @param {number} x
 * @returns {number}
 */
export function topAt(staff, x) {
  const p = staff.path;
  if (!p?.length) return staff.top;
  if (x <= p[0][0]) return p[0][1] + (p.length > 1 ? ((p[1][1] - p[0][1]) / (p[1][0] - p[0][0])) * (x - p[0][0]) : 0);
  for (let i = 1; i < p.length; i++) {
    if (x <= p[i][0]) return p[i - 1][1] + ((p[i][1] - p[i - 1][1]) * (x - p[i - 1][0])) / (p[i][0] - p[i - 1][0]);
  }
  const n = p.length;
  return p[n - 1][1] + (n > 1 ? ((p[n - 1][1] - p[n - 2][1]) / (p[n - 1][0] - p[n - 2][0])) * (x - p[n - 1][0]) : 0);
}

/**
 * Graubild -> Schwarz-Weiß-Maske, angepasst an ungleichmäßiges Licht (Fotos): dunkel ist, was deutlich
 * dunkler ist als seine Umgebung.
 * @param {Uint8Array|Uint8ClampedArray} gray  Helligkeit je Punkt (0…255), zeilenweise
 * @param {number} W
 * @param {number} H
 * @returns {Mask}
 */
export function binarize(gray, W, H) {
  const sum = new Float64Array((W + 1) * (H + 1));
  for (let y = 0; y < H; y++) {
    let row = 0;
    for (let x = 0; x < W; x++) {
      row += gray[y * W + x];
      sum[(y + 1) * (W + 1) + x + 1] = sum[y * (W + 1) + x + 1] + row;
    }
  }
  const r = Math.max(8, Math.round(Math.min(W, H) / 40));
  const data = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) {
    const ay = Math.max(0, y - r);
    const by = Math.min(H, y + r + 1);
    for (let x = 0; x < W; x++) {
      const ax = Math.max(0, x - r);
      const bx = Math.min(W, x + r + 1);
      const mean = (sum[by * (W + 1) + bx] - sum[ay * (W + 1) + bx] - sum[by * (W + 1) + ax] + sum[ay * (W + 1) + ax]) / ((bx - ax) * (by - ay));
      const g = gray[y * W + x];
      data[y * W + x] = g < mean * 0.82 && g < 200 ? 1 : 0;
    }
  }
  return { width: W, height: H, data };
}

/** Fünf Linien mit gleichem Abstand in einem Helligkeitsprofil (Anteil dunkel je Bildzeile). */
function staffCandidates(profile, threshold) {
  const lineYs = [];
  for (let y = 0; y < profile.length; y++) {
    if (profile[y] <= threshold) continue;
    let e = y;
    while (e + 1 < profile.length && profile[e + 1] > threshold) e++;
    if (e - y < 6) lineYs.push((y + e) / 2);
    y = e;
  }
  const out = [];
  for (let i = 0; i + 4 < lineYs.length; i++) {
    const gaps = [1, 2, 3, 4].map((k) => lineYs[i + k] - lineYs[i + k - 1]);
    const s = gaps.reduce((a, b) => a + b) / 4;
    if (s > 3 && gaps.every((g) => Math.abs(g - s) < s * 0.3)) {
      out.push({ top: lineYs[i], s });
      i += 4;
    }
  }
  return out;
}

/**
 * Notensysteme auch auf schrägen oder gewölbten Fotos finden: die Seite in senkrechte Streifen teilen,
 * in jedem Streifen Systeme suchen und von Streifen zu Streifen verbinden.
 * @param {Mask} mask
 * @returns {{top: number, bottom: number, s: number, left: number, right: number, path: number[][]}[]}
 */
export function findStaffPaths(mask) {
  const { width: W, height: H, data } = mask;
  const n = clamp(Math.round(W / 120), 6, 24);
  const sw = W / n;
  const strips = [];
  for (let i = 0; i < n; i++) {
    const x0 = Math.round(i * sw);
    const x1 = Math.round((i + 1) * sw);
    const prof = new Float32Array(H);
    for (let y = 0; y < H; y++) {
      let c = 0;
      for (let x = x0; x < x1; x++) c += data[y * W + x];
      prof[y] = c / (x1 - x0);
    }
    strips.push({ x: (x0 + x1) / 2, found: staffCandidates(prof, 0.45) });
  }
  // verbinden: von links nach rechts, gleiche Höhe (Steigung aus den letzten Streifen)
  const chains = [];
  for (const { x, found } of strips) {
    for (const f of found) {
      const guess = (c) => {
        const p = c.path;
        const last = p[p.length - 1];
        const slope = p.length > 1 ? (last[1] - p[p.length - 2][1]) / (last[0] - p[p.length - 2][0]) : 0;
        return last[1] + slope * (x - last[0]);
      };
      const c = chains.find((ch) => ch.end !== x && Math.abs(guess(ch) - f.top) < f.s * 1.2 && Math.abs(ch.s - f.s) < f.s * 0.3);
      if (c) {
        c.path.push([x, f.top]);
        c.ss.push(f.s);
        c.end = x;
      } else chains.push({ path: [[x, f.top]], ss: [f.s], s: f.s, end: x });
    }
  }
  const median = (a) => [...a].sort((p, q) => p - q)[Math.floor(a.length / 2)];
  // Spalte fast über die ganze Bildhöhe dunkel: Rahmen oder Schatten
  const border = (x) => {
    let n = 0;
    for (let y = 0; y < H; y += 2) n += data[y * W + x];
    return n > (H / 2) * 0.8;
  };
  return chains
    .filter((c) => c.path.length >= Math.max(2, n * 0.35))
    .map((c) => {
      const s = median(c.ss);
      const staff = { s, path: c.path, top: c.path[0][1] };
      // Ränder: wo die oberste Linie anfängt und aufhört
      const onLine = (x) => {
        const y = Math.round(topAt(staff, x));
        for (let d = -1; d <= 1; d++) if (y + d >= 0 && y + d < H && data[(y + d) * W + x]) return true;
        return false;
      };
      let left = Math.max(0, Math.round(c.path[0][0] - sw));
      while (left < W - 1 && !(onLine(left) && onLine(left + 2) && onLine(left + 4))) left++;
      let right = Math.min(W - 1, Math.round(c.path[c.path.length - 1][0] + sw));
      while (right > left && !(onLine(right) && onLine(right - 2) && onLine(right - 4))) right--;
      // Rahmen am Bildrand (Bildschirmfoto): durchgehend dunkle Spalten gehören nicht zum System
      while (left < right && border(left)) left++;
      while (right > left && border(right)) right--;
      const top = topAt(staff, left);
      return { ...staff, top, bottom: top + 4 * s, left, right };
    })
    .sort((a, b) => a.top - b.top);
}

/**
 * Systeme zu Gruppen bündeln, die zusammen gespielt werden (mehrstimmiger Satz): Ein Taktstrich oder die
 * Klammer am Anfang reicht über die Lücke zum nächsten System. Liefert je Gruppe die Nummern der Systeme.
 * @param {Mask} mask
 * @param {{top: number, bottom: number, s: number, left: number, right: number, path?: number[][]}[]} staves
 * @returns {number[][]}
 */
export function groupStaves(mask, staves) {
  const { width: W, data } = mask;
  // Lücken zwischen Systemen: innerhalb einer Gruppe deutlich kleiner als zwischen Gruppen
  const gaps = staves.slice(1).map((b, i) => b.top - staves[i].bottom);
  const lo = Math.min(...gaps);
  const hi = Math.max(...gaps);
  const split = hi > lo * 1.4 ? (lo + hi) / 2 : Infinity;
  const groups = [];
  let cur = [0];
  for (let i = 1; i < staves.length; i++) {
    const a = staves[i - 1];
    const b = staves[i];
    let bridged = false;
    const x0 = Math.max(a.left, b.left) - Math.round(a.s);
    const x1 = Math.min(a.right, b.right) + 2;
    // nicht am Bildrand: dort steht oft ein Rahmen oder Schatten (Bildschirmfoto, Scan)
    const edge = Math.max(3, Math.round(a.s * 1.5));
    for (let x = Math.max(edge, x0); x <= Math.min(W - 1 - edge, x1) && !bridged; x++) {
      const ya = Math.round(topAt(a, x) + 4 * a.s);
      const yb = Math.round(topAt(b, x));
      if (yb - ya < a.s) continue;
      let dark = 0;
      for (let y = ya; y <= yb; y++) dark += data[y * W + x] || data[y * W + x + 1] || data[y * W + x - 1] ? 1 : 0;
      // schmal (Taktstrich, Klammer), nicht ein dunkler Rand
      const col = (xx) => {
        let n = 0;
        for (let y = ya; y <= yb; y++) n += data[y * W + xx] ? 1 : 0;
        return n;
      };
      const wide = col(Math.max(0, x - 4)) > (yb - ya + 1) * 0.6 && col(Math.min(W - 1, x + 4)) > (yb - ya + 1) * 0.6;
      bridged = dark >= (yb - ya + 1) * 0.9 && !wide;
    }
    if (bridged && b.top - a.bottom < split) cur.push(i);
    else {
      groups.push(cur);
      cur = [i];
    }
  }
  groups.push(cur);
  return groups;
}

/** Notenlinien aus einer Kopie der Maske löschen (nur, wo darüber und darunter nichts anschließt). */
function removeLines(mask, staff, right, lineY) {
  const out = { ...mask, data: new Uint8Array(mask.data) };
  const t = Math.max(1, Math.round(staff.s * 0.12));
  const at = (x, y) => (y >= 0 && y < mask.height ? mask.data[y * mask.width + x] : 0);
  // Liniendicke: häufigste Lauflänge an den Linien
  const runs = [];
  for (let x = staff.left; x < right; x += 3) {
    for (let k = 0; k < 5; k++) {
      const yc = Math.round(lineY(x, k));
      if (!at(x, yc)) continue;
      let a = yc;
      let b = yc;
      while (at(x, a - 1) && yc - a < t + 2) a--;
      while (at(x, b + 1) && b - yc < t + 2) b++;
      runs.push(b - a + 1);
    }
  }
  runs.sort((a, b) => a - b);
  const thick = runs[Math.floor(runs.length / 2)] || 2 * t + 1;
  for (let x = Math.max(0, staff.left - 2); x < Math.min(mask.width, right + 2); x++) {
    for (let k = 0; k < 5; k++) {
      const yc = Math.round(lineY(x, k));
      // genaue Mitte: dunkelster Punkt in der Nähe
      let y0 = yc;
      while (at(x, y0 - 1) && yc - y0 < t + 1) y0--;
      let y1 = yc;
      while (at(x, y1 + 1) && y1 - yc < t + 1) y1++;
      if (!at(x, yc)) continue;
      if (y1 - y0 + 1 > Math.max(thick + 1, thick * 1.5)) continue; // dicker: hier liegt etwas auf der Linie (Notenkopf)
      if (at(x, y0 - 1) || at(x, y1 + 1)) continue;
      for (let y = y0; y <= y1; y++) out.data[y * mask.width + x] = 0;
    }
  }
  out.thick = thick;
  return out;
}

/** Kleine weiße Lücken schließen (Scan): erst verdicken, dann verdünnen, je 1 Punkt. */
function close(mask, x0, y0, x1, y1) {
  const W = mask.width;
  const step = (src, grow) => {
    const out = { ...src, data: new Uint8Array(src.data) };
    for (let y = Math.max(1, y0); y <= Math.min(mask.height - 2, y1); y++) {
      for (let x = Math.max(1, x0); x <= Math.min(W - 2, x1); x++) {
        let any = 0;
        let all = 1;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const v = src.data[(y + dy) * W + x + dx];
            any |= v;
            all &= v;
          }
        }
        out.data[y * W + x] = grow ? any : all;
      }
    }
    return out;
  };
  return step(step(mask, true), false);
}

/** Zusammenhängende dunkle Teile (8er-Nachbarschaft) im Rechteck. */
function components(mask, x0, y0, x1, y1) {
  const W = mask.width;
  const seen = new Uint8Array((x1 - x0 + 1) * (y1 - y0 + 1));
  const idx = (x, y) => (y - y0) * (x1 - x0 + 1) + (x - x0);
  const out = [];
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if (!mask.data[y * W + x] || seen[idx(x, y)]) continue;
      const c = { x0: x, x1: x, y0: y, y1: y, n: 0 };
      const stack = [[x, y]];
      seen[idx(x, y)] = 1;
      while (stack.length) {
        const [px, py] = stack.pop();
        c.n++;
        if (px < c.x0) c.x0 = px;
        if (px > c.x1) c.x1 = px;
        if (py < c.y0) c.y0 = py;
        if (py > c.y1) c.y1 = py;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const nx = px + dx;
            const ny = py + dy;
            if (nx < x0 || nx > x1 || ny < y0 || ny > y1) continue;
            if (!mask.data[ny * W + nx] || seen[idx(nx, ny)]) continue;
            seen[idx(nx, ny)] = 1;
            stack.push([nx, ny]);
          }
        }
      }
      out.push(c);
    }
  }
  return out;
}

/**
 * Senkrechte Striche (Hälse, Taktstriche): Spalten mit einem langen dunklen Lauf, zusammengefasst.
 * @returns {{x: number, y0: number, y1: number}[]}
 */
function verticals(mask, x0, y0, x1, y1, minLen) {
  const runs = [];
  // dünne Striche im Scan: zwei Spalten zusammen, kleine Lücken überbrücken
  const gap = Math.max(2, Math.round(minLen * 0.07));
  for (let x = x0; x <= x1; x++) {
    let start = -1;
    let last = -1;
    for (let y = y0; y <= y1 + gap + 1; y++) {
      const d = y <= y1 && (mask.data[y * mask.width + x] || (x + 1 < mask.width && mask.data[y * mask.width + x + 1]));
      if (d) {
        if (start < 0) start = y;
        last = y;
      } else if (start >= 0 && y - last > gap) {
        if (last - start + 1 >= minLen) runs.push({ x, y0: start, y1: last });
        start = -1;
      }
    }
  }
  // benachbarte Spalten mit überlappenden Läufen zu einem Strich
  const out = [];
  for (const r of runs.sort((a, b) => a.x - b.x)) {
    const v = out.find((o) => r.x - o.xr <= 1 && r.y0 < o.y1 && o.y0 < r.y1);
    if (v) {
      v.xr = r.x;
      v.y0 = Math.min(v.y0, r.y0);
      v.y1 = Math.max(v.y1, r.y1);
    } else out.push({ xl: r.x, xr: r.x, y0: r.y0, y1: r.y1 });
  }
  return out.map((v) => ({ x: (v.xl + v.xr) / 2, w: v.xr - v.xl + 1, y0: v.y0, y1: v.y1 }));
}

/**
 * Melodie eines Systems lesen.
 * @param {Mask} mask
 * @param {{top: number, bottom: number, s: number, left: number, path?: number[][], minY?: number, maxY?: number}} staff
 *   path: Lage je Streifen (Foto, siehe findStaffPaths); minY/maxY: nicht darüber hinaus suchen
 *   (Nachbarsysteme im mehrstimmigen Satz)
 * @param {number} [right]  rechter Rand (sonst Bildbreite)
 * @returns {{symbols: OmrSymbol[], key: number}}  key: Vorzeichen (+ Kreuze, − Bes)
 */
export function readStaff(mask, staff, right = mask.width - 1) {
  const s = staff.s;
  const lineY = lineModel(mask, staff, right);
  const clean = removeLines(mask, staff, right, lineY);
  // höchste und tiefste Lage der Linien (schräge Fotos), begrenzt durch Nachbarsysteme
  const tops = [];
  for (let x = staff.left; x <= right; x += Math.max(4, Math.round(s * 4))) tops.push(lineY(x, 0));
  const hiTop = Math.min(...tops);
  const loBottom = Math.max(...tops) + 4 * s;
  const minY = staff.minY ?? 0;
  const maxY = staff.maxY ?? mask.height - 1;
  const yTop = Math.max(0, minY, Math.round(hiTop - s * 3.5));
  const yBot = Math.min(mask.height - 1, maxY, Math.round(loBottom + s * 3));
  const x0 = Math.max(0, staff.left);
  const x1 = Math.min(mask.width - 1, right);
  const dens = integral(clean, x0, yTop, x1, yBot);
  // Stufe (0 = unterste Linie, 1 = Zwischenraum darüber …) aus y an der Stelle x
  const stepAt = (x, y) => {
    const bottom = lineY(x, 4);
    const top = lineY(x, 0);
    return Math.round(((bottom - y) / ((bottom - top) / 4)) * 2);
  };

  // --- senkrechte Striche (lang): Hälse und Taktstriche
  const vs = verticals(clean, x0, yTop, x1, yBot, Math.round(s * 2.3)).filter((v) => v.w <= Math.max(3, s * 0.4));

  // --- Notenköpfe: Hälse vorher wegnehmen, sonst zählen sie zur Fläche
  const heads = clean;
  const noStem = { ...heads, data: new Uint8Array(heads.data) };
  for (const v of vs) {
    for (let x = Math.floor(v.x - v.w / 2); x <= Math.ceil(v.x + v.w / 2); x++) {
      for (let y = v.y0; y <= v.y1; y++) if (x >= 0 && x < mask.width) noStem.data[y * mask.width + x] = 0;
    }
  }
  const hd = integral(noStem, x0, yTop, x1, yBot);
  const closed = close(clean, x0, yTop, x1, yBot);
  const cd = integral(closed, x0, yTop, x1, yBot);
  const hw = Math.round(s * 1.0);
  const hh = Math.round(s * 0.7);
  const found = [];
  for (let y = Math.max(yTop, Math.round(hiTop - s * 3)); y <= Math.min(yBot, Math.round(loBottom + s * 2.5)); y++) {
    for (let x = x0 + Math.round(s * 2.5); x <= x1 - hw; x++) {
      const filled = cd(x, y - hh / 2, x + hw, y + hh / 2) / (hw * hh);
      // links und rechts daneben ebenso dicht: Balken, kein Kopf
      const beam = cd(x - hw, y - hh / 4, x, y + hh / 4) / (hw * hh / 2) > 0.7 && cd(x + hw, y - hh / 4, x + 2 * hw, y + hh / 4) / (hw * hh / 2) > 0.7;
      // Mitte im ungeschlossenen Bild dunkel: sonst ist es ein hohler Kopf mit zugelaufenem Loch
      const core = hd(x + hw * 0.35, y - hh * 0.15, x + hw * 0.65, y + hh * 0.15) / Math.max(1, hw * 0.3 * hh * 0.3);
      if (filled >= 0.78 && !beam && core >= 0.6) {
        found.push({ x: x + hw / 2, y, score: filled, hollow: false });
        continue;
      }
      // hohl: Ring in Kopfgröße, Mitte leer, links und rechts dunkel
      const ow = Math.round(s * 1.2);
      const oh = Math.round(s * 0.9);
      const ring = cd(x, y - oh / 2, x + ow, y + oh / 2) / (ow * oh);
      if (ring < 0.3 || ring > 0.7) continue;
      const inner = cd(x + ow * 0.35, y - oh * 0.12, x + ow * 0.65, y + oh * 0.12) / Math.max(1, ow * 0.3 * oh * 0.24);
      const sideL = cd(x, y - oh * 0.2, x + ow * 0.2, y + oh * 0.2) / Math.max(1, ow * 0.2 * oh * 0.4);
      const sideR = cd(x + ow * 0.8, y - oh * 0.2, x + ow, y + oh * 0.2) / Math.max(1, ow * 0.2 * oh * 0.4);
      const topEdge = cd(x + ow * 0.3, y - oh / 2, x + ow * 0.7, y - oh * 0.25) / Math.max(1, ow * 0.4 * oh * 0.25);
      const botEdge = cd(x + ow * 0.3, y + oh * 0.25, x + ow * 0.7, y + oh / 2) / Math.max(1, ow * 0.4 * oh * 0.25);
      if (inner < 0.12 && sideL > 0.35 && sideR > 0.35 && topEdge > 0.3 && botEdge > 0.3) {
        found.push({ x: x + ow / 2, y, score: ring + 0.5 - inner, hollow: true });
      }
    }
  }
  // beste Kandidaten, Nachbarn unterdrücken
  found.sort((a, b) => (a.hollow === b.hollow ? b.score - a.score : a.hollow ? 1 : -1));
  const noteHeads = [];
  for (const f of found) {
    if (noteHeads.some((h) => Math.abs(h.x - f.x) < s * 0.9 && Math.abs(h.y - f.y) < s * 0.75)) continue;
    noteHeads.push(f);
  }
  // hohl oder gefüllt: hat der Kopf ein eingeschlossenes weißes Loch? (im ungeschlossenen Bild)
  for (const h of noteHeads) {
    const bx0 = Math.round(h.x - s * 0.75);
    const bx1 = Math.round(h.x + s * 0.75);
    const by0 = Math.round(h.y - s * 0.6);
    const by1 = Math.round(h.y + s * 0.6);
    const bw = bx1 - bx0 + 1;
    const bh = by1 - by0 + 1;
    const seen = new Uint8Array(bw * bh);
    const white = (x, y) => !clean.data[y * clean.width + x];
    const stack = [];
    for (let x = bx0; x <= bx1; x++) for (const y of [by0, by1]) stack.push([x, y]);
    for (let y = by0; y <= by1; y++) for (const x of [bx0, bx1]) stack.push([x, y]);
    let outside = 0;
    let whiteAll = 0;
    for (let y = by0; y <= by1; y++) for (let x = bx0; x <= bx1; x++) if (x >= 0 && y >= 0 && x < clean.width && y < clean.height && white(x, y)) whiteAll++;
    while (stack.length) {
      const [x, y] = stack.pop();
      if (x < bx0 || x > bx1 || y < by0 || y > by1 || x < 0 || y < 0 || x >= clean.width || y >= clean.height) continue;
      const i = (y - by0) * bw + (x - bx0);
      if (seen[i] || !white(x, y)) continue;
      seen[i] = 1;
      outside++;
      stack.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
    }
    const hole = whiteAll - outside;
    h.hollow = h.hollow || hole >= Math.max(3, bw * bh * 0.02); // Ring-Suche oder Loch
  }
  // Höhe genauer: Schwerpunkt der dunklen Punkte um den Kopf (die Fenstersuche liegt oft etwas daneben)
  for (const h of noteHeads) {
    let sy = 0;
    let n = 0;
    for (let y = Math.round(h.y - s * 0.8); y <= Math.round(h.y + s * 0.8); y++) {
      if (y < 0 || y >= mask.height) continue;
      for (let x = Math.round(h.x - s * 0.45); x <= Math.round(h.x + s * 0.45); x++) {
        if (noStem.data[y * mask.width + x]) {
          sy += y;
          n++;
        }
      }
    }
    if (n) h.y = sy / n;
  }

  // --- Hälse den Köpfen zuordnen; Striche ohne Kopf über die ganze Höhe sind Taktstriche
  const used = new Set();
  const notes = [];
  for (const h of noteHeads) {
    const stem = vs.find(
      (v) => Math.abs(v.x - (h.x - s * 0.55)) < s * 0.4 + 1 && v.y0 <= h.y + s * 0.8 && v.y1 >= h.y + s * 1.5 // abwärts, links
    ) || vs.find(
      (v) => Math.abs(v.x - (h.x + s * 0.55)) < s * 0.4 + 1 && v.y1 >= h.y - s * 0.8 && v.y0 <= h.y - s * 1.5 // aufwärts, rechts
    );
    if (!stem && !h.hollow) continue; // gefüllt ohne Hals: kein Notenkopf (Text, Schlüssel …)
    // ganze Note (hohl, ohne Hals) nur im System oder knapp daneben – sonst eher ein „o“ im Liedtext
    if (!stem && (h.y < lineY(h.x, 0) - s * 1.2 || h.y > lineY(h.x, 4) + s * 1.2)) continue;
    if (stem) used.add(stem);
    notes.push({ ...h, stem });
  }
  // (Köpfe vor dem Ende des Zeilenanfangs fallen unten weg)
  // mehrere Köpfe an einem Hals (Akkord): nur der oberste (Melodie)
  const melody = notes.filter((n) => !n.stem || !notes.some((m) => m !== n && m.stem === n.stem && m.y < n.y));

  // --- Anfang: Schlüssel (gut 2½ Linienabstände breit), dann Tonart (Kreuze, Bs) und Taktart.
  // Zuerst prüfen, sonst sehen Kreuze wie Notenköpfe mit Hals aus.
  const clefEnd = x0 + s * 2.8;
  const strokesOf = (c) => {
    const at = [];
    let prev = -9;
    for (let x = c.x0; x <= c.x1; x++) {
      let run = 0;
      let best = 0;
      for (let y = c.y0; y <= c.y1; y++) {
        run = clean.data[y * clean.width + x] ? run + 1 : 0;
        best = Math.max(best, run);
      }
      if (best >= s * 1.5) {
        if (x - prev > 1) at.push(x);
        prev = x;
      }
    }
    return at;
  };
  const lt = lineY(x0, 0);
  const lb = lineY(x0, 4);
  const headPieces = components(clean, Math.round(clefEnd), Math.max(yTop, Math.round(lt - s * 1.5)), Math.min(x1, Math.round(clefEnd + s * 12)), Math.min(yBot, Math.round(lb + s * 1.5)))
    .filter((c) => c.n > s * 0.6 && c.x1 - c.x0 + 1 >= 2)
    .sort((a, b) => a.y0 - b.y0);
  // Ziffern der Taktart zerfallen beim Herausrechnen der Linien in Stücke: übereinander liegende Stücke
  // (gleiche Spalte, kleine Lücke) wieder zu einem Teil zusammensetzen – Kreuze bleiben ganz
  const parts = [];
  for (const c of headPieces) {
    const j = parts.find((o) => c.x0 < o.x1 - (o.x1 - o.x0) * 0.3 && o.x0 < c.x1 - (c.x1 - c.x0) * 0.3 && c.y0 - o.y1 <= clean.thick + 3);
    if (j) Object.assign(j, { x0: Math.min(j.x0, c.x0), x1: Math.max(j.x1, c.x1), y1: Math.max(j.y1, c.y1), n: j.n + c.n });
    else parts.push({ ...c });
  }
  parts.sort((a, b) => a.x0 - b.x0);
  let key = 0;
  // Reste des Schlüssels (beim Herausrechnen der Linien zerfallen): Teile, die gleich am Anfang beginnen
  let headerEnd = clefEnd;
  for (const c of parts) if (c.x0 < x0 + s * 3.0 && strokesOf(c).length < 2) headerEnd = Math.max(headerEnd, c.x1);
  let timeSig = false;
  for (const c of parts) {
    if (c.x0 > headerEnd + s * 2.4) break; // Lücke: ab hier Noten
    if (c.x1 <= headerEnd) continue; // Teil eines schon gezählten Zeichens
    const w = c.x1 - c.x0 + 1;
    const h = c.y1 - c.y0 + 1;
    const strokes = strokesOf(c);
    const upper = dens(c.x0, c.y0, c.x1 + 1, (c.y0 + c.y1) / 2);
    const lower = dens(c.x0, (c.y0 + c.y1) / 2, c.x1 + 1, c.y1 + 1);
    // Kreuz (zwei Striche); eng stehende Kreuze können zu einem Teil verschmelzen
    const sharps = Math.floor(strokes.length / 2);
    if (!timeSig && h >= s * 1.8 && h <= s * 5 && sharps >= 1 && w <= s * 1.3 * sharps) key += sharps;
    else if (!timeSig && h >= s * 1.8 && h <= s * 3.6 && w <= s * 1.2 && strokes.length === 1 && strokes[0] - c.x0 < s * 0.35 && lower > upper * 1.5) key--; // B
    // Taktart: Ziffern (übereinander, ganze Höhe) oder „C“, mittig im System
    else if (h >= s * 1.0 && h <= s * 4.6 && w >= s * 0.7 && w <= s * 2.4 && c.y0 >= lt - s * 0.6 && c.y1 <= lb + s * 0.6 && (!melody.some((m) => m.stem && m.x > c.x0 && m.x < c.x1) || (h >= s * 3.2 && Math.abs((c.y0 + c.y1) / 2 - (lt + lb) / 2) < s * 0.5))) { // keine Note mit Hals (Ziffern stehen je in einer Hälfte)
      timeSig = true; // Ziffern oder „C“
    } else break;
    headerEnd = c.x1;
  }
  key = clamp(key, -7, 7);

  // kleine runde Teile (Punkte hinter Noten)
  const dots = components(clean, x0, Math.max(yTop, Math.round(hiTop - s)), x1, Math.min(yBot, Math.round(loBottom + s)))
    .filter((c) => c.x1 - c.x0 + 1 <= s * 0.65 && c.y1 - c.y0 + 1 <= s * 0.65 && c.x1 - c.x0 + 1 >= Math.max(2, s * 0.15) && c.n >= 4)
    // rund (nicht flach wie ein Rest einer Notenlinie neben einem Kopf) und nicht genau auf einer Linie
    .filter((c) => c.x1 - c.x0 + 1 <= (c.y1 - c.y0 + 1) * 2 || c.y1 - c.y0 + 1 >= s * 0.3)
    .filter((c) => {
      const y = (c.y0 + c.y1) / 2;
      return ![0, 1, 2, 3, 4].some((k) => Math.abs(y - lineY((c.x0 + c.x1) / 2, k)) < clean.thick / 2 + 1);
    })
    .map((c) => ({ x: (c.x0 + c.x1) / 2, y: (c.y0 + c.y1) / 2 }));

  // --- Dauer je Note
  // Fähnchen und Balken sind deutlich dicker als (nicht ganz entfernte) Linienreste
  const minFlag = Math.max(2, Math.min(s * 0.42, Math.max(s * 0.28, clean.thick * 2)));
  const symbols = [];
  for (const n of melody) {
    if (n.x < headerEnd) continue;
    let flags = 0;
    if (n.stem && !n.hollow) {
      // Hals nach oben, wenn er über dem Kopf länger ist als darunter (er reicht oft bis an den Kopfrand)
      const up = n.y - n.stem.y0 > n.stem.y1 - n.y;
      const tip = up ? n.stem.y0 : n.stem.y1;
      // nur am Halsende suchen, nicht beim eigenen Kopf
      const reach = Math.max(s * 0.8, Math.min(s * 2.6, Math.abs(tip - n.y) - s * 1.1));
      const seg = [up ? tip : tip - reach, up ? tip + reach : tip];
      const count = (cx) => {
        let k = 0;
        let run = 0;
        for (let y = Math.round(seg[0]); y <= Math.round(seg[1]); y++) {
          const d = dens(cx, y, cx + 2, y + 1) > 0;
          if (d) run++;
          else {
            if (run >= minFlag) k++; // Fähnchen/Balken sind dick, Linienreste dünn
            run = 0;
          }
        }
        if (run >= minFlag) k++;
        return k;
      };
      // Fähnchen rechts am Hals, Balken auf einer Seite (rechts oder links)
      flags = Math.min(3, Math.max(count(n.stem.x + s * 0.55), count(n.stem.x - s * 0.7)));
    }
    let len = n.hollow ? (n.stem ? 4 : 8) : 2 / 2 ** flags; // in Achteln
    // Punkt rechts neben dem Kopf: kleines, rundes Einzelteil
    if (dots.some((d) => d.x > n.x + s * 0.5 && d.x < n.x + s * 1.7 && Math.abs(d.y - n.y) < s * 0.8)) len *= 1.5;
    // Vorzeichen links vor dem Kopf
    let acc = '';
    const box = [n.x - s * 2.1, n.y - s * 1.6, n.x - s * 0.7, n.y + s * 1.6];
    const comps = components(clean, Math.max(x0, Math.round(box[0])), Math.max(yTop, Math.round(box[1])), Math.round(box[2]), Math.min(yBot, Math.round(box[3])));
    const a = comps.find((c) => c.y1 - c.y0 >= s * 1.6 && c.x1 - c.x0 <= s * 1.3 && c.x1 - c.x0 >= s * 0.4);
    if (a) {
      const upper = dens(a.x0, a.y0, a.x1 + 1, (a.y0 + a.y1) / 2);
      const lower = dens(a.x0, (a.y0 + a.y1) / 2, a.x1 + 1, a.y1 + 1);
      const w = a.x1 - a.x0 + 1;
      acc = lower > upper * 1.5 ? '_' : w >= s * 0.85 ? '^' : '=';
    }
    symbols.push({ kind: 'note', x: n.x, step: stepAt(n.x, n.y), len, acc });
  }

  // --- Taktstriche: Strich ohne Kopf von der obersten bis zur untersten Linie
  for (const v of vs) {
    if (used.has(v) || v.x < headerEnd) continue;
    const t = lineY(v.x, 0);
    const b = lineY(v.x, 4);
    // von der obersten bis zur untersten Linie; im mehrstimmigen Satz auch darüber hinaus (zum Nachbarsystem)
    if (v.y0 > t + s * 0.5 || v.y1 < b - s * 0.5) continue;
    if ((v.y0 < t - s * 0.6 && v.y0 > yTop + 1) || (v.y1 > b + s * 0.6 && v.y1 < yBot - 1)) continue; // Hals einer Note außerhalb
    if (symbols.some((x) => x.kind === 'bar' && Math.abs(x.x - v.x) < s * 1.2)) {
      symbols.find((x) => x.kind === 'bar' && Math.abs(x.x - v.x) < s * 1.2).double = true;
      continue;
    }
    // Wiederholungspunkte in den Zwischenräumen 2 und 3
    const isDot = (cx, cy) => dots.some((d) => Math.abs(d.x - cx) < s * 0.6 && Math.abs(d.y - cy) < s * 0.4);
    const dot = (cx) => isDot(cx, t + s * 1.5) && isDot(cx, t + s * 2.5);
    const repeat = dot(v.x - s * 0.8) ? ':|' : dot(v.x + s * 0.8) ? '|:' : '';
    symbols.push({ kind: 'bar', x: v.x, repeat });
  }

  // --- Pausen: Teile im System, die keine Note, kein Vorzeichen und kein Strich sind
  const taken = (c) =>
    symbols.some((m) => m.kind !== 'bar' && Math.abs(m.x - (c.x0 + c.x1) / 2) < s * 1.3) ||
    melody.some((h) => h.x > c.x0 - s * 0.5 && h.x < c.x1 + s * 0.5) || // (ein Kopf ohne Hals kann die Pause selbst sein)
    [...used].some((v) => v.x >= c.x0 - s * 1.5 && v.x <= c.x1 + 1 && v.y0 < c.y1 && c.y0 < v.y1); // Fähnchen, Balken einer Note
  // Teile, die beim Herausrechnen der Linien zerschnitten wurden, wieder zusammensetzen
  const pieces = components(clean, Math.round(headerEnd + s), Math.round(hiTop - s * 0.5), x1, Math.round(loBottom + s * 0.5));
  const joined = [];
  for (const c of pieces.sort((a, b) => a.y0 - b.y0)) {
    const j = joined.find((o) => c.x0 <= o.x1 && o.x0 <= c.x1 && c.y0 - o.y1 <= clean.thick + 3);
    if (j) {
      j.x0 = Math.min(j.x0, c.x0);
      j.x1 = Math.max(j.x1, c.x1);
      j.y1 = Math.max(j.y1, c.y1);
      j.n += c.n;
    } else joined.push({ ...c });
  }
  for (const c of joined) {
    const w = c.x1 - c.x0 + 1;
    const h = c.y1 - c.y0 + 1;
    if (c.n < s * s * 0.15 || taken(c)) continue;
    const mid = (c.y0 + c.y1) / 2 - lineY(c.x0, 0);
    let len = 0;
    if (h >= s * 2.2 && h <= s * 3.4 && w <= s * 1.3) len = 2; // Viertelpause
    else if (h >= s * 1.2 && h < s * 2.2 && w <= s * 1.2 && w >= s * 0.5) len = 1; // Achtelpause
    else if (h <= s * 0.75 && w >= s * 0.8 && w <= s * 1.6 && c.n > w * h * 0.7 && !melody.some((m) => Math.abs(m.x - (c.x0 + c.x1) / 2) < s * 1.2)) {
      // ganze Pause hängt an der 2. Linie, halbe liegt auf der 3.
      const l2 = lineY(c.x0, 1);
      const l3 = lineY(c.x0, 2);
      if (Math.abs(c.y0 - l2) <= clean.thick + 2) len = 8;
      else if (Math.abs(c.y1 - l3) <= clean.thick + 2) len = 4;
    }
    if (len) symbols.push({ kind: 'rest', x: (c.x0 + c.x1) / 2, len });
  }

  symbols.sort((a, b) => a.x - b.x);
  return { symbols, key, clef: detectClef(clean, staff, x0, lineY), headerEnd };
}

/**
 * Schlüssel am Zeilenanfang: Violinschlüssel ragt weit über und unter das System, Bassschlüssel sitzt oben
 * (unteres Viertel fast leer), Altschlüssel füllt das System gleichmäßig.
 * @returns {'treble'|'alto'|'bass'}
 */
function detectClef(clean, staff, x0, lineY) {
  const s = staff.s;
  const t = lineY(x0, 0);
  const b = lineY(x0, 4);
  // Umriss aller Teile des Schlüssels (beim Herausrechnen der Linien zerfällt er); senkrechte Striche
  // (Klammer am Systemanfang) zählen nicht
  // nicht bis ins Nachbarsystem (dessen Schlüssel ragt oft bis hierher)
  const top = Math.max(0, staff.minY ?? 0, Math.round(t - s * 2.2));
  const bottom = Math.min(clean.height - 1, staff.maxY ?? clean.height - 1, Math.round(b + s * 2.2));
  const parts = components(clean, Math.max(0, Math.round(x0 - s * 0.5)), top, Math.round(x0 + s * 3.2), bottom)
    .filter((c) => c.n > s * 0.8 && c.x1 - c.x0 + 1 > s * 0.3 && c.x0 > x0 - s * 1.0 && c.x0 < x0 + s * 1.2) // nur was gleich am Anfang beginnt (nicht die Vorzeichen)
    .filter((c) => !(c.x1 - c.x0 + 1 < s * 0.5 && c.y1 - c.y0 > s * 4.5)); // Strich am Systemanfang
  if (!parts.length) return 'treble';
  const y0 = Math.min(...parts.map((c) => c.y0));
  const y1 = Math.max(...parts.map((c) => c.y1));
  if (y0 < t - s * 0.8 && y1 > b + s * 0.4) return 'treble'; // ragt über und unter das System
  if (y1 < b - s * 0.4) return 'bass'; // endet über der untersten Linie
  return 'alto';
}

// Abstand der untersten Linie zu E4 (Violinschlüssel) in Stufen: Alt F3, Bass G2
const CLEF_SHIFT = { treble: 0, alto: -6, bass: -12 };

/**
 * Verschiebung der Stufen je Schlüssel (für Tonnamen in der Prüfansicht): Stufe + clefShift = Stufe im
 * Violinschlüssel.
 * @param {string} clef  treble, alto oder bass
 * @returns {number}
 */
export function clefShift(clef) {
  return CLEF_SHIFT[clef] ?? 0;
}

// ---------- ABC ----------

/**
 * Liedtext unter einer Notenzeile den Noten zuordnen -> ABC-Liedtextzeile (`w:`). Jede Silbe gehört zur
 * nächsten Note darüber; Silben eines Wortes („a - ris - ing“) werden mit „-“ verbunden, Noten ohne Silbe
 * (übergebundene Noten, Melismen) bekommen „*“. Strophennummern („1.“) und „Refrain:“ fallen weg.
 * @param {OmrSymbol[]} symbols  Zeichen der Notenzeile
 * @param {{text: string, x0: number, x1: number}[]} words  erkannte Wörter einer Textzeile darunter
 * @param {number} s  Linienabstand (für die Nähe)
 * @returns {string}  Inhalt der w:-Zeile (ohne „w:“), leer, wenn nichts passt
 */
export function abcLyrics(symbols, words, s = 10) {
  const syl = [];
  for (const w of [...words].sort((a, b) => a.x0 - b.x0)) {
    let t = w.text.replace(/[_~\\|*]+/g, '').trim();
    // Strophennummer an der ersten Silbe („1.I“; „1.1“ = „1. I“, das I als 1 gelesen)
    const num = !syl.length && /^\d+\.(\S+)$/.exec(t);
    if (num) t = num[1] === '1' ? 'I' : num[1];
    if (!t || /^\d+\.$/.test(t) || (/^\p{L}+:$/u.test(t) && !syl.length)) continue; // „1.“, „Refrain:“
    if (/^[-–—]+$/.test(t)) {
      if (syl.length) syl.at(-1).join = true;
      continue;
    }
    const join = /[-–—]$/.test(t);
    t = t.replace(/^[-–—]+|[-–—]+$/g, '');
    if (t) syl.push({ text: t, x: (w.x0 + w.x1) / 2, join });
  }
  const notes = symbols.filter((x) => x.kind === 'note');
  if (!syl.length || !notes.length) return '';
  let j = 0;
  let out = '';
  for (const [i, n] of notes.entries()) {
    const next = notes[i + 1];
    const sy = syl[j];
    // Silbe gehört zu dieser Note, wenn sie näher an ihr liegt als an der nächsten
    if (sy && (!next || Math.abs(sy.x - n.x) <= Math.abs(sy.x - next.x)) && sy.x > n.x - s * 4) {
      out += sy.text + (sy.join ? '-' : ' ');
      j++;
    } else out += '* ';
  }
  // Rest-Silben ohne Note: an die letzte hängen wäre falsch – weglassen
  return out.replace(/(\* )+$/, '').trim();
}

/**
 * Mehrstimmig: Takte der Stimmen eines Systems untereinander bringen. Taktstriche laufen durch das ganze
 * System – darum gelten für alle Stimmen dieselben (aus allen Stimmen zusammengetragen). Ist ein Takt in
 * einer Stimme kürzer als in den anderen (Lesefehler), wird er mit einer unsichtbaren Pause aufgefüllt
 * (`pads`: Ziel-Länge je Takt), damit die folgenden Takte nicht verrutschen.
 * @param {object[]} staves  gewählte Notenzeilen in Lesereihenfolge (`voice`, `group`, `s`)
 * @returns {object[]}  Kopien mit neuen `symbols` und `pads`
 */
export function alignVoices(staves) {
  // Systeme: `group`, sonst beginnt mit jeder nicht tieferen Stimme ein neues
  const groups = [];
  let last = Infinity;
  for (const st of staves) {
    const v = st.voice ?? 0;
    const g = st.group ?? null;
    const cur = groups.at(-1);
    if (!cur || (g !== null ? cur.id !== g : v <= last)) groups.push({ id: g, list: [] });
    groups.at(-1).list.push(st);
    last = v;
  }
  const out = [];
  for (const { list } of groups) {
    const tol = Math.max(6, (list[0].s || 10) * 1.2);
    // Taktstriche aller Stimmen sammeln (nahe beieinander = derselbe)
    const bars = [];
    for (const st of list) {
      for (const b of st.symbols.filter((x) => x.kind === 'bar')) {
        const same = bars.find((o) => Math.abs(o.x - b.x) < tol);
        if (same) {
          same.n++;
          same.repeat ||= b.repeat;
          same.double ||= b.double;
        } else bars.push({ ...b, n: 1 });
      }
    }
    const need = list.length > 2 ? Math.ceil(list.length / 2) : 1;
    const shared = bars.filter((b) => b.n >= need).sort((a, b) => a.x - b.x).map(({ n, ...b }) => b);
    // jede Stimme mit den gemeinsamen Taktstrichen; Taktlängen messen
    const rows = list.map((st) => {
      const symbols = [...st.symbols.filter((x) => x.kind !== 'bar'), ...shared].sort((a, b) => a.x - b.x || (a.kind === 'bar') - (b.kind === 'bar'));
      const lens = [0];
      for (const x of symbols) {
        if (x.kind === 'bar') lens.push(0);
        else lens[lens.length - 1] += x.len;
      }
      return { st, symbols, lens };
    });
    const pads = rows[0].lens.map((_, i) => Math.max(...rows.map((r) => r.lens[i] || 0)));
    for (const r of rows) out.push({ ...r.st, symbols: r.symbols, pads });
  }
  return out;
}

const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const SHARPS = ['F', 'C', 'G', 'D', 'A', 'E', 'B'];
const MAJOR = { '-7': 'Cb', '-6': 'Gb', '-5': 'Db', '-4': 'Ab', '-3': 'Eb', '-2': 'Bb', '-1': 'F', 0: 'C', 1: 'G', 2: 'D', 3: 'A', 4: 'E', 5: 'B', 6: 'F#', 7: 'C#' };
const MINOR = { '-7': 'Abm', '-6': 'Ebm', '-5': 'Bbm', '-4': 'Fm', '-3': 'Cm', '-2': 'Gm', '-1': 'Dm', 0: 'Am', 1: 'Em', 2: 'Bm', 3: 'F#m', 4: 'C#m', 5: 'G#m', 6: 'D#m', 7: 'A#m' };

/**
 * Stufe im Violinschlüssel (0 = unterste Linie E4, 1 = F4 …) als ABC-Ton („E“, „c“, „d'“, „B,“).
 * @param {number} step
 * @returns {string}
 */
export function stepToAbc(step) {
  const abs = 4 * 7 + 2 + step; // E4
  const octave = Math.floor(abs / 7);
  const letter = LETTERS[((abs % 7) + 7) % 7];
  if (octave >= 5) return letter.toLowerCase() + "'".repeat(octave - 5);
  return letter + ','.repeat(Math.max(0, 4 - octave));
}

/** Dauer in Achteln (L:1/8) als ABC-Zusatz („“, „2“, „3“, „/2“, „3/2“). */
export function lenToAbc(len) {
  if (len === 1) return '';
  if (Number.isInteger(len)) return String(len);
  const half = len * 2;
  return Number.isInteger(half) ? (half === 1 ? '/2' : `${half}/2`) : `${Math.round(len * 4)}/4`;
}

/**
 * Taktart schätzen: häufigste Summe der vollständigen Takte (in Achteln).
 * @param {number[]} sums
 * @returns {string}
 */
export function guessMeter(sums) {
  const counts = {};
  for (const v of sums.slice(1, -1).length ? sums.slice(1, -1) : sums) counts[v] = (counts[v] || 0) + 1;
  // bei Gleichstand 4/4 (häufigste Taktart)
  const best = Number(Object.entries(counts).sort((a, b) => b[1] - a[1] || (b[0] === '8') - (a[0] === '8'))[0]?.[0] || 8);
  return { 2: '1/4', 4: '2/4', 6: '3/4', 8: '4/4', 12: '6/4', 3: '3/8', 9: '9/8' }[best] || '4/4';
}

/**
 * Gelesene Notenzeilen -> ABC-Noten, mit Akkorden über den Noten. Eine Stimme: eine Zeile je Notenzeile.
 * Mehrere Stimmen (mehrstimmiger Satz, `voice` je Notenzeile): übliches ABC mit `V:1`, `V:2` …, System für
 * System. `clef` (treble, alto, bass) bestimmt die Tonhöhen und den Schlüssel der Stimme.
 * @param {{symbols: OmrSymbol[], key: number, chords?: {text: string, x: number}[], voice?: number, clef?: string, lyrics?: {text: string, x0: number, x1: number}[][], s?: number}[]} staves
 *   lyrics: erkannte Textzeilen unter der Notenzeile (Strophen), werden w:-Zeilen (siehe abcLyrics)
 *   in Lesereihenfolge (je System die gewählten Stimmen von oben nach unten)
 * @param {{title?: string, minor?: boolean}} [opts]
 * @returns {string}  ABC ohne {start_of_abc}
 */
export function toAbc(staves, opts = {}) {
  // Tonart: die häufigste Zahl an Vorzeichen über alle Systeme (einzelne Fehllesungen fallen nicht ins Gewicht)
  const votes = {};
  for (const st of staves) votes[st.key] = (votes[st.key] || 0) + 1;
  // ohne Vorzeichen gelesen ist eher übersehen als falsch: die häufigste Zahl ungleich 0 gewinnt
  const nonzero = Object.entries(votes).filter(([k]) => k !== '0');
  const key = Number((nonzero.length ? nonzero : Object.entries(votes)).sort((a, b) => b[1] - a[1] || Math.abs(a[0]) - Math.abs(b[0]))[0]?.[0] ?? 0);
  const keySharps = new Set(key > 0 ? SHARPS.slice(0, key) : []);
  const keyFlats = new Set(key < 0 ? [...SHARPS].reverse().slice(0, -key) : []);
  const voices = [...new Set(staves.map((st) => st.voice ?? 0))].sort((a, b) => a - b);
  const sums = [];
  let bar = 0;
  const lineOf = ({ symbols, chords = [], clef = 'treble', voice = 0, pads }) => {
    const count = voice === voices[0]; // Taktart aus der ersten Stimme schätzen
    const shift = CLEF_SHIFT[clef] ?? 0;
    let line = '';
    let measure = 0;
    // zu kurzer Takt (mehrstimmig): mit unsichtbarer Pause auf die Länge der anderen Stimmen bringen
    const fill = () => {
      const missing = (pads?.[measure] ?? 0) - bar;
      if (missing > 0) line += `x${lenToAbc(missing)} `;
      if (missing > 0) bar += missing;
    };
    const pending = [...chords].sort((a, b) => a.x - b.x);
    for (const sym of symbols) {
      if (sym.kind === 'bar') {
        fill();
        measure++;
        if (bar && count) sums.push(bar);
        bar = 0;
        line += sym.repeat === ':|' ? ' :| ' : sym.repeat === '|:' ? ' |: ' : sym.double ? ' |] ' : ' | ';
        continue;
      }
      bar += sym.len;
      // Akkord, der über (oder kurz vor) diesem Zeichen steht
      let chord = '';
      while (pending.length && pending[0].x < sym.x + 6) chord = pending.shift().text;
      if (chord) line += `"${chord}"`;
      if (sym.kind === 'rest') {
        line += 'z' + lenToAbc(sym.len) + ' ';
        continue;
      }
      const pitch = stepToAbc(sym.step + shift);
      const letter = pitch[0].toUpperCase();
      // Vorzeichen der Tonart nicht doppelt schreiben
      const acc = sym.acc === '^' && keySharps.has(letter) ? '' : sym.acc === '_' && keyFlats.has(letter) ? '' : sym.acc;
      line += acc + pitch + lenToAbc(sym.len) + (sym.len < 2 ? '' : ' ');
    }
    fill();
    if (bar && count) sums.push(bar);
    bar = 0;
    return line.replace(/\s+/g, ' ').replace(/^\s*\|\s*/, '').trim();
  };
  const lines = (voices.length > 1 ? alignVoices(staves) : staves).map((st) => ({ st, text: lineOf(st) }));
  // Liedtext unter der Notenzeile (je Strophe eine w:-Zeile)
  const wLines = (st) => (st.lyrics || []).map((words) => abcLyrics(st.symbols, words, st.s)).filter(Boolean).map((t) => `w: ${t}`);
  const head = ['X:1'];
  if (opts.title) head.push(`T:${opts.title}`);
  head.push(`M:${guessMeter(sums)}`, 'L:1/8');
  const keyName = (opts.minor ? MINOR : MAJOR)[key];
  const clefOf = (v) => staves.find((st) => (st.voice ?? 0) === v)?.clef || 'treble';
  if (voices.length < 2) {
    const clef = clefOf(voices[0] ?? 0);
    head.push(`K:${keyName}${clef === 'treble' ? '' : ` clef=${clef}`}`);
    return [...head, ...lines.filter((l) => l.text).flatMap((l) => [l.text, ...wLines(l.st)])].join('\n');
  }
  // mehrstimmig: Stimmen im Kopf, dann je System jede Stimme mit [V:n]
  head.push(`K:${keyName}`);
  const num = (v) => voices.indexOf(v) + 1;
  const defs = voices.map((v) => `V:${num(v)} clef=${clefOf(v)}`);
  const body = lines.filter((l) => l.text).flatMap((l) => [`[V:${num(l.st.voice ?? 0)}] ${l.text}`, ...wLines(l.st)]);
  return [...head, `%%score ${voices.length > 1 ? `[${voices.map(num).join(' ')}]` : '1'}`, ...defs, ...body].join('\n');
}

/**
 * Je Bildzeile der Anteil dunkler Punkte, die zu langen waagerechten Strichen gehören (für findStaves):
 * Notenlinien zählen, Text kaum.
 * @param {Mask} mask
 * @returns {number[]}
 */
export function lineDarkness(mask) {
  const { width: W, height: H, data } = mask;
  const min = Math.max(8, Math.round(W / 180));
  const out = [];
  for (let y = 0; y < H; y++) {
    let n = 0;
    let run = 0;
    for (let x = 0; x <= W; x++) {
      if (x < W && data[y * W + x]) run++;
      else {
        if (run >= min) n += run;
        run = 0;
      }
    }
    out.push(n / W);
  }
  return out;
}
