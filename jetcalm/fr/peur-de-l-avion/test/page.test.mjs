// The French turbulence anxiety page (/jetcalm/fr/peur-de-l-avion/), the same checks as the English,
// Italian, Portuguese and German ones (jetcalm/turbulence-anxiety/test/, jetcalm/de/flugangst/test/):
// no word that claims safety, accuracy or a guarantee in French or English, no cure or marketing
// words, nothing that says Jetcalm treats anything, FAQPage markup equal to the visible FAQ, the
// questions the French search, every health point linked to a source (English sources marked "en
// anglais"), the App Store button, short quotes, no trackers, hreflang both ways, both sitemaps and
// the links into it.
// Run: node --test jetcalm/fr/peur-de-l-avion/test/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { faqLd, faqOf } from '../../../../_tools/solei-pages/faq.mjs';
import { BANNED } from '../../../../_tools/jetcalm-pages/pages.mjs';
import { withoutRedirect } from '../../../../_tools/jetcalm-pages/redirect.mjs';

const root = new URL('../../../../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');
// The page as jetcalm.app serves it: the old host's redirect block is checked by _tools/jetcalm-pages/domain.test.mjs.
const html = withoutRedirect(read('jetcalm/fr/peur-de-l-avion/index.html'));
const english = read('jetcalm/turbulence-anxiety/index.html');
const URL_ = 'https://jetcalm.app/fr/peur-de-l-avion/';
const EN_URL = 'https://jetcalm.app/turbulence-anxiety/';
// Every language the anxiety page exists in: hreflang code, URL, file. A new language is added here.
const VERSIONS = [
  ['en', EN_URL, 'jetcalm/turbulence-anxiety/index.html'],
  ['it', 'https://jetcalm.app/it/paura-di-volare/', 'jetcalm/it/paura-di-volare/index.html'],
  ['pt-BR', 'https://jetcalm.app/pt/medo-de-voar/', 'jetcalm/pt/medo-de-voar/index.html'],
  ['de', 'https://jetcalm.app/de/flugangst/', 'jetcalm/de/flugangst/index.html'],
  ['fr', URL_, 'jetcalm/fr/peur-de-l-avion/index.html'],
  ['es', 'https://jetcalm.app/es/miedo-a-volar/', 'jetcalm/es/miedo-a-volar/index.html'],
];
const visible = (h) => h.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, ' ');
const ldBlocks = () => [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => m[1]);
const title = html.match(/<title>(.*?)<\/title>/)[1];
const description = html.match(/<meta name="description" content="([^"]*)"/)[1];
const og = [...html.matchAll(/<meta property="og:(?:title|description)" content="([^"]*)"/g)].map((m) => m[1]).join(' ');
// Everything a reader or a search engine is shown.
const everything = `${visible(html)} ${title} ${description} ${og} ${ldBlocks().join(' ')}`;
const sourcesList = html.slice(html.indexOf('<ul class="sources">'), html.indexOf('</ul>', html.indexOf('<ul class="sources">')));
const part = (from, to) => html.slice(html.indexOf(from), html.indexOf(to));

test('no sûr, précis, garanti, exact (or the English safe, accurate, guarantee) anywhere', () => {
  // Substrings: so no "bien sûr", "précisément" or "exactement" either, and the belt is "la ceinture".
  const text = everything.toLowerCase();
  for (const w of [...BANNED.fr, ...BANNED.en]) assert.ok(!text.includes(w), `"${w}" appears on the page`);
  assert.ok(!/s[ée]curit|sécuris/.test(text), 'a safety word');
});

test('no cure (guérir, guérison, soigner), no promise and no marketing words anywhere', () => {
  const words = [/guéri/, /soign/, /vainc/, /vaincu/, /surmont/, /débarrass/, /en finir/, /plus jamais/, /pour toujours/, /définitiv/, /une fois pour toutes/,
    /miracle/, /infaillible/, /incroyable/, /extraordinaire/, /révolution/, /immédiat/, /instantan/, /en un clin/, /sans stress/, /sans peur/, /sans crainte/,
    /sans angoisse/, /serein/, /cliniquement/, /scientifiquement/, /prouvé/, /\b(le|la|les) meilleure?s?\b/, /#1/, /rien à craindre/, /aucune raison/,
    /promet/, /promesse/, /efficace à/];
  const text = everything.toLowerCase();
  for (const w of words) assert.ok(!w.test(text), `${w} matches on the page`);
  assert.ok(!/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(html), 'emoji');
  assert.ok(!html.includes('—') && !html.includes('–'), 'em or en dash');
  assert.ok(!html.includes('!'.concat('<')) && !/\w ?!(\s|<)/.test(visible(html)), 'exclamation mark');
});

