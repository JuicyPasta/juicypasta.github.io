// The turbulence anxiety page: no word that claims safety, accuracy or a guarantee (the app's
// rule), no cure or marketing words, nothing that says Jetcalm treats anything, valid JSON-LD
// whose FAQPage equals the visible FAQ, the questions people search, every health point linked to
// a source, the App Store button, short quotes, no trackers, both sitemaps and the links into it.
// Run: node --test jetcalm/turbulence-anxiety/test/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { faqLd, faqOf } from '../../../_tools/solei-pages/faq.mjs';
import { BANNED } from '../../../_tools/jetcalm-pages/pages.mjs';
import { withoutRedirect } from '../../../_tools/jetcalm-pages/redirect.mjs';

const root = new URL('../../../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');
// The page as jetcalm.app serves it: the old host's redirect block is checked by _tools/jetcalm-pages/domain.test.mjs.
const html = withoutRedirect(read('jetcalm/turbulence-anxiety/index.html'));
const URL_ = 'https://jetcalm.app/turbulence-anxiety/';
const visible = (h) => h.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, ' ');
const ldBlocks = () => [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => m[1]);
const title = html.match(/<title>(.*?)<\/title>/)[1];
const description = html.match(/<meta name="description" content="([^"]*)"/)[1];
const og = [...html.matchAll(/<meta property="og:(?:title|description)" content="([^"]*)"/g)].map((m) => m[1]).join(' ');
// Everything a reader or a search engine is shown.
const everything = `${visible(html)} ${title} ${description} ${og} ${ldBlocks().join(' ')}`;

test('no "safe" (safely, safer, safety), "accurate" or "guarantee" in the text, title, description or markup', () => {
  const text = everything.toLowerCase();
  for (const w of BANNED.en) assert.ok(!text.includes(w), `"${w}" appears on the page`);
});

