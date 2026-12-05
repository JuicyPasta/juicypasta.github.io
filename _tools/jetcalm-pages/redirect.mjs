// Jetcalm's tool and article pages have one address, jetcalm.app (#191, 2026-12-05: Search Console
// found the copies here and at jetcalm.app the same and kept the wrong one). They are still written
// here, and JuicyPasta/jetcalm-site copies them to jetcalm.app, so the copy here can't simply be
// replaced by a redirect. Instead each page carries, right after its charset, a marked block that
// sends the visitor to the same page at jetcalm.app:
//
//   <!-- old-host-redirect -->
//   <meta http-equiv="refresh" content="0; url=https://jetcalm.app/turbulence-forecast/">
//   <script>location.replace("https://jetcalm.app/turbulence-forecast/" + location.search + location.hash)</script>
//   <!-- /old-host-redirect -->
//
// GitHub Pages has no 301, so: a meta refresh for browsers and crawlers without scripts, and a script
// that keeps the query and the # (a forecast shared by an old build of the app carries its route in
// the query: turbulence-forecast/link.js). The refresh comes first, so the script's navigation is
// the later one: WebKit's navigation scheduler lets a later navigation of equal or shorter delay
// replace a pending one (with the script first, the bare refresh would win there), and Chromium
// drops the refresh once the script navigates. Checked 2026-12-05 (jetcalm-site docs/qa/2026-12-05-eng5/):
// iOS Safari on a simulator and headless Chromium, a slow jetcalm.app included, land on the same forecast.
//
// jetcalm-site's mirror.py takes the block out and publishes nothing if a page there would still
// redirect. The home page, support and privacy answer here as they are (KEEP): the apps and the store
// listings link them. domain.test.mjs checks every page.
//
//   node _tools/jetcalm-pages/redirect.mjs    # writes the block into every page outside KEEP, takes it out of KEEP
import { readdirSync, readFileSync, writeFileSync, realpathSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const PAGES_DIR = join(ROOT, 'jetcalm');
export const SITE = 'https://jetcalm.app/';
/** Pages (relative to jetcalm/) that answer here and never redirect. */
export const KEEP = new Set(['index.html', 'support.html', 'privacy.html']);
export const START = '<!-- old-host-redirect -->';
export const END = '<!-- /old-host-redirect -->';
const AFTER = '<meta charset="utf-8">\n';
const BLOCK = /<!-- old-host-redirect -->[\s\S]*?<!-- \/old-host-redirect -->\n?/g;

/** Where a page lives at jetcalm.app: 'de/flugangst/index.html' -> 'https://jetcalm.app/de/flugangst/'. */
export const target = (file) => SITE + file.replace(/(^|\/)index\.html$/, '$1');

/** The block for a page, with its own address. */
export const block = (file) => {
  const url = target(file);
  return `${START}\n<meta http-equiv="refresh" content="0; url=${url}">\n`
    + `<script>location.replace(${JSON.stringify(url)} + location.search + location.hash)</script>\n${END}\n`;
};

/** The page without the block: what jetcalm.app serves. */
export const withoutRedirect = (html) => html.replace(BLOCK, '');

/** The page with its block (one, right after the charset), or without one for a page in KEEP. */
export function withRedirect(html, file) {
  const bare = withoutRedirect(html);
  if (KEEP.has(file)) return bare;
  if (!bare.includes(AFTER)) throw new Error(`${file}: no <meta charset="utf-8"> line to put the redirect after`);
  return bare.replace(AFTER, AFTER + block(file));
}

/** Every page of jetcalm/ (tests and dot folders left out), relative to it. */
export const pages = (dir = PAGES_DIR) => {
  const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => {
    if (e.name === 'test' || e.name.startsWith('.')) return [];
    return e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)];
  });
  return walk(dir).filter((f) => f.endsWith('.html')).map((f) => relative(dir, f).split('\\').join('/')).sort();
};

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  for (const file of pages()) {
    const path = join(PAGES_DIR, file);
    const html = readFileSync(path, 'utf8');
    const out = withRedirect(html, file);
    if (out !== html) writeFileSync(path, out);
    console.log(`${file}: ${KEEP.has(file) ? 'stays' : `-> ${target(file)}`}${out === html ? '' : ' (written)'}`);
  }
}
