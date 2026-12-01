// Jetcalm's pages are served at two addresses: here (juicypasta.github.io/jetcalm/) and, copied by
// JuicyPasta/jetcalm-site, at the root of jetcalm.app, which is their canonical address. So that the
// two copies never compete and the same files work at both:
//   - every page names its jetcalm.app address as canonical; the privacy policy alone keeps this host
//     (the store listings link to it here);
//   - no page mentions its old address anywhere else (hreflang, og:url, JSON-LD, visible text);
//   - links between the pages are relative, never from the root of the host;
//   - the data feed is read from its full address: it stays on juicypasta.github.io.
// Run: node --test _tools/jetcalm-pages/domain.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, relative } from 'node:path';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const SITE = 'https://jetcalm.app/';
const OLD = 'https://juicypasta.github.io/jetcalm/';
const STAYS = new Set(['privacy.html']);

const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
  if (e.name === 'test' || e.name.startsWith('.')) return [];
  return e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)];
});
const files = walk(join(ROOT, 'jetcalm')).map((f) => relative(join(ROOT, 'jetcalm'), f).split('\\').join('/'));
const read = (f) => readFileSync(join(ROOT, 'jetcalm', f), 'utf8');
const pages = files.filter((f) => f.endsWith('.html'));
const addressOf = (f) => SITE + f.replace(/(^|\/)index\.html$/, '$1');

test('every page names its jetcalm.app address as canonical; the privacy policy keeps the old host', () => {
  assert.ok(pages.length >= 19, `${pages.length} pages`);
  for (const f of pages) {
    const canonical = [...read(f).matchAll(/<link rel="canonical" href="([^"]*)">/g)].map((m) => m[1]);
    assert.deepEqual(canonical, [STAYS.has(f) ? OLD + f : addressOf(f)], f);
  }
});

test('no page or script mentions the old address of a page', () => {
  for (const f of files.filter((f) => /\.(html|js|css|json)$/.test(f) && !STAYS.has(f))) {
    assert.ok(!read(f).includes('juicypasta.github.io/jetcalm/'), f);
  }
});

test('hreflang, og:url and og:image point at jetcalm.app, and every hreflang target is a page', () => {
  for (const f of pages.filter((f) => !STAYS.has(f))) {
    const html = read(f);
    for (const [, url] of html.matchAll(/<link rel="alternate" hreflang="[^"]+" href="([^"]+)">/g)) {
      assert.ok(url.startsWith(SITE), `${f}: ${url}`);
      assert.ok(pages.includes(`${url.slice(SITE.length)}index.html`), `${f}: ${url} is not a page`);
    }
    for (const [, prop, url] of html.matchAll(/<meta property="og:(url|image)" content="([^"]+)">/g)) {
      assert.ok(url.startsWith(SITE), `${f}: og:${prop} ${url}`);
      if (prop === 'url') assert.equal(url, addressOf(f), f);
      else assert.ok(files.includes(url.slice(SITE.length)), `${f}: ${url} is not a file`);
    }
  }
});

test('the same files work at both addresses: relative links, the feed by its full address', () => {
  for (const f of pages) {
    assert.ok(!/(?:href|src)="\/(?!\/)/.test(read(f)), `${f}: a link from the root of the host`);
  }
  for (const f of files.filter((f) => f.endsWith('.js'))) {
    const js = read(f);
    assert.ok(!/['"`]\/jetcalm(-data)?\//.test(js), `${f}: a path from the root of the host`);
    for (const [url] of js.matchAll(/https:\/\/juicypasta\.github\.io\/[^'"`\s]*/g)) {
      assert.ok(url.startsWith('https://juicypasta.github.io/jetcalm-data/'), `${f}: ${url}`);
    }
  }
});

test('both sitemaps list each page at jetcalm.app, and nothing at the old address', () => {
  const xml = readFileSync(join(ROOT, 'sitemap.xml'), 'utf8');
  const txt = readFileSync(join(ROOT, 'sitemap.txt'), 'utf8').split('\n');
  assert.ok(!xml.includes(OLD) && !txt.some((l) => l.startsWith(OLD)));
  for (const f of pages.filter((f) => !STAYS.has(f))) {
    assert.ok(xml.includes(`<loc>${addressOf(f)}</loc>`), `sitemap.xml: ${addressOf(f)}`);
    assert.ok(txt.includes(addressOf(f)), `sitemap.txt: ${addressOf(f)}`);
  }
});
