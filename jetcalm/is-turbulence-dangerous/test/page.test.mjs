// The turbulence questions page: no word that claims safety, accuracy or a guarantee (the app's
// rule), valid JSON-LD whose FAQPage equals the visible FAQ, the app's own level texts, the App
// Store button, short quotes, no trackers, both sitemaps and the links into it.
// Run: node --test jetcalm/is-turbulence-dangerous/test/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { faqLd, faqOf } from '../../../_tools/solei-pages/faq.mjs';
import { BANNED } from '../../../_tools/jetcalm-pages/pages.mjs';
import { withoutRedirect } from '../../../_tools/jetcalm-pages/redirect.mjs';

const root = new URL('../../../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');
// The page as jetcalm.app serves it: the old host's redirect block is checked by _tools/jetcalm-pages/domain.test.mjs.
const html = withoutRedirect(read('jetcalm/is-turbulence-dangerous/index.html'));
const URL_ = 'https://jetcalm.app/is-turbulence-dangerous/';
const visible = (h) => h.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, ' ');
const ldBlocks = () => [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => m[1]);

test('no "safe" (safely, safer, safety), "accurate" or "guarantee" in the text, title, description or markup', () => {
  const title = html.match(/<title>(.*?)<\/title>/)[1];
  const description = html.match(/<meta name="description" content="([^"]*)"/)[1];
  const og = [...html.matchAll(/<meta property="og:(?:title|description)" content="([^"]*)"/g)].map((m) => m[1]).join(' ');
  const text = `${visible(html)} ${title} ${description} ${og} ${ldBlocks().join(' ')}`.toLowerCase();
  for (const w of BANNED.en) assert.ok(!text.includes(w), `"${w}" appears on the page`);
});

test('every JSON-LD block parses, and the FAQPage says exactly what the visible FAQ says', () => {
  const blocks = ldBlocks();
  assert.ok(blocks.length >= 1);
  const parsed = blocks.map((b) => JSON.parse(b));
  const faq = parsed.find((b) => b['@type'] === 'FAQPage');
  assert.ok(faq, 'no FAQPage block');
  assert.deepEqual(faq, faqLd(html), 'run node _tools/jetcalm-pages/faq.mjs after editing the FAQ');
  const qs = faqOf(html);
  assert.ok(qs.length >= 6 && qs.length <= 10, `${qs.length} questions`);
  for (const { q, a } of qs) {
    assert.ok(q.endsWith('?'), q);
    assert.ok(a.length > 80, `short answer: ${q}`);
  }
  assert.equal(qs[0].q, 'Is turbulence dangerous?');
});

test('title fits in 60 characters and leads with the top search; canonical; one h1', () => {
  const title = html.match(/<title>(.*?)<\/title>/)[1];
  assert.ok(title.length <= 60, `${title.length} characters`);
  assert.ok(title.startsWith('Is turbulence dangerous?'));
  assert.ok(title.includes('What causes turbulence?'));
  assert.ok(html.includes(`<link rel="canonical" href="${URL_}">`));
  assert.equal(html.match(/<h1>/g).length, 1);
});

test('the level texts are the app\'s, word for word (Jetcalm/CLAUDE.md, tool/en_strings.py desc*)', () => {
  const levels = {
    l0: ['Calm', 'Nothing to notice, or an occasional gentle wobble.'],
    l1: ['Light', 'Small bumps, like a car on a gravel road. Drinks stay in the cup. Common.'],
    l2: ['Moderate', 'Clear bumps and some jolts. Drinks can spill and walking is awkward. The seatbelt sign is usually on.'],
    l3: ['Strong', 'Firm jolts that press you against the belt. Loose items move. Service stops. Uncommon.'],
    l4: ['Severe', 'Abrupt, large movements. Rare, and pilots plan routes to stay away from areas where it is forecast.'],
  };
  for (const [cls, [name, desc]] of Object.entries(levels)) {
    assert.ok(html.includes(`<tr><td><span class="lvl ${cls}"></span>${name}</td><td>${desc}</td></tr>`), name);
  }
  // The same table as the forecast page.
  const forecast = read('jetcalm/turbulence-forecast/index.html');
  for (const [cls, [name, desc]] of Object.entries(levels)) assert.ok(forecast.includes(`${name}</td><td>${desc}</td>`), `forecast page ${name}`);
});

test('App Store button with ct=web-questions, links to the forecast, map and tracker', () => {
  assert.ok(html.includes('<a class="store-btn" href="https://apps.apple.com/app/id6838153728?pt=126820905&amp;ct=web-questions&amp;mt=8" rel="noopener">Download Jetcalm on the App Store</a>'));
  for (const href of ['../turbulence-forecast/', '../turbulence-map/', '../turbulence-tracker/', '../', '../privacy.html']) {
    assert.ok(html.includes(`href="${href}"`), href);
  }
});

test('sources are linked, quotes stay under 15 words, no scripts or trackers', () => {
  for (const host of ['www.faa.gov', 'www.ntsb.gov', 'www.ecfr.gov', 'aviationweather.gov']) assert.ok(html.includes(`href="https://${host}/`), host);
  const quotes = [...visible(html).matchAll(/“([^”]*)”/g)].map((m) => m[1]);
  for (const q of quotes) assert.ok(q.trim().split(/\s+/).length < 15, q);
  assert.ok(!/<script(?![^>]*application\/ld\+json)/.test(html), 'a script other than JSON-LD');
  assert.ok(!/gtag|googletagmanager|analytics|plausible|clarity/i.test(html));
  assert.ok(!html.includes('—'), 'em dash');
});

test('both sitemaps list it, /jetcalm/ and the forecast page link to it', () => {
  assert.ok(read('sitemap.xml').includes(`<loc>${URL_}</loc>`));
  assert.ok(read('sitemap.txt').split('\n').includes(URL_));
  assert.ok(read('jetcalm/index.html').includes('href="is-turbulence-dangerous/"'));
  assert.ok(read('jetcalm/turbulence-forecast/index.html').includes('href="../is-turbulence-dangerous/"'));
});
