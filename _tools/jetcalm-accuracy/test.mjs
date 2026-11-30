// node --test _tools/jetcalm-accuracy/test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fill, numbers } from './fill.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const page = readFileSync(join(ROOT, 'jetcalm', 'turbulence-forecast', 'index.html'), 'utf8');
const summary = {
  first_report: '2026-11-23T22:30:00Z',
  all: {
    n: 9285, agree_rate: 0.529, within_range_rate: 0.695,
    moderate_or_greater: { hit_rate_expected: 0.509, hit_rate_could_reach: 0.798 },
    smooth_reports: { calm_rate: 0.36 },
  },
};

test('numbers are formatted as the page writes them', () => {
  assert.deepEqual(numbers(summary), {
    since: '2026-11-23', reports: '9,285', agree: '53%', inRange: '70%', modExpected: '51%', modCouldReach: '80%', calm: '36%',
  });
});

test('both copies of the sentence (visible FAQ and FAQPage markup) get the new numbers', () => {
  const out = fill(page, numbers(summary));
  assert.equal(out.split('scored against 9,285 pilot reports').length - 1, 2);
  assert.equal(out.split('said calm for only 36% of them').length - 1, 2);
  // nothing else on the page moves
  const strip = (s) => s.replace(/\d[\d,]*%?/g, '#');
  assert.equal(strip(out), strip(page));
});

test('the FAQPage markup still parses', () => {
  const out = fill(page, numbers(summary));
  for (const m of out.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) JSON.parse(m[1]);
});

test('a page without the sentence is refused, not half-changed', () => {
  assert.throws(() => fill('<p>nothing here</p>', numbers(summary)), /found 0 times/);
});

// The translated pages (2026-11-29): same numbers, each in its language's format.
import { fillLocalized, localizedNumbers, LOCALIZED } from './fill.mjs';
import { PAGES } from '../jetcalm-pages/pages.mjs';

test('every translated page has its sentence twice, and gets the numbers in its own format', () => {
  const big = { ...summary, all: { ...summary.all, n: 12345 } };
  for (const p of PAGES) {
    const html = readFileSync(join(ROOT, p.path, 'index.html'), 'utf8');
    assert.ok(LOCALIZED[p.lang], p.lang);
    const out = fillLocalized(html, p.lang, localizedNumbers(big, p.locale));
    const reports = { es: '12.345', pt: '12.345', de: '12.345', fr: '12 345', it: '12.345' }[p.lang];
    assert.equal(out.split(` ${reports} `).length - 1, 2, `${p.lang}: ${reports}`);
    assert.equal(out.split('36').length - 1 >= 2, true, p.lang);
    const strip = (s) => s.replace(/\d[\d., ]*%?/g, '#');
    assert.equal(strip(out), strip(html), `${p.lang}: nothing else moves`);
    for (const m of out.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) JSON.parse(m[1]);
    // run twice: same result
    assert.equal(fillLocalized(out, p.lang, localizedNumbers(big, p.locale)), out, p.lang);
  }
});

test('Spanish and Italian write four-digit counts without a separator, as es-ES and it-IT do', () => {
  assert.equal(localizedNumbers(summary, 'es-ES').reports, '9285');
  assert.equal(localizedNumbers(summary, 'fr-FR').reports, '9 285');
  assert.equal(localizedNumbers(summary, 'it-IT').reports, '9285');
  assert.equal(localizedNumbers({ ...summary, all: { ...summary.all, n: 11359 } }, 'it-IT').reports, '11.359');
  assert.equal(localizedNumbers(summary, 'de-DE').agree, '53');
});

test('a translated page without its sentence is refused', () => {
  assert.throws(() => fillLocalized('<p>nada</p>', 'es', localizedNumbers(summary, 'es-ES')), /found 0 times/);
});
