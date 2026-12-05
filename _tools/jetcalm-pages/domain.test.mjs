// Jetcalm's pages are written here (juicypasta.github.io/jetcalm/) and copied by JuicyPasta/jetcalm-site
// to the root of jetcalm.app, their one address. So that the two copies never compete and the same files
// work at both:
//   - here, every tool and article page sends the visitor to the same page at jetcalm.app, query and #
//     kept (a meta refresh and a script in a marked block, written by redirect.mjs; the mirror takes
//     it out). The home page, support and privacy answer here as they are: the apps and the store
//     listings link them;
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
import { runInNewContext } from 'node:vm';
import { KEEP, START, END, block, withoutRedirect } from './redirect.mjs';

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

test('here, every tool and article page sends the visitor to its own jetcalm.app address; home, support and privacy stay', () => {
  // The 19 pages of the sitemap: 17 redirect, the home page and support answer here (privacy is in no sitemap).
  const listed = readFileSync(join(ROOT, 'sitemap.txt'), 'utf8').split('\n').filter((l) => l.startsWith(SITE));
  const fileOf = (url) => { const path = url.slice(SITE.length); return path === '' || path.endsWith('/') ? `${path}index.html` : path; };
  assert.equal(listed.length, 19);
  assert.deepEqual([...KEEP].sort(), ['index.html', 'privacy.html', 'support.html']);
  assert.deepEqual(listed.map(fileOf).filter((f) => !KEEP.has(f)).sort(), pages.filter((f) => !KEEP.has(f)).sort());
  assert.equal(pages.filter((f) => !KEEP.has(f)).length, 17);
  for (const f of pages) {
    const html = read(f);
    if (KEEP.has(f)) {
      assert.ok(!html.includes('old-host-redirect') && !/http-equiv/i.test(html) && !/location\.(replace|assign|href)/.test(html), `${f} must not redirect`);
      continue;
    }
    // One block, right after the charset, naming the page's own address.
    assert.equal(html.split(START).length - 1, 1, f);
    assert.equal(html.split(END).length - 1, 1, f);
    assert.ok(html.includes(`<meta charset="utf-8">\n${START}\n<meta http-equiv="refresh" content="0; url=${addressOf(f)}">\n`), f);
    assert.ok(html.includes(`<meta charset="utf-8">\n${block(f)}`), f);
    // Nothing outside the block redirects: without it the page is the one jetcalm.app serves.
    const rest = withoutRedirect(html);
    assert.ok(!rest.includes('old-host-redirect') && !/http-equiv/i.test(rest) && !/location\.(replace|assign|href)/.test(rest), f);
  }
});

test('the redirect keeps the query and the #: a link to a page here opens the same link at jetcalm.app', () => {
  for (const f of pages.filter((f) => !KEEP.has(f))) {
    const script = block(f).match(/<script>([\s\S]*?)<\/script>/)[1];
    for (const [search, hash] of [['', ''], ['?from=JFK&to=LHR&date=2026-11-23&time=18%3A30&flight=BA112', ''], ['?utm_medium=cpc', '#faq']]) {
      let went = null;
      runInNewContext(script, { location: { search, hash, replace: (url) => { went = url; } } });
      assert.equal(went, `${addressOf(f)}${search}${hash}`, f);
    }
  }
});
