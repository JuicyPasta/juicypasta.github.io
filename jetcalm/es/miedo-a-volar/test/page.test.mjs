// The Spanish turbulence anxiety page (/jetcalm/es/miedo-a-volar/), the same checks as the English,
// Italian, Portuguese, German and French ones (jetcalm/turbulence-anxiety/test/,
// jetcalm/fr/peur-de-l-avion/test/): no word that claims safety, accuracy or a guarantee in Spanish or
// English, no cure or marketing words, nothing that says Jetcalm treats anything, FAQPage markup equal
// to the visible FAQ, the questions people search in Spanish, every health point linked to a source
// (English sources marked "en inglés"), the App Store button, short quotes, no trackers, hreflang both
// ways, both sitemaps and the links into it.
// Run: node --test jetcalm/es/miedo-a-volar/test/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { faqLd, faqOf } from '../../../../_tools/solei-pages/faq.mjs';
import { BANNED } from '../../../../_tools/jetcalm-pages/pages.mjs';
import { withoutRedirect } from '../../../../_tools/jetcalm-pages/redirect.mjs';

const root = new URL('../../../../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');
// The page as jetcalm.app serves it: the old host's redirect block is checked by _tools/jetcalm-pages/domain.test.mjs.
const html = withoutRedirect(read('jetcalm/es/miedo-a-volar/index.html'));
const english = read('jetcalm/turbulence-anxiety/index.html');
const URL_ = 'https://jetcalm.app/es/miedo-a-volar/';
const EN_URL = 'https://jetcalm.app/turbulence-anxiety/';
// Every language the anxiety page exists in: hreflang code, URL, file. A new language is added here.
const VERSIONS = [
  ['en', EN_URL, 'jetcalm/turbulence-anxiety/index.html'],
  ['it', 'https://jetcalm.app/it/paura-di-volare/', 'jetcalm/it/paura-di-volare/index.html'],
  ['pt-BR', 'https://jetcalm.app/pt/medo-de-voar/', 'jetcalm/pt/medo-de-voar/index.html'],
  ['de', 'https://jetcalm.app/de/flugangst/', 'jetcalm/de/flugangst/index.html'],
  ['fr', 'https://jetcalm.app/fr/peur-de-l-avion/', 'jetcalm/fr/peur-de-l-avion/index.html'],
  ['es', URL_, 'jetcalm/es/miedo-a-volar/index.html'],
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

test('no seguro/segura, preciso/precisa, garantiz-, exacto/exacta (or the English safe, accurate, guarantee) anywhere', () => {
  // Substrings: so no "asegura", "seguramente", "precisamente" or "exactamente" either, and the belt is "el cinturón".
  const text = everything.toLowerCase();
  for (const w of [...BANNED.es, ...BANNED.en]) assert.ok(!text.includes(w), `"${w}" appears on the page`);
  assert.ok(!/segurid|garant/.test(text), 'a safety or guarantee word');
});

test('no cure (cura, curar, sanar), no promise and no marketing words anywhere', () => {
  const words = [/(?<!\p{L})cura/u, /sanar/, /superar/, /supera(?!\p{L})/u, /vencer/, /vence(?!\p{L})/u, /acabar con/, /adiós al/, /para siempre/, /nunca más/, /definitiv/, /de una vez/,
    /milagro/, /infalible/, /increíble/, /extraordinari/, /revolucion/, /inmediat/, /instantáne/, /al instante/, /sin estrés/, /sin miedo/, /sin temor/,
    /sin ansiedad/, /clínicamente/, /científicamente/, /demostrad/, /comprobad/, /(?<!\p{L})(el|la|los|las) mejor(es)?(?!\p{L})/u, /#1/, /nada que temer/, /no hay motivo/,
    /promet/, /promesa/];
  const text = everything.toLowerCase();
  for (const w of words) assert.ok(!w.test(text), `${w} matches on the page`);
  // "perder el miedo" is what people search ("cómo perder el miedo a volar", 110 a month): it appears in two
  // FAQ questions (visible and in the markup), never as a promise.
  assert.equal(text.split('perder el miedo').length - 1, 4);
  for (const q of ['¿cómo perder el miedo a volar?', '¿hay cursos para perder el miedo a volar?']) assert.equal(text.split(q).length - 1, 2, q);
  assert.ok(!/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(html), 'emoji');
  assert.ok(!html.includes('—') && !html.includes('–'), 'em or en dash');
  assert.ok(!html.includes('!'.concat('<')) && !/\w!(\s|<)/.test(visible(html)) && !html.includes('¡'), 'exclamation mark');
});

test('Jetcalm is only ever a forecast: no sentence about it says it treats, calms or reduces anything', () => {
  // Sentence by sentence inside each block of text (and the title, the descriptions and the FAQ markup's answers).
  const blocks = [...html.matchAll(/<(p|li|h1|h2|h3|td|th)\b[^>]*>([\s\S]*?)<\/\1>/g)].map((m) => visible(m[2]));
  blocks.push(title, description, og, ...JSON.parse(ldBlocks()[0]).mainEntity.map((q) => `${q.name} ${q.acceptedAnswer.text}`));
  const sentences = blocks.flatMap((b) => b.replace(/\s+/g, ' ').trim().split(/(?<=[.?!])\s+/)).filter((s) => /jetcalm|\bapp\b/i.test(s));
  assert.ok(sentences.length >= 6, `${sentences.length} sentences about the app`);
  const claim = /trat|terap|calm|alivi|reduc|disminu|ayud|miedo|ansi|angust|fobi|pánic|nervi|médic|medic|salud|psicólog|estrés|preocup|tranquil|relaj|mejor|cura|sana|temor/i;
  for (const s of sentences) {
    if (/^Jetcalm no está vinculada a ninguna aerolínea, /.test(s)) continue; // the note card
    assert.ok(!claim.test(s.replace(/Jetcalm/g, '')), `claim about the app: ${s}`);
  }
  const text = visible(html);
  assert.ok(text.includes('Para eso hice Jetcalm: es un pronóstico para que sepas qué esperar.'));
  assert.ok(text.includes('Jetcalm es un pronóstico para que sepas qué esperar.'));
  assert.ok(text.includes('Un pronóstico puede fallar, y un pronóstico no es un tratamiento para la ansiedad ni para el miedo a volar.'));
  assert.ok(text.includes('Información general, no es un consejo médico.'));
});

test('the app is in Spanish: the page says so wherever it describes the app, and never that it is in English', () => {
  const forecast = part('<h3 id="forecast">', '<h2 id="phobia">');
  const cta = part('<section class="app-cta card">', '<h2 id="sources">');
  for (const p of [forecast, cta]) {
    assert.ok(p.includes('La app está en español.'));
    assert.ok(!/inglés|English/.test(visible(p)));
  }
  assert.ok(!/app (está|es)[^.]*inglés|solo en inglés|todavía no está en español|por ahora/i.test(visible(html)));
});

test('"tú" throughout, like the Spanish forecast page, never "usted"', () => {
  const text = visible(html);
  assert.ok(/(?<!\p{L})tu vuelo(?!\p{L})/u.test(text) && /(?<!\p{L})habla con tu médico(?!\p{L})/u.test(text));
  assert.ok(!/(?<!\p{L})(usted|ustedes|su vuelo|su médico|hable|respire|mire)(?!\p{L})/iu.test(text), 'an "usted" form');
  assert.ok(/(?<!\p{L})tu vuelo(?!\p{L})/u.test(visible(read('jetcalm/es/turbulencias-vuelo/index.html'))));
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
    assert.ok(q.startsWith('¿') && q.endsWith('?'), q);
    assert.ok(a.length > 80, `short answer: ${q}`);
    assert.ok(!/jetcalm|\bapp\b/i.test(a), `the app is not an answer to a health question: ${q}`);
  }
});

