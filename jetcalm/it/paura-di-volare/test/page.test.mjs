// The Italian turbulence anxiety page (/jetcalm/it/paura-di-volare/), the same checks as the English
// one (jetcalm/turbulence-anxiety/test/): no word that claims safety, accuracy or a guarantee in
// Italian or English, no cure or marketing words, nothing that says Jetcalm treats anything, FAQPage
// markup equal to the visible FAQ, the questions Italians search, every health point linked to a
// source (English sources marked "in inglese"), the App Store button, short quotes, no trackers,
// hreflang en <-> it both ways, both sitemaps and the links into it.
// Run: node --test jetcalm/it/paura-di-volare/test/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { faqLd, faqOf } from '../../../../_tools/solei-pages/faq.mjs';
import { BANNED } from '../../../../_tools/jetcalm-pages/pages.mjs';
import { withoutRedirect } from '../../../../_tools/jetcalm-pages/redirect.mjs';

const root = new URL('../../../../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');
// The page as jetcalm.app serves it: the old host's redirect block is checked by _tools/jetcalm-pages/domain.test.mjs.
const html = withoutRedirect(read('jetcalm/it/paura-di-volare/index.html'));
const english = read('jetcalm/turbulence-anxiety/index.html');
const URL_ = 'https://jetcalm.app/it/paura-di-volare/';
const EN_URL = 'https://jetcalm.app/turbulence-anxiety/';
const visible = (h) => h.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, ' ');
const ldBlocks = () => [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => m[1]);
const title = html.match(/<title>(.*?)<\/title>/)[1];
const description = html.match(/<meta name="description" content="([^"]*)"/)[1];
const og = [...html.matchAll(/<meta property="og:(?:title|description)" content="([^"]*)"/g)].map((m) => m[1]).join(' ');
// Everything a reader or a search engine is shown.
const everything = `${visible(html)} ${title} ${description} ${og} ${ldBlocks().join(' ')}`;
const sourcesList = html.slice(html.indexOf('<ul class="sources">'), html.indexOf('</ul>', html.indexOf('<ul class="sources">')));

test('no sicur-, precis-, accurat-, garanti-, garanz-, esatt- (or the English safe, accurate, guarantee) anywhere', () => {
  const text = everything.toLowerCase();
  for (const w of [...BANNED.it, ...BANNED.en]) assert.ok(!text.includes(w), `"${w}" appears on the page`);
});

test('no cure (cura, curare, guarire), no promise and no marketing words anywhere', () => {
  const words = [/\bcur(a|e|o|i|are|arsi|ato|ata|ati|ate|ano|abile|abili)\b/, /guari/, /sconfigg/, /debell/, /elimin/, /vinc(i|ere) la paura/,
    /super(a|i|are|erai|ato|arla) /, /liber(a|i|arti|arsi) d/, /mai più/, /niente paura/, /addio/, /per sempre/, /definitiv/, /miracol/, /infallibil/,
    /incredibil/, /straordinari/, /rivoluzion/, /istantane/, /all’istante/, /senza (stress|pensieri|ansia)/, /clinicamente/, /scientificamente/,
    /\bprovat[oaie]\b/, /dimostrat/, /\b(il|la|i|le) miglior[ei]\b/, /#1/, /nulla da temere/, /niente da temere/];
  const text = everything.toLowerCase();
  for (const w of words) assert.ok(!w.test(text), `${w} matches on the page`);
  // "senza paura" only as the title of the Humanitas article in the sources list.
  assert.equal(text.match(/senza paura/g).length, 1);
  assert.ok(sourcesList.includes('>Come volare senza paura</a>'));
  assert.ok(!/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(html), 'emoji');
  assert.ok(!html.includes('—'), 'em dash');
  assert.ok(!html.includes('!'.concat('<')) && !/\w!(\s|<)/.test(visible(html)), 'exclamation mark');
});

test('Jetcalm is only ever a forecast: no sentence about it says it treats, calms or reduces anything', () => {
  // Sentence by sentence inside each block of text (and the title, the descriptions and the FAQ markup's answers).
  const blocks = [...html.matchAll(/<(p|li|h1|h2|h3|td|th)\b[^>]*>([\s\S]*?)<\/\1>/g)].map((m) => visible(m[2]));
  blocks.push(title, description, og, ...JSON.parse(ldBlocks()[0]).mainEntity.map((q) => `${q.name} ${q.acceptedAnswer.text}`));
  const sentences = blocks.flatMap((b) => b.replace(/\s+/g, ' ').trim().split(/(?<=[.?!])\s+/)).filter((s) => /jetcalm|\bapp\b/i.test(s));
  assert.ok(sentences.length >= 6, `${sentences.length} sentences about the app`);
  const claim = /tratt|terap|calm|riduc|allevi|aiut|ansi|paur|fobi|panic|nerv|medic|salut|dottor|psicolog|stress|preoccup|tranquill|seren|rilass|migliora/i;
  for (const s of sentences) {
    if (/^Jetcalm non è legata a /.test(s)) continue; // the note card
    assert.ok(!claim.test(s.replace(/Jetcalm/g, '')), `claim about the app: ${s}`);
  }
  const text = visible(html);
  assert.ok(text.includes('Ho creato Jetcalm per questo: è una previsione per sapere cosa aspettarti.'));
  assert.ok(text.includes('Jetcalm è una previsione per sapere cosa aspettarti.'));
  assert.ok(text.includes('Una previsione può sbagliare, e una previsione non è una terapia per l’ansia o per la paura di volare.'));
  assert.ok(text.includes('Informazioni generali, non un parere medico.'));
});

test('the app opens in English: the page says so wherever it mentions the app', () => {
  const forecast = html.slice(html.indexOf('<h3 id="forecast">'), html.indexOf('<h2 id="phobia">'));
  const cta = html.slice(html.indexOf('<section class="app-cta card">'), html.indexOf('<h2 id="sources">'));
  for (const part of [forecast, cta]) assert.ok(part.includes('Per ora l’app è in inglese.'));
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
    assert.ok(!/jetcalm/i.test(a), `the app is not an answer to a health question: ${q}`);
  }
});

