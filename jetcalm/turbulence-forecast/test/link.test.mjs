// The page's own address (../link.js): what a link carries and how the page writes it. The Jetcalm
// app puts such a link in every shared forecast, so the "links the app shares" below are a contract
// with shipped versions of the app: the same strings are pinned in the app's repo
// (Jetcalm/test/services/share_link_test.dart, Jetcalm/lib/services/share_link.dart writes them).
// Change a parameter's name or form and every forecast already shared stops opening.
// Run: node --test jetcalm/turbulence-forecast/test/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { readLink, writeLink, adStoreHref } from '../link.js';
import * as Fl from '../flights.js';
import { ENGLISH, PAGES, address, oldAddress } from '../../../_tools/jetcalm-pages/pages.mjs';
import { withoutRedirect } from '../../../_tools/jetcalm-pages/redirect.mjs';
import { runInNewContext } from 'node:vm';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const airports = new Set(JSON.parse(readFileSync(new URL('../airports.json', import.meta.url), 'utf8')).a.map((a) => a[0]));

// Exactly what the app writes (AppIdentity.webForecastFor + forecastWebLink), and what each opens.
// The pages are served at two addresses: juicypasta.github.io/jetcalm/, which builds of the app up to 15
// know, and jetcalm.app, their canonical address since 2026-11-30. A link must open the same forecast at both.
const linksOn = (where) => {
  const EN = where(ENGLISH);
  const page = (lang) => where(PAGES.find((p) => p.lang === lang));
  return [
    // Searched by airports: JFK → LHR, Mon 23 Nov 2026, 18:30 New York time.
    [`${EN}?from=JFK&to=LHR&date=2026-11-23&time=18%3A30`,
      { from: 'JFK', to: 'LHR', date: '2026-11-23', time: '18:30', flight: null, open: true }],
    // Searched by flight number, or read from a pasted booking: the number rides along.
    [`${EN}?from=JFK&to=LHR&date=2026-11-23&time=18%3A30&flight=BA112`,
      { from: 'JFK', to: 'LHR', date: '2026-11-23', time: '18:30', flight: 'BA112', open: true }],
    [`${EN}?from=SFO&to=NRT&date=2027-01-05&time=00%3A05&flight=NH7`,
      { from: 'SFO', to: 'NRT', date: '2027-01-05', time: '00:05', flight: 'NH7', open: true }],
    // The app in German, French, Spanish or Portuguese links the page in that language.
    [`${page('de')}?from=GRU&to=FRA&date=2026-12-12&time=18%3A30&flight=LH507`,
      { from: 'GRU', to: 'FRA', date: '2026-12-12', time: '18:30', flight: 'LH507', open: true }],
    [`${page('fr')}?from=CDG&to=JFK&date=2026-12-01&time=10%3A15&flight=AF6`,
      { from: 'CDG', to: 'JFK', date: '2026-12-01', time: '10:15', flight: 'AF6', open: true }],
    [`${page('es')}?from=MAD&to=EZE&date=2026-12-01&time=23%3A55`,
      { from: 'MAD', to: 'EZE', date: '2026-12-01', time: '23:55', flight: null, open: true }],
    [`${page('pt')}?from=GRU&to=LIS&date=2026-12-01&time=09%3A00&flight=TP82`,
      { from: 'GRU', to: 'LIS', date: '2026-12-01', time: '09:00', flight: 'TP82', open: true }],
  ];
};
const APP_LINKS = [...linksOn(oldAddress), ...linksOn(address)];
// The file a link opens: the old host serves this repository, jetcalm.app serves its jetcalm/ folder.
const fileOf = (link) => {
  const url = new URL(link);
  return `${root}${url.host === 'jetcalm.app' ? 'jetcalm/' : ''}${url.pathname.slice(1)}index.html`;
};

test('links the app shares: the same route, day, departure time and flight number', () => {
  for (const [link, want] of APP_LINKS) {
    const url = new URL(link);
    assert.deepEqual(readLink(url.search), want, link);
    // Nothing the page does not read, and nothing personal: these five keys at most.
    assert.deepEqual([...url.searchParams.keys()], ['from', 'to', 'date', 'time', ...(want.flight ? ['flight'] : [])], link);
    assert.equal(url.hash, '', link);
    // Both airports are in the page's list, so it opens the forecast without a lookup.
    assert.ok(airports.has(want.from) && airports.has(want.to), link);
    // The flight box takes the number as written.
    if (want.flight) {
      const parsed = Fl.parse(want.flight);
      assert.ok(parsed, link);
      assert.equal(`${parsed.code}${parsed.number}`, want.flight, link);
    }
    // It is the address the page itself shows for that forecast, character for character.
    assert.equal(writeLink(want), url.search, link);
  }
});