test('the FAQ asks what people search in Spanish (Keyword Planner 2026-11-30: miedo a volar 880, cómo perder el miedo a volar 110, miedo al avión 90)', () => {
  const qs = faqOf(html).map(({ q }) => q.toLowerCase()).join(' | ');
  for (const phrase of ['cómo perder el miedo a volar', 'ansiedad en el avión', 'miedo las turbulencias', 'miedo al avión es una fobia', 'tratamiento para el miedo a volar', 'cursos para perder el miedo a volar']) {
    assert.ok(qs.includes(phrase), phrase);
  }
  const text = visible(html).toLowerCase();
  for (const phrase of ['miedo a volar', 'miedo al avión', 'turbulencias', 'aviofobia', 'aerofobia']) assert.ok(text.includes(phrase), phrase);
});

test('Spanish page: lang, title in 60 characters leading with the search, description, canonical, one h1', () => {
  assert.ok(html.startsWith('<!doctype html>\n<html lang="es">'));
  assert.ok(html.includes('<meta property="og:locale" content="es_ES">'));
  assert.ok(title.length <= 60, `${title.length} characters`);
  assert.equal(title, 'Miedo a volar y turbulencias: qué ayuda de verdad');
  assert.ok(html.includes(`<h1>${title}</h1>`));
  assert.ok(description.length <= 160, `${description.length} characters`);
  assert.ok(description.startsWith('Qué ayuda con el miedo a volar y a las turbulencias: el cinturón'));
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
    if (file !== 'jetcalm/es/miedo-a-volar/index.html') {
      assert.ok(/href="(\.\.\/)+es\/miedo-a-volar\/" hreflang="es" lang="es">Español<\/a>/.test(page), `${file}: an Español link`);
    }
    // Every version links every other one.
    assert.equal(page.match(/<p class="langs">(.*?)<\/p>/)[1].match(/<a /g).length, VERSIONS.length - 1, file);
  }
  const alternates = [...html.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)">/g)].map((m) => m[1]);
  assert.deepEqual(alternates, [...VERSIONS.map(([code]) => code), 'x-default']);
  const langs = html.match(/<p class="langs">(.*?)<\/p>/)[1];
  assert.ok(langs.startsWith('También en: <a href="../../turbulence-anxiety/" hreflang="en" lang="en">English</a> · <a href="../../it/paura-di-volare/" hreflang="it" lang="it">Italiano</a> · <a href="../../pt/medo-de-voar/" hreflang="pt-BR" lang="pt-BR">Português</a> · <a href="../../de/flugangst/" hreflang="de" lang="de">Deutsch</a> · <a href="../../fr/peur-de-l-avion/" hreflang="fr" lang="fr">Français</a>'));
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
  assert.ok(why.includes('<a href="../../is-turbulence-dangerous/" hreflang="en" lang="en">Is turbulence dangerous?</a> (en inglés)'));
  // The details live on the questions page: none of its accident numbers are repeated here.
  for (const n of ['111', '123', '2,5 g', 'NTSB']) assert.ok(!visible(html).includes(n), n);
});