test('no cure, no promise and no marketing words anywhere', () => {
  const words = [/\bcur(e|es|ed|ing)\b/, /\bheal(s|ed|ing)?\b/, /overcome/, /conquer/, /beat your/, /get rid of/, /eliminat/, /proven/, /clinically/,
    /instantly/, /forever/, /stress-free/, /worry-free/, /fear-free/, /peace of mind/, /amazing/, /ultimate/, /revolutionary/, /effortless/,
    /game-chang/, /life-chang/, /\bbest\b/, /#1/, /never be afraid/, /nothing to (fear|worry)/, /\bscience-backed\b/, /\bdoctor-approved\b/];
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
  const claim = /treat|therap|calm(s|ing|er)?\b|reduc|reliev|\beas(e|es|ier)\b|help|anxi|fear|phobia|panic|nerv|medic|health|doctor|stress|worr/i;
  for (const s of sentences) {
    if (/^Jetcalm is not affiliated with /.test(s)) continue; // the note card
    assert.ok(!claim.test(s.replace(/Jetcalm/g, '')), `claim about the app: ${s}`);
  }
  assert.ok(visible(html).includes("I built Jetcalm for that: it's a forecast so you know what to expect."));
  assert.ok(visible(html).includes('Jetcalm is a forecast so you know what to expect.'));
  assert.ok(visible(html).includes('A forecast can be wrong, and a forecast is not a treatment for anxiety or a fear of flying.'));
  assert.ok(visible(html).includes('General information, not medical advice.'));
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

test('the FAQ asks what people search (Keyword Planner 2026-11-29)', () => {
  const qs = faqOf(html).map(({ q }) => q.toLowerCase()).join(' | ');
  for (const phrase of ['deal with turbulence anxiety', 'calm flight anxiety', 'scared of turbulence', 'fear of flying tips', 'fear of flying a phobia', 'fear of flying be treated']) {
    assert.ok(qs.includes(phrase), phrase);
  }
  const text = visible(html).toLowerCase();
  for (const phrase of ['turbulence anxiety', 'fear of flying', 'flight anxiety', 'scared of turbulence']) assert.ok(text.includes(phrase), phrase);
});

test('title fits in 60 characters and leads with the searches; description answers first; canonical; one h1', () => {
  assert.ok(title.length <= 60, `${title.length} characters`);
  assert.ok(title.startsWith('Turbulence anxiety and fear of flying'));
  assert.ok(description.length <= 160, `${description.length} characters`);
  assert.ok(description.startsWith('What helps with turbulence anxiety: a fastened seatbelt'));
  assert.ok(html.includes(`<link rel="canonical" href="${URL_}">`));
  assert.ok(html.includes(`<meta property="og:url" content="${URL_}">`));
  assert.equal(html.match(/<h1>/g).length, 1);
});

test('the sections: what it is (with the link to the questions page), on the day, more than nerves, FAQ', () => {
  const order = ['<h2 id="why">', '<h2 id="on-the-day">', '<h3 id="seatbelt">', '<h3 id="seat">', '<h3 id="breathing">', '<h3 id="forecast">',
    '<h2 id="phobia">', '<h3 id="treatment">', '<h3 id="courses">', '<section id="faq" class="faq">', '<section class="app-cta card">', '<h2 id="sources">'];
  let at = -1;
  for (const mark of order) {
    const i = html.indexOf(mark);
    assert.ok(i > at, `${mark} missing or out of order`);
    at = i;
  }
  const why = html.slice(html.indexOf('<h2 id="why">'), html.indexOf('<h2 id="on-the-day">'));
  assert.equal(why.match(/<p>/g).length, 1, 'one paragraph on what turbulence is');
  assert.ok(why.includes('<a href="../is-turbulence-dangerous/">Is turbulence dangerous?</a>'));
  // The details live on the questions page: none of its accident numbers are repeated here.
  for (const n of ['111', '123', '2.5 g', 'NTSB']) assert.ok(!visible(html).includes(n), n);
});

test('App Store button with ct=web-anxiety, links to the forecast, the questions page and the rest', () => {
  assert.ok(html.includes('<a class="store-btn" href="https://apps.apple.com/app/id6838153728?pt=126820905&amp;ct=web-anxiety&amp;mt=8" rel="noopener">Download Jetcalm on the App Store</a>'));
  assert.equal(html.match(/apps\.apple\.com/g).length, 1);
  for (const href of ['../turbulence-forecast/', '../is-turbulence-dangerous/', '../turbulence-map/', '../turbulence-tracker/', '../', '../privacy.html']) {
    assert.ok(html.includes(`href="${href}"`), href);
  }
  assert.ok(html.slice(html.indexOf('<h3 id="forecast">'), html.indexOf('<h2 id="phobia">')).includes('href="../turbulence-forecast/"'));
});

test('every health point names its source: each paragraph outside the FAQ and the app card links or names one', () => {
  const sources = { 'www.nhs.uk': 'NHS', 'medlineplus.gov': 'MedlinePlus', 'www.faa.gov': 'FAA', 'askthepilot.com': 'Smith', 'pubmed.ncbi.nlm.nih.gov': 'trial' };
  for (const host of Object.keys(sources)) assert.ok(html.includes(`href="https://${host}/`), host);
  const body = html.slice(html.indexOf('<h2 id="why">'), html.indexOf('<section id="faq" class="faq">'));
  const paragraphs = [...body.matchAll(/<(p|li)>([\s\S]*?)<\/\1>/g)].map((m) => m[2]);
  assert.ok(paragraphs.length >= 12, `${paragraphs.length} paragraphs`);
  const named = /NHS|MedlinePlus|FAA|Smith|meta-analysis|trial/;
  for (const p of paragraphs) assert.ok(named.test(p), `no source named: ${p.slice(0, 80)}`);
  // The sources list has every external link the text uses, and nothing the text does not use.
  const list = html.slice(html.indexOf('<ul class="sources">'), html.indexOf('</ul>', html.indexOf('<ul class="sources">')));
  const external = (h) => new Set([...h.matchAll(/href="(https:\/\/(?!apps\.apple\.com)[^"]+)"/g)].map((m) => m[1]));
  assert.deepEqual([...external(html.replace(list, ''))].filter((u) => !u.startsWith('https://jetcalm.app/')).sort(), [...external(list)].sort());
  assert.equal(external(list).size, 7);
});

test('the numbers are the trial abstract\'s, the same in the text and the FAQ', () => {
  const text = visible(html);
  assert.ok(text.includes('76% of both treated groups were willing to take a flight, against 20% of the group still on the waiting list'));
  assert.ok(text.includes('more than 70% of those who answered the follow-up'));
  assert.ok(text.includes('33 randomized studies'));
  const treated = faqOf(html).find(({ q }) => q === 'Can fear of flying be treated?').a;
  assert.ok(treated.includes('76%') && treated.includes('20%'));
  // The NHS exercise: 1 to 5 in, 1 to 5 out, at least 5 minutes.
  assert.ok(text.includes('count from 1 to 5 on the way in and from 1 to 5 on the way out'));
  assert.ok(text.includes('Keep going for at least 5 minutes.'));
  const answer = (q) => faqOf(html).find((f) => f.q === q).a;
  assert.ok(answer('How do I calm flight anxiety?').includes('counting 1 to 5 in and 1 to 5 out, for at least 5 minutes'));
  assert.ok(answer('How do I deal with turbulence anxiety?').includes('counting to 5 each way, for at least 5 minutes'));
  assert.ok(answer('How do I calm flight anxiety?').includes('after 3pm'));
});

test('quotes stay under 15 words, no scripts or trackers', () => {
  const quotes = [...visible(html).matchAll(/“([^”]*)”/g)].map((m) => m[1]);
  for (const q of quotes) assert.ok(q.trim().split(/\s+/).length < 15, q);
  assert.ok(!/<script(?![^>]*application\/ld\+json)/.test(html), 'a script other than JSON-LD');
  assert.ok(!/gtag|googletagmanager|analytics|plausible|clarity|<iframe|<img[^>]+https?:/i.test(html));
  assert.ok(!/<link[^>]+href="https?:\/\/(?!jetcalm\.app)/.test(html), 'a stylesheet or font from another site');
});

test('both sitemaps list it; /jetcalm/, the questions page and the FAQ writer link to it', () => {
  assert.ok(read('sitemap.xml').includes(`<loc>${URL_}</loc>`));
  assert.ok(read('sitemap.txt').split('\n').includes(URL_));
  assert.ok(read('jetcalm/index.html').includes('href="turbulence-anxiety/"'));
  assert.ok(read('jetcalm/is-turbulence-dangerous/index.html').includes('href="../turbulence-anxiety/"'));
  assert.ok(read('_tools/jetcalm-pages/faq.mjs').includes("'/jetcalm/turbulence-anxiety/'"));
  assert.ok(read('README.md').includes(URL_));
});

test('the Italian version (/jetcalm/it/paura-di-volare/): hreflang en, it and x-default, and an Italiano link', () => {
  // The Italian page's own checks, and the same tags from its side: jetcalm/it/paura-di-volare/test/.
  const it = 'https://jetcalm.app/it/paura-di-volare/';
  assert.ok(html.includes(`<link rel="alternate" hreflang="en" href="${URL_}">`));
  assert.ok(html.includes(`<link rel="alternate" hreflang="it" href="${it}">`));
  assert.ok(html.includes(`<link rel="alternate" hreflang="x-default" href="${URL_}">`));
  assert.ok(html.includes('<a href="../it/paura-di-volare/" hreflang="it" lang="it">Italiano</a>'));
  assert.ok(read('jetcalm/it/paura-di-volare/index.html').includes(`<link rel="alternate" hreflang="en" href="${URL_}">`));
});
