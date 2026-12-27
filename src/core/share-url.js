// Adresse der App für Links, die andere öffnen sollen (Live-Modus, Abo, Einladung). Läuft die App nur auf
// diesem Rechner oder im Heimnetz (localhost, 192.168.…), käme dort sonst niemand von außen hin – dann
// führt der Link zur öffentlichen App. Reine Funktionen.

/** Die öffentliche App. */
export const PUBLIC_APP_URL = 'https://janschke0815.github.io/Liederbuch/';

/**
 * Ist der Rechnername nur lokal erreichbar (dieser Rechner oder Heimnetz)?
 * @param {string} host  location.hostname
 */
export function isLocalHost(host) {
  const h = host.toLowerCase().replace(/^\[|\]$/g, '');
  if (!h) return true; // file://
  if (h.includes(':')) return h === '::1' || /^(f[cd]|fe[89ab])/.test(h); // IPv6
  if (/^\d+\.\d+\.\d+\.\d+$/.test(h)) {
    return /^(0|10|127)\.|^192\.168\.|^169\.254\.|^172\.(1[6-9]|2\d|3[01])\./.test(h);
  }
  return !h.includes('.') || /\.(localhost|local|lan|home|internal|test|box)$/.test(h);
}

/**
 * Adresse der App zum Weitergeben, ohne index.html, Suchteil und Anker.
 * @param {string} [href]  Adresse, unter der die App gerade läuft
 * @returns {string}
 */
export function shareUrl(href = location.href) {
  const u = new URL(href);
  if (isLocalHost(u.hostname)) return PUBLIC_APP_URL;
  return u.origin + u.pathname.replace(/index\.html$/, '');
}
