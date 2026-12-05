// The German turbulence anxiety page (/jetcalm/de/flugangst/), the same checks as the English and
// Italian ones (jetcalm/turbulence-anxiety/test/, jetcalm/it/paura-di-volare/test/): no word that
// claims safety, accuracy or a guarantee in German or English, no cure or marketing words, nothing
// that says Jetcalm treats anything, FAQPage markup equal to the visible FAQ, the questions Germans
// search, every health point linked to a source (English sources marked "auf Englisch"), the App
// Store button, short quotes, no trackers, hreflang en / it / pt-BR / de both ways, both sitemaps
// and the links into it.
// Run: node --test jetcalm/de/flugangst/test/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { faqLd, faqOf } from '../../../../_tools/solei-pages/faq.mjs';
import { BANNED } from '../../../../_tools/jetcalm-pages/pages.mjs';
import { withoutRedirect } from '../../../../_tools/jetcalm-pages/redirect.mjs';

const root = new URL('../../../../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');
// The page as jetcalm.app serves it: the old host's redirect block is checked by _tools/jetcalm-pages/domain.test.mjs.
const html = withoutRedirect(read('jetcalm/de/flugangst/index.html'));
const english = read('jetcalm/turbulence-anxiety/index.html');
const URL_ = 'https://jetcalm.app/de/flugangst/';
const EN_URL = 'https://jetcalm.app/turbulence-anxiety/';
const IT_URL = 'https://jetcalm.app/it/paura-di-volare/';
const PT_URL = 'https://jetcalm.app/pt/medo-de-voar/';
const visible = (h) => h.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, ' ');
const ldBlocks = () => [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => m[1]);
const title = html.match(/<title>(.*?)<\/title>/)[1];
const description = html.match(/<meta name="description" content="([^"]*)"/)[1];
const og = [...html.matchAll(/<meta property="og:(?:title|description)" content="([^"]*)"/g)].map((m) => m[1]).join(' ');
// Everything a reader or a search engine is shown.
const everything = `${visible(html)} ${title} ${description} ${og} ${ldBlocks().join(' ')}`;
const sourcesList = html.slice(html.indexOf('<ul class="sources">'), html.indexOf('</ul>', html.indexOf('<ul class="sources">')));
const part = (from, to) => html.slice(html.indexOf(from), html.indexOf(to));

test('no sicher, genau, garantier-, präzise, exakt (or the English safe, accurate, guarantee) anywhere', () => {
  // "sicher" is banned as a substring, so the seatbelt is "der Gurt" and nothing is "versichert".
  const text = everything.toLowerCase();
  for (const w of [...BANNED.de, ...BANNED.en]) assert.ok(!text.includes(w), `"${w}" appears on the page`);
});

