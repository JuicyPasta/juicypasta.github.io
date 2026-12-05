// node --test _tools/jetcalm-accuracy/scorecard.test.mjs
// The scorecard page: every number comes from the summary, the visible FAQ equals the FAQPage
// markup, no claim words, no trackers, and a summary that is thin or broken is refused.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { figures, render, faq, PAGE, URL_ } from './scorecard.mjs';
import { block as redirectBlock } from '../jetcalm-pages/redirect.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const row = (none, light, lm, moderate, severe) => ({ none, light, 'light-moderate': lm, moderate, severe });
const block = (n) => ({
  n, agree_rate: 0.517, within_range_rate: 0.687, median_lead_hours: 6.0,
  any_turbulence: { reports: 800, hit_rate: 0.845 },
  moderate_or_greater: { reports: 340, hit_rate_expected: 0.488, hit_rate_could_reach: 0.783 },
  smooth_reports: { reports: 200, calm_rate: 0.355, light_or_less_rate: 0.817 },
  by_band: { cruise: 700, low: 300 },
  per_reported: {
    none: { n: 200, rate: 0.355 }, light: { n: 340, rate: 0.499 }, 'light-moderate': { n: 120, rate: 0.817 },
    moderate: { n: 330, rate: 0.478 }, severe: { n: 10, rate: 0.25 },
  },
  confusion_expected: {
    calm: row(70, 80, 20, 28, 2), light: row(90, 170, 60, 130, 0), moderate: row(35, 80, 35, 150, 5),
    strong: row(5, 10, 5, 20, 3), severe: row(0, 0, 0, 2, 0),
  },
});
const summary = {
  first_report: '2026-11-23T22:30:00Z', last_report: '2026-11-30T18:51:00Z', generated: '2026-11-30T18:55:36Z',
  all: block(1000),
  daily: { '2026-11-29': block(600), '2026-11-30': block(400), '2026-11-28': { n: 0 } },
};
const visible = (h) => h.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

test('the figures are worked out from the summary', () => {
  const f = figures(summary);
  assert.equal(f.since, '2026-11-23');
  assert.equal(f.asOf, '2026-11-30');
  assert.equal(f.recordDays, '7');
  assert.equal(f.n, '1,000');
  assert.equal(f.agree, '52%');
  assert.equal(f.inRange, '69%');
  assert.equal(f.modCouldReach, '78%');
  assert.equal(f.smoothCalm, '36%');
  assert.equal(f.calmTotal, '200');
  assert.equal(f.calmRough, '15%'); // (28 + 2) / 200
  assert.equal(f.calmQuiet, '75%'); // (70 + 80) / 200
  assert.equal(f.highTotal, '350'); // 305 + 43 + 2
  assert.equal(f.highSmooth, '11%'); // 40 / 350
  assert.equal(f.topRough, '56%'); // (23 + 2) / 45
  assert.deepEqual(f.days.map((d) => d.day), ['2026-11-30', '2026-11-29', '2026-11-28']);
  assert.equal(f.days[2].agree, ''); // a day with no reports prints blanks, not 0%
});

test('the page prints those figures, and the FAQPage markup is the visible FAQ', () => {
  const html = render(summary);
  const f = figures(summary);
  const text = visible(html);
  for (const v of [f.n, f.agree, f.inRange, f.modExpected, f.modCouldReach, f.smoothCalm, f.calmRough, f.since, f.asOf]) assert.ok(text.includes(v), v);
  const ld = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
  assert.equal(ld.length, 1);
  assert.equal(ld[0]['@type'], 'FAQPage');
  const qa = faq(f);
  assert.deepEqual(ld[0].mainEntity.map((q) => [q.name, q.acceptedAnswer.text]), qa);
  for (const [q, a] of qa) { assert.ok(text.includes(q), q); assert.ok(text.includes(a), a.slice(0, 40)); }
  assert.ok(html.includes(`<link rel="canonical" href="${URL_}">`));
});