test('links the app shares point at pages that exist', () => {
  // The app knows these five addresses (AppIdentity.webForecast and _webForecastIn); Japanese and
  // Korean use the English page. Moving a page needs a redirect, or a new version of the app.
  assert.equal(oldAddress(ENGLISH), 'https://juicypasta.github.io/jetcalm/turbulence-forecast/');
  const pages = (where) => Object.fromEntries(['de', 'fr', 'es', 'pt'].map((lang) => [lang, where(PAGES.find((p) => p.lang === lang))]));
  assert.deepEqual(pages(oldAddress), {
    de: 'https://juicypasta.github.io/jetcalm/de/turbulenzen-vorhersage/',
    fr: 'https://juicypasta.github.io/jetcalm/fr/turbulences-avion/',
    es: 'https://juicypasta.github.io/jetcalm/es/turbulencias-vuelo/',
    pt: 'https://juicypasta.github.io/jetcalm/pt/turbulencia-voo/',
  });
  // The same five at jetcalm.app: what the app links from the build that follows 15.
  assert.equal(address(ENGLISH), 'https://jetcalm.app/turbulence-forecast/');
  assert.deepEqual(pages(address), {
    de: 'https://jetcalm.app/de/turbulenzen-vorhersage/',
    fr: 'https://jetcalm.app/fr/turbulences-avion/',
    es: 'https://jetcalm.app/es/turbulencias-vuelo/',
    pt: 'https://jetcalm.app/pt/turbulencia-voo/',
  });
  for (const [link] of APP_LINKS) {
    const file = fileOf(link);
    assert.ok(existsSync(file), file);
    // Every copy runs the English page's script, which reads the link.
    assert.match(readFileSync(file, 'utf8'), /<script[^>]*\bsrc="(\.\.\/\.\.\/turbulence-forecast\/|\.\/|)app\.js"/, file);
  }
  assert.match(readFileSync(new URL('../app.js', import.meta.url), 'utf8'), /readLink\(location\.search\)/);
});

test('what people type or paste by hand', () => {
  // Lower case, a one-digit hour, a flight number with a space, extra parameters.
  assert.deepEqual(readLink('?from=jfk&to=Lhr&date=2026-11-23&time=6:05&flight=BA+112&utm_source=x'),
    { from: 'JFK', to: 'LHR', date: '2026-11-23', time: '06:05', flight: 'BA 112', open: true });
  // A plain colon in the time reads like the encoded one.
  assert.equal(readLink('?from=JFK&to=LHR&date=2026-11-23&time=18:30').time, '18:30');
  // Only a flight number: the page looks it up (no airports, no date, nothing opens yet).
  assert.deepEqual(readLink('?flight=BA117'), { from: '', to: '', date: null, time: null, flight: 'BA117', open: false });
  assert.deepEqual(readLink(''), { from: '', to: '', date: null, time: null, flight: null, open: false });
});

test('a malformed date or time leaves the form as it is', () => {
  for (const [search, key] of [
    ['?date=23.11.2026', 'date'], ['?date=2026-11-3', 'date'], ['?date=2026-11-23T18:30', 'date'],
    ['?time=1830', 'time'], ['?time=18:30:00', 'time'], ['?time=6pm', 'time'], ['?time=', 'time'],
  ]) assert.equal(readLink(search)[key], null, search);
});

test('the address the page writes reads back the same', () => {
  const a = { from: 'JFK', to: 'LHR', date: '2026-11-23', time: '18:30', flight: 'BA112' };
  assert.equal(writeLink(a), '?from=JFK&to=LHR&date=2026-11-23&time=18%3A30&flight=BA112');
  assert.deepEqual(readLink(writeLink(a)), { ...a, open: true });
  assert.equal(writeLink({ ...a, flight: null }), '?from=JFK&to=LHR&date=2026-11-23&time=18%3A30');
  assert.deepEqual(readLink(writeLink({ ...a, flight: null })), { ...a, flight: null, open: true });
});

test('an ad visit gets its own App Store token; every other visit and link stays as it is', () => {
  const store = 'https://apps.apple.com/app/id6838153728?pt=126820905&ct=web-forecast&mt=8';
  const ad = '?utm_source=google&utm_medium=cpc&utm_campaign=A-jetcalm-web-forecast&gclid=abc';
  assert.equal(adStoreHref(store, ad), 'https://apps.apple.com/app/id6838153728?pt=126820905&ct=gads-forecast&mt=8');
  assert.equal(adStoreHref(store, ''), store);
  assert.equal(adStoreHref(store, '?from=JFK&to=LHR&utm_medium=social'), store);
  assert.equal(adStoreHref('https://jetcalm.app/', ad), 'https://jetcalm.app/');
});

test('a link an old build shared to juicypasta.github.io opens the same forecast at jetcalm.app', () => {
  // Builds up to 15 share the old host. There the page sends the visitor on (_tools/jetcalm-pages/redirect.mjs):
  // the meta refresh comes first (the bare page, for browsers without scripts), then the script, whose
  // navigation keeps the query and replaces the pending refresh (checked in iOS Safari and Chromium).
  const old = linksOn(oldAddress);
  const now = linksOn(address);
  for (const [i, [link]] of old.entries()) {
    const html = readFileSync(fileOf(link), 'utf8');
    const script = html.match(/<!-- old-host-redirect -->[\s\S]*?<script>([\s\S]*?)<\/script>/)[1];
    const url = new URL(link);
    let went = null;
    runInNewContext(script, { location: { search: url.search, hash: url.hash, replace: (to) => { went = to; } } });
    assert.equal(went, now[i][0], link);
    assert.deepEqual(readLink(new URL(went).search), old[i][1], link);
    // jetcalm.app serves the page without the redirect, so the link stops there.
    assert.ok(!withoutRedirect(html).includes('location.replace'), link);
  }
});
