import { describe, it, expect } from './runner.js';
import { isLocalHost, PUBLIC_APP_URL, shareUrl } from '../src/core/share-url.js';

describe('Links zum Weitergeben', () => {
  it('lokale Adressen führen zur öffentlichen App', () => {
    for (const href of ['http://localhost:5173/', 'http://127.0.0.1:4173/index.html', 'http://[::1]:5173/', 'http://192.168.178.20:5173/',
      'http://10.0.0.5/', 'http://172.20.1.1/', 'http://nas/Liederbuch/', 'http://nas.local/', 'http://[fd00::1]/', 'file:///C:/Liederbuch/index.html']) {
      expect(shareUrl(href)).toBe(PUBLIC_APP_URL);
    }
  });

  it('eigene öffentliche Adressen bleiben, ohne index.html, Suchteil und Anker', () => {
    expect(shareUrl('https://lieder.example.org/app/index.html?x=1#live=A')).toBe('https://lieder.example.org/app/');
    expect(shareUrl(`${PUBLIC_APP_URL}#drive=1`)).toBe(PUBLIC_APP_URL);
    for (const h of ['172.32.0.1', '11.0.0.1', '192.169.0.1', 'local.example.org', '2001:db8::1', 'fdj.de']) expect(isLocalHost(h)).toBe(false);
  });
});