test('no cure (heilen, Heilung, kuriert), no promise and no marketing words anywhere', () => {
  const words = [/heil/, /kurier/, /besieg/, /bekämpf/, /loswerden/, /wirst du los/, /nie wieder/, /nie mehr/, /angstfrei/, /keine angst mehr/, /ohne angst/,
    /für immer/, /endgültig/, /wunder/, /unfehlbar/, /unglaublich/, /außergewöhnlich/, /revolution/, /sofort/, /im handumdrehen/, /stressfrei/, /sorgenfrei/,
    /sorglos/, /entspannt fliegen/, /klinisch (getestet|geprüft|erwiesen|bewiesen|belegt)/, /wissenschaftlich (bewiesen|erwiesen|belegt)/, /bewiesen/,
    /\b(der|die|das|am) beste[nrs]?\b/, /#1/, /nichts zu befürchten/, /kein grund zur/, /garant/, /versprech/, /versprochen/];
  const text = everything.toLowerCase();
  for (const w of words) assert.ok(!w.test(text), `${w} matches on the page`);
  // "überwinden" is what people search ("Flugangst überwinden", 480 a month): it appears as the first
  // FAQ question (visible and in the markup) and in the titles of the AOK and Barmer articles, never as a promise.
  const question = 'wie kann man flugangst überwinden?';
  assert.equal(text.split(question).length - 1, 2);
  assert.ok(sourcesList.includes('>Flugangst überwinden: praktische Tipps, um abheben zu können</a>'));
  assert.ok(sourcesList.includes('>Mit diesen Tipps Flugangst überwinden</a>'));
  const rest = text.split(question).join(' ').replace('flugangst überwinden: praktische tipps, um abheben zu können', ' ').replace('mit diesen tipps flugangst überwinden', ' ');
  assert.ok(!/überw[iu]nd/.test(rest), '"überwinden" outside the question and the two article titles');
  assert.ok(!/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(html), 'emoji');
  assert.ok(!html.includes('—') && !html.includes('–'), 'em or en dash');
  assert.ok(!html.includes('!'.concat('<')) && !/\w!(\s|<)/.test(visible(html)), 'exclamation mark');
});

test('Jetcalm is only ever a forecast: no sentence about it says it treats, calms or reduces anything', () => {
  // Sentence by sentence inside each block of text (and the title, the descriptions and the FAQ markup's answers).
  const blocks = [...html.matchAll(/<(p|li|h1|h2|h3|td|th)\b[^>]*>([\s\S]*?)<\/\1>/g)].map((m) => visible(m[2]));
  blocks.push(title, description, og, ...JSON.parse(ldBlocks()[0]).mainEntity.map((q) => `${q.name} ${q.acceptedAnswer.text}`));
  const sentences = blocks.flatMap((b) => b.replace(/\s+/g, ' ').trim().split(/(?<=[.?!])\s+/)).filter((s) => /jetcalm|\bapp\b/i.test(s));
  assert.ok(sentences.length >= 6, `${sentences.length} sentences about the app`);
  const claim = /behandel|therap|beruhig|linder|reduzier|verringer|hilf|helf|angst|ängst|furcht|phobi|panik|nerv|medizin|gesund|arzt|ärzt|psycholog|stress|sorge|ruhig|gelassen|entspann|besser|heil/i;
  for (const s of sentences) {
    if (/^Jetcalm ist mit keiner Airline verbunden, /.test(s)) continue; // the note card
    assert.ok(!claim.test(s.replace(/Jetcalm/g, '')), `claim about the app: ${s}`);
  }
  const text = visible(html);
  assert.ok(text.includes('Dafür habe ich Jetcalm gebaut: Es ist eine Vorhersage, damit du weißt, was dich erwartet.'));
  assert.ok(text.includes('Jetcalm ist eine Vorhersage, damit du weißt, was dich erwartet.'));
  assert.ok(text.includes('Eine Vorhersage kann danebenliegen, und eine Vorhersage ist keine Therapie gegen Angst oder Flugangst.'));
  assert.ok(text.includes('Allgemeine Informationen, kein medizinischer Rat.'));
});

test('the app is in German: the page says so wherever it describes the app, and never that it is in English', () => {
  const forecast = part('<h3 id="forecast">', '<h2 id="phobia">');
  const cta = part('<section class="app-cta card">', '<h2 id="sources">');
  for (const p of [forecast, cta]) {
    assert.ok(p.includes('Die App gibt es auf Deutsch.'));
    assert.ok(!/Englisch|English/.test(visible(p)));
  }
  assert.ok(!/App (ist|gibt es)[^.]*Englisch|nur auf Englisch|noch nicht auf Deutsch|vorerst/i.test(visible(html)));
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

test('the FAQ asks what Germans search (Keyword Planner 2026-11-30: Flugangst 2,400, Flugangst überwinden 480, Angst vorm Fliegen 320, Flugangst Tipps 90)', () => {
  const qs = faqOf(html).map(({ q }) => q.toLowerCase()).join(' | ');
  for (const phrase of ['flugangst überwinden', 'tipps helfen gegen flugangst', 'angst vor turbulenzen', 'angst vorm fliegen eine phobie', 'therapie gegen flugangst', 'seminare gegen flugangst']) {
    assert.ok(qs.includes(phrase), phrase);
  }
  const text = visible(html).toLowerCase();
  for (const phrase of ['flugangst', 'angst vorm fliegen', 'turbulenzen', 'flugphobie', 'aviophobie']) assert.ok(text.includes(phrase), phrase);
});

test('German page: lang, title in 60 characters leading with the search, description, canonical, one h1', () => {
  assert.ok(html.startsWith('<!doctype html>\n<html lang="de">'));
  assert.ok(html.includes('<meta property="og:locale" content="de_DE">'));
  assert.ok(title.length <= 60, `${title.length} characters`);
  assert.equal(title, 'Flugangst und Turbulenzen: Was wirklich hilft');
  assert.ok(html.includes(`<h1>${title}</h1>`));
  assert.ok(description.length <= 160, `${description.length} characters`);
  assert.ok(description.startsWith('Was bei Flugangst und Angst vor Turbulenzen hilft: angeschnallt bleiben'));
  assert.ok(html.includes(`<link rel="canonical" href="${URL_}">`));
  assert.ok(html.includes(`<meta property="og:url" content="${URL_}">`));
  assert.equal(html.match(/<h1>/g).length, 1);
});

test('this page: hreflang en, it, pt-BR, de and x-default (English), and a link to each other language', () => {
  const alternates = [...html.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)">/g)].map((m) => [m[1], m[2]]);
  assert.deepEqual(alternates, [['en', EN_URL], ['it', IT_URL], ['pt-BR', PT_URL], ['de', URL_], ['fr', 'https://jetcalm.app/fr/peur-de-l-avion/'], ['es', 'https://jetcalm.app/es/miedo-a-volar/'], ['x-default', EN_URL]]);
  assert.ok(html.includes('<p class="langs">Auch auf: <a href="../../turbulence-anxiety/" hreflang="en" lang="en">English</a> · <a href="../../it/paura-di-volare/" hreflang="it" lang="it">Italiano</a> · <a href="../../pt/medo-de-voar/" hreflang="pt-BR" lang="pt-BR">Português</a> · <a href="../../fr/peur-de-l-avion/" hreflang="fr" lang="fr">Français</a> · <a href="../../es/miedo-a-volar/" hreflang="es" lang="es">Español</a></p>'));
});

test('hreflang both ways: the English, Italian and Portuguese pages list all five and link to Deutsch', () => {
  const pages = { en: english, it: read('jetcalm/it/paura-di-volare/index.html'), pt: read('jetcalm/pt/medo-de-voar/index.html') };
  for (const [lang, page] of Object.entries(pages)) {
    for (const [code, url] of [['en', EN_URL], ['it', IT_URL], ['pt-BR', PT_URL], ['de', URL_], ['x-default', EN_URL]]) {
      assert.ok(page.includes(`<link rel="alternate" hreflang="${code}" href="${url}">`), `${lang} page: hreflang ${code}`);
    }
    assert.ok(/href="(\.\.\/)+de\/flugangst\/" hreflang="de" lang="de">Deutsch<\/a>/.test(page), `${lang} page: a Deutsch link`);
  }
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
  assert.ok(why.includes('<a href="../../is-turbulence-dangerous/" hreflang="en" lang="en">Is turbulence dangerous?</a> (auf Englisch)'));
  // The details live on the questions page: none of its accident numbers are repeated here.
  for (const n of ['111', '123', '2,5 g', 'NTSB']) assert.ok(!visible(html).includes(n), n);
});

test('App Store button with ct=web-de-anxiety, the German forecast page for the forecast, and the rest', () => {
  assert.ok(html.includes('<a class="store-btn" href="https://apps.apple.com/app/id6838153728?pt=126820905&amp;ct=web-de-anxiety&amp;mt=8" rel="noopener">Jetcalm im App Store laden</a>'));
  assert.equal(html.match(/apps\.apple\.com/g).length, 1);
  for (const href of ['../turbulenzen-vorhersage/', '../../turbulence-anxiety/', '../../it/paura-di-volare/', '../../pt/medo-de-voar/', '../../is-turbulence-dangerous/',
    '../../turbulence-map/', '../../turbulence-tracker/', '../../', '../../privacy.html', '../../style.css', '../../turbulence-forecast/page.css', '../../icon.png']) {
    assert.ok(html.includes(`href="${href}"`), href);
  }
  // The forecast is the German one everywhere: the English forecast page is not linked.
  assert.ok(!html.includes('href="../../turbulence-forecast/"'));
  assert.ok(part('<h3 id="forecast">', '<h2 id="phobia">').includes('href="../turbulenzen-vorhersage/"'));
  assert.ok(part('<div class="card">', '<h2 id="why">').includes('href="../turbulenzen-vorhersage/"'));
});

test('every relative link resolves to a file in the repo (the Portuguese page included)', () => {
  for (const [, href] of html.matchAll(/(?:href|src)="(\.\.[^"#]*)"/g)) {
    const path = new URL(href, new URL('jetcalm/de/flugangst/', root));
    assert.doesNotThrow(() => readFileSync(href.endsWith('/') ? new URL('index.html', path) : path), href);
  }
});

test('every health point names its source: each paragraph outside the FAQ and the app card links or names one', () => {
  const hosts = ['www.aok.de', 'www.msdmanuals.com', 'www.tk.de', 'www.barmer.de', 'www.gesundheit.gv.at', 'www.nhs.uk', 'www.faa.gov', 'askthepilot.com', 'pubmed.ncbi.nlm.nih.gov'];
  for (const host of hosts) assert.ok(html.includes(`href="https://${host}/`), host);
  const body = part('<h2 id="why">', '<section id="faq" class="faq">');
  const paragraphs = [...body.matchAll(/<(p|li)>([\s\S]*?)<\/\1>/g)].map((m) => m[2]);
  assert.ok(paragraphs.length >= 12, `${paragraphs.length} paragraphs`);
  const named = /AOK|MSD Manual|Techniker Krankenkasse|Barmer|Gesundheitsportal|NHS|FAA|Smith|Metaanalyse|Studie/;
  for (const p of paragraphs) assert.ok(named.test(p), `no source named: ${p.slice(0, 80)}`);
  // The sources list has every external link the text uses, and nothing the text does not use.
  const external = (h) => new Set([...h.matchAll(/href="(https:\/\/(?!apps\.apple\.com)[^"]+)"/g)].map((m) => m[1]));
  assert.deepEqual([...external(html.replace(sourcesList, ''))].filter((u) => !u.startsWith('https://jetcalm.app/')).sort(), [...external(sourcesList)].sort());
  assert.equal(external(sourcesList).size, 10);
});

test('German-language sources first, and every English one is marked "auf Englisch" in the list', () => {
  const items = [...sourcesList.matchAll(/<li>([\s\S]*?)<\/li>/g)].map((m) => m[1]);
  assert.equal(items.length, 10);
  const englishHosts = /www\.nhs\.uk|www\.faa\.gov|askthepilot\.com|pubmed\.ncbi\.nlm\.nih\.gov/;
  const isEnglish = items.map((li) => englishHosts.test(li));
  assert.deepEqual(isEnglish, [false, false, false, false, false, true, true, true, true, true]);
  items.forEach((li, i) => {
    assert.equal(li.includes('auf Englisch'), isEnglish[i], li.slice(0, 60));
    assert.equal(li.includes('hreflang="en" lang="en"'), isEnglish[i], li.slice(0, 60));
  });
  // Each German source says when it was published, reviewed or updated.
  for (const date of ['veröffentlicht am 30.08.2023', 'überprüft im August 2023', '15.10.2025', 'aktualisiert am 18.07.2025', 'aktualisiert am 6. Dezember 2021']) assert.ok(sourcesList.includes(date), date);
  // And in the text: the paragraphs that lean on an English page say so.
  for (const [from, to] of [['<h2 id="why">', '<h2 id="on-the-day">'], ['<h3 id="breathing">', '<h3 id="caffeine">'], ['<h3 id="treatment">', '<h3 id="courses">']]) {
    assert.ok(part(from, to).includes('auf Englisch'), from);
  }
});

test('the numbers are the trial abstract\'s, the same in the text and the FAQ', () => {
  const text = visible(html);
  assert.ok(text.includes('waren 76 % der Menschen aus den beiden behandelten Gruppen bereit, einen Flug zu nehmen, gegenüber 20 % in der Gruppe auf der Warteliste'));
  assert.ok(text.includes('mehr als 70 % derer, die antworteten'));
  assert.ok(text.includes('33 randomisierte Studien'));
  const answer = (q) => faqOf(html).find((f) => f.q === q).a;
  const treated = answer('Gibt es eine Therapie gegen Flugangst?');
  assert.ok(treated.includes('76 %') && treated.includes('20 %'));
  // The NHS exercise: 1 to 5 in, 1 to 5 out, at least 5 minutes.
  assert.ok(text.includes('beim Einatmen von 1 bis 5 zu zählen und beim Ausatmen von 1 bis 5'));
  assert.ok(text.includes('Mach mindestens 5 Minuten weiter.'));
  assert.ok(answer('Welche Tipps helfen gegen Flugangst im Flugzeug?').includes('beim Einatmen von 1 bis 5 und beim Ausatmen von 1 bis 5 zählen, mindestens 5 Minuten lang'));
  assert.ok(answer('Wie kann man Flugangst überwinden?').includes('bis 5 zu zählen, mindestens 5 Minuten lang'));
  // Smith's forty feet, with the metres.
  assert.equal(text.match(/weniger als vierzig Fuß, rund zwölf Meter/g).length, 2);
  // The MSD Manual's six months.
  assert.ok(answer('Ist die Angst vorm Fliegen eine Phobie?').includes('seit mindestens 6 Monaten'));
});

test('when the fear is a phobia: CBT, exposure therapy, a doctor or a psychotherapist, and seminars', () => {
  const text = visible(part('<h2 id="phobia">', '<section id="faq" class="faq">'));
  for (const phrase of ['Kognitive Verhaltenstherapie (KVT)', 'Expositionstherapie', 'sprich mit deiner Ärztin oder deinem Arzt', 'Psychotherapeutin oder einem Psychotherapeuten',
    'klinische Psychologen', 'Es gibt Seminare für Menschen mit Flugangst.', 'nicht für eine Webseite']) {
    assert.ok(text.includes(phrase), phrase);
  }
  // No seminar or airline is named: none of their pages was read.
  for (const name of ['Lufthansa', 'Eurowings', 'Condor', 'Austrian', 'Swiss', 'easyJet', 'Ryanair', 'British Airways', 'TUI']) assert.ok(!visible(html).includes(name), name);
});

test('at most three short quotes, no scripts or trackers', () => {
  const quotes = [...visible(html).matchAll(/„([^“]*)“/g)].map((m) => m[1]);
  assert.ok(quotes.length >= 2 && quotes.length <= 3, `${quotes.length} quotes`);
  for (const q of quotes) assert.ok(q.trim().split(/\s+/).length <= 6, q);
  assert.ok(!/<script(?![^>]*application\/ld\+json)/.test(html), 'a script other than JSON-LD');
  // \bgtag\b, not gtag: "Flugtag" is a German word.
  assert.ok(!/\bgtag\b|googletagmanager|analytics|plausible|clarity|<iframe|<img[^>]+https?:/i.test(html));
  assert.ok(!/<link[^>]+rel="(stylesheet|icon)"[^>]+href="https?:/.test(html), 'a stylesheet or font from another site');
});

test('both sitemaps list it; the support page, the German forecast page and the FAQ writer link to it', () => {
  assert.ok(read('sitemap.xml').includes(`<loc>${URL_}</loc>`));
  assert.ok(read('sitemap.txt').split('\n').includes(URL_));
  assert.ok(read('jetcalm/support.html').includes('href="de/flugangst/"'));
  assert.ok(read('jetcalm/de/turbulenzen-vorhersage/index.html').includes('href="../flugangst/"'));
  assert.ok(read('_tools/jetcalm-pages/faq.mjs').includes("'/jetcalm/de/flugangst/'"));
});
