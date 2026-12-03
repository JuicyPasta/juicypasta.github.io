// The translated forecast pages (es, pt, de, fr, it; _tools/jetcalm-pages/pages.mjs): every word the
// script writes comes from the page, in that language, with the English placeholders; hreflang both
// ways; FAQ markup equals the visible FAQ; no banned words; the App Store button; both sitemaps.
// Run: node --test jetcalm/turbulence-forecast/test/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { EN } from '../strings.js';
import { PAGES, ENGLISH, address, BANNED } from '../../../_tools/jetcalm-pages/pages.mjs';
import { faqOf } from '../../../_tools/solei-pages/faq.mjs';

const root = new URL('../../../', import.meta.url);
const read = (path) => readFileSync(new URL(path.replace(/^\//, ''), root), 'utf8');
const html = (page) => read(`${page.path}index.html`);
const strings = (h) => JSON.parse(h.match(/<script type="application\/json" id="forecast-strings">([\s\S]*?)<\/script>/)[1]);
const placeholders = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
const visible = (h) => h.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, ' ');
const fold = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
// Keys whose English value is also right in that language.
const SAME = { es: ['durMin', 'durH', 'durHm', 'tick', 'share'], pt: ['durMin', 'durH', 'durHm', 'tick', 'share'], fr: ['durMin', 'durH', 'durHm', 'tick'], de: ['tick'], it: ['durMin', 'durH', 'durHm', 'tick', 'share'] };
// flight.leg ("{from} → {to}") reads the same everywhere.
const SAME_FLIGHT = ['leg'];

test('every key the script uses is translated, with the same placeholders', () => {
  const used = new Set([...read('/jetcalm/turbulence-forecast/app.js').matchAll(/\bT\.(\w+)/g)].map((m) => m[1]));
  for (const k of used) assert.ok(k in EN, `app.js uses T.${k}, which strings.js lacks`);
  for (const page of PAGES) {
    const t = strings(html(page));
    assert.equal(t.locale, page.locale, page.path);
    for (const k of Object.keys(t)) assert.ok(k in EN, `${page.path}: unknown key ${k}`);
    for (const k of Object.keys(EN)) {
      if (SAME[page.lang].includes(k)) continue;
      assert.ok(k in t, `${page.path}: ${k} not translated`);
      const en = EN[k];
      const mine = t[k];
      if (typeof en === 'string') {
        // Kilometres only outside English: no miles.
        assert.deepEqual(placeholders(mine), k === 'distance' ? ['km'] : placeholders(en), `${page.path}: ${k}`);
        if (!['aboutHref'].includes(k)) assert.notEqual(mine, en, `${page.path}: ${k} is still English`);
      } else if (Array.isArray(en)) {
        assert.equal(mine.length, en.length, `${page.path}: ${k}`);
      } else if (k !== 'places') {
        for (const sub of Object.keys(en)) {
          if (k === 'flight' && SAME_FLIGHT.includes(sub) && !(sub in mine)) continue;
          assert.ok(sub in mine, `${page.path}: ${k}.${sub}`);
          assert.deepEqual(placeholders(mine[sub]), placeholders(en[sub]), `${page.path}: ${k}.${sub}`);
        }
      }
    }
  }
});

test('level names and texts are the app\'s own and match the levels table', () => {
  for (const page of PAGES) {
    const h = html(page);
    const t = strings(h);
    for (let i = 0; i < 5; i++) {
      assert.ok(h.includes(`<span class="lvl l${i}"></span>${t.levels[i]}</td><td>${t.descriptions[i]}</td>`), `${page.path}: level ${i}`);
    }
    assert.ok(h.includes(`<span class="lvl gap"></span>${t.noData}</td><td>${t.noDataDescription}</td>`), `${page.path}: no data`);
  }
});

test('no word that claims safety, accuracy or a guarantee', () => {
  for (const page of PAGES) {
    const h = html(page);
    const text = `${visible(h)} ${JSON.stringify(strings(h))} ${h.match(/<title>(.*?)<\/title>/)[1]} ${h.match(/<meta name="description" content="([^"]*)"/)[1]}`.toLowerCase();
    for (const w of BANNED[page.lang]) assert.ok(!text.includes(w), `${page.path}: "${w}"`);
    for (const w of BANNED.en) assert.ok(!text.includes(w), `${page.path}: "${w}"`);
  }
});

test('hreflang: each page lists all six and x-default (English), both ways; canonical is itself', () => {
  const all = [ENGLISH, ...PAGES];
  for (const page of all) {
    const h = html(page);
    assert.ok(h.includes(`<link rel="canonical" href="${address(page)}">`), page.path);
    for (const other of all) assert.ok(h.includes(`<link rel="alternate" hreflang="${other.hreflang}" href="${address(other)}">`), `${page.path} -> ${other.lang}`);
    assert.ok(h.includes(`<link rel="alternate" hreflang="x-default" href="${address(ENGLISH)}">`), page.path);
  }
});

test('FAQPage markup says what the visible FAQ says', () => {
  for (const page of PAGES) {
    const h = html(page);
    const blocks = [...h.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
    const faq = blocks.find((b) => b['@type'] === 'FAQPage');
    assert.ok(faq, page.path);
    const shown = faqOf(h);
    assert.equal(shown.length, 6, page.path);
    assert.deepEqual(faq.mainEntity.map((q) => [q.name, q.acceptedAnswer.text]), shown.map(({ q, a }) => [q, a]), page.path);
  }
});

test('the page runs the English page\'s code, loads nothing else and tracks nothing', () => {
  for (const page of PAGES) {
    const h = html(page);
    const scripts = [...h.matchAll(/<script[^>]*\bsrc="([^"]+)"/g)].map((m) => m[1]);
    assert.deepEqual(scripts, ['../../turbulence-forecast/app.js'], page.path);
    assert.ok(!/gtag|googletagmanager|google-analytics|plausible|umami|facebook\.net|cookie consent/i.test(h), page.path);
    assert.ok(h.includes('href="../../turbulence-forecast/page.css"'), page.path);
  }
});

test('App Store button and FAQ link: the app\'s listing, campaign web-<lang>', () => {
  for (const page of PAGES) {
    const h = html(page);
    assert.ok(h.includes(`<a class="store-btn" href="https://apps.apple.com/app/id6838153728?pt=126820905&amp;ct=web-${page.lang}&amp;mt=8" rel="noopener">`), page.path);
    assert.ok(h.includes(`href="https://apps.apple.com/app/id6838153728?pt=126820905&amp;ct=web-${page.lang}-faq&amp;mt=8"`), page.path);
  }
});

test('both sitemaps list every page, and the support page links them', () => {
  const xml = read('/sitemap.xml');
  const txt = read('/sitemap.txt').split('\n');
  // The home page is the app's landing page since 2026-12-03; the links to the translated pages moved to support.html with the FAQ.
  const index = read('/jetcalm/support.html');
  for (const page of PAGES) {
    assert.ok(xml.includes(`<loc>${address(page)}</loc>`), page.path);
    assert.ok(txt.includes(address(page)), page.path);
    assert.ok(index.includes(`href="${page.path.replace('/jetcalm/', '')}"`), page.path);
  }
});

test('local city names point at airports the list has', () => {
  const airports = JSON.parse(read('/jetcalm/turbulence-forecast/airports.json')).a;
  for (const page of PAGES) {
    for (const [local, english] of Object.entries(strings(html(page)).places)) {
      const en = fold(english);
      assert.ok(airports.some((a) => fold(a[2]).startsWith(en) || fold(a[1]).startsWith(en)), `${page.path}: ${local} -> ${english}`);
    }
  }
});
