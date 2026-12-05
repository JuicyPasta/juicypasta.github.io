// The translated copies of the Jetcalm turbulence forecast page (jetcalm/turbulence-forecast/).
// They load the English page's app.js, forecast.js and flights.js; only the words differ
// (each page's #forecast-strings block, the level texts from the app's lib/l10n/app_<lang>.arb).
// Used by the accuracy filler (_tools/jetcalm-accuracy/fill.mjs), the FAQ markup writer (faq.mjs)
// and the tests (jetcalm/turbulence-forecast/test/i18n.test.mjs). Keyword Planner volumes that
// picked the first four: Jetcalm/marketing/keyword-volumes-2026-11-29-localized.md.
// Where the pages are read. They are written here, under /jetcalm/, and JuicyPasta/jetcalm-site copies them to the
// root of jetcalm.app, which is their canonical address (canonical, hreflang, og:url, the sitemaps). At the old
// address the pages send visitors on to jetcalm.app, query and # kept (redirect.mjs): versions of the app in people's
// hands link there.
export const SITE = 'https://jetcalm.app';
export const OLD_SITE = 'https://juicypasta.github.io';
/** A page's canonical address: '/jetcalm/de/x/' -> 'https://jetcalm.app/de/x/'. */
export const address = (page) => SITE + page.path.replace(/^\/jetcalm/, '');
/** The same page on the old host, where its path is its place in this repository. */
export const oldAddress = (page) => OLD_SITE + page.path;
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
