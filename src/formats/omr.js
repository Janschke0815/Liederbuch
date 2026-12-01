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
  const offsets = [];
  for (let x0 = staff.left; x0 < right; x0 += chunk) {
    const x1 = Math.min(right, x0 + chunk);
    let best = 0;
    let bestN = -1;
    const r = Math.round(staff.s * 0.4);
    for (let d = -r; d <= r; d++) {
      let n = 0;
      for (let k = 0; k < 5; k++) {
        const y = Math.round(staff.top + k * staff.s + d);
        if (y < 0 || y >= mask.height) continue;
        for (let x = x0; x < x1; x++) n += mask.data[y * mask.width + x];
      }
      if (n > bestN) [best, bestN] = [d, n];
    }
    offsets.push(best);
  }
  return (x, k) => staff.top + k * staff.s + offsets[clamp(Math.floor((x - staff.left) / chunk), 0, offsets.length - 1)];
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
      if (y1 - y0 + 1 > thick + 1) continue; // dicker: hier liegt etwas auf der Linie (Notenkopf)
      if (at(x, y0 - 1) || at(x, y1 + 1)) continue;
      for (let y = y0; y <= y1; y++) out.data[y * mask.width + x] = 0;
    }
  }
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
 * @param {{top: number, bottom: number, s: number, left: number}} staff
 * @param {number} [right]  rechter Rand (sonst Bildbreite)
 * @returns {{symbols: OmrSymbol[], key: number}}  key: Vorzeichen (+ Kreuze, − Bes)
 */
