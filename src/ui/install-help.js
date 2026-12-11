// Installieren-Hilfe: Welche Schritte passen zu diesem Gerät und Browser?
//
// Chrome/Edge auf Android und dem PC bieten die Installation selbst an (beforeinstallprompt) – dann
// startet der Knopf sie direkt. Safari auf iPhone/iPad tut das nie; dort (und wenn der Browser
// gerade nicht anbietet) zeigt die App die passenden Schritte. Reine Logik, ohne Bildschirm – testbar.

import { t } from '../i18n/index.js';

/**
 * Gerät und Browser grob einordnen.
 * @param {{userAgent?: string, maxTouchPoints?: number, standalone?: boolean, displayStandalone?: boolean}} env
 * @returns {{installed: boolean, os: 'ios'|'android'|'desktop', browser: string, inApp: boolean}}
 *   browser: 'safari' | 'chrome' | 'edge' | 'firefox' | 'samsung' | 'other'
 *   inApp: Seite läuft im eingebauten Browser einer anderen App (WhatsApp, Mail, Instagram …)
 */
export function detectPlatform({ userAgent = '', maxTouchPoints = 0, standalone = false, displayStandalone = false } = {}) {
  const ua = String(userAgent);
  // iPadOS meldet sich wie ein Mac – erkennbar am Touchscreen
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && maxTouchPoints > 1);
  const android = /Android/.test(ua);
  const os = ios ? 'ios' : android ? 'android' : 'desktop';
  let browser = 'other';
  if (/EdgiOS|EdgA|Edg\//.test(ua)) browser = 'edge';
  else if (/FxiOS|Firefox\//.test(ua)) browser = 'firefox';
  else if (/SamsungBrowser/.test(ua)) browser = 'samsung';
  else if (/CriOS|Chrome\//.test(ua)) browser = 'chrome';
  else if (/Safari\//.test(ua)) browser = 'safari';
  // Eingebaute Browser anderer Apps: auf iOS fehlt meist das „Safari/“-Kennzeichen, oder die App
  // nennt sich selbst (Facebook, Instagram, Google-App, Line, WhatsApp …)
  const inApp = /FBAN|FBAV|Instagram|Line\/|GSA\/|WhatsApp|MicroMessenger|; wv\)/.test(ua)
    || (ios && browser === 'other');
  return { installed: Boolean(standalone || displayStandalone), os, browser, inApp };
}

/**
 * Anleitung für ein Gerät.
 * @param {ReturnType<typeof detectPlatform>} p
 * @returns {{title: string, intro: string, steps: string[], note?: string, copyLink?: boolean}}
 *   copyLink: Knopf „Adresse kopieren“ anbieten (zum Einfügen in Safari/Chrome)
 */
export function installSteps(p) {
  if (p.installed) {
    return {
      title: t('install-help.schonInstalliert'),
      intro: t('install-help.duBenutztDieApp'),
      steps: [],
    };
  }
  if (p.inApp) {
    const target = p.os === 'ios' ? t('install-help.safari') : t('install-help.chrome');
    return {
      title: t('install-help.bitteInTargetOeffnen', { target }),
      intro: t('install-help.dieSeiteLaeuftGerade'),
      steps: [
        t('install-help.imMenueDieserApp', { target }),
        t('install-help.oderDieAdresseKopieren', { target }),
        t('install-help.dortDieseHilfeNoch'),
      ],
      copyLink: true,
    };
  }
  if (p.os === 'ios') {
    const safari = p.browser === 'safari';
    return {
      title: t('install-help.aufDemIphoneIpad'),
      intro: t('install-help.aufDemIphoneUnd'),
      steps: [
        safari
          ? t('install-help.untenInDerAdressleiste')
          : t('install-help.obenRechtsInDer'),
        t('install-help.imTeilenFensterNach'),
        t('install-help.alsWebAppOeffnen'),
      ],
      note: t('install-help.zumHomeBildschirmFehlt')
        + (safari ? '' : t('install-help.klapptEsInDiesem')),
      copyLink: !safari,
    };
  }
  if (p.os === 'android') {
    if (p.browser === 'samsung') {
      return {
        title: t('install-help.aufDemAndroidGeraet'),
        intro: t('install-help.imSamsungInternet'),
        steps: [t('install-help.untenAufDasMenue'), t('install-help.seiteHinzufuegenZuStartbildschir')],
      };
    }
    if (p.browser === 'firefox') {
      return {
        title: t('install-help.aufDemAndroidGeraet'),
        intro: t('install-help.inFirefox'),
        steps: [t('install-help.aufDasMenueTippen'), t('install-help.installierenBzwZumStartbildschir')],
      };
    }
    return {
      title: t('install-help.aufDemAndroidGeraet'),
      intro: t('install-help.inChromeInEdge'),
      steps: [
        t('install-help.obenRechtsAufDas'),
        t('install-help.appInstallierenBzwZum'),
      ],
      note: t('install-help.stehtDortAppOeffnen'),
    };
  }
  if (p.browser === 'chrome' || p.browser === 'edge') {
    return {
      title: t('install-help.aufDemPcInstallieren'),
      intro: `In ${p.browser === 'edge' ? t('install-help.edge') : t('install-help.chrome')}:`,
      steps: [
        t('install-help.rechtsInDerAdressleiste'),
      ],
      note: t('install-help.fehltDasSymbolIst'),
    };
  }
  if (p.browser === 'safari') {
    return {
      title: t('install-help.aufDemMacInstallieren'),
      intro: t('install-help.inSafariAbMacos'),
      steps: [t('install-help.imMenueAblageZum')],
    };
  }
  return {
    title: t('menu.install'),
    intro: t('install-help.dieserBrowserKannWeb'),
    steps: [t('install-help.dieSeiteInChrome')],
    copyLink: true,
  };
}
