// Approval day for an app's free web pages: every "coming soon to the App Store" line becomes
// the App Store button Jetcalm's pages have (same markup, same ct=web-<page> token, words in the
// page's language), the support page gets the button under its first paragraph, and the app's
// style.css gets the button's rules. Usage, from the repo root:
//   node _tools/app-live/switch.mjs <solei|rotinia|latecup|prefetch>           dry run: what would change
//   node _tools/app-live/switch.mjs <solei|rotinia|latecup|prefetch> --write   change the files
// It stops (exit 1) when a page still says "coming soon" in a way it can't change, and --write
// refuses (exit 2) until the public lookup (itunes.apple.com/lookup?id=…) finds the app on sale,
// and, for an app with a minVersion in apps.mjs (Prefetch: 1.0.1), on sale at that version or later.
// Running it again after --write changes nothing. Apps, ids and words: apps.mjs.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join, relative, dirname, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { APPS, WORDS, COMING_SOON } from './apps.mjs';

export const REPO = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
// Storefronts the lookup asks, in order; the first one that has the app is enough.
export const COUNTRIES = ['us', 'gb', 'br', 'de'];
export const CSS_MARK = '.store-btn{';
export const CSS = `
/* App Store button, as on Jetcalm's pages (_tools/app-live/switch.mjs). The grey border keeps it visible in dark mode. */
.store-btn{display:inline-block;background:#000;color:#fff!important;text-decoration:none;font-weight:600;padding:10px 16px;border-radius:10px;margin:4px 8px 4px 0;border:1px solid #a6a6a6}
.store-btn:hover,.store-btn:focus{background:#333}
.store-row .store-note{font-size:14px;color:var(--muted);margin:0 8px 0 0}
`;
const USAGE = `usage: node _tools/app-live/switch.mjs <${Object.keys(APPS).join('|')}> [--write]`;

export const storeUrl = (app, ct) => `https://apps.apple.com/app/id${app.id}?pt=126820905&amp;ct=web-${ct}&amp;mt=8`;

// For the page tests: the page without this app's own App Store links (the ones the switch writes),
// so "no store link" checks hold before and after the switch and still catch any other one.
export const withoutOwnStoreLinks = (html, appKey) =>
  html.replace(new RegExp(`https://apps\\.apple\\.com/app/id${APPS[appKey].id}\\?pt=126820905&amp;ct=web-[a-z0-9-]+&amp;mt=8`, 'g'), '');