test('App Store button with ct=web-es-anxiety, the Spanish forecast page for the forecast, and the rest', () => {
  assert.ok(html.includes('<a class="store-btn" href="https://apps.apple.com/app/id6838153728?pt=126820905&amp;ct=web-es-anxiety&amp;mt=8" rel="noopener">Descargar Jetcalm en el App Store</a>'));
  assert.equal(html.match(/apps\.apple\.com/g).length, 1);
  for (const href of ['../turbulencias-vuelo/', '../../turbulence-anxiety/', '../../it/paura-di-volare/', '../../pt/medo-de-voar/', '../../de/flugangst/', '../../fr/peur-de-l-avion/',
    '../../is-turbulence-dangerous/', '../../turbulence-map/', '../../turbulence-tracker/', '../../', '../../privacy.html', '../../style.css', '../../turbulence-forecast/page.css', '../../icon.png']) {
    assert.ok(html.includes(`href="${href}"`), href);
  }
  // The forecast is the Spanish one everywhere: the English forecast page is not linked.
  assert.ok(!html.includes('href="../../turbulence-forecast/"'));
  assert.ok(part('<h3 id="forecast">', '<h2 id="phobia">').includes('href="../turbulencias-vuelo/"'));
  assert.ok(part('<div class="card">', '<h2 id="why">').includes('href="../turbulencias-vuelo/"'));
});