test('Jetcalm is only ever a forecast: no sentence about it says it treats, calms or reduces anything', () => {
  // Sentence by sentence inside each block of text (and the title, the descriptions and the FAQ markup's answers).
  const blocks = [...html.matchAll(/<(p|li|h1|h2|h3|td|th)\b[^>]*>([\s\S]*?)<\/\1>/g)].map((m) => visible(m[2]));
  blocks.push(title, description, og, ...JSON.parse(ldBlocks()[0]).mainEntity.map((q) => `${q.name} ${q.acceptedAnswer.text}`));
  const sentences = blocks.flatMap((b) => b.replace(/\s+/g, ' ').trim().split(/(?<=[.?!])\s+/)).filter((s) => /jetcalm|\bapp\b/i.test(s));
  assert.ok(sentences.length >= 6, `${sentences.length} sentences about the app`);
  const claim = /trait|thérap|calm|apais|soulag|rédui|diminu|aid|peur|anxi|angoiss|phobi|paniqu|nerv|médic|médec|santé|psycholog|stress|inqui|souci|tranquil|détend|relax|mieux|guér|soign|rassur/i;
  for (const s of sentences) {
    if (/^Jetcalm n’est liée à aucune compagnie aérienne, /.test(s)) continue; // the note card
    assert.ok(!claim.test(s.replace(/Jetcalm/g, '')), `claim about the app: ${s}`);
  }
  const text = visible(html);
  assert.ok(text.includes('C’est pour cela que j’ai créé Jetcalm : c’est une prévision pour savoir à quoi vous attendre.'));
  assert.ok(text.includes('Jetcalm est une prévision pour savoir à quoi vous attendre.'));
  assert.ok(text.includes('Une prévision peut se tromper, et une prévision n’est pas un traitement contre l’anxiété ni contre la peur de l’avion.'));
  assert.ok(text.includes('Information générale, pas un avis médical.'));
});

test('the app is in French: the page says so wherever it describes the app, and never that it is in English', () => {
  const forecast = part('<h3 id="forecast">', '<h2 id="phobia">');
  const cta = part('<section class="app-cta card">', '<h2 id="sources">');
  for (const p of [forecast, cta]) {
    assert.ok(p.includes('L’app est en français.'));
    assert.ok(!/anglais|English/.test(visible(p)));
  }
  assert.ok(!/app (est|existe)[^.]*anglais|seulement en anglais|pas encore en français|pour l’instant/i.test(visible(html)));
});

test('"vous" throughout, like the French forecast page', () => {
  const text = visible(html);
  assert.ok(/\bvous\b/.test(text) && /\bvotre\b/.test(text));
  assert.ok(!/(?<!\p{L})(tu|toi|ton|ta|tes|t’)(?!\p{L})/iu.test(text), 'a "tu" form');
  assert.ok(/\b(vous|votre)\b/.test(visible(read('jetcalm/fr/turbulences-avion/index.html'))));
});

test('every JSON-LD block parses, and the FAQPage says exactly what the visible FAQ says', () => {
  const blocks = ldBlocks();
  assert.equal(blocks.length, 1);
  const faq = JSON.parse(blocks[0]);
  assert.equal(faq['@type'], 'FAQPage');
  assert.deepEqual(faq, faqLd(html), 'run node _tools/jetcalm-pages/faq.mjs after editing the FAQ');
  const qs = faqOf(html);
  assert.ok(qs.length >= 5 && qs.length <= 6, `${qs.length} questions`);
  for (const { q, a } of qs) {
    assert.ok(q.endsWith('?'), q);
    assert.ok(a.length > 80, `short answer: ${q}`);
    assert.ok(!/jetcalm|\bapp\b/i.test(a), `the app is not an answer to a health question: ${q}`);
  }
});