export function readStaff(mask, staff, right = mask.width - 1) {
  const s = staff.s;
  const lineY = lineModel(mask, staff, right);
  const clean = removeLines(mask, staff, right, lineY);
  const yTop = Math.max(0, Math.round(staff.top - s * 3.5));
  const yBot = Math.min(mask.height - 1, Math.round(staff.bottom + s * 3));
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
  for (let y = Math.round(staff.top - s * 3); y <= Math.round(staff.bottom + s * 2.5); y++) {
    for (let x = x0 + Math.round(s * 2.5); x <= x1 - hw; x++) {
      const filled = cd(x, y - hh / 2, x + hw, y + hh / 2) / (hw * hh);
      // links und rechts daneben ebenso dicht: Balken, kein Kopf
      const beam = cd(x - hw, y - hh / 4, x, y + hh / 4) / (hw * hh / 2) > 0.7 && cd(x + hw, y - hh / 4, x + 2 * hw, y + hh / 4) / (hw * hh / 2) > 0.7;
      if (filled >= 0.78 && !beam) {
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
    if (!stem && (h.y < staff.top - s * 1.2 || h.y > staff.bottom + s * 1.2)) continue;
    if (stem) used.add(stem);
    notes.push({ ...h, stem });
  }
  // mehrere Köpfe an einem Hals (Akkord): nur der oberste (Melodie)
  const melody = notes.filter((n) => !n.stem || !notes.some((m) => m !== n && m.stem === n.stem && m.y < n.y));

  // --- Anfang: Schlüssel (gut 2½ Linienabstände breit), dann Tonart und Taktart bis zur ersten Note
  const clefEnd = x0 + s * 2.8;
  // erste Note mit Hals (hohle Köpfe ohne Hals können Ziffern der Taktart sein)
  const firstX = Math.min(...melody.filter((n) => n.stem && n.x > clefEnd + s * 0.5).map((n) => n.x - s * 1.2), x1);
  const parts = components(clean, Math.round(clefEnd), Math.round(staff.top - s * 1.5), Math.round(firstX), Math.round(staff.bottom + s * 1.5))
    .filter((c) => c.n > s * 0.6)
    .sort((a, b) => a.x0 - b.x0);
  let key = 0;
  let headerEnd = clefEnd;
  for (const c of parts) {
    const w = c.x1 - c.x0 + 1;
    const h = c.y1 - c.y0 + 1;
    if (h > s * 4.2) break; // Taktstrich (Wiederholung am Zeilenanfang)
    headerEnd = Math.max(headerEnd, c.x1);
    // Kreuz: zwei senkrechte Striche; B: einer, unten bauchig. Das „C“ der Taktart hat nur einen, ohne Bauch.
    let strokes = 0;
    let prev = -9;
    for (let x = c.x0; x <= c.x1; x++) {
      let run = 0;
      let best = 0;
      for (let y = c.y0; y <= c.y1; y++) {
        run = clean.data[y * clean.width + x] ? run + 1 : 0;
        best = Math.max(best, run);
      }
      if (best >= s * 1.5) {
        if (x - prev > 1) strokes++;
        prev = x;
      }
    }
    if (h >= s * 1.8 && h <= s * 3.6 && w <= s * 1.1 && strokes) {
      const upper = dens(c.x0, c.y0, c.x1 + 1, (c.y0 + c.y1) / 2);
      const lower = dens(c.x0, (c.y0 + c.y1) / 2, c.x1 + 1, c.y1 + 1);
      if (strokes >= 2) key++;
      else if (lower > upper * 1.5) key--;
    }
  }
  key = clamp(key, -7, 7);

  // kleine runde Teile (Punkte hinter Noten)
  const dots = components(clean, x0, Math.round(staff.top - s), x1, Math.round(staff.bottom + s))
    .filter((c) => c.x1 - c.x0 + 1 <= s * 0.65 && c.y1 - c.y0 + 1 <= s * 0.65 && c.x1 - c.x0 + 1 >= Math.max(2, s * 0.15) && c.n >= 4)
    .map((c) => ({ x: (c.x0 + c.x1) / 2, y: (c.y0 + c.y1) / 2 }));

  // --- Dauer je Note
  const symbols = [];
  for (const n of melody) {
    if (n.x < headerEnd) continue;
    let flags = 0;
    if (n.stem && !n.hollow) {
      const up = n.stem.y1 > n.y + s * 0.3 ? false : true;
      const tip = up ? n.stem.y0 : n.stem.y1;
      const seg = [up ? tip : tip - s * 2.6, up ? tip + s * 2.6 : tip];
      const count = (cx) => {
        let k = 0;
        let run = 0;
        for (let y = Math.round(seg[0]); y <= Math.round(seg[1]); y++) {
          const d = dens(cx, y, cx + 2, y + 1) > 0;
          if (d) run++;
          else {
            if (run >= Math.max(2, s * 0.2)) k++;
            run = 0;
          }
        }
        if (run >= Math.max(2, s * 0.2)) k++;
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
    if (Math.abs(v.y0 - t) > s * 0.5 || Math.abs(v.y1 - b) > s * 0.5) continue;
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
    noteHeads.some((h) => h.x > c.x0 - s && h.x < c.x1 + s) ||
    vs.some((v) => v.x >= c.x0 - s * 1.5 && v.x <= c.x1 + 1 && v.y0 < c.y1 && c.y0 < v.y1); // Fähnchen, Balken
  for (const c of components(clean, Math.round(headerEnd + s), Math.round(staff.top - s * 0.5), x1, Math.round(staff.bottom + s * 0.5))) {
    const w = c.x1 - c.x0 + 1;
    const h = c.y1 - c.y0 + 1;
    if (c.n < s * s * 0.15 || taken(c)) continue;
    const mid = (c.y0 + c.y1) / 2 - lineY(c.x0, 0);
    let len = 0;
    if (h >= s * 2.2 && h <= s * 3.4 && w <= s * 1.3) len = 2; // Viertelpause
    else if (h >= s * 1.2 && h < s * 2.2 && w <= s * 1.2 && w >= s * 0.5) len = 1; // Achtelpause
    else if (h <= s * 0.75 && w >= s * 0.8 && w <= s * 1.6 && c.n > w * h * 0.7) len = mid < s * 1.5 ? 8 : 4; // ganze / halbe
    if (len) symbols.push({ kind: 'rest', x: (c.x0 + c.x1) / 2, len });
  }

  symbols.sort((a, b) => a.x - b.x);
  return { symbols, key };
}

// ---------- ABC ----------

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
 * Gelesene Systeme -> ABC-Noten (eine Zeile je System), mit Akkorden über den Noten.
 * @param {{symbols: OmrSymbol[], key: number, chords?: {text: string, x: number}[]}[]} staves
 * @param {{title?: string, minor?: boolean}} [opts]
 * @returns {string}  ABC ohne {start_of_abc}
 */
export function toAbc(staves, opts = {}) {
  // Tonart: die häufigste Zahl an Vorzeichen über alle Systeme (einzelne Fehllesungen fallen nicht ins Gewicht)
  const votes = {};
  for (const st of staves) votes[st.key] = (votes[st.key] || 0) + 1;
  const key = Number(Object.entries(votes).sort((a, b) => b[1] - a[1] || Math.abs(a[0]) - Math.abs(b[0]))[0]?.[0] ?? 0);
  const keySharps = new Set(key > 0 ? SHARPS.slice(0, key) : []);
  const keyFlats = new Set(key < 0 ? [...SHARPS].reverse().slice(0, -key) : []);
  const sums = [];
  let bar = 0;
  const lines = staves.map(({ symbols, chords = [] }) => {
    let line = '';
    const pending = [...chords].sort((a, b) => a.x - b.x);
    for (const sym of symbols) {
      if (sym.kind === 'bar') {
        if (bar) sums.push(bar);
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
      const pitch = stepToAbc(sym.step);
      const letter = pitch[0].toUpperCase();
      // Vorzeichen der Tonart nicht doppelt schreiben
      const acc = sym.acc === '^' && keySharps.has(letter) ? '' : sym.acc === '_' && keyFlats.has(letter) ? '' : sym.acc;
      line += acc + pitch + lenToAbc(sym.len) + (sym.len < 2 ? '' : ' ');
    }
    return line.replace(/\s+/g, ' ').replace(/^\s*\|\s*/, '').trim();
  });
  if (bar) sums.push(bar);
  const head = ['X:1'];
  if (opts.title) head.push(`T:${opts.title}`);
  head.push(`M:${guessMeter(sums)}`, 'L:1/8', `K:${(opts.minor ? MINOR : MAJOR)[key]}`);
  return [...head, ...lines.filter(Boolean)].join('\n');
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
