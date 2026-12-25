// Tests for switch.mjs: node --test _tools/app-live/test/switch.test.mjs (name the file: node 22 and 24 fail on a folder)
// fixtures/ holds copies of real pages (2026-11-30), one per language per app (Turkish added the same morning), plus the support
// pages and each app's style.css. The lookup is stubbed; nothing here touches the network.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { plan, main, lookup, atLeast, versionParts, REPO, CSS_MARK, withoutOwnStoreLinks } from '../switch.mjs';
import { APPS, COMING_SOON } from '../apps.mjs';

const FIX = fileURLToPath(new URL('./fixtures/', import.meta.url));
const fresh = () => {
  const dir = mkdtempSync(join(tmpdir(), 'app-live-'));
  cpSync(FIX, dir, { recursive: true });
  return dir;
};
const quiet = { log: () => {}, err: () => {} };
const reply = (body, ok = true, status = 200) => async () => ({ ok, status, json: async () => body });
const onSale = (app) => reply({ resultCount: 1, results: [{ trackId: Number(app.id), version: '1.0.0' }] });
const notOnSale = reply({ resultCount: 0, results: [] });
const files = (dir) => readdirSync(dir, { recursive: true }).filter((f) => /\.(html|css)$/.test(f)).sort();
const snapshot = (dir) => Object.fromEntries(files(dir).map((f) => [f, readFileSync(join(dir, f), 'utf8')]));

// [file, ct, button, note]: what each fixture page must show after the switch.
const NO_PLAY = { en: 'iPhone and iPad.', pt: 'iPhone e iPad.', es: 'iPhone y iPad.', de: 'iPhone und iPad.', fr: 'iPhone et iPad.', nl: 'iPhone en iPad.', it: 'iPhone e iPad.', tr: 'iPhone ve iPad.' };
const EXPECT = {
  rotinia: [
    ['rotinia/index.html', 'home', 'Download Rotinia on the App Store', NO_PLAY.en],
    ['rotinia/glp-1-injection-sites/index.html', 'glp1', 'Download Rotinia on the App Store', NO_PLAY.en],
    ['rotinia/pt/onde-aplicar-mounjaro/index.html', 'pt-mounjaro', 'Baixar o Rotinia na App Store', NO_PLAY.pt],
    ['rotinia/es/donde-aplicar-ozempic/index.html', 'es-ozempic', 'Descargar Rotinia en el App Store', NO_PLAY.es],
    ['rotinia/de/wo-spritzt-man-mounjaro-wegovy-ozempic/index.html', 'de', 'Rotinia im App Store laden', NO_PLAY.de],
    ['rotinia/fr/comment-injecter-mounjaro-wegovy-ozempic/index.html', 'fr', "Télécharger Rotinia sur l'App Store", NO_PLAY.fr],
    ['rotinia/nl/ozempic-injecteren-waar-en-hoe/index.html', 'nl', 'Download Rotinia in de App Store', NO_PLAY.nl],
    ['rotinia/it/dove-iniettare-mounjaro-ozempic-wegovy/index.html', 'it', "Scarica Rotinia dall'App Store", NO_PLAY.it],
    ['rotinia/tr/mounjaro-nasil-yapilir/index.html', 'tr', "Rotinia'yı App Store'dan indirin", NO_PLAY.tr],
  ],
  solei: [
    ['solei/index.html', 'home', 'Download Solei on the App Store', 'iPhone and iPad. Android is coming to Google Play.'],
    ['solei/uv-tanning-calculator/index.html', 'calculator', 'Download Solei on the App Store', 'iPhone and iPad. Android is coming to Google Play.'],
    ['solei/pt/indice-uv-hoje/index.html', 'pt-uv-today', 'Baixar o Solei na App Store', 'iPhone e iPad. O Android chega em breve ao Google Play.'],
    ['solei/es/indice-uv-hoy/index.html', 'es-uv-today', 'Descargar Solei en el App Store', 'iPhone y iPad. Android llegará pronto a Google Play.'],
  ],
  latecup: [
    ['latecup/index.html', 'home', 'Download Latecup on the App Store', 'iPhone and iPad. Android is coming to Google Play.'],
  ],
};