test('the FAQ asks what the French search (Keyword Planner 2026-11-30: peur de l\'avion 720, peur en avion 390, aérophobie 170)', () => {
  const qs = faqOf(html).map(({ q }) => q.toLowerCase()).join(' | ');
  for (const phrase of ['gérer la peur de l’avion', 'peur en avion', 'peur des turbulences', 'peur de l’avion est-elle une phobie', 'traitement contre la peur de l’avion', 'stages contre la peur de l’avion']) {
    assert.ok(qs.includes(phrase), phrase);
  }
  const text = visible(html).toLowerCase();
  for (const phrase of ['peur de l’avion', 'peur en avion', 'turbulences', 'aérophobie', 'aviophobie', 'peur de voler']) assert.ok(text.includes(phrase), phrase);
});

test('French page: lang, title in 60 characters leading with the search, description, canonical, one h1', () => {
  assert.ok(html.startsWith('<!doctype html>\n<html lang="fr">'));
  assert.ok(html.includes('<meta property="og:locale" content="fr_FR">'));
  assert.ok(title.length <= 60, `${title.length} characters`);
  assert.equal(title, 'Peur de l’avion et turbulences : ce qui aide vraiment');
  assert.ok(html.includes(`<h1>${title}</h1>`));
  assert.ok(description.length <= 160, `${description.length} characters`);
  assert.ok(description.startsWith('Ce qui aide quand on a peur de l’avion ou des turbulences : rester attaché'));
  assert.ok(html.includes(`<link rel="canonical" href="${URL_}">`));
  assert.ok(html.includes(`<meta property="og:url" content="${URL_}">`));
  assert.equal(html.match(/<h1>/g).length, 1);
});

test('hreflang for every version and x-default (English) on every anxiety page, and language links both ways', () => {
  for (const [, , file] of VERSIONS) {
    const page = read(file);
    for (const [code, url] of VERSIONS) assert.ok(page.includes(`<link rel="alternate" hreflang="${code}" href="${url}">`), `${file}: ${code}`);
    assert.ok(page.includes(`<link rel="alternate" hreflang="x-default" href="${EN_URL}">`), file);
    assert.equal(page.match(/<link rel="alternate" hreflang=/g).length, VERSIONS.length + 1, file);
    if (file !== 'jetcalm/fr/peur-de-l-avion/index.html') {
      assert.ok(/href="(\.\.\/)+fr\/peur-de-l-avion\/" hreflang="fr" lang="fr">Français<\/a>/.test(page), `${file}: a Français link`);
    }
  }
  const alternates = [...html.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)">/g)].map((m) => m[1]);
  assert.deepEqual(alternates, [...VERSIONS.map(([code]) => code), 'x-default']);
  const langs = html.match(/<p class="langs">(.*?)<\/p>/)[1];
  assert.ok(langs.startsWith('Aussi en : <a href="../../turbulence-anxiety/" hreflang="en" lang="en">English</a> · <a href="../../it/paura-di-volare/" hreflang="it" lang="it">Italiano</a> · <a href="../../pt/medo-de-voar/" hreflang="pt-BR" lang="pt-BR">Português</a> · <a href="../../de/flugangst/" hreflang="de" lang="de">Deutsch</a>'));
  assert.equal(langs.match(/<a /g).length, VERSIONS.length - 1);
  assert.ok(english.includes(`<link rel="canonical" href="${EN_URL}">`));
});

test('the same sections as the English page, in the same order', () => {
  const order = ['<h2 id="why">', '<h2 id="on-the-day">', '<h3 id="seatbelt">', '<h3 id="seat">', '<h3 id="breathing">', '<h3 id="forecast">',
    '<h2 id="phobia">', '<h3 id="treatment">', '<h3 id="courses">', '<section id="faq" class="faq">', '<section class="app-cta card">', '<h2 id="sources">'];
  for (const page of [html, english]) {
    let at = -1;
    for (const mark of order) {
      const i = page.indexOf(mark);
      assert.ok(i > at, `${mark} missing or out of order`);
      at = i;
    }
  }
  const why = part('<h2 id="why">', '<h2 id="on-the-day">');
  assert.equal(why.match(/<p>/g).length, 1, 'one paragraph on what turbulence is');
  assert.ok(why.includes('<a href="../../is-turbulence-dangerous/" hreflang="en" lang="en">Is turbulence dangerous?</a> (en anglais)'));
  // The details live on the questions page: none of its accident numbers are repeated here.
  for (const n of ['111', '123', '2,5 g', 'NTSB']) assert.ok(!visible(html).includes(n), n);
});

