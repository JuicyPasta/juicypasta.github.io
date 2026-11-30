// The planner's UI strings (../i18n.js) and the translated pages that use them.
// Run: node --test rotinia/glp-1-injection-sites/test/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { EN, fill, mergeStrings, missingKeys, requiredKeys } from '../i18n.js';
import { SITE_IDS } from '../rotation.js';
import { faqLd } from '../../../_tools/rotinia-faq/build.mjs';
import { withoutOwnStoreLinks } from '../../../_tools/app-live/switch.mjs';

const rotinia = fileURLToPath(new URL('../../', import.meta.url));
// Translated pages: [lang, file, brand in the title, active ingredient, English page of the hreflang set].
const PAGES = [
  ['pt-BR', 'pt/onde-aplicar-mounjaro/index.html', 'Mounjaro', 'tirzepatida', 'glp-1-injection-sites/'],
  ['es', 'es/donde-aplicar-mounjaro/index.html', 'Mounjaro', 'tirzepatida', 'glp-1-injection-sites/'],
  ['pt-BR', 'pt/onde-aplicar-ozempic/index.html', 'Ozempic', 'semaglutida', 'ozempic-injection-sites/'],
  ['es', 'es/donde-aplicar-ozempic/index.html', 'Ozempic', 'semaglutida', 'ozempic-injection-sites/'],
];
// German, French, Dutch, Italian and Turkish: one page for all three pens, in the same hreflang set as the generic English page.
// [lang, file, active ingredients as the page writes them, the other page of the pair].
const MULTI = [
  ['de', 'de/wo-spritzt-man-mounjaro-wegovy-ozempic/index.html', ['Tirzepatid', 'Semaglutid'], 'fr/comment-injecter-mounjaro-wegovy-ozempic/'],
  ['fr', 'fr/comment-injecter-mounjaro-wegovy-ozempic/index.html', ['tirzépatide', 'sémaglutide'], 'de/wo-spritzt-man-mounjaro-wegovy-ozempic/'],
  ['nl', 'nl/ozempic-injecteren-waar-en-hoe/index.html', ['tirzepatide', 'semaglutide'], 'it/dove-iniettare-mounjaro-ozempic-wegovy/'],
  ['it', 'it/dove-iniettare-mounjaro-ozempic-wegovy/index.html', ['tirzepatide', 'semaglutide'], 'nl/ozempic-injecteren-waar-en-hoe/'],
  ['tr', 'tr/mounjaro-nasil-yapilir/index.html', ['tirzepatid', 'semaglutid'], 'it/dove-iniettare-mounjaro-ozempic-wegovy/'],
];
// What each of those pages must say: the app is coming soon, or the App Store button once it's on sale (_tools/app-live), no affiliation, no single best site.
const MUST_SAY = {
  de: [/Bald im App Store für iPhone\.|Rotinia im App Store laden/, /nicht mit Eli Lilly noch mit Novo Nordisk verbunden|weder mit Eli Lilly noch mit Novo Nordisk verbunden/, /Keine Packungsbeilage nennt eine einzelne beste Stelle/],
  fr: [/Bientôt sur l'App Store pour iPhone\.|Télécharger Rotinia sur l'App Store/, /n'est affiliée ni à Eli Lilly ni à Novo Nordisk/, /Aucune notice ne désigne un seul meilleur site/],
  nl: [/Binnenkort in de App Store voor iPhone\.|Download Rotinia in de App Store/, /Rotinia is niet verbonden aan Eli Lilly of Novo Nordisk/, /Geen enkele bijsluiter noemt één beste plek/],
  it: [/Presto sull'App Store per iPhone\.|Scarica Rotinia dall'App Store/, /Rotinia non è affiliata né a Eli Lilly né a Novo Nordisk/, /Nessun foglio illustrativo indica un unico punto migliore/],
  tr: [/Yakında iPhone için App Store'da\.|Rotinia'yı App Store'dan indirin/, /Rotinia'nın Eli Lilly ya da Novo Nordisk ile bir bağlantısı yoktur/, /Hiçbir kullanma talimatı tek bir en iyi yer söylemiyor/],
};
// English pages per medicine: same planner, strings in their own block.
const DRUG_PAGES = ['zepbound', 'mounjaro', 'wegovy', 'ozempic'].map((d) => `${d}-injection-sites/index.html`);

function pageStrings(rel) {
  const html = readFileSync(rotinia + rel, 'utf8');
  const m = html.match(/<script type="application\/json" id="planner-strings">([\s\S]*?)<\/script>/);
  assert.ok(m, `${rel}: no planner-strings block`);
  return { html, strings: JSON.parse(m[1]) };
}

test('English has a name for every site and nothing missing', () => {
  assert.deepEqual(Object.keys(EN.sites), SITE_IDS);
  assert.deepEqual(missingKeys(EN), []);
});

test('fill replaces known placeholders and leaves the rest', () => {
  assert.equal(fill('{n} of {total}', { n: 6, total: 8 }), '6 of 8');
  assert.equal(fill('a {x} b', {}), 'a {x} b');
  assert.equal(fill('{n}{n}', { n: 0 }), '00');
});

test('mergeStrings overrides by key and falls back to English', () => {
  assert.deepEqual(mergeStrings(null), EN);
  const m = mergeStrings({ next: 'Próximo', sites: { thigh_l: 'Coxa esquerda', elbow: 'x' }, bogus: 'y', agoN: 3 });
  assert.equal(m.next, 'Próximo');
  assert.equal(m.sites.thigh_l, 'Coxa esquerda');
  assert.equal(m.sites.thigh_r, EN.sites.thigh_r);
  assert.equal(m.sites.elbow, undefined);
  assert.equal(m.bogus, undefined);
  assert.equal(m.agoN, EN.agoN);
  // EN itself is never changed.
  assert.equal(EN.sites.thigh_l, 'Left thigh');
});

for (const [lang, rel] of [...PAGES, ...MULTI]) {
  test(`${rel}: every string translated, placeholders kept`, () => {
    const { html, strings } = pageStrings(rel);
    assert.match(html, new RegExp(`<html lang="${lang}">`));
    assert.deepEqual(missingKeys(strings), []);
    for (const key of requiredKeys()) {
      const en = key.startsWith('sites.') ? EN.sites[key.slice(6)] : EN[key];
      const tr = key.startsWith('sites.') ? strings.sites[key.slice(6)] : strings[key];
      const ph = (s) => (s.match(/\{\w+\}/g) || []).sort().join();
      assert.equal(ph(tr), ph(en), `${lang} ${key}: placeholders differ`);
    }
    assert.ok(strings.badge.length <= 5, `${lang} badge too long for the body map`);
    // The page's buttons and checkboxes use the same site names as the planner.
    for (const id of SITE_IDS) {
      assert.ok(html.includes(`data-site="${id}">${strings.sites[id]}<small>`), `${lang} button ${id}`);
      assert.ok(html.includes(`value="${id}"> ${strings.sites[id]}</label>`), `${lang} checkbox ${id}`);
    }
    // Loads the one shared planner, not a copy.
    assert.match(html, /<script type="module" src="\.\.\/\.\.\/glp-1-injection-sites\/app\.js"><\/script>/);
  });
}

for (const [lang, rel, brand, generic, english] of PAGES) {
  test(`${rel}: names ${generic}, FAQ markup says what the page shows, no doses, hreflang both ways`, () => {
    const { html } = pageStrings(rel);
    const title = html.match(/<title>(.*?)<\/title>/)[1];
    assert.ok(title.length <= 60, `${rel} title is ${title.length} characters`);
    assert.ok(title.includes(`${brand} (${generic})`), `${rel} title`);
    assert.ok(html.match(/<h1>(.*?)<\/h1>/)[1].includes(`${brand} (${generic})`), `${rel} h1`);
    // The page, its English page and the other language all list each other.
    const self = `https://juicypasta.github.io/rotinia/${rel.replace('index.html', '')}`;
    assert.ok(html.includes(`<link rel="canonical" href="${self}">`), `${rel} canonical`);
    assert.ok(html.includes(`<link rel="alternate" hreflang="${lang}" href="${self}">`), `${rel} lists itself`);
    assert.ok(html.includes(`<link rel="alternate" hreflang="en" href="https://juicypasta.github.io/rotinia/${english}">`), `${rel} lists its English page`);
    assert.ok(readFileSync(rotinia + english + 'index.html', 'utf8').includes(`<link rel="alternate" hreflang="${lang}" href="${self}">`), `${english} lists ${rel}`);
    assert.ok(readFileSync(rotinia + '../sitemap.xml', 'utf8').includes(`<loc>${self}</loc>`), `${rel} in sitemap`);
    const blocks = [...html.matchAll(/<script type="application\/ld\+json">\n([\s\S]*?)\n<\/script>/g)].map((m) => JSON.parse(m[1]));
    const faq = blocks.find((b) => b['@type'] === 'FAQPage');
    assert.ok(faq, `${rel}: no FAQPage block`);
    // Rebuilt from the visible section: node _tools/rotinia-faq/build.mjs
    assert.deepEqual(faq, faqLd(html));
    assert.ok(faq.mainEntity.length >= 4);
    const named = generic === 'semaglutida' ? /semaglutida|Ozempic/i : /tirzepatida/i;
    assert.ok(faq.mainEntity.every((q) => named.test(q.name)), `${rel}: every question names ${generic}`);
    const visible = html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, ' ');
    assert.doesNotMatch(visible, /\d\s?mg\b/i, `${rel}: no doses`);
    assert.doesNotMatch(html, /\u2014/, `${rel}: no em dashes`);
    assert.doesNotMatch(html, /googletagmanager|google-analytics|gtag\(/);
  });
}

const SITE = 'https://juicypasta.github.io/rotinia/';
for (const [lang, rel, generics, other] of MULTI) {
  test(`${rel}: all three pens, FAQ markup says what the page shows, no doses, hreflang both ways, coming soon`, () => {
    const { html } = pageStrings(rel);
    const title = html.match(/<title>(.*?)<\/title>/)[1];
    const h1 = html.match(/<h1>(.*?)<\/h1>/)[1];
    assert.ok(title.length <= 75, `${rel} title is ${title.length} characters`);
    for (const brand of ['Mounjaro', 'Wegovy', 'Ozempic']) {
      assert.ok(title.includes(brand), `${rel} title names ${brand}`);
      assert.ok(h1.includes(brand), `${rel} h1 names ${brand}`);
    }
    const visible = html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, ' ');
    for (const g of generics) assert.ok(visible.includes(g), `${rel} names ${g}`);
    // One hreflang set: the generic English page, pt/es Mounjaro, de, fr, nl, it, tr; each lists the others.
    const self = SITE + rel.replace('index.html', '');
    assert.ok(html.includes(`<link rel="canonical" href="${self}">`), `${rel} canonical`);
    const set = [['en', 'glp-1-injection-sites/'], ['pt-BR', 'pt/onde-aplicar-mounjaro/'], ['es', 'es/donde-aplicar-mounjaro/'],
      ['de', 'de/wo-spritzt-man-mounjaro-wegovy-ozempic/'], ['fr', 'fr/comment-injecter-mounjaro-wegovy-ozempic/'],
      ['nl', 'nl/ozempic-injecteren-waar-en-hoe/'], ['it', 'it/dove-iniettare-mounjaro-ozempic-wegovy/'],
      ['tr', 'tr/mounjaro-nasil-yapilir/']];
    for (const [l, path] of set) {
      assert.ok(html.includes(`<link rel="alternate" hreflang="${l}" href="${SITE}${path}">`), `${rel} lists ${l}`);
      assert.ok(readFileSync(rotinia + path + 'index.html', 'utf8').includes(`<link rel="alternate" hreflang="${lang}" href="${self}">`), `${path} lists ${rel}`);
    }
    assert.ok(html.includes(`<link rel="alternate" hreflang="x-default" href="${SITE}glp-1-injection-sites/">`));
    assert.ok(html.includes(`href="../../${other}"`), `${rel} links ${other}`);
    for (const f of ['../sitemap.xml', '../sitemap.txt']) {
      assert.ok(readFileSync(rotinia + f, 'utf8').includes(self), `${rel} in ${f}`);
    }
    assert.ok(readFileSync(rotinia + 'index.html', 'utf8').includes(`href="${rel.replace('index.html', '')}"`), `/rotinia/ links ${rel}`);
    const blocks = [...html.matchAll(/<script type="application\/ld\+json">\n([\s\S]*?)\n<\/script>/g)].map((m) => JSON.parse(m[1]));
    const faq = blocks.find((b) => b['@type'] === 'FAQPage');
    assert.ok(faq, `${rel}: no FAQPage block`);
    assert.deepEqual(faq, faqLd(html));
    assert.equal(faq.mainEntity.length, 6);
    assert.ok(faq.mainEntity.every((q) => /Mounjaro|Wegovy|Ozempic/.test(q.name)), `${rel}: every question names a pen`);
    assert.doesNotMatch(visible, /\d\s?mg\b/i, `${rel}: no doses`);
    assert.doesNotMatch(html, /\u2014/, `${rel}: no em dashes`);
    assert.doesNotMatch(withoutOwnStoreLinks(html, 'rotinia'), /googletagmanager|google-analytics|gtag\(|apps\.apple\.com|play\.google\.com/);
    for (const re of MUST_SAY[lang]) assert.match(visible, re);
    // No dosing words beyond the leaflet's own (a dose is never stated, titrated or made up).
    assert.doesNotMatch(visible, /titr|ophogen|aumentare la dose|verhoog|dosis verhogen|missed|vergeten|dimenticat|doz(u|unuzu)? (artır|yükselt|çıkar)|unutursanız|unuttuysanız|atlanan doz|kaçırılan doz|kaçırdıysanız|kaçırırsanız|başlangıç dozu/i, `${rel}: no titration or missed-dose advice`);
  });
}

test('sitemap.txt lists the same URLs as sitemap.xml', () => {
  const xml = [...readFileSync(rotinia + '../sitemap.xml', 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  const txt = readFileSync(rotinia + '../sitemap.txt', 'utf8').split('\n').filter(Boolean);
  assert.deepEqual(txt, xml);
});

for (const rel of DRUG_PAGES) {
  test(`${rel}: every planner string, shared planner, canonical`, () => {
    const { html, strings } = pageStrings(rel);
    assert.match(html, /<html lang="en">/);
    assert.deepEqual(missingKeys(strings), []);
    for (const key of requiredKeys()) {
      const en = key.startsWith('sites.') ? EN.sites[key.slice(6)] : EN[key];
      const got = key.startsWith('sites.') ? strings.sites[key.slice(6)] : strings[key];
      assert.equal(got, en, `${rel} ${key}`);
    }
    for (const id of SITE_IDS) {
      assert.ok(html.includes(`data-site="${id}">${strings.sites[id]}<small>`), `${rel} button ${id}`);
      assert.ok(html.includes(`value="${id}"> ${strings.sites[id]}</label>`), `${rel} checkbox ${id}`);
    }
    assert.match(html, /<script type="module" src="\.\.\/glp-1-injection-sites\/app\.js"><\/script>/);
    assert.equal((html.match(/<script type="module"/g) || []).length, 1);
    const dir = rel.replace('index.html', '');
    assert.ok(html.includes(`<link rel="canonical" href="https://juicypasta.github.io/rotinia/${dir}">`), `${rel} canonical`);
    // Only the Ozempic page has translations (pt/onde-aplicar-ozempic, es/donde-aplicar-ozempic).
    const alternates = (html.match(/<link rel="alternate" hreflang="[^"]*" href=/g) || []).length;
    assert.equal(alternates, rel.startsWith('ozempic') ? 4 : 0, `${rel}: alternates`);
    assert.doesNotMatch(html, /\b\d+(\.\d+)?\s?mg\b/i, `${rel}: no doses`);
    assert.match(html, /not affiliated with or endorsed by Eli Lilly or Novo Nordisk/);
    assert.match(html, /talk to your doctor or pharmacist/i);
    assert.match(html, /Coming soon to the App Store for iPhone\.|Download Rotinia on the App Store/);
    assert.doesNotMatch(html, /googletagmanager|google-analytics|gtag\(/);
    const sitemap = readFileSync(rotinia + '../sitemap.xml', 'utf8');
    assert.ok(sitemap.includes(`<loc>https://juicypasta.github.io/rotinia/${dir}</loc>`), `${rel} in sitemap`);
    for (const other of DRUG_PAGES) {
      if (other !== rel) assert.ok(html.includes(`href="../${other.replace('index.html', '')}"`), `${rel} links ${other}`);
    }
  });
}