test('every relative link resolves to a file in the repo', () => {
  for (const [, href] of html.matchAll(/(?:href|src)="(\.\.[^"#]*)"/g)) {
    const path = new URL(href, new URL('jetcalm/es/miedo-a-volar/', root));
    assert.doesNotThrow(() => readFileSync(href.endsWith('/') ? new URL('index.html', path) : path), href);
  }
});

test('every health point names its source: each paragraph outside the FAQ and the app card links or names one', () => {
  const hosts = ['www.msdmanuals.com', 'medlineplus.gov', 'www.clinicbarcelona.org', 'www.nhs.uk', 'www.faa.gov', 'askthepilot.com', 'pubmed.ncbi.nlm.nih.gov'];
  for (const host of hosts) assert.ok(html.includes(`href="https://${host}/`), host);
  const body = part('<h2 id="why">', '<section id="faq" class="faq">');
  const paragraphs = [...body.matchAll(/<(p|li)>([\s\S]*?)<\/\1>/g)].map((m) => m[2]);
  assert.ok(paragraphs.length >= 12, `${paragraphs.length} paragraphs`);
  const named = /Manual MSD|MedlinePlus|Hospital Clínic|NHS|FAA|Smith|metaanálisis|estudio/;
  for (const p of paragraphs) assert.ok(named.test(p), `no source named: ${p.slice(0, 80)}`);
  // The sources list has every external link the text uses, and nothing the text does not use.
  const external = (h) => new Set([...h.matchAll(/href="(https:\/\/(?!apps\.apple\.com)[^"]+)"/g)].map((m) => m[1]));
  assert.deepEqual([...external(html.replace(sourcesList, ''))].filter((u) => !u.startsWith('https://jetcalm.app/')).sort(), [...external(sourcesList)].sort());
  assert.equal(external(sourcesList).size, 10);
});

test('Spanish-language sources first, and every English one is marked "en inglés" in the list', () => {
  const items = [...sourcesList.matchAll(/<li>([\s\S]*?)<\/li>/g)].map((m) => m[1]);
  assert.equal(items.length, 10);
  const englishHosts = /www\.nhs\.uk|www\.faa\.gov|askthepilot\.com|pubmed\.ncbi\.nlm\.nih\.gov/;
  const isEnglish = items.map((li) => englishHosts.test(li));
  assert.deepEqual(isEnglish, [false, false, false, false, true, true, true, true, true, true]);
  items.forEach((li, i) => {
    assert.equal(li.includes('en inglés'), isEnglish[i], li.slice(0, 60));
    assert.equal(li.includes('hreflang="en" lang="en"'), isEnglish[i], li.slice(0, 60));
  });
  // Each Spanish source says when it was reviewed or read.
  assert.ok(sourcesList.includes('revisión completa de abril de 2026'));
  assert.equal(sourcesList.match(/leída el 30 de noviembre de 2026/g).length, 3);
  // And in the text: the paragraphs that lean on an English page say so.
  for (const [from, to] of [['<h2 id="why">', '<h2 id="on-the-day">'], ['<h3 id="seatbelt">', '<h3 id="seat">'], ['<h3 id="seat">', '<h3 id="breathing">'],
    ['<h3 id="breathing">', '<h3 id="caffeine">'], ['<h3 id="caffeine">', '<h3 id="forecast">'], ['<h3 id="treatment">', '<h3 id="courses">'], ['<h3 id="courses">', '<section id="faq" class="faq">']]) {
    assert.ok(part(from, to).includes('en inglés'), from);
  }
});

test('the numbers are the trial abstract\'s, the same in the text and the FAQ', () => {
  const text = visible(html);
  assert.ok(text.includes('el 76 % de las personas de los dos grupos tratados estaba dispuesto a tomar un vuelo, frente al 20 % del grupo en lista de espera'));
  assert.ok(text.includes('más del 70 % de quienes respondieron'));
  assert.ok(text.includes('33 estudios aleatorizados'));
  const answer = (q) => faqOf(html).find((f) => f.q === q).a;
  const treated = answer('¿Hay tratamiento para el miedo a volar?');
  assert.ok(treated.includes('76 %') && treated.includes('20 %'));
  // The NHS exercise: 1 to 5 in, 1 to 5 out, at least 5 minutes.
  assert.ok(text.includes('contar de 1 a 5 al inspirar y de 1 a 5 al soltar el aire'));
  assert.ok(text.includes('Sigue al menos 5 minutos.'));
  assert.ok(answer('¿Cómo calmar la ansiedad en el avión?').includes('contando de 1 a 5 al inspirar y de 1 a 5 al soltar el aire, al menos 5 minutos'));
  assert.ok(answer('¿Cómo perder el miedo a volar?').includes('contando hasta 5, al menos 5 minutos'));
  // Smith's forty feet, with the metres.
  assert.equal(text.match(/menos de cuarenta pies, unos doce metros/g).length, 2);
  // The MSD Manual's six months.
  assert.ok(answer('¿El miedo al avión es una fobia?').includes('lleva 6 meses o más'));
  assert.ok(text.includes('después de las 15:00'));
});

test('when the fear is a phobia: CBT, exposure therapy, a doctor or a psychologist, and courses', () => {
  const text = visible(part('<h2 id="phobia">', '<section id="faq" class="faq">'));
  for (const phrase of ['Terapia cognitivo-conductual (TCC)', 'Terapia de exposición', 'habla con tu médico o con un psicólogo',
    'Existen cursos para personas con miedo a volar.', 'no con una página web']) {
    assert.ok(text.includes(phrase), phrase);
  }
  // No course or airline is named: none of their pages was read.
  for (const name of ['Iberia', 'Vueling', 'Air Europa', 'Volotea', 'Ryanair', 'easyJet', 'Aeroméxico', 'Avianca', 'LATAM', 'Aerolíneas Argentinas']) assert.ok(!visible(html).includes(name), name);
});

test('two short quotes, no scripts or trackers', () => {
  const quotes = [...visible(html).matchAll(/«\s*([^»]*?)\s*»/g)].map((m) => m[1]);
  assert.deepEqual(quotes, ['tratamiento de elección', 'de primera elección']);
  for (const q of quotes) assert.ok(q.trim().split(/\s+/).length <= 6, q);
  assert.ok(!/<script(?![^>]*application\/ld\+json)/.test(html), 'a script other than JSON-LD');
  assert.ok(!/\bgtag\b|googletagmanager|analytics|plausible|clarity|<iframe|<img[^>]+https?:/i.test(html));
  assert.ok(!/<link[^>]+rel="(stylesheet|icon)"[^>]+href="https?:/.test(html), 'a stylesheet or font from another site');
});

test('both sitemaps list it; the support page, the Spanish forecast page and the FAQ writer link to it', () => {
  assert.ok(read('sitemap.xml').includes(`<loc>${URL_}</loc>`));
  assert.ok(read('sitemap.txt').split('\n').includes(URL_));
  assert.ok(read('jetcalm/support.html').includes('<a href="es/miedo-a-volar/" hreflang="es" lang="es">'));
  assert.ok(read('jetcalm/es/turbulencias-vuelo/index.html').includes('href="../miedo-a-volar/"'));
  assert.ok(read('_tools/jetcalm-pages/faq.mjs').includes("'/jetcalm/es/miedo-a-volar/'"));
});