test('App Store button with ct=web-fr-anxiety, the French forecast page for the forecast, and the rest', () => {
  assert.ok(html.includes('<a class="store-btn" href="https://apps.apple.com/app/id6838153728?pt=126820905&amp;ct=web-fr-anxiety&amp;mt=8" rel="noopener">Télécharger Jetcalm sur l’App Store</a>'));
  assert.equal(html.match(/apps\.apple\.com/g).length, 1);
  for (const href of ['../turbulences-avion/', '../../turbulence-anxiety/', '../../it/paura-di-volare/', '../../pt/medo-de-voar/', '../../de/flugangst/', '../../is-turbulence-dangerous/',
    '../../turbulence-map/', '../../turbulence-tracker/', '../../', '../../privacy.html', '../../style.css', '../../turbulence-forecast/page.css', '../../icon.png']) {
    assert.ok(html.includes(`href="${href}"`), href);
  }
  // The forecast is the French one everywhere: the English forecast page is not linked.
  assert.ok(!html.includes('href="../../turbulence-forecast/"'));
  assert.ok(part('<h3 id="forecast">', '<h2 id="phobia">').includes('href="../turbulences-avion/"'));
  assert.ok(part('<div class="card">', '<h2 id="why">').includes('href="../turbulences-avion/"'));
});

