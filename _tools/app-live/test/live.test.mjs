// Tests for live.mjs, the hourly check of .github/workflows/app-live.yml: node --test _tools/app-live/test/live.test.mjs
// live-fixtures/solei/ holds copies of the real Solei pages and style.css on 2026-12-07 (commit f20ce46), before the
// switch: the landing page (two "Coming soon" rows), the calculator (en, pt) and "UV index today" (en, es, pt), plus
// the support and privacy pages, which have no coming-soon line. The exact list of files is checked on these copies,
// not on the real pages: the day Solei goes on sale the real pages are switched, and the workflow runs these tests
// right after that. The last tests take a copy of the real pages as they are, switched or not, so a page changed
// later still has to switch cleanly. The lookup is stubbed; nothing here touches the network.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { run, cli } from '../live.mjs';
import { plan, REPO } from '../switch.mjs';
import { APPS, COMING_SOON } from '../apps.mjs';

const LIVE = fileURLToPath(new URL('../live.mjs', import.meta.url));
const FIX = fileURLToPath(new URL('./live-fixtures/', import.meta.url));
const SOLEI = APPS.solei;
const scratch = () => mkdtempSync(join(tmpdir(), 'app-live-hourly-'));
const fixture = () => { const dir = scratch(); cpSync(FIX, dir, { recursive: true }); return dir; };
const realPages = () => { const dir = scratch(); cpSync(join(REPO, 'solei'), join(dir, 'solei'), { recursive: true }); return dir; };
const quiet = { log: () => {}, err: () => {} };
// A stand-in for fetch: each call gets the next answer, the last one again after that; .calls counts the calls.
// An answer is an Error (fetch throws) or { status, body } (body an Error: the reply isn't JSON).
const reply = (...answers) => {
  const f = async () => {
    const a = answers[Math.min(f.calls++, answers.length - 1)];
    if (a instanceof Error) throw a;
    return { ok: a.status === 200, status: a.status, json: async () => { if (a.body instanceof Error) throw a.body; return a.body; } };
  };
  f.calls = 0;
  return f;
};
const ok = (body) => ({ status: 200, body });
const FOUND = ok({ resultCount: 1, results: [{ trackId: Number(SOLEI.id), version: '1.1.0' }] });
const NONE = ok({ resultCount: 0, results: [] });
// Every file under dir, by its digest: "nothing on disk changed" means this is the same before and after.
const tree = (dir) => Object.fromEntries(readdirSync(dir, { recursive: true }).map(String).sort()
  .filter((f) => statSync(join(dir, f)).isFile())
  .map((f) => [f, createHash('sha256').update(readFileSync(join(dir, f))).digest('hex')]));
