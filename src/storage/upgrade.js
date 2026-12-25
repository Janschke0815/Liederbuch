// Gespeicherte Lieder beim Start auf neuere Schreibweisen umstellen. Läuft bei jedem Start, kostet aber
// kaum etwas: Ein Lied wird nur geschrieben, wenn sich sein Text wirklich ändert (dann gleicht der Sync
// es auch auf die anderen Geräte ab). Wichtig: Das zählt nicht als Bearbeitung – eine spätere Änderung von
// einem anderen Gerät gewinnt weiterhin (rewriteText in repository.js). Lieder, die später von einem Gerät mit älterer App kommen, werden
// beim nächsten Start umgestellt.

import { upgradeHarpSyntax } from '../core/harp-transpose.js';

// Schneller Vorab-Test: ohne alte Harp-Tabs ([-4], [4], [(7 8)]) und ohne {harp:} gibt es nichts zu tun
const MAYBE_OLD = /\[\s*[+-]?\(?\d|\{\s*harp\s*:/i;

/**
 * Liedtext auf die aktuelle Schreibweise bringen (bisher: Harp-Tabs als [*-4], {meta: harp C}).
 * @param {string} chordpro
 * @returns {string}  derselbe Text, wenn nichts umzustellen ist
 */
export function upgradeSongText(chordpro) {
  const text = String(chordpro ?? '');
  return MAYBE_OLD.test(text) ? upgradeHarpSyntax(text) : text;
}

/**
 * Alle Lieder eines Liederbuchs umstellen, deren Text sich dabei ändert (gelöschte bleiben, wie sie sind).
 * @param {{list: () => Promise<{id: string, chordpro: string}[]>, rewriteText: (id: string, rewrite: (chordpro: string) => string) => Promise<boolean>}} repo
 * @returns {Promise<number>}  Anzahl umgestellter Lieder
 */
export async function upgradeSongs(repo) {
  let count = 0;
  for (const song of await repo.list()) {
    if (upgradeSongText(song.chordpro) === song.chordpro) continue;
    if (await repo.rewriteText(song.id, upgradeSongText)) count++;
  }
  return count;
}
