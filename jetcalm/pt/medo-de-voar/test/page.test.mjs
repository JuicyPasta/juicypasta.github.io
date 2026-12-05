// The Portuguese (pt-BR) turbulence anxiety page (/jetcalm/pt/medo-de-voar/), the same checks as the
// English and Italian ones (jetcalm/turbulence-anxiety/test/, jetcalm/it/paura-di-volare/test/): no word
// that claims safety, accuracy or a guarantee in Portuguese or English, no cure or marketing words,
// nothing that says Jetcalm treats anything, FAQPage markup equal to the visible FAQ, the questions
// Brazilians search, every health point linked to a source (English sources marked "em inglês"), the
// App Store button, short quotes, no trackers, hreflang both ways, both sitemaps and the links into it.
// Run: node --test jetcalm/pt/medo-de-voar/test/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { faqLd, faqOf } from '../../../../_tools/solei-pages/faq.mjs';
import { BANNED } from '../../../../_tools/jetcalm-pages/pages.mjs';
import { withoutRedirect } from '../../../../_tools/jetcalm-pages/redirect.mjs';

const root = new URL('../../../../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');
// The page as jetcalm.app serves it: the old host's redirect block is checked by _tools/jetcalm-pages/domain.test.mjs.
const html = withoutRedirect(read('jetcalm/pt/medo-de-voar/index.html'));
const URL_ = 'https://jetcalm.app/pt/medo-de-voar/';
const EN_URL = 'https://jetcalm.app/turbulence-anxiety/';
// Every language the anxiety page exists in: hreflang code, URL, file. A new language is added here.
const VERSIONS = [
  ['en', EN_URL, 'jetcalm/turbulence-anxiety/index.html'],
  ['it', 'https://jetcalm.app/it/paura-di-volare/', 'jetcalm/it/paura-di-volare/index.html'],
  ['pt-BR', URL_, 'jetcalm/pt/medo-de-voar/index.html'],
  ['de', 'https://jetcalm.app/de/flugangst/', 'jetcalm/de/flugangst/index.html'],
  ['fr', 'https://jetcalm.app/fr/peur-de-l-avion/', 'jetcalm/fr/peur-de-l-avion/index.html'],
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

test('no seguro/segura (so no "segurança" either), preciso/precisa, garanti-, exato/exata (or the English safe, accurate, guarantee) anywhere', () => {
  const text = everything.toLowerCase();
  for (const w of [...BANNED.pt, ...BANNED.en]) assert.ok(!text.includes(w), `"${w}" appears on the page`);
});

test('no cure (cura, curar, sarar), no promise and no marketing words anywhere', () => {
  const words = [/\bcur(a|e|o|ar|ado|ada|ados|adas|am|ável|áveis)\b/, /\bsar(a|ar|ou)\b/, /venc(er|a|e|i) o medo/, /super(a|e|ar|ou|ado) /, /livr(e|ar|ar-se) d/, /se livr/,
    /nunca mais/, /adeus/, /para sempre/, /definitiv/, /milagr/, /infalív/, /incrív/, /extraordin/, /revolucion/, /instantâne/, /na hora\b/,
    /sem (estresse|preocupaç|ansiedade|medo)/, /clinicamente/, /cientificamente/, /comprovad/, /\b(o|a|os|as) melhor(es)?\b/, /#1/, /nada a temer/, /elimin/, /acab(a|e|ar) com o medo/];
  const text = everything.toLowerCase();
  for (const w of words) assert.ok(!w.test(text), `${w} matches on the page`);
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
  const claim = /trat|terap|calm|reduz|diminu|alivi|ajud|ansi|medo|fobi|pânic|nerv|médic|saúd|doutor|psicólog|estress|preocup|tranquil|seren|relax|melhor/i;
  for (const s of sentences) {
    if (/^O Jetcalm não tem ligação com /.test(s)) continue; // the note card
    assert.ok(!claim.test(s.replace(/Jetcalm/g, '')), `claim about the app: ${s}`);
  }
  const text = visible(html);
  assert.ok(text.includes('Eu criei o Jetcalm para isso: é uma previsão para você saber o que esperar.'));
  assert.ok(text.includes('O Jetcalm é uma previsão para você saber o que esperar.'));
  assert.ok(text.includes('Uma previsão pode errar, e uma previsão não é tratamento para a ansiedade nem para o medo de voar.'));
  assert.ok(text.includes('Informação geral, não é orientação médica.'));
});

test('the app is in Portuguese: the page says so wherever it mentions the app, and never that it is in English', () => {
  const forecast = html.slice(html.indexOf('<h3 id="forecast">'), html.indexOf('<h2 id="phobia">'));
  const cta = html.slice(html.indexOf('<section class="app-cta card">'), html.indexOf('<h2 id="sources">'));
  for (const part of [forecast, cta]) {
    assert.ok(part.includes('O app está em português.'));
    assert.ok(!part.includes('em inglês'));
  }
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

test('the FAQ asks what people search (Keyword Planner 2026-11-30: medo de voar 4,400, medo de avião 720, como perder o medo de avião 170)', () => {
  const qs = faqOf(html).map(({ q }) => q.toLowerCase()).join(' | ');
  for (const phrase of ['como perder o medo de avião', 'ansiedade no avião', 'medo de turbulência', 'medo de voar é fobia', 'tratamento para o medo de voar', 'cursos para quem tem medo de avião']) {
    assert.ok(qs.includes(phrase), phrase);
  }
  const text = visible(html).toLowerCase();
  for (const phrase of ['medo de voar', 'medo de avião', 'turbulência', 'aviofobia', 'ansiedade no avião']) assert.ok(text.includes(phrase), phrase);
});

test('Portuguese page: lang pt-BR, title in 60 characters leading with the searches, description, canonical, one h1', () => {
  assert.ok(html.startsWith('<!doctype html>\n<html lang="pt-BR">'));
  assert.ok(html.includes('<meta property="og:locale" content="pt_BR">'));
  assert.ok(title.length <= 60, `${title.length} characters`);
  assert.equal(title, 'Medo de voar e turbulência: o que ajuda de verdade');
  assert.ok(description.length <= 160, `${description.length} characters`);
  assert.ok(description.startsWith('O que ajuda no medo de voar e de turbulência: cinto afivelado'));
  assert.ok(description.includes('medo de avião'));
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
  }
  const langs = html.match(/<p class="langs">(.*?)<\/p>/)[1];
  assert.ok(langs.startsWith('Também em: <a href="../../turbulence-anxiety/" hreflang="en" lang="en">English</a> · <a href="../../it/paura-di-volare/" hreflang="it" lang="it">Italiano</a>'));
  assert.ok(read('jetcalm/turbulence-anxiety/index.html').includes('<a href="../pt/medo-de-voar/" hreflang="pt-BR" lang="pt-BR">Português</a>'));
  assert.ok(read('jetcalm/it/paura-di-volare/index.html').includes('<a href="../../pt/medo-de-voar/" hreflang="pt-BR" lang="pt-BR">Português</a>'));
});

test('the same sections as the English page, in the same order', () => {
  const order = ['<h2 id="why">', '<h2 id="on-the-day">', '<h3 id="seatbelt">', '<h3 id="seat">', '<h3 id="breathing">', '<h3 id="forecast">',
    '<h2 id="phobia">', '<h3 id="treatment">', '<h3 id="courses">', '<section id="faq" class="faq">', '<section class="app-cta card">', '<h2 id="sources">'];
  for (const page of [html, read('jetcalm/turbulence-anxiety/index.html')]) {
    let at = -1;
    for (const mark of order) {
      const i = page.indexOf(mark);
      assert.ok(i > at, `${mark} missing or out of order`);
      at = i;
    }
  }
  const why = html.slice(html.indexOf('<h2 id="why">'), html.indexOf('<h2 id="on-the-day">'));
  assert.equal(why.match(/<p>/g).length, 1, 'one paragraph on what turbulence is');
  assert.ok(why.includes('<a href="../../is-turbulence-dangerous/" hreflang="en" lang="en">Is turbulence dangerous?</a> (em inglês)'));
  // The details live on the questions page: none of its accident numbers are repeated here.
  for (const n of ['111', '123', '2,5 g', 'NTSB']) assert.ok(!visible(html).includes(n), n);
});

test('App Store button with ct=web-pt-anxiety, the Portuguese forecast page for the forecast, and the rest', () => {
  assert.ok(html.includes('<a class="store-btn" href="https://apps.apple.com/app/id6838153728?pt=126820905&amp;ct=web-pt-anxiety&amp;mt=8" rel="noopener">Baixar o Jetcalm na App Store</a>'));
  assert.equal(html.match(/apps\.apple\.com/g).length, 1);
  for (const href of ['../turbulencia-voo/', '../../turbulence-anxiety/', '../../it/paura-di-volare/', '../../is-turbulence-dangerous/', '../../turbulence-map/', '../../turbulence-tracker/', '../../', '../../privacy.html', '../../style.css', '../../turbulence-forecast/page.css', '../../icon.png']) {
    assert.ok(html.includes(`href="${href}"`), href);
  }
  // The forecast is the Portuguese one everywhere: the English forecast page is not linked.
  assert.ok(!html.includes('href="../../turbulence-forecast/"'));
  assert.ok(html.slice(html.indexOf('<h3 id="forecast">'), html.indexOf('<h2 id="phobia">')).includes('href="../turbulencia-voo/"'));
  assert.ok(html.slice(html.indexOf('<div class="card">'), html.indexOf('<h2 id="why">')).includes('href="../turbulencia-voo/"'));
  // Every relative link resolves to a file in the repo.
  for (const [, href] of html.matchAll(/(?:href|src)="(\.\.[^"#]*)"/g)) {
    const path = new URL(href, new URL('jetcalm/pt/medo-de-voar/', root));
    assert.doesNotThrow(() => readFileSync(href.endsWith('/') ? new URL('index.html', path) : path), href);
  }
});

test('every health point names its source: each paragraph outside the FAQ and the app card links or names one', () => {
  const hosts = ['www.msdmanuals.com', 'linhasdecuidado.saude.gov.br', 'www.nhs.uk', 'www.faa.gov', 'askthepilot.com', 'pubmed.ncbi.nlm.nih.gov'];
  for (const host of hosts) assert.ok(html.includes(`href="https://${host}/`), host);
  const body = html.slice(html.indexOf('<h2 id="why">'), html.indexOf('<section id="faq" class="faq">'));
  const paragraphs = [...body.matchAll(/<(p|li)>([\s\S]*?)<\/\1>/g)].map((m) => m[2]);
  assert.ok(paragraphs.length >= 12, `${paragraphs.length} paragraphs`);
  const named = /Ministério da Saúde|Manual MSD|NHS|FAA|Smith|meta-análise|estudo/;
  for (const p of paragraphs) assert.ok(named.test(p), `no source named: ${p.slice(0, 80)}`);
  // The sources list has every external link the text uses, and nothing the text does not use.
  const external = (h) => new Set([...h.matchAll(/href="(https:\/\/(?!apps\.apple\.com)[^"]+)"/g)].map((m) => m[1]));
  assert.deepEqual([...external(html.replace(sourcesList, ''))].filter((u) => !u.startsWith('https://jetcalm.app/')).sort(), [...external(sourcesList)].sort());
  assert.equal(external(sourcesList).size, 9);
});

test('Portuguese sources first, and every English one is marked "em inglês" in the list', () => {
  const items = [...sourcesList.matchAll(/<li>([\s\S]*?)<\/li>/g)].map((m) => m[1]);
  assert.equal(items.length, 9);
  const englishHosts = /www\.nhs\.uk|www\.faa\.gov|askthepilot\.com|pubmed\.ncbi\.nlm\.nih\.gov/;
  const isEnglish = items.map((li) => englishHosts.test(li));
  assert.deepEqual(isEnglish, [false, false, false, true, true, true, true, true, true]);
  items.forEach((li, i) => {
    assert.equal(li.includes('em inglês'), isEnglish[i], li.slice(0, 60));
    assert.equal(li.includes('hreflang="en" lang="en"'), isEnglish[i], li.slice(0, 60));
  });
  // And in the text: every paragraph that links an English page says so, or sits in a block that does.
  const body = html.slice(html.indexOf('<h2 id="why">'), html.indexOf('<section id="faq" class="faq">'));
  for (const [, p] of body.matchAll(/<p>([\s\S]*?)<\/p>/g)) {
    if (englishHosts.test(p)) assert.ok(/em inglês|estão em inglês/.test(p), `English source not marked: ${p.slice(0, 80)}`);
  }
});

test('the numbers are the trial abstract\'s, the same in the text and the FAQ', () => {
  const text = visible(html);
  assert.ok(text.includes('76% das pessoas dos dois grupos tratados estavam dispostas a pegar um voo, contra 20% do grupo que ficou na lista de espera'));
  assert.ok(text.includes('mais de 70% de quem respondeu'));
  assert.ok(text.includes('33 estudos randomizados'));
  const answer = (q) => faqOf(html).find((f) => f.q === q).a;
  const treated = answer('Existe tratamento para o medo de voar?');
  assert.ok(treated.includes('76%') && treated.includes('20%'));
  // The NHS exercise: 1 to 5 in, 1 to 5 out, at least 5 minutes.
  assert.ok(text.includes('contar de 1 a 5 ao inspirar e de 1 a 5 ao soltar o ar'));
  assert.ok(text.includes('Continue por pelo menos 5 minutos.'));
  assert.ok(answer('Como acalmar a ansiedade no avião?').includes('contando de 1 a 5 ao inspirar e de 1 a 5 ao soltar o ar, por pelo menos 5 minutos'));
  assert.ok(answer('Como perder o medo de avião?').includes('contando até 5, por pelo menos 5 minutos'));
  // Smith's forty feet, with the metres.
  assert.equal(text.match(/menos de quarenta pés, uns doze metros/g).length, 2);
});

test('when the fear is a phobia: CBT (TCC), exposure therapy, a doctor or a psychologist, and courses', () => {
  const part = visible(html.slice(html.indexOf('<h2 id="phobia">'), html.indexOf('<section id="faq" class="faq">')));
  for (const phrase of ['Terapia cognitivo-comportamental (TCC)', 'Terapia de exposição', 'converse com um médico ou um psicólogo', 'Existem cursos e grupos para quem tem medo de voar.', 'não com uma página da internet']) {
    assert.ok(part.includes(phrase), phrase);
  }
  // No course or airline is named: none of their pages was read.
  for (const name of ['LATAM', 'GOL', 'Azul', 'TAP', 'Voe Tranquilo', 'British Airways']) assert.ok(!visible(html).includes(name), name);
});

test('quotes stay short, no scripts or trackers', () => {
  const quotes = [...visible(html).matchAll(/[«“]([^»”]*)[»”]/g)].map((m) => m[1]);
  assert.ok(quotes.length >= 2);
  for (const q of quotes) assert.ok(q.trim().split(/\s+/).length <= 6, q);
  assert.ok(!/<script(?![^>]*application\/ld\+json)/.test(html), 'a script other than JSON-LD');
  assert.ok(!/gtag|googletagmanager|analytics|plausible|clarity|<iframe|<img[^>]+https?:/i.test(html));
  assert.ok(!/<link[^>]+rel="(stylesheet|icon)"[^>]+href="https?:/.test(html), 'a stylesheet or font from another site');
});

test('both sitemaps list it; the support page, the Portuguese forecast page, the FAQ writer and the README link to it', () => {
  assert.ok(read('sitemap.xml').includes(`<loc>${URL_}</loc>`));
  assert.ok(read('sitemap.txt').split('\n').includes(URL_));
  assert.ok(read('jetcalm/support.html').includes('<a href="pt/medo-de-voar/" hreflang="pt-BR" lang="pt-BR">'));
  assert.ok(read('jetcalm/pt/turbulencia-voo/index.html').includes('<a href="../medo-de-voar/">'));
  assert.ok(read('_tools/jetcalm-pages/faq.mjs').includes("'/jetcalm/pt/medo-de-voar/'"));
  assert.ok(read('README.md').includes(URL_));
});