for (const [key, pages] of Object.entries(EXPECT)) {
  const app = APPS[key];

  test(`${key}: every coming-soon block found and the right block per language`, async () => {
    const dir = fresh();
    const before = snapshot(dir);
    assert.equal(await main([key, '--write'], { root: dir, fetch: onSale(app), ...quiet }), 0);
    const after = snapshot(dir);
    const changed = Object.keys(after).filter((f) => after[f] !== before[f]).sort();
    assert.deepEqual(changed, [...pages.map(([f]) => f), `${key}/style.css`].sort());
    for (const [f, ct, button, note] of pages) {
      const html = after[f];
      const row = `<a class="store-btn" href="https://apps.apple.com/app/id${app.id}?pt=126820905&amp;ct=web-${ct}&amp;mt=8" rel="noopener">${button}</a> <span class="store-note">${note}</span>`;
      assert.equal(html.split(row).length - 1, 1, `${f}: one button, ${row}`);
      for (const re of COMING_SOON) assert.doesNotMatch(html, re, f);
      assert.doesNotMatch(withoutOwnStoreLinks(html, key), /apps\.apple\.com|play\.google\.com/, `${f}: no other store link`);
    }
    // Nothing else in the other apps' folders moved.
    for (const f of changed) assert.ok(f.startsWith(`${key}/`), f);
    assert.equal(after[`${key}/style.css`].split(CSS_MARK).length - 1, 1);
  });

  test(`${key}: a second run changes nothing`, async () => {
    const dir = fresh();
    assert.equal(await main([key, '--write'], { root: dir, fetch: onSale(app), ...quiet }), 0);
    const once = snapshot(dir);
    assert.equal(plan(key, dir).changes.length, 0);
    assert.equal(await main([key, '--write'], { root: dir, fetch: onSale(app), ...quiet }), 0);
    assert.deepEqual(snapshot(dir), once);
  });

  test(`${key}: --write refuses when the lookup can't confirm the app is on sale`, async () => {
    const dir = fresh();
    const before = snapshot(dir);
    const fails = [
      notOnSale,
      reply({}, false, 503),
      async () => { throw new Error('getaddrinfo ENOTFOUND itunes.apple.com'); },
      reply({ resultCount: 1, results: [{ trackId: 1, version: '9.9' }] }), // someone else's app
    ];
    for (const f of fails) {
      const errs = [];
      assert.equal(await main([key, '--write'], { root: dir, fetch: f, log: () => {}, err: (m) => errs.push(m) }), 2);
      assert.match(errs.join('\n'), /Refusing to write/);
    }
    assert.deepEqual(snapshot(dir), before);
  });

  test(`${key}: the dry run writes nothing, on sale or not`, async () => {
    const dir = fresh();
    const before = snapshot(dir);
    const out = [];
    assert.equal(await main([key], { root: dir, fetch: notOnSale, log: (m) => out.push(m), err: () => {} }), 0);
    assert.equal(await main([key], { root: dir, fetch: onSale(app), ...quiet }), 0);
    assert.deepEqual(snapshot(dir), before);
    assert.match(out.join('\n'), new RegExp(`${pages.length + 1} files to change`));
    assert.match(out.join('\n'), /not on sale yet[\s\S]*--write refuses/);
  });
}