test('no promise words, no marketing words, no trackers', () => {
  const html = render(summary);
  const text = visible(html).toLowerCase();
  for (const w of ['safe', 'guarantee', 'accurately', 'most accurate', 'highly accurate', 'reliable', 'trusted', 'proven', 'amazing', 'ultimate', 'peace of mind']) {
    assert.ok(!text.includes(w), `"${w}" appears on the page`);
  }
  // "accurate" appears only in the question people search, never as a claim.
  for (const s of text.match(/[^.?]*accura[^.?]*[.?]/g)) assert.ok(s.trim().endsWith('how accurate is a turbulence forecast?'), s);
  assert.equal(text.split('accura').length - 1, text.split('how accurate is a turbulence forecast?').length - 1);
  assert.ok(!html.includes('—'), 'em dash');
  assert.ok(!/\w!(\s|<)/.test(visible(html)), 'exclamation mark');
  assert.ok(!/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(html), 'emoji');
  for (const t of ['googletagmanager', 'google-analytics', 'gtag(', 'facebook.net', 'plausible', 'cookie(']) assert.ok(!html.includes(t), t);
  assert.ok(html.includes('apps.apple.com/app/id6838153728?pt=126820905&amp;ct=web-scorecard&amp;mt=8'));
});

test('a thin or broken summary is refused', () => {
  assert.throws(() => figures({ ...summary, all: block(120) }), /not enough/);
  assert.throws(() => figures({ ...summary, all: { ...block(1000), agree_rate: undefined } }), /missing a number/);
  assert.throws(() => figures({ first_report: 'x' }), /missing a number/);
});

test('numbers that no longer fit the words are refused', () => {
  const weak = block(1000); weak.moderate_or_greater.hit_rate_could_reach = 0.5;
  assert.throws(() => figures({ ...summary, all: weak }), /rewrite the page text/);
  const calm = block(1000); calm.smooth_reports.calm_rate = 0.7;
  assert.throws(() => figures({ ...summary, all: calm }), /rewrite the page text/);
});

test('the committed page is one this script wrote, is in both sitemaps and is linked from the hub and the forecast page', () => {
  const page = readFileSync(PAGE, 'utf8');
  assert.ok(page.startsWith('<!doctype html>'));
  assert.ok(/Numbers as of \d{4}-\d{2}-\d{2}, from [\d,]+ pilot reports since 2026-11-23\./.test(page));
  for (const m of page.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) JSON.parse(m[1]);
  const read = (p) => readFileSync(join(ROOT, p), 'utf8');
  assert.ok(read('sitemap.xml').includes(`<loc>${URL_}</loc>`));
  assert.ok(read('sitemap.txt').split('\n').includes(URL_));
  assert.ok(read('jetcalm/index.html').includes('href="turbulence-forecast-accuracy/"'));
  assert.ok(read('jetcalm/turbulence-forecast/index.html').includes('href="../turbulence-forecast-accuracy/"'));
});

test('the press kit: facts page with working local files, in both sitemaps, no claim words', () => {
  const read = (p) => readFileSync(join(ROOT, p), 'utf8');
  const html = read('jetcalm/press/index.html');
  const text = visible(html).toLowerCase();
  for (const w of ['safe', 'accurate', 'guarantee', 'amazing', 'ultimate', 'revolutionary', 'peace of mind', 'best ']) assert.ok(!text.includes(w), `"${w}" appears on the press page`);
  assert.ok(!html.includes('—'), 'em dash');
  for (const m of html.matchAll(/(?:href|src)="(jetcalm-[^"]+)"/g)) readFileSync(join(ROOT, 'jetcalm', 'press', m[1]));
  assert.ok(html.includes('href="../turbulence-forecast-accuracy/"'));
  assert.ok(read('sitemap.xml').includes('<loc>https://jetcalm.app/press/</loc>'));
  assert.ok(read('sitemap.txt').split('\n').includes('https://jetcalm.app/press/'));
  assert.ok(read('jetcalm/index.html').includes('href="press/"'));
});

test('at juicypasta.github.io the page it writes sends visitors to its jetcalm.app address (the mirror takes the block out)', () => {
  assert.ok(render(summary).includes(`<meta charset="utf-8">\n${redirectBlock('turbulence-forecast-accuracy/index.html')}`));
  assert.ok(redirectBlock('turbulence-forecast-accuracy/index.html').includes(`url=${URL_}`));
});