test('every relative link resolves to a file in the repo', () => {
  for (const [, href] of html.matchAll(/(?:href|src)="(\.\.[^"#]*)"/g)) {
    const path = new URL(href, new URL('jetcalm/fr/peur-de-l-avion/', root));
    assert.doesNotThrow(() => readFileSync(href.endsWith('/') ? new URL('index.html', path) : path), href);
  }
});

test('every health point names its source: each paragraph outside the FAQ and the app card links or names one', () => {
  const hosts = ['www.msdmanuals.com', 'www.inserm.fr', 'www.nhs.uk', 'www.faa.gov', 'askthepilot.com', 'pubmed.ncbi.nlm.nih.gov'];
  for (const host of hosts) assert.ok(html.includes(`href="https://${host}/`), host);
  const body = part('<h2 id="why">', '<section id="faq" class="faq">');
  const paragraphs = [...body.matchAll(/<(p|li)>([\s\S]*?)<\/\1>/g)].map((m) => m[2]);
  assert.ok(paragraphs.length >= 12, `${paragraphs.length} paragraphs`);
  const named = /Manuel MSD|Inserm|NHS|FAA|Smith|méta-analyse|étude/;
  for (const p of paragraphs) assert.ok(named.test(p), `no source named: ${p.slice(0, 80)}`);
  // The sources list has every external link the text uses, and nothing the text does not use.
  const external = (h) => new Set([...h.matchAll(/href="(https:\/\/(?!apps\.apple\.com)[^"]+)"/g)].map((m) => m[1]));
  assert.deepEqual([...external(html.replace(sourcesList, ''))].filter((u) => !u.startsWith('https://jetcalm.app/')).sort(), [...external(sourcesList)].sort());
  assert.equal(external(sourcesList).size, 8);
});

test('French-language sources first, and every English one is marked "en anglais" in the list', () => {
  const items = [...sourcesList.matchAll(/<li>([\s\S]*?)<\/li>/g)].map((m) => m[1]);
  assert.equal(items.length, 8);
  const englishHosts = /www\.nhs\.uk|www\.faa\.gov|askthepilot\.com|pubmed\.ncbi\.nlm\.nih\.gov/;
  const isEnglish = items.map((li) => englishHosts.test(li));
  assert.deepEqual(isEnglish, [false, false, true, true, true, true, true, true]);
  items.forEach((li, i) => {
    assert.equal(li.includes('en anglais'), isEnglish[i], li.slice(0, 60));
    assert.equal(li.includes('hreflang="en" lang="en"'), isEnglish[i], li.slice(0, 60));
  });
  // Each French source says when it was reviewed or published.
  for (const date of ['révision complète d’avril 2026', 'publié le 2 mars 2021']) assert.ok(sourcesList.includes(date), date);
  // And in the text: the paragraphs that lean on an English page say so.
  for (const [from, to] of [['<h2 id="why">', '<h2 id="on-the-day">'], ['<h3 id="seatbelt">', '<h3 id="seat">'], ['<h3 id="seat">', '<h3 id="breathing">'],
    ['<h3 id="breathing">', '<h3 id="caffeine">'], ['<h3 id="caffeine">', '<h3 id="forecast">'], ['<h3 id="treatment">', '<h3 id="courses">'], ['<h3 id="courses">', '<section id="faq" class="faq">']]) {
    assert.ok(part(from, to).includes('en anglais'), from);
  }
});

test('the numbers are the trial abstract\'s, the same in the text and the FAQ', () => {
  const text = visible(html);
  assert.ok(text.includes('76 % des personnes des deux groupes traités étaient prêtes à prendre un vol, contre 20 % dans le groupe resté sur liste d’attente'));
  assert.ok(text.includes('plus de 70 % des personnes qui ont répondu'));
  assert.ok(text.includes('33 études randomisées'));
  const answer = (q) => faqOf(html).find((f) => f.q === q).a;
  const treated = answer('Existe-t-il un traitement contre la peur de l’avion ?');
  assert.ok(treated.includes('76 %') && treated.includes('20 %'));
  // The NHS exercise: 1 to 5 in, 1 to 5 out, at least 5 minutes.
  assert.ok(text.includes('Compter de 1 à 5 en inspirant et de 1 à 5 en expirant peut aider'));
  assert.ok(text.includes('Continuez pendant au moins 5 minutes.'));
  assert.ok(answer('Que faire quand on a peur en avion ?').includes('en comptant de 1 à 5 à l’inspiration et de 1 à 5 à l’expiration, pendant au moins 5 minutes'));
  assert.ok(answer('Comment gérer la peur de l’avion ?').includes('en comptant jusqu’à 5, pendant au moins 5 minutes'));
  // Smith's forty feet, with the metres.
  assert.equal(text.match(/moins de quarante pieds, une douzaine de mètres/g).length, 2);
  // The MSD Manual's six months.
  assert.ok(answer('La peur de l’avion est-elle une phobie ?').includes('depuis au moins 6 mois'));
  assert.ok(text.includes('après 15 h'));
});

test('when the fear is a phobia: CBT, exposure therapy, a doctor or a psychologist, and courses', () => {
  const text = visible(part('<h2 id="phobia">', '<section id="faq" class="faq">'));
  for (const phrase of ['Thérapie cognitivo-comportementale (TCC)', 'Thérapie d’exposition', 'parlez-en à votre médecin ou à un psychologue', 'médecin traitant',
    'Il existe des stages pour les personnes qui ont peur de l’avion.', 'pas avec une page web']) {
    assert.ok(text.includes(phrase), phrase);
  }
  // No course or airline is named: none of their pages was read.
  for (const name of ['Air France', 'Transavia', 'easyJet', 'Ryanair', 'Lufthansa', 'British Airways', 'Corsair', 'Swiss', 'Brussels Airlines', 'Air Canada']) assert.ok(!visible(html).includes(name), name);
});

test('two short quotes, no scripts or trackers', () => {
  const quotes = [...visible(html).matchAll(/«\s*([^»]*?)\s*»/g)].map((m) => m[1]);
  assert.equal(quotes.length, 2, `${quotes.length} quotes`);
  for (const q of quotes) assert.ok(q.trim().split(/\s+/).length <= 6, q);
  assert.deepEqual(quotes, ['traitement privilégié', 'désensibilisation']);
  assert.ok(!/<script(?![^>]*application\/ld\+json)/.test(html), 'a script other than JSON-LD');
  assert.ok(!/\bgtag\b|googletagmanager|analytics|plausible|clarity|<iframe|<img[^>]+https?:/i.test(html));
  assert.ok(!/<link[^>]+rel="(stylesheet|icon)"[^>]+href="https?:/.test(html), 'a stylesheet or font from another site');
});

test('both sitemaps list it; the support page, the French forecast page and the FAQ writer link to it', () => {
  assert.ok(read('sitemap.xml').includes(`<loc>${URL_}</loc>`));
  assert.ok(read('sitemap.txt').split('\n').includes(URL_));
  assert.ok(read('jetcalm/support.html').includes('<a href="fr/peur-de-l-avion/" hreflang="fr" lang="fr">'));
  assert.ok(read('jetcalm/fr/turbulences-avion/index.html').includes('href="../peur-de-l-avion/"'));
  assert.ok(read('_tools/jetcalm-pages/faq.mjs').includes("'/jetcalm/fr/peur-de-l-avion/'"));
});