test('the link to the app page and what follows it stay', async () => {
  const dir = fresh();
  await main(['rotinia', '--write'], { root: dir, fetch: onSale(APPS.rotinia), ...quiet });
  const pt = readFileSync(join(dir, 'rotinia/pt/onde-aplicar-mounjaro/index.html'), 'utf8');
  assert.ok(pt.includes('<p class="store-row"><a class="store-btn" href="https://apps.apple.com/app/id6838128762?pt=126820905&amp;ct=web-pt-mounjaro&amp;mt=8" rel="noopener">Baixar o Rotinia na App Store</a> <span class="store-note">iPhone e iPad.</span> <a href="../../">Sobre o Rotinia</a> (em inglês)</p>'));
  const support = readFileSync(join(dir, 'rotinia/index.html'), 'utf8');
  assert.match(support, /<\/header>\n\n<p>Rotinia is a private log[^\n]*<\/p>\n<p class="store-row"><a class="store-btn"/);
});

test('a page in a language without words stops the switch before anything is written', async () => {
  const dir = fresh();
  const f = join(dir, 'rotinia/pl/onde-aplicar-mounjaro/index.html');
  const pt = readFileSync(join(dir, 'rotinia/pt/onde-aplicar-mounjaro/index.html'), 'utf8');
  cpSync(join(dir, 'rotinia/pt'), join(dir, 'rotinia/pl'), { recursive: true });
  writeFileSync(f, pt.replace('lang="pt-BR"', 'lang="pl"').replace('Em breve na App Store para iPhone.', "Wkrótce w App Store na iPhone'a."));
  const before = snapshot(dir);
  const errs = [];
  assert.equal(await main(['rotinia', '--write'], { root: dir, fetch: onSale(APPS.rotinia), log: () => {}, err: (m) => errs.push(m) }), 1);
  assert.match(errs.join('\n'), /rotinia\/pl\/onde-aplicar-mounjaro\/index\.html: no words for language "pl"/);
  assert.deepEqual(snapshot(dir), before);
});

test('coming-soon wording the switch can not change stops it', async () => {
  const dir = fresh();
  const f = join(dir, 'solei/uv-tanning-calculator/index.html');
  writeFileSync(f, readFileSync(f, 'utf8').replace('</main>', '<p>Coming soon to the App Store, really.</p>\n</main>'));
  assert.equal(await main(['solei', '--write'], { root: dir, fetch: onSale(APPS.solei), ...quiet }), 1);
  assert.equal(plan('solei', dir).problems.length, 1);
});

test('usage errors', async () => {
  assert.equal(await main([], quiet), 64);
  assert.equal(await main(['jetcalm'], quiet), 64);
  assert.equal(await main(['solei', '--force'], quiet), 64);
});

test('the lookup asks the public endpoint for the app id', async () => {
  const asked = [];
  const r = await lookup(APPS.latecup, async (url) => { asked.push(url); return { ok: true, json: async () => ({ resultCount: 0, results: [] }) }; });
  assert.equal(r.live, false);
  assert.ok(asked.every((u) => u.startsWith('https://itunes.apple.com/lookup?id=6839014629&country=')));
  assert.ok(asked.length >= 1);
});

