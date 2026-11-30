// The translated copies of the Jetcalm turbulence forecast page (jetcalm/turbulence-forecast/).
// They load the English page's app.js, forecast.js and flights.js; only the words differ
// (each page's #forecast-strings block, the level texts from the app's lib/l10n/app_<lang>.arb).
// Used by the accuracy filler (_tools/jetcalm-accuracy/fill.mjs), the FAQ markup writer (faq.mjs)
// and the tests (jetcalm/turbulence-forecast/test/i18n.test.mjs). Keyword Planner volumes that
// picked the first four: Jetcalm/marketing/keyword-volumes-2026-11-29-localized.md.
export const SITE = 'https://juicypasta.github.io';
export const ENGLISH = { lang: 'en', hreflang: 'en', path: '/jetcalm/turbulence-forecast/' };
export const PAGES = [
  { lang: 'es', hreflang: 'es', locale: 'es-ES', path: '/jetcalm/es/turbulencias-vuelo/' },
  { lang: 'pt', hreflang: 'pt', locale: 'pt-BR', path: '/jetcalm/pt/turbulencia-voo/' },
  { lang: 'de', hreflang: 'de', locale: 'de-DE', path: '/jetcalm/de/turbulenzen-vorhersage/' },
  { lang: 'fr', hreflang: 'fr', locale: 'fr-FR', path: '/jetcalm/fr/turbulences-avion/' },
  // 2026-11-30: Italian, ≈ 2,890 searches/month (Jetcalm/marketing/keyword-volumes-2026-11-30-it-el-nl-pl.md).
  // The app has no Italian ARB: its level names and texts are translated here from the English ones.
  { lang: 'it', hreflang: 'it', locale: 'it-IT', path: '/jetcalm/it/turbolenze-aereo/' },
];
// Words the app never uses in any language (Jetcalm/tool/check_arb.py BANNED): no claim of safety,
// accuracy or a guarantee. "preciso"/"precisa" also mean "need" in pt/es: still kept off these pages.
export const BANNED = {
  en: ['safe', 'accurate', 'guarantee'],
  es: ['seguro', 'segura', 'preciso', 'precisa', 'garantiz', 'exacto', 'exacta'],
  pt: ['seguro', 'segura', 'preciso', 'precisa', 'garanti', 'exato', 'exata'],
  de: ['sicher', 'genau', 'garantier', 'präzise', 'exakt'],
  fr: ['sûr', 'précis', 'garanti', 'exact'],
  // sicuro/sicura (and sicurezza: the seatbelt is just "la cintura"), preciso/precisa, accurato, garantito, esatto.
  it: ['sicur', 'precis', 'accurat', 'garanti', 'garanz', 'esatt'],
};