export function pageLang(html) {
  const m = html.match(/<html[^>]*\slang="([A-Za-z]+)/);
  return m ? m[1].toLowerCase() : 'en';
}

// The page's campaign token (without "web-"). App Store Connect allows 40 characters in all.
export function campaign(app, page, lang) {
  if (Object.hasOwn(app.ct, page)) return app.ct[page];
  const folder = page.replace(/\/$/, '').split('/').pop().replace(/\.html$/, '');
  return (lang === 'en' ? folder : `${lang}-${folder}`).slice(0, 36).replace(/-+$/, '');
}

export function storeRow(app, lang, ct, { apos = '’', tail = '' } = {}) {
  const w = WORDS[lang];
  const note = app.android === 'coming' ? `${w.devices} ${w.android}` : w.devices;
  return `<p class="store-row"><a class="store-btn" href="${storeUrl(app, ct)}" rel="noopener">${w.button(app.name, apos)}</a> <span class="store-note">${note}</span>${tail}</p>`;
}

// A dotted version as numbers ('1.0.10' → [1, 0, 10]); null for anything else (missing, '', '1.0.1b', 'v1', 101).
export function versionParts(v) {
  if (typeof v !== 'string' || !/^\d+(\.\d+)*$/.test(v.trim())) return null;
  return v.trim().split('.').map(Number);
}

// v is min or later, part by part as numbers (1.0.10 > 1.0.9, 1.1 > 1.0.1, 1.0 = 1.0.0). False when either one
// isn't a dotted version: an answer it can't read is "not yet".
export function atLeast(v, min) {
  const a = versionParts(v), b = versionParts(min);
  if (!a || !b) return false;
  for (let i = 0; i < Math.max(a.length, b.length); i++) if ((a[i] ?? 0) !== (b[i] ?? 0)) return (a[i] ?? 0) > (b[i] ?? 0);
  return true;
}

// One page. page: its path inside the app's folder ('' for index.html at the top).
export function switchPage(html, app, page) {
  const lang = pageLang(html);
  const ct = campaign(app, page, lang);
  const w = WORDS[lang];
  const edits = [], problems = [];
  const swap = (old, make) => {
    if (!w) { problems.push(`no words for language "${lang}": add them to WORDS in _tools/app-live/apps.mjs`); return old; }
    const neu = make();
    edits.push({ old, new: neu });
    return neu;
  };
  // 1. The line under each "get the app" card: <p><strong>Coming soon to the App Store …</strong> <a href="../">About …</a> …</p>.
  //    The link to the app's page and anything after it stay.
  let out = html.replace(/<section class="app-cta card">[\s\S]*?<\/section>/g, (section) =>
    section.replace(/<p><strong>([^<]*App Store[^<]*)<\/strong>([\s\S]*?)<\/p>/, (old, strong, tail) =>
      swap(old, () => storeRow(app, lang, ct, { apos: /'/.test(strong) && !/’/.test(strong) ? "'" : '’', tail }))));
  // 2. "The apps for iPhone, iPad and Android are on their way. Until they are in the stores, …" (Latecup's map page).
  out = out.replace(/<p><strong>[^<]*\bon (?:its|their) way\.<\/strong>[^<]*<\/p>/g, (old) => swap(old, () => storeRow(app, lang, ct)));
  // 2b. Beli-style landing page coming-soon rows (<p class="store-row"><strong>Coming soon to the App Store.</strong></p>).
  let storeRowCount = 0;
  out = out.replace(/<p class="store-row"><strong>([^<]*App Store[^<]*)<\/strong>([\s\S]*?)<\/p>/g, (old, strong, tail) => {
    const rowCt = storeRowCount++ === 0 ? ct : `${ct}-footer`;
    return swap(old, () => storeRow(app, lang, rowCt, { apos: /'/.test(strong) && !/’/.test(strong) ? "'" : '’', tail }));
  });
  // 3. The support page (app.support, else index.html, the support page before the 2026-12-03 redesign) has no
  //    coming-soon line: it gets the button under its first paragraph, unless it has one already.
  if (page === (app.support ?? '') && w && !out.includes('class="store-btn"')) {
    const m = out.match(/<\/header>\s*<p>[\s\S]*?<\/p>/);
    if (m) {
      const row = storeRow(app, lang, ct);
      edits.push({ old: '', new: row });
      out = out.replace(m[0], `${m[0]}\n${row}`);
    } else problems.push('support page: no paragraph after </header> to put the button under');
  }
  // 4. Anything that still says the app is coming.
  for (const re of COMING_SOON) if (re.test(out)) problems.push(`still says ${re} after the switch: teach switch.mjs this page`);
  return { html: out, lang, ct, edits, problems };
}

function htmlFiles(dir) {
  const out = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.name.startsWith('.') || ['test', 'lib', 'node_modules'].includes(e.name)) continue;
    const p = join(dir, e.name);
    if (e.isDirectory()) out.push(...htmlFiles(p));
    else if (e.name.endsWith('.html')) out.push(p);
  }
  return out.sort();
}

// What the switch would do to one app's folder under root. Reads only.
export function plan(appKey, root = REPO) {
  const app = APPS[appKey];
  if (!app) throw new Error(`unknown app "${appKey}" (${Object.keys(APPS).join(', ')})`);
  const base = join(root, app.dir);
  const changes = [], problems = [];
  for (const file of htmlFiles(base)) {
    const rel = relative(root, file).split(sep).join('/');
    const page = relative(base, file).split(sep).join('/').replace(/(^|\/)index\.html$/, '$1');
    const before = readFileSync(file, 'utf8');
    const r = switchPage(before, app, page);
    problems.push(...r.problems.map((p) => `${rel}: ${p}`));
    if (r.html !== before) changes.push({ file, rel, lang: r.lang, ct: r.ct, edits: r.edits, before, after: r.html });
  }
  const css = join(base, 'style.css');
  const cssBefore = readFileSync(css, 'utf8');
  if (!cssBefore.includes(CSS_MARK)) {
    changes.push({ file: css, rel: relative(root, css).split(sep).join('/'), css: true, before: cssBefore, after: cssBefore.replace(/\n*$/, '\n') + CSS });
  }
  return { app, changes, problems };
}

// Is the app on sale? The public lookup returns 0 results until it is. The first storefront that has the app
// answers. With a minVersion (apps.mjs) the app counts only at that version or later: below it, with no version, or
// with one that isn't dotted numbers, it is { live: false, below: true, version, country, why }, why saying which
// version is on sale against the minimum.
export async function lookup(app, fetchImpl = globalThis.fetch) {
  const tried = [];
  for (const country of COUNTRIES) {
    try {
      const res = await fetchImpl(`https://itunes.apple.com/lookup?id=${app.id}&country=${country}`, { signal: AbortSignal.timeout(15000) });
      if (!res.ok) { tried.push(`${country}: HTTP ${res.status}`); continue; }
      const body = await res.json();
      const hit = (body.results || []).find((r) => String(r.trackId) === app.id);
      if (hit && app.minVersion && !atLeast(hit.version, app.minVersion)) {
        const v = hit.version;
        const why = v == null ? `${app.name} is on sale (lookup, ${country}) with no version given, so it counts as below the minimum ${app.minVersion}`
          : !versionParts(v) ? `${app.name} is on sale (lookup, ${country}) as "${v}", not a dotted version, so it counts as below the minimum ${app.minVersion}`
          : `${app.name} ${v} is on sale (lookup, ${country}), below the minimum ${app.minVersion}`;
        return { live: false, below: true, version: v, country, why };
      }
      if (hit) return { live: true, version: hit.version, country };
      tried.push(`${country}: ${body.resultCount ?? 0} results`);
    } catch (e) {
      tried.push(`${country}: ${e.message}`);
    }
  }
  return { live: false, why: tried.join(', ') };
}

export async function main(args, { root = REPO, fetch: fetchImpl = globalThis.fetch, log = console.log, err = console.error } = {}) {
  const write = args.includes('--write');
  const names = args.filter((a) => !a.startsWith('--'));
  if (names.length !== 1 || !APPS[names[0]] || args.some((a) => a.startsWith('--') && a !== '--write')) {
    err(USAGE);
    return 64;
  }
  const { app, changes, problems } = plan(names[0], root);
  log(`${app.name} (App Store id ${app.id}): ${changes.length} file${changes.length === 1 ? '' : 's'} to change`);
  for (const c of changes) {
    if (c.css) { log(`  ${c.rel}  + the App Store button rules`); continue; }
    log(`  ${c.rel}  [${c.lang}, ct=web-${c.ct}]`);
    for (const e of c.edits) {
      if (e.old) log(`    - ${e.old}`);
      log(`    + ${e.new}`);
    }
  }
  if (problems.length) {
    err(`Stopped: ${problems.length} problem${problems.length === 1 ? '' : 's'}; nothing written.`);
    for (const p of problems) err(`  ${p}`);
    return 1;
  }
  const sale = await lookup(app, fetchImpl);
  log(sale.live ? `App Store: ${app.name} ${sale.version} is on sale (lookup, ${sale.country}).`
    : sale.below ? `App Store: ${sale.why} (minVersion in apps.mjs).` : `App Store: ${app.name} is not on sale yet (lookup: ${sale.why}).`);
  if (!write) {
    const refuses = app.minVersion ? `the lookup shows ${app.name} ${app.minVersion} or later` : 'the lookup finds the app';
    log(`Dry run: nothing written.${changes.length ? (sale.live ? ' Run again with --write to switch.' : ` --write refuses until ${refuses}.`) : ' Already switched.'}`);
    return 0;
  }
  if (!sale.live) {
    err(sale.below ? `Refusing to write: ${sale.why}. Nothing written.`
      : `Refusing to write: the App Store lookup can't confirm ${app.name} is on sale. Nothing written.`);
    return 2;
  }
  for (const c of changes) writeFileSync(c.file, c.after);
  log(changes.length ? `Wrote ${changes.length} files. Check them, run the page tests, commit and push.` : 'Already switched: nothing to change.');
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exitCode = await main(process.argv.slice(2));