// The real site: every page with a "get the app" card ends up with the button (or already has it),
// so a new page with a new wording fails here, before approval day.
// Prefetch is discontinued (2026-12-25): its pages say so and link no store.
for (const key of Object.keys(APPS).filter((k) => k !== 'prefetch')) {
  test(`${key}: the real pages switch cleanly`, () => {
    const { changes, problems } = plan(key, REPO);
    assert.deepEqual(problems, []);
    const after = new Map(changes.map((c) => [c.rel, c.after]));
    const base = join(REPO, APPS[key].dir);
    for (const f of readdirSync(base, { recursive: true })) {
      if (!f.endsWith('.html') || /(^|\/)(test|lib)\//.test(f)) continue;
      const rel = `${APPS[key].dir}/${f}`;
      const html = after.get(rel) ?? readFileSync(join(base, f), 'utf8');
      if (html.includes('<section class="app-cta card">') || f === 'index.html') assert.ok(html.includes('class="store-btn"'), rel);
    }
  });
}

test('prefetch is discontinued: no page of it links the App Store', () => {
  for (const f of ['index.html', 'support.html', 'privacy.html']) assert.doesNotMatch(readFileSync(join(REPO, 'prefetch', f), 'utf8'), /apps\.apple\.com/, f);
});

test('rotinia: rebuilding the drug pages after the switch keeps each page its own ct', () => {
  const dir = mkdtempSync(join(tmpdir(), 'app-live-build-'));
  cpSync(join(REPO, 'rotinia'), join(dir, 'rotinia'), { recursive: true });
  for (const c of plan('rotinia', dir).changes) writeFileSync(c.file, c.after);
  execFileSync(process.execPath, [join(REPO, '_tools/rotinia-drug-pages/build.mjs'), join(dir, 'rotinia'), join(REPO, '_tools/rotinia-drug-pages/drugs.mjs')], { stdio: 'pipe' });
  for (const drug of ['mounjaro', 'ozempic', 'wegovy', 'zepbound']) {
    const html = readFileSync(join(dir, `rotinia/${drug}-injection-sites/index.html`), 'utf8');
    assert.ok(html.includes(`href="https://apps.apple.com/app/id6838128762?pt=126820905&amp;ct=web-${drug}&amp;mt=8"`), drug);
    assert.ok(!html.includes('ct=web-glp1'), drug);
  }
  assert.equal(plan('rotinia', dir).changes.length, 0);
});

test("the apps' own page tests pass after the switch too", () => {
  const dir = mkdtempSync(join(tmpdir(), 'app-live-site-'));
  for (const p of ['rotinia', 'solei', 'latecup', 'prefetch', '_tools', 'sitemap.xml', 'sitemap.txt']) cpSync(join(REPO, p), join(dir, p), { recursive: true });
  for (const key of Object.keys(APPS)) for (const c of plan(key, dir).changes) writeFileSync(c.file, c.after);
  const suites = ['rotinia/glp-1-injection-sites/test', 'solei/uv-tanning-calculator/test', 'solei/live-uv/test']
    .flatMap((t) => readdirSync(join(dir, t)).filter((f) => f.endsWith('.test.mjs')).map((f) => join(dir, t, f)));
  // A clean environment: inside a test, NODE_TEST_CONTEXT would make the inner run report to this one instead of failing.
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  const out = execFileSync(process.execPath, ['--test', '--test-reporter=tap', ...suites], { cwd: dir, env, encoding: 'utf8' });
  assert.match(out, /# fail 0/);
  assert.ok(Number(out.match(/# pass (\d+)/)[1]) > 50, 'the page tests ran');
});

// A minimum version (apps.mjs minVersion, Prefetch's since #104): the lookup counts the app as on sale only at or above
// it. live-fixtures/prefetch/ holds Prefetch's pages before the switch (live.test.mjs).
const prefetchPages = () => {
  const dir = mkdtempSync(join(tmpdir(), 'app-live-prefetch-'));
  cpSync(fileURLToPath(new URL('./live-fixtures/prefetch/', import.meta.url)), join(dir, 'prefetch'), { recursive: true });
  return dir;
};
const prefetchAt = (...version) => reply({ resultCount: 1, results: [{ trackId: Number(APPS.prefetch.id), ...(version.length ? { version: version[0] } : {}) }] });

test('atLeast: a dotted version compared part by part as numbers; anything else is not yet', () => {
  for (const [v, min] of [['1.0.1', '1.0.1'], ['1.0.2', '1.0.1'], ['1.0.10', '1.0.9'], ['1.1', '1.0.1'], ['1.0', '1.0.0'], ['1.0.0', '1.0'], ['2', '1.9.9'], ['10.0', '9.9'], [' 1.0.1 ', '1.0.1']]) {
    assert.equal(atLeast(v, min), true, `${v} >= ${min}`);
  }
  for (const [v, min] of [['1.0.0', '1.0.1'], ['1.0.9', '1.0.10'], ['1.0.1', '1.1'], ['0.9.9', '1'], [undefined, '1.0.1'], [null, '1.0.1'], ['', '1.0.1'], ['1.0.1b', '1.0.1'], ['v1.0.1', '1.0.1'], ['1..1', '1.0.1'], [101, '1.0.1'], ['1.0.1', 'one']]) {
    assert.equal(atLeast(v, min), false, `${v} vs ${min}`);
  }
});

test('every minVersion in apps.mjs is a plain dotted version (a typo would hold the app forever)', () => {
  for (const [key, app] of Object.entries(APPS)) if (Object.hasOwn(app, 'minVersion')) assert.ok(versionParts(app.minVersion), `${key}: ${app.minVersion}`);
  assert.equal(APPS.prefetch.minVersion, '1.0.1');
  assert.ok(!Object.hasOwn(APPS.solei, 'minVersion'), 'Solei switches the first hour it is on sale, any version');
});

test('lookup: with a minimum, on sale counts only at or above it, and says which version is on sale against the minimum', async () => {
  const below = await lookup(APPS.prefetch, prefetchAt('1.0.0'));
  assert.equal(below.live, false);
  assert.equal(below.version, '1.0.0');
  assert.match(below.why, /Prefetch 1\.0\.0 is on sale \(lookup, us\), below the minimum 1\.0\.1/);
  for (const v of ['1.0.1', '1.0.2', '1.1']) assert.deepEqual(await lookup(APPS.prefetch, prefetchAt(v)), { live: true, version: v, country: 'us' }, v);
  const none = await lookup(APPS.prefetch, prefetchAt());
  assert.equal(none.live, false);
  assert.match(none.why, /no version[^\n]*minimum 1\.0\.1/);
  const odd = await lookup(APPS.prefetch, prefetchAt('1.0.1b'));
  assert.equal(odd.live, false);
  assert.match(odd.why, /"1\.0\.1b"[^\n]*minimum 1\.0\.1/);
  // Without a minimum, as before: any version, or none, is on sale.
  for (const v of [['0.1'], []]) {
    const r = await lookup(APPS.solei, reply({ resultCount: 1, results: [{ trackId: Number(APPS.solei.id), ...(v.length ? { version: v[0] } : {}) }] }));
    assert.deepEqual(r, { live: true, version: v[0], country: 'us' });
  }
});

test('prefetch by hand: below 1.0.1 the dry run says why and --write refuses (exit 2, nothing written); at 1.0.1 --write switches', async () => {
  const dir = prefetchPages(), before = snapshot(dir);
  const out = [], errs = [];
  assert.equal(await main(['prefetch'], { root: dir, fetch: prefetchAt('1.0.0'), log: (m) => out.push(m), err: () => {} }), 0);
  assert.match(out.join('\n'), /Prefetch 1\.0\.0 is on sale \(lookup, us\), below the minimum 1\.0\.1[\s\S]*--write refuses until the lookup shows Prefetch 1\.0\.1 or later/);
  for (const v of [['1.0.0'], [], ['1.0.1b']]) {
    assert.equal(await main(['prefetch', '--write'], { root: dir, fetch: prefetchAt(...v), log: () => {}, err: (m) => errs.push(m) }), 2, JSON.stringify(v));
  }
  assert.match(errs.join('\n'), /Refusing to write: Prefetch 1\.0\.0 is on sale \(lookup, us\), below the minimum 1\.0\.1/);
  assert.deepEqual(snapshot(dir), before);
  const log = [];
  assert.equal(await main(['prefetch', '--write'], { root: dir, fetch: prefetchAt('1.0.1'), log: (m) => log.push(m), err: () => {} }), 0);
  assert.match(log.join('\n'), /Prefetch 1\.0\.1 is on sale/);
  const after = snapshot(dir);
  assert.deepEqual(Object.keys(after).filter((f) => after[f] !== before[f]).sort(), ['prefetch/index.html', 'prefetch/style.css', 'prefetch/support.html']);
  assert.equal(plan('prefetch', dir).changes.length, 0);
});