test('the FAQ asks what Italians search (Keyword Planner 2026-11-30: paura di volare 880, paura dell aereo 260, turbolenze)', () => {
  const qs = faqOf(html).map(({ q }) => q.toLowerCase()).join(' | ');
  for (const phrase of ['affrontare la paura di volare', 'ansia in aereo', 'paura delle turbolenze', 'paura dell’aereo è una fobia', 'terapia per la paura di volare', 'corsi per la paura di volare']) {
    assert.ok(qs.includes(phrase), phrase);
  }
  const text = visible(html).toLowerCase();
  for (const phrase of ['paura di volare', 'paura dell’aereo', 'turbolenze', 'aerofobia', 'ansia in aereo']) assert.ok(text.includes(phrase), phrase);
});

test('Italian page: lang, title in 60 characters leading with the searches, description, canonical, one h1', () => {
  assert.ok(html.startsWith('<!doctype html>\n<html lang="it">'));
  assert.ok(html.includes('<meta property="og:locale" content="it_IT">'));
  assert.ok(title.length <= 60, `${title.length} characters`);
  assert.equal(title, 'Paura di volare e turbolenze: cosa aiuta davvero');
  assert.ok(description.length <= 160, `${description.length} characters`);
  assert.ok(description.startsWith('Cosa aiuta con la paura di volare e delle turbolenze: cintura allacciata'));
  assert.ok(html.includes(`<link rel="canonical" href="${URL_}">`));
  assert.ok(html.includes(`<meta property="og:url" content="${URL_}">`));
  assert.equal(html.match(/<h1>/g).length, 1);
});

test('hreflang en, it and x-default (English) on both anxiety pages, and a language link on each', () => {
  for (const page of [html, english]) {
    assert.ok(page.includes(`<link rel="alternate" hreflang="en" href="${EN_URL}">`));
    assert.ok(page.includes(`<link rel="alternate" hreflang="it" href="${URL_}">`));
    assert.ok(page.includes(`<link rel="alternate" hreflang="x-default" href="${EN_URL}">`));
    assert.equal(page.match(/<link rel="alternate" hreflang=/g).length, 7);
  }
  assert.ok(html.includes('<p class="langs">Anche in: <a href="../../turbulence-anxiety/" hreflang="en" lang="en">English</a>'));
  assert.ok(english.includes('<p class="langs">Also in: <a href="../it/paura-di-volare/" hreflang="it" lang="it">Italiano</a>'));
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
  const why = html.slice(html.indexOf('<h2 id="why">'), html.indexOf('<h2 id="on-the-day">'));
  assert.equal(why.match(/<p>/g).length, 1, 'one paragraph on what turbulence is');
  assert.ok(why.includes('<a href="../../is-turbulence-dangerous/" hreflang="en" lang="en">Is turbulence dangerous?</a> (in inglese)'));
  // The details live on the questions page: none of its accident numbers are repeated here.
  for (const n of ['111', '123', '2,5 g', 'NTSB']) assert.ok(!visible(html).includes(n), n);
});

