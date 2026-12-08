// The apps whose free web pages switch from "coming soon" to an App Store button on the day
// Apple puts them on sale, and the words of that button in each page language.
// Used by switch.mjs (README.md in this folder). Jetcalm went through the same switch by hand
// on 2026-11-25 (commit a010e76); the markup, the ct=web-<page> campaign token and the
// wording below copy its pages.

// id: App Store id. dir: the app's folder in this repo. android: 'coming' while Google Play
// isn't in production (the note says Android is coming), 'none' for an iOS-only app.
// ct: campaign token per page (path inside dir, '' for the support page index.html), so App
// Store Connect can tell the pages apart. A page not listed gets web-[lang-]<folder>.
export const APPS = {
  solei: {
    // The switch runs by itself: .github/workflows/app-live.yml, hourly (live.mjs). solei.ottoapp.dev mirrors solei/
    // (repo solei-site, hourly), so it follows.
    name: 'Solei', id: '6838112156', dir: 'solei', android: 'coming',
    ct: {
      // index.html is the app's landing page since the 2026-12-03 redesign (web-home, web-home-footer).
      '': 'home',
      'uv-tanning-calculator/': 'calculator',
      'uv-index-today/': 'uv-today',
      'pt/indice-uv-para-bronzear/': 'pt-calculator',
      'pt/indice-uv-hoje/': 'pt-uv-today',
      'es/indice-uv-hoy/': 'es-uv-today',
    },
  },
  rotinia: {
    name: 'Rotinia', id: '6838128762', dir: 'rotinia', android: 'none',
    ct: {
      // index.html is the app's landing page since the 2026-12-03 redesign (web-home, web-home-footer).
      '': 'home',
      // The four drug pages are built from this page's app-cta section by
      // _tools/rotinia-drug-pages/build.mjs, which swaps glp1 for the drug's name.
      'glp-1-injection-sites/': 'glp1',
      'mounjaro-injection-sites/': 'mounjaro',
      'ozempic-injection-sites/': 'ozempic',
      'wegovy-injection-sites/': 'wegovy',
      'zepbound-injection-sites/': 'zepbound',
      'pt/onde-aplicar-mounjaro/': 'pt-mounjaro',
      'pt/onde-aplicar-ozempic/': 'pt-ozempic',
      'es/donde-aplicar-mounjaro/': 'es-mounjaro',
      'es/donde-aplicar-ozempic/': 'es-ozempic',
      'de/wo-spritzt-man-mounjaro-wegovy-ozempic/': 'de',
      'fr/comment-injecter-mounjaro-wegovy-ozempic/': 'fr',
      'nl/ozempic-injecteren-waar-en-hoe/': 'nl',
      'it/dove-iniettare-mounjaro-ozempic-wegovy/': 'it',
      'tr/mounjaro-nasil-yapilir/': 'tr',
    },
  },
  latecup: {
    // latecup/index.html is the app landing page; latecup/map/index.html is the interactive web map.
    // latecup.app mirrors it (repo latecup-site, hourly), so the switch reaches it on its own. The switch itself runs
    // by itself too: .github/workflows/latecup-live.yml, hourly (_tools/latecup-pages/live.mjs).
    name: 'Latecup', id: '6839014629', dir: 'latecup', android: 'coming',
    ct: { '': 'home', 'map/': 'map' },
  },
  prefetch: {
    // Held until 1.0.1 is the live iOS version (Projects BACKLOG #104: no store link while 1.0.0 can
    // lose a saved thread). 1.0.0 is on sale since 2026-12-02, so --write would go through: run it
    // only on the day apps.Prefetch.ios.live >= 1.0.1, and add it to app-live.yml's matrix only then. iOS only for now
    // (Android is in Play testing).
    name: 'Prefetch', id: '6838157855', dir: 'prefetch', android: 'none',
    ct: { '': 'home' },
  },
};

// a: the apostrophe the page already uses (’ or '), for l’App Store / dall’App Store / App Store'dan.
export const WORDS = {
  en: { button: (app) => `Download ${app} on the App Store`, devices: 'iPhone and iPad.', android: 'Android is coming to Google Play.' },
  es: { button: (app) => `Descargar ${app} en el App Store`, devices: 'iPhone y iPad.', android: 'Android llegará pronto a Google Play.' },
  pt: { button: (app) => `Baixar o ${app} na App Store`, devices: 'iPhone e iPad.', android: 'O Android chega em breve ao Google Play.' },
  de: { button: (app) => `${app} im App Store laden`, devices: 'iPhone und iPad.', android: 'Android kommt bald zu Google Play.' },
  fr: { button: (app, a) => `Télécharger ${app} sur l${a}App Store`, devices: 'iPhone et iPad.', android: 'Android arrive bientôt sur Google Play.' },
  it: { button: (app, a) => `Scarica ${app} dall${a}App Store`, devices: 'iPhone e iPad.', android: 'Android arriverà presto su Google Play.' },
  // No Jetcalm page in Dutch: Apple's own Dutch badge says "Download in de App Store".
  nl: { button: (app) => `Download ${app} in de App Store`, devices: 'iPhone en iPad.', android: 'Android komt binnenkort naar Google Play.' },
  // Apple's Turkish badge says "App Store'dan İndirin"; the app's name takes the accusative (Rotinia'yı, Solei'yi, Latecup'u).
  tr: { button: (app, a) => `${app}${a}${accusative(app)} App Store${a}dan indirin`, devices: 'iPhone ve iPad.', android: "Android yakında Google Play'de." },
};

// Turkish accusative suffix after a name, by vowel harmony: -(y)ı, -(y)i, -(y)u, -(y)ü.
export function accusative(name) {
  const vowels = name.toLowerCase().match(/[aeıioöuü]/g) || ['e'];
  const v = { a: 'ı', ı: 'ı', e: 'i', i: 'i', o: 'u', u: 'u', ö: 'ü', ü: 'ü' }[vowels.at(-1)];
  return (/[aeıioöuü]$/i.test(name) ? 'y' : '') + v;
}

// "Coming soon" wording the pages use today, in every language. Anything still matching one of
// these after the switch is a page the tool doesn't know how to change: it stops instead.
export const COMING_SOON = [
  /coming soon to the App Store/i,
  /Em breve na App Store/i,
  /pronto en (la|el) App Store/i,
  /Bald im App Store/i,
  /Bientôt sur l.App Store/i,
  /Binnenkort in de App Store/i,
  /Presto sull.App Store/i,
  /Yakında [^<]*App Store/i,
  /apps? for [^<.]* (is|are) on (its|their) way/i,
  /until (they are|it is) in the stores?/i,
];
