// Seven apps' pages are written here and served at two addresses: here (juicypasta.github.io/<app>/)
// and, copied every hour by JuicyPasta/<app>-site's mirror.py, at the root of <app>.ottoapp.dev,
// which is their one canonical address (since 2026-12-03, 121a151). So that the two copies never
// compete for the same search (Shared #169):
//   - each page names exactly one canonical address, its <app>.ottoapp.dev one, on both hosts; the
//     privacy policy keeps this host's address, because the store listings link it here and the
//     mirrors copy it untouched (STAYS in mirror.py), except Lapsebook's and Kickwerk's, whose mirrors move it too;
//   - og:url, where a page has one, is that same address;
//   - no other page, hreflang, JSON-LD, script or diagram names a page's old address;
//   - both sitemaps list the pages only at <app>.ottoapp.dev, and each entry there is a page.
// A page with no canonical link fails here: the two copies would leave the choice to Google.
// Jetcalm and Latecup have their own domain tests (_tools/jetcalm-pages, _tools/latecup-pages).
// Run: node --test _tools/ottoapp-pages/domain.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, relative } from 'node:path';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
// app -> does its mirror keep privacy.html canonical at juicypasta.github.io (mirror.py STAYS)?
const APPS = { rotinia: true, solei: true, macrospot: true, prefetch: true, residencylog: true, lapsebook: false, kickwerk: false };

const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
  if (e.name === 'test' || e.name.startsWith('.')) return [];
  return e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)];
});
const filesOf = (app) => walk(join(ROOT, app)).map((f) => relative(join(ROOT, app), f).split('\\').join('/'));
const read = (app, f) => readFileSync(join(ROOT, app, f), 'utf8');
const host = (app) => `https://${app}.ottoapp.dev/`;
const old = (app) => `https://juicypasta.github.io/${app}/`;
const OLD = (app) => new RegExp(`https://juicypasta\\.github\\.io/${app}(?![-\\w])`);
const path = (f) => f.replace(/(^|\/)index\.html$/, '$1');
const canonicalOf = (app, f) => (f === 'privacy.html' && APPS[app] ? old(app) : host(app)) + path(f);
const canonicals = (html) => [...html.matchAll(/<link\b[^>]*\brel=["']canonical["'][^>]*>/gi)]
  .map((m) => (/\bhref=["']([^"']*)["']/i.exec(m[0]) || [, '(no href)'])[1]);

test('each page names one canonical address: its <app>.ottoapp.dev one (the privacy policy as its mirror keeps it)', () => {
  let n = 0;
  for (const app of Object.keys(APPS)) {
    for (const f of filesOf(app).filter((f) => f.endsWith('.html'))) {
      assert.deepEqual(canonicals(read(app, f)), [canonicalOf(app, f)], `${app}/${f}`);
      n++;
    }
  }
  assert.ok(n >= 35, `${n} pages`); // 39 on 2026-12-08
});

test('og:url, where a page has one, is its canonical address', () => {
  for (const app of Object.keys(APPS)) {
    for (const f of filesOf(app).filter((f) => f.endsWith('.html'))) {
      const og = [...read(app, f).matchAll(/<meta\b[^>]*\bproperty=["']og:url["'][^>]*\bcontent=["']([^"']*)["']/gi)].map((m) => m[1]);
      if (og.length) assert.deepEqual(og, [canonicalOf(app, f)], `${app}/${f}`);
    }
  }
});

test('no page, script or diagram names a page at its old address (the privacy policy\'s own canonical aside)', () => {
  for (const app of Object.keys(APPS)) {
    for (const f of filesOf(app).filter((f) => /\.(html|js|mjs|css|json|txt|xml|svg|webmanifest)$/.test(f))) {
      let text = read(app, f);
      if (f === 'privacy.html' && APPS[app]) text = text.replace(`<link rel="canonical" href="${old(app)}privacy.html">`, '');
      const hit = OLD(app).exec(text);
      assert.equal(hit, null, `${app}/${f}: ${hit && text.slice(hit.index, hit.index + 70)}`);
    }
  }
});

test('both sitemaps list the pages only at <app>.ottoapp.dev, and each entry is a page that is there', () => {
  const xml = [...readFileSync(join(ROOT, 'sitemap.xml'), 'utf8').matchAll(/<loc>\s*([^<]*?)\s*<\/loc>/g)].map((m) => m[1]);
  const txt = readFileSync(join(ROOT, 'sitemap.txt'), 'utf8').split('\n').map((l) => l.trim()).filter(Boolean);
  for (const [name, urls] of [['sitemap.xml', xml], ['sitemap.txt', txt]]) {
    for (const app of Object.keys(APPS)) {
      const stale = urls.filter((u) => OLD(app).test(u));
      assert.deepEqual(stale, [], `${name} lists ${app} pages at the old address`);
      const listed = urls.filter((u) => u.startsWith(host(app)));
      assert.ok(listed.length >= 1, `${name} lists no ${app} page`);
      for (const u of listed) {
        const rel = u.slice(host(app).length);
        const file = rel === '' || rel.endsWith('/') ? `${rel}index.html` : rel;
        assert.ok(existsSync(join(ROOT, app, file)), `${name}: ${u} is not a page`);
      }
    }
  }
});