test('App Store button with ct=web-it-anxiety, the Italian forecast page for the forecast, and the rest', () => {
  assert.ok(html.includes('<a class="store-btn" href="https://apps.apple.com/app/id6838153728?pt=126820905&amp;ct=web-it-anxiety&amp;mt=8" rel="noopener">Scarica Jetcalm dall’App Store</a>'));
  assert.equal(html.match(/apps\.apple\.com/g).length, 1);
  for (const href of ['../turbolenze-aereo/', '../../turbulence-anxiety/', '../../is-turbulence-dangerous/', '../../turbulence-map/', '../../turbulence-tracker/', '../../', '../../privacy.html', '../../style.css', '../../turbulence-forecast/page.css', '../../icon.png']) {
    assert.ok(html.includes(`href="${href}"`), href);
  }
  // The forecast is the Italian one everywhere: the English forecast page is not linked.
  assert.ok(!html.includes('href="../../turbulence-forecast/"'));
  assert.ok(html.slice(html.indexOf('<h3 id="forecast">'), html.indexOf('<h2 id="phobia">')).includes('href="../turbolenze-aereo/"'));
  assert.ok(html.slice(html.indexOf('<div class="card">'), html.indexOf('<h2 id="why">')).includes('href="../turbolenze-aereo/"'));
  // Every relative link resolves to a file in the repo.
  for (const [, href] of html.matchAll(/(?:href|src)="(\.\.[^"#]*)"/g)) {
    const path = new URL(href, new URL('jetcalm/it/paura-di-volare/', root));
    assert.doesNotThrow(() => readFileSync(href.endsWith('/') ? new URL('index.html', path) : path), href);
  }
});

test('every health point names its source: each paragraph outside the FAQ and the app card links or names one', () => {
  const hosts = ['www.issalute.it', 'www.msdmanuals.com', 'www.grupposandonato.it', 'www.humanitasalute.it', 'www.nhs.uk', 'www.faa.gov', 'askthepilot.com', 'pubmed.ncbi.nlm.nih.gov'];
  for (const host of hosts) assert.ok(html.includes(`href="https://${host}/`), host);
  const body = html.slice(html.indexOf('<h2 id="why">'), html.indexOf('<section id="faq" class="faq">'));
  const paragraphs = [...body.matchAll(/<(p|li)>([\s\S]*?)<\/\1>/g)].map((m) => m[2]);
  assert.ok(paragraphs.length >= 12, `${paragraphs.length} paragraphs`);
  const named = /Istituto Superiore di Sanità|Manuale MSD|Gialdi|Humanitas|NHS|FAA|Smith|meta-analisi|studio/;
  for (const p of paragraphs) assert.ok(named.test(p), `no source named: ${p.slice(0, 80)}`);
  // The sources list has every external link the text uses, and nothing the text does not use.
  const external = (h) => new Set([...h.matchAll(/href="(https:\/\/(?!apps\.apple\.com)[^"]+)"/g)].map((m) => m[1]));
  assert.deepEqual([...external(html.replace(sourcesList, ''))].filter((u) => !u.startsWith('https://jetcalm.app/')).sort(), [...external(sourcesList)].sort());
  assert.equal(external(sourcesList).size, 10);
});

test('Italian sources first, and every English one is marked "in inglese" in the list', () => {
  const items = [...sourcesList.matchAll(/<li>([\s\S]*?)<\/li>/g)].map((m) => m[1]);
  assert.equal(items.length, 10);
  const englishHosts = /www\.nhs\.uk|www\.faa\.gov|askthepilot\.com|pubmed\.ncbi\.nlm\.nih\.gov/;
  const isEnglish = items.map((li) => englishHosts.test(li));
  assert.deepEqual(isEnglish, [false, false, false, false, false, true, true, true, true, true]);
  items.forEach((li, i) => {
    assert.equal(li.includes('in inglese'), isEnglish[i], li.slice(0, 60));
    assert.equal(li.includes('hreflang="en" lang="en"'), isEnglish[i], li.slice(0, 60));
  });
  // And in the text: the paragraphs that lean on an English page say so.
  for (const id of ['why', 'breathing', 'treatment']) {
    const from = html.indexOf(` id="${id}">`);
    const part = html.slice(from, html.indexOf('<h', from + 10) > 0 && id !== 'treatment' ? html.indexOf('<h', from + 10) : html.indexOf('<h3 id="courses">'));
    assert.ok(part.includes('in inglese'), id);
  }
});

test('the numbers are the trial abstract\'s, the same in the text and the FAQ', () => {
  const text = visible(html);
  assert.ok(text.includes('il 76% delle persone dei due gruppi trattati era disposto a prendere un volo, contro il 20% del gruppo rimasto in lista d’attesa'));
  assert.ok(text.includes('più del 70% di chi ha risposto'));
  assert.ok(text.includes('33 studi randomizzati'));
  const answer = (q) => faqOf(html).find((f) => f.q === q).a;
  const treated = answer('Esiste una terapia per la paura di volare?');
  assert.ok(treated.includes('76%') && treated.includes('20%'));
  // The NHS exercise: 1 to 5 in, 1 to 5 out, at least 5 minutes.
  assert.ok(text.includes('contare da 1 a 5 mentre inspiri e da 1 a 5 mentre espiri'));
  assert.ok(text.includes('Continua per almeno 5 minuti.'));
  assert.ok(answer('Come calmare l’ansia in aereo?').includes('contando da 1 a 5 mentre inspiri e da 1 a 5 mentre espiri, per almeno 5 minuti'));
  assert.ok(answer('Come affrontare la paura di volare?').includes('contando fino a 5, per almeno 5 minuti'));
  // Smith's forty feet, with the metres.
  assert.equal(text.match(/meno di quaranta piedi, una dozzina di metri/g).length, 2);
});

test('when the fear is a phobia: CBT, exposure therapy, a doctor or a psychologist, and courses', () => {
  const part = visible(html.slice(html.indexOf('<h2 id="phobia">'), html.indexOf('<section id="faq" class="faq">')));
  for (const phrase of ['Terapia cognitivo-comportamentale (CBT)', 'Terapia di esposizione', 'parlane con il tuo medico', 'psicologo', 'Esistono corsi e seminari per chi ha paura di volare.', 'non con una pagina web']) {
    assert.ok(part.includes(phrase), phrase);
  }
  // No course or airline is named: none of their pages could be read.
  for (const name of ['ITA Airways', 'Alitalia', 'easyJet', 'British Airways', 'Ryanair', 'Voglia di volare']) assert.ok(!visible(html).includes(name), name);
});

test('quotes stay short, no scripts or trackers', () => {
  const quotes = [...visible(html).matchAll(/[«“]([^»”]*)[»”]/g)].map((m) => m[1]);
  assert.ok(quotes.length >= 2);
  for (const q of quotes) assert.ok(q.trim().split(/\s+/).length <= 6, q);
  assert.ok(!/<script(?![^>]*application\/ld\+json)/.test(html), 'a script other than JSON-LD');
  assert.ok(!/gtag|googletagmanager|analytics|plausible|clarity|<iframe|<img[^>]+https?:/i.test(html));
  assert.ok(!/<link[^>]+rel="(stylesheet|icon)"[^>]+href="https?:/.test(html), 'a stylesheet or font from another site');
});

test('both sitemaps list it; the support page, the Italian forecast page, the FAQ writer and the README link to it', () => {
  assert.ok(read('sitemap.xml').includes(`<loc>${URL_}</loc>`));
  assert.ok(read('sitemap.txt').split('\n').includes(URL_));
  assert.ok(read('jetcalm/support.html').includes('<a href="it/paura-di-volare/" hreflang="it" lang="it">'));
  assert.ok(read('jetcalm/it/turbolenze-aereo/index.html').includes('<a href="../paura-di-volare/">'));
  assert.ok(read('_tools/jetcalm-pages/faq.mjs').includes("'/jetcalm/it/paura-di-volare/'"));
  assert.ok(read('README.md').includes(URL_));
});
