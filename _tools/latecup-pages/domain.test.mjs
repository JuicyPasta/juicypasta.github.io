// Latecup's pages are served at two addresses: here (juicypasta.github.io/latecup/) and, copied by
// JuicyPasta/latecup-site, at the root of latecup.app, which is their canonical address. So that the
// two copies never compete and the same files work at both:
//   - each page, the map and the privacy policy included, names its latecup.app address as canonical,
//     and its og:url, og:image, JSON-LD and breadcrumbs say the same;
//   - no page or script names the old address of a page (the privacy policy's sentence that the web
//     map is at juicypasta.github.io/latecup is text a visitor reads, not an address, and stays);
//   - links between the pages are relative, never from the root of the host;
//   - the data feed keeps its address, https://juicypasta.github.io/latecup-data/v1/: the released
//     apps read it there;
//   - both sitemaps list each page at latecup.app, and nothing at the old address.
// Run: node --test _tools/latecup-pages/domain.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, relative } from 'node:path';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const SITE = 'https://latecup.app/';
const OLD = /https:\/\/juicypasta\.github\.io\/latecup(?![-\w])/; // the pages' old address; never latecup-data, the feed
const FEED = 'https://juicypasta.github.io/latecup-data/v1/';

const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
  if (e.name === 'test' || e.name.startsWith('.')) return [];
  return e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)];
});
const files = walk(join(ROOT, 'latecup')).map((f) => relative(join(ROOT, 'latecup'), f).split('\\').join('/'));
const read = (f) => readFileSync(join(ROOT, 'latecup', f), 'utf8');
const pages = files.filter((f) => f.endsWith('.html'));
const addressOf = (f) => SITE + f.replace(/(^|\/)index\.html$/, '$1');
const ld = (html) => [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
const strings = (x) => (typeof x === 'string' ? [x] : x && typeof x === 'object' ? Object.values(x).flatMap(strings) : []);

test('each page names its latecup.app address as canonical, once', () => {
  assert.ok(pages.length >= 160, `${pages.length} pages`);
  for (const f of pages) {
    const canonical = [...read(f).matchAll(/<link rel="canonical" href="([^"]*)">/g)].map((m) => m[1]);
    assert.deepEqual(canonical, [addressOf(f)], f);
  }
});

test('og:url is the page, og:image a file of the site, both at latecup.app', () => {
  for (const f of pages) {
    const html = read(f), og = Object.fromEntries([...html.matchAll(/<meta property="og:(url|image)" content="([^"]+)">/g)].map((m) => [m[1], m[2]]));
    if (f === 'privacy.html') { assert.deepEqual(og, {}, 'the privacy policy has no og tags'); continue; }
    assert.equal(og.url, addressOf(f), f);
    assert.ok(og.image.startsWith(SITE) && files.includes(og.image.slice(SITE.length)), `${f}: ${og.image}`);
  }
});

test('structured data names latecup.app: the map\'s url, and each breadcrumb is a page that is there, ending at this one', () => {
  for (const f of pages) {
    for (const block of ld(read(f))) {
      for (const s of strings(block)) assert.doesNotMatch(s, OLD, `${f}: ${s}`);
      if (block['@type'] === 'WebApplication') assert.equal(block.url, addressOf(f), f);
      if (block['@type'] !== 'BreadcrumbList') continue;
      const items = block.itemListElement.map((i) => i.item);
      for (const url of items) assert.ok(url.startsWith(SITE) && pages.includes(`${url.slice(SITE.length)}index.html`), `${f}: ${url} is not a page`);
      assert.equal(items.at(-1), addressOf(f), f);
    }
  }
  assert.equal(ld(read('index.html'))[0]['@type'], 'WebApplication');
});

test('no page or script names the old address of a page', () => {
  for (const f of files.filter((f) => /\.(html|js|css|json|txt|xml|svg)$/.test(f) && !f.startsWith('lib/'))) {
    const hit = OLD.exec(read(f));
    assert.equal(hit, null, `${f}: ${hit && read(f).slice(hit.index, hit.index + 60)}`);
  }
  assert.doesNotMatch(readFileSync(join(ROOT, '_tools/latecup-pages/build.mjs'), 'utf8').replace(/const OLD_SITE = [^\n]*\n/, ''), OLD,
    'the builder writes the new address; the old one is there only to replace old sitemap lines');
});

test('the same files work at both addresses: relative links, and the feed at its own address, unchanged', () => {
  for (const f of pages) assert.ok(!/(?:href|src)="\/(?!\/)/.test(read(f)), `${f}: a link from the root of the host`);
  for (const f of files.filter((f) => f.endsWith('.js') && !f.startsWith('lib/'))) {
    const js = read(f);
    assert.ok(!/['"`]\/latecup(-data)?\//.test(js), `${f}: a path from the root of the host`);
    for (const [url] of js.matchAll(/https:\/\/juicypasta\.github\.io\/[^'"`\s]*/g)) assert.ok(url.startsWith(FEED), `${f}: ${url}`);
  }
  assert.match(read('map.js'), new RegExp(`var FEED = '${FEED.replace(/[.]/g, '\\.')}';`), 'the map reads the feed where the apps do');
  assert.ok(readFileSync(join(ROOT, '_tools/latecup-pages/build.mjs'), 'utf8').includes(`(arg('--feed') || '${FEED}')`), 'so does the builder');
  assert.ok(readFileSync(join(ROOT, '_tools/latecup-pages/compare.cjs'), 'utf8').includes(`const LIVE = '${FEED}';`), 'and the comparison');
});

test('both sitemaps list each page at latecup.app, and nothing at the old address', () => {
  const xml = readFileSync(join(ROOT, 'sitemap.xml'), 'utf8');
  const txt = readFileSync(join(ROOT, 'sitemap.txt'), 'utf8').split('\n');
  assert.doesNotMatch(xml, OLD); assert.ok(!txt.some((l) => OLD.test(l)));
  const listed = [...xml.matchAll(/<loc>(https:\/\/latecup\.app\/[^<]*)<\/loc>/g)].map((m) => m[1]);
  assert.deepEqual([...listed].sort(), pages.map(addressOf).sort(), 'sitemap.xml: one line for each page');
  assert.deepEqual(txt.filter((l) => l.startsWith(SITE)), listed, 'sitemap.txt: the same, in the same order');
});