const htmlUnder = (dir) => readdirSync(dir, { recursive: true }).map(String).filter((f) => f.endsWith('.html') && !/(^|\/)test\//.test(f)).sort();

// What each of the six pages shows once switched: the button in the page's language with its own ct token, the note
// that Android is still coming to Google Play, and whatever followed the coming-soon line (the link to the app's page).
const ROW = {
  en: ['Download Solei on the App Store', 'iPhone and iPad. Android is coming to Google Play.'],
  pt: ['Baixar o Solei na App Store', 'iPhone e iPad. O Android chega em breve ao Google Play.'],
  es: ['Descargar Solei en el App Store', 'iPhone y iPad. Android llegará pronto a Google Play.'],
};
const PAGES = [ // [file, lang, [ct, …] in page order, what follows the note]
  ['solei/index.html', 'en', ['home', 'home-footer'], '</p>'],
  ['solei/uv-tanning-calculator/index.html', 'en', ['calculator'], ' <a href="../">About the app</a></p>'],
  ['solei/uv-index-today/index.html', 'en', ['uv-today'], ' <a href="../">About the app</a></p>'],
  ['solei/pt/indice-uv-para-bronzear/index.html', 'pt', ['pt-calculator'], ' <a href="../../">Sobre o app (em inglês)</a></p>'],
  ['solei/pt/indice-uv-hoje/index.html', 'pt', ['pt-uv-today'], ' <a href="../../">Sobre o app (em inglês)</a></p>'],
  ['solei/es/indice-uv-hoy/index.html', 'es', ['es-uv-today'], ' <a href="../../">Sobre la app (en inglés)</a></p>'],
];
const SWITCHED = [...PAGES.map(([f]) => f), 'solei/style.css'].sort();
const link = (ct) => `https://apps.apple.com/app/id${SOLEI.id}?pt=126820905&amp;ct=web-${ct}&amp;mt=8`;
const button = (lang, ct) => `<a class="store-btn" href="${link(ct)}" rel="noopener">${ROW[lang][0]}</a>`;

// Each page offers the app: one button per ct, in its language, with pt and ct; no other App Store link, no Play link.
// exact: the whole row, with what followed the coming-soon line (the fixture pages; the real ones may reword it).
function offersTheApp(root, { exact }) {
  for (const [f, lang, cts, tail] of PAGES) {
    const html = readFileSync(join(root, f), 'utf8');
    for (const ct of cts) {
      const want = exact ? `<p class="store-row">${button(lang, ct)} <span class="store-note">${ROW[lang][1]}</span>${tail}` : button(lang, ct);
      assert.equal(html.split(want).length - 1, 1, `${f}: once, ${want}`);
    }
    assert.equal((html.match(/apps\.apple\.com/g) || []).length, cts.length, `${f}: no other App Store link`);
    assert.doesNotMatch(html, /play\.google\.com/, `${f}: no Play link (Google Play stays "coming")`);
  }
}
// No page under solei/ says the App Store version is coming, in the switch's patterns or in plain words.
function nothingSaysComing(root) {
  for (const f of htmlUnder(join(root, 'solei'))) {
    const html = readFileSync(join(root, 'solei', f), 'utf8');
    for (const re of COMING_SOON) assert.doesNotMatch(html, re, `solei/${f}`);
    assert.doesNotMatch(html, /(coming|soon|em breve|pronto|llegará|chega)[^.<]*App Store|App Store[^.<]*(coming|soon|em breve|pronto|llegará|chega)/i, `solei/${f}`);
  }
}

test('not on sale, or the lookup fails: nothing on disk changes, changed=false, exit 0, and a later hour asks again', async () => {
  const root = fixture(), before = tree(root);
  const notYet = [
    reply(NONE),
    reply(ok({ resultCount: 1, results: [{ trackId: 1, version: '9.9' }] })), // someone else's app
    reply({ status: 500, body: {} }),
    reply({ status: 503, body: {} }),
    reply(new Error('getaddrinfo ENOTFOUND itunes.apple.com')),
    reply(ok(new SyntaxError('Unexpected token < in JSON'))),
    reply(FOUND, NONE), // found once, then not by switch.mjs's own lookup a moment later
  ];
  for (const fetch of notYet) {
    const out = [];
    const r = await run({ app: 'solei', root, fetch, log: (m) => out.push(m), err: (m) => out.push(m) });
    assert.deepEqual([r.action, r.changed, r.code], ['wait', false, 0]);
    assert.ok(fetch.calls > 0, 'Apple was asked');
    assert.match(out.join('\n'), /not on sale yet/);
    assert.deepEqual(tree(root), before, 'nothing written');
  }
});

test('on sale: exactly the seven files of the dry run change, each page offers the app in its language, nothing says coming', async () => {
  const root = fixture(), before = tree(root);
  assert.deepEqual(plan('solei', root).changes.map((c) => c.rel).sort(), SWITCHED, 'the dry run lists these seven');
  const fetch = reply(FOUND);
  const r = await run({ app: 'solei', root, fetch, ...quiet });
  assert.deepEqual([r.action, r.changed, r.code], ['switch', true, 0]);
  const after = tree(root);
  assert.deepEqual(Object.keys(after).filter((f) => after[f] !== before[f]).sort(), SWITCHED);
  assert.deepEqual(Object.keys(after), Object.keys(before), 'no file added or removed');
  offersTheApp(root, { exact: true });
  nothingSaysComing(root);
  assert.match(readFileSync(join(root, 'solei/style.css'), 'utf8'), /\.store-btn\{/);
});

test('switched: the next hour asks Apple nothing and changes nothing', async () => {
  const root = fixture();
  await run({ app: 'solei', root, fetch: reply(FOUND), ...quiet });
  const once = tree(root), out = [];
  for (const fetch of [reply(FOUND), reply(NONE), reply(new Error('offline'))]) {
    const r = await run({ app: 'solei', root, fetch, log: (m) => out.push(m), err: (m) => out.push(m) });
    assert.deepEqual([r.action, r.changed, r.code, fetch.calls], ['none', false, 0, 0]);
  }
  assert.match(out.join('\n'), /already switched/i);
  assert.deepEqual(tree(root), once);
});

test('a page the switch can not change: exit 1, changed=false, nothing written, Apple not asked', async () => {
  const root = fixture();
  const f = join(root, 'solei/support.html');
  writeFileSync(f, readFileSync(f, 'utf8').replace('</main>', '<p>Solei is coming soon to the App Store, really.</p>\n</main>'));
  const before = tree(root), errs = [];
  for (const fetch of [reply(FOUND), reply(NONE)]) {
    const r = await run({ app: 'solei', root, fetch, log: () => {}, err: (m) => errs.push(m) });
    assert.deepEqual([r.changed, r.code, fetch.calls], [false, 1, 0]);
  }
  assert.match(errs.join('\n'), /solei\/support\.html: still says/);
  assert.deepEqual(tree(root), before);
});

test('under GitHub Actions it writes action, changed, name and dir to $GITHUB_OUTPUT', async () => {
  const root = fixture(), out = join(scratch(), 'github-output');
  writeFileSync(out, '');
  const steps = [];
  const step = async (fetch) => {
    const was = readFileSync(out, 'utf8');
    const code = await cli(['solei'], { root, fetch, env: { GITHUB_OUTPUT: out }, ...quiet });
    steps.push([code, readFileSync(out, 'utf8').slice(was.length)]);
  };
  await step(reply(NONE));
  await step(reply(FOUND));
  await step(reply(FOUND));
  assert.deepEqual(steps, [
    [0, 'action=wait\nchanged=false\nname=Solei\ndir=solei\n'],
    [0, 'action=switch\nchanged=true\nname=Solei\ndir=solei\n'],
    [0, 'action=none\nchanged=false\nname=Solei\ndir=solei\n'],
  ]);
  // a page it can't change: red, and changed=false, so the workflow commits nothing
  const stuck = fixture(), f = join(stuck, 'solei/support.html');
  writeFileSync(f, readFileSync(f, 'utf8').replace('</main>', '<p>Coming soon to the App Store, really.</p>\n</main>'));
  writeFileSync(out, '');
  assert.equal(await cli(['solei'], { root: stuck, fetch: reply(FOUND), env: { GITHUB_OUTPUT: out }, ...quiet }), 1);
  assert.match(readFileSync(out, 'utf8'), /^changed=false$/m);
  // without GITHUB_OUTPUT, nothing is written anywhere but the pages
  assert.equal(await cli(['solei'], { root: fixture(), fetch: reply(NONE), env: {}, ...quiet }), 0);
});

test('usage errors: exit 64, Apple not asked, nothing written', async () => {
  const root = fixture(), before = tree(root), out = join(scratch(), 'github-output');
  writeFileSync(out, '');
  for (const args of [[], ['jetcalm'], ['solei', '--write'], ['solei', 'rotinia'], ['--root', 'solei'], ['latecup']]) {
    const fetch = reply(FOUND), errs = [];
    assert.equal(await cli(args, { root, fetch, env: { GITHUB_OUTPUT: out }, log: () => {}, err: (m) => errs.push(m) }), 64, args.join(' '));
    assert.equal(fetch.calls, 0);
    assert.match(errs.join('\n'), /usage: node _tools\/app-live\/live\.mjs|its own hourly check/);
  }
  assert.deepEqual(tree(root), before);
  assert.equal(readFileSync(out, 'utf8'), '');
  // Latecup has its own check, which also rebuilds its pages from the feed.
  const errs = [];
  await cli(['latecup'], { root, fetch: reply(FOUND), env: {}, log: () => {}, err: (m) => errs.push(m) });
  assert.match(errs.join('\n'), /_tools\/latecup-pages\/live\.mjs/);
  // the script itself
  for (const args of [[], ['nope'], ['solei', '--write']]) {
    const r = spawnSync(process.execPath, [LIVE, ...args], { encoding: 'utf8', env: { ...process.env, GITHUB_OUTPUT: '' } });
    assert.equal(r.status, 64, `node live.mjs ${args.join(' ')}: ${r.stderr}`);
    assert.match(r.stderr, /usage: node _tools\/app-live\/live\.mjs <solei\|/);
  }
});

// The real pages, as they are in this checkout: before the sale day the check switches them; after it, it does
// nothing and asks nothing. Either way every page then offers the app and none says the App Store version is coming.
test('the real Solei pages: on sale, every page offers the app and none says coming; then the check does nothing', async () => {
  const root = realPages(), was = plan('solei', root);
  assert.deepEqual(was.problems, []);
  const fetch = reply(FOUND);
  const r = await run({ app: 'solei', root, fetch, ...quiet });
  if (was.changes.length) assert.deepEqual([r.action, r.changed, r.code], ['switch', true, 0]);
  else assert.deepEqual([r.action, r.changed, r.code, fetch.calls], ['none', false, 0, 0]);
  offersTheApp(root, { exact: false });
  nothingSaysComing(root);
  const once = tree(root), idle = reply(FOUND);
  const again = await run({ app: 'solei', root, fetch: idle, ...quiet });
  assert.deepEqual([again.action, again.changed, again.code, idle.calls], ['none', false, 0, 0]);
  assert.deepEqual(tree(root), once);
});

test('the real Solei pages before the sale: not on sale leaves them as they are, with no App Store link', async () => {
  const root = realPages(), before = tree(root);
  const r = await run({ app: 'solei', root, fetch: reply(NONE), ...quiet });
  assert.deepEqual(tree(root), before);
  assert.equal(r.changed, false);
  if (plan('solei', root).changes.length) { // the pages still say coming soon: none of them links to the App Store yet
    assert.equal(r.action, 'wait');
    for (const f of htmlUnder(join(root, 'solei'))) assert.doesNotMatch(readFileSync(join(root, 'solei', f), 'utf8'), /apps\.apple\.com/, `solei/${f}`);
  }
});

// Prefetch (#104): on sale since 2026-12-02 as 1.0.0, which can blank a downloaded thread, so its pages may link the
// App Store only once the lookup shows 1.0.1 or later (minVersion in apps.mjs). live-fixtures/prefetch/ holds its
// pages on 2026-12-08 (commit e9a0c51), before the switch: the landing page (two "Coming soon" rows), the support
// page (no coming-soon line: the button goes under its first paragraph), the privacy page and style.css.
const PREFETCH = APPS.prefetch;
const prefetchOnSale = (...version) => ok({ resultCount: 1, results: [{ trackId: Number(PREFETCH.id), ...(version.length ? { version: version[0] } : {}) }] });
const PREFETCH_PAGES = [['prefetch/index.html', ['home', 'home-footer']], ['prefetch/support.html', ['support']]]; // [file, [ct, …] in page order]
const PREFETCH_SWITCHED = ['prefetch/index.html', 'prefetch/style.css', 'prefetch/support.html'];
const prefetchButton = (ct) => `<a class="store-btn" href="https://apps.apple.com/app/id${PREFETCH.id}?pt=126820905&amp;ct=web-${ct}&amp;mt=8" rel="noopener">Download Prefetch on the App Store</a> <span class="store-note">iPhone and iPad.</span>`;
const realPrefetch = () => { const dir = scratch(); cpSync(join(REPO, 'prefetch'), join(dir, 'prefetch'), { recursive: true }); return dir; };

// Each Prefetch page with a button offers the app once per ct, with pt=; no other store link; no page under prefetch/
// says the App Store version is coming.
function offersPrefetch(root) {
  for (const [f, cts] of PREFETCH_PAGES) {
    const html = readFileSync(join(root, f), 'utf8');
    for (const ct of cts) assert.equal(html.split(prefetchButton(ct)).length - 1, 1, `${f}: once, ${prefetchButton(ct)}`);
    assert.equal((html.match(/apps\.apple\.com/g) || []).length, cts.length, `${f}: no other App Store link`);
    assert.doesNotMatch(html, /play\.google\.com/, `${f}: no Play link`);
  }
  for (const f of htmlUnder(join(root, 'prefetch'))) {
    const html = readFileSync(join(root, 'prefetch', f), 'utf8');
    for (const re of COMING_SOON) assert.doesNotMatch(html, re, `prefetch/${f}`);
    assert.doesNotMatch(html, /coming soon/i, `prefetch/${f}`);
  }
}

test('prefetch on sale as 1.0.0, below its minimum 1.0.1: nothing changes, action wait, and it says the version against the minimum', async () => {
  const root = fixture(), before = tree(root), out = [];
  const fetch = reply(prefetchOnSale('1.0.0'));
  const r = await run({ app: 'prefetch', root, fetch, log: (m) => out.push(m), err: (m) => out.push(m) });
  assert.deepEqual([r.action, r.changed, r.code], ['wait', false, 0]);
  assert.ok(fetch.calls > 0, 'Apple was asked');
  assert.match(out.join('\n'), /Prefetch 1\.0\.0 is on sale[^\n]*below the minimum 1\.0\.1/);
  assert.deepEqual(tree(root), before, 'nothing written');
  // the workflow's view: wait, nothing to commit
  const gh = join(scratch(), 'github-output');
  writeFileSync(gh, '');
  assert.equal(await cli(['prefetch'], { root, fetch: reply(prefetchOnSale('1.0.0')), env: { GITHUB_OUTPUT: gh }, ...quiet }), 0);
  assert.equal(readFileSync(gh, 'utf8'), 'action=wait\nchanged=false\nname=Prefetch\ndir=prefetch\n');
  assert.deepEqual(tree(root), before);
});

test('prefetch: a lookup with no version, or one that is not a plain dotted version, waits too', async () => {
  const root = fixture(), before = tree(root);
  for (const v of [[], [null], [''], ['1.0.1b'], ['v1.0.1'], ['1..1'], [101], ['1.0.1 beta']]) {
    const out = [];
    const r = await run({ app: 'prefetch', root, fetch: reply(prefetchOnSale(...v)), log: (m) => out.push(m), err: (m) => out.push(m) });
    assert.deepEqual([r.action, r.changed, r.code], ['wait', false, 0], JSON.stringify(v));
    assert.match(out.join('\n'), /minimum 1\.0\.1/, JSON.stringify(v));
    assert.deepEqual(tree(root), before, JSON.stringify(v));
  }
});

test('prefetch on sale as 1.0.1 or later: index, support and style.css switch, each page links with pt= and its own ct=, nothing says coming', async () => {
  for (const v of ['1.0.1', '1.0.2', '1.0.10', '1.1', '2.0']) {
    const root = fixture(), before = tree(root);
    assert.deepEqual(plan('prefetch', root).changes.map((c) => c.rel).sort(), PREFETCH_SWITCHED, 'the dry run lists these three');
    const r = await run({ app: 'prefetch', root, fetch: reply(prefetchOnSale(v)), ...quiet });
    assert.deepEqual([r.action, r.changed, r.code], ['switch', true, 0], v);
    const after = tree(root);
    assert.deepEqual(Object.keys(after).filter((f) => after[f] !== before[f]).sort(), PREFETCH_SWITCHED, v);
    offersPrefetch(root);
    // the support page: the button right under its first paragraph
    assert.match(readFileSync(join(root, 'prefetch/support.html'), 'utf8'), new RegExp(`</header>\\n\\n<p>Prefetch is a reader[^\\n]*</p>\\n<p class="store-row">${prefetchButton('support').replace(/[.?*+()[\]$^|\\]/g, '\\$&')}</p>\\n`));
    assert.match(readFileSync(join(root, 'prefetch/style.css'), 'utf8'), /\.store-btn\{/);
    // the next hour: Apple not asked, nothing changes
    const once = tree(root), idle = reply(prefetchOnSale('1.0.0'));
    const again = await run({ app: 'prefetch', root, fetch: idle, ...quiet });
    assert.deepEqual([again.action, again.changed, again.code, idle.calls], ['none', false, 0, 0]);
    assert.deepEqual(tree(root), once);
  }
});

// The real pages, as they are in this checkout: switched or not, below 1.0.1 nothing changes, and at 1.0.1 every page
// offers the app and none says coming.
test('the real Prefetch pages: below 1.0.1 they stay as they are; at 1.0.1 every page offers the app; then the check does nothing', async () => {
  const root = realPrefetch(), before = tree(root), was = plan('prefetch', root);
  assert.deepEqual(was.problems, []);
  const below = await run({ app: 'prefetch', root, fetch: reply(prefetchOnSale('1.0.0')), ...quiet });
  assert.equal(below.changed, false);
  assert.deepEqual(tree(root), before);
  if (was.changes.length) { // still saying coming soon: none of the pages links the App Store yet
    assert.equal(below.action, 'wait');
    for (const f of htmlUnder(join(root, 'prefetch'))) assert.doesNotMatch(readFileSync(join(root, 'prefetch', f), 'utf8'), /apps\.apple\.com/, `prefetch/${f}`);
  }
  const fetch = reply(prefetchOnSale('1.0.1'));
  const r = await run({ app: 'prefetch', root, fetch, ...quiet });
  if (was.changes.length) assert.deepEqual([r.action, r.changed, r.code], ['switch', true, 0]);
  else assert.deepEqual([r.action, r.changed, r.code, fetch.calls], ['none', false, 0, 0]);
  offersPrefetch(root);
  const once = tree(root), idle = reply(prefetchOnSale('1.0.1'));
  const again = await run({ app: 'prefetch', root, fetch: idle, ...quiet });
  assert.deepEqual([again.action, again.changed, again.code, idle.calls], ['none', false, 0, 0]);
  assert.deepEqual(tree(root), once);
});
