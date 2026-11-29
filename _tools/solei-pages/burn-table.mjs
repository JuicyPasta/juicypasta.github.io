// Writes the numbers on the UV tanning calculator pages (English and
// Portuguese) from the calculator's own maths (solei/uv-tanning-calculator/sun.js),
// so the page text, the table and the calculator can't disagree:
//   <tbody id="burn-body">          minutes to the safe limit, UV 1–11+, types I–VI, no sunscreen
//   <span data-list="8">            "11 minutes for type I, 13 for type II, …" at UV 8
//   <span data-range="3,8">         "29 to 11 minutes for type I, …" from UV 3 to UV 8
//   <span data-t="8,3,30">          formatDuration of the safe time (UV, skin type, SPF)
//   <span data-cat="6">             the WHO category of that UV index, in lower case ("high")
//   FAQPage JSON-LD                 from the visible <section id="faq" class="faq">
// The words come from LANGS below and the category names from the calculator's
// strings.js, in the page's language.
// Run after editing a page: node _tools/solei-pages/burn-table.mjs
// The tests (solei/uv-tanning-calculator/test/page.test.mjs and i18n.test.mjs)
// fail if a page isn't what this writes.
import { readFileSync, writeFileSync, realpathSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as S from '../../solei/uv-tanning-calculator/sun.js';
import { STRINGS } from '../../solei/uv-tanning-calculator/strings.js';
import { faqOf, faqLd, withFaqLd } from './faq.mjs';

const page = (rel) => fileURLToPath(new URL(`../../solei/${rel}/index.html`, import.meta.url));
const CALC_JS = '<script type="module" src="../../uv-tanning-calculator/app.js"></script>';

// Per language: the page, how a list of times reads, and where the FAQPage goes.
export const LANGS = {
  en: { page: page('uv-tanning-calculator'), and: 'and', minutes: 'minutes', type: (r) => `for type ${r}`, to: 'to', anchor: '<script type="module" src="app.js"></script>' },
  pt: { page: page('pt/indice-uv-para-bronzear'), and: 'e', minutes: 'minutos', type: (r) => `para o tipo ${r}`, to: 'a', anchor: CALC_JS },
  // A Spanish page would add: es: { page: page('es/<slug>'), and: 'y', minutes: 'minutos', type: (r) => `para el tipo ${r}`, to: 'a', anchor: CALC_JS }
  // (strings.js has es already; Keyword Planner 2026-11-29 put es tanning searches at about 420 a month, so there's no page yet).
};
export const PAGE = LANGS.en.page;
const SKINS = [1, 2, 3, 4, 5, 6];
const L = (lang) => { if (!LANGS[lang]) throw new Error(`no language ${lang}`); return { ...LANGS[lang], ...STRINGS[lang] }; };

// Whole minutes, rounded down, as the calculator shows them.
export const burnMinutes = (uv, skin) => Math.floor(S.safeTime(uv, skin, 0).minutes + 1e-9);

export const tableRows = (lang = 'en') => Array.from({ length: 11 }, (_, i) => {
  const uv = i + 1;
  const label = uv === 11 ? '11+' : String(uv);
  return `<tr><th scope="row">${label} <small>${L(lang).cat[S.uvCategory(uv)]}</small></th>`
    + SKINS.map((skin) => `<td>${burnMinutes(uv, skin)}</td>`).join('') + '</tr>';
}).join('\n');

const series = (parts, and) => `${parts.slice(0, -1).join(', ')} ${and} ${parts.at(-1)}`;
export const listAt = (uv, lang = 'en') => {
  const l = L(lang);
  return series(SKINS.map((skin, i) => `${burnMinutes(uv, skin)}${i === 0 ? ` ${l.minutes}` : ''} ${l.type(l.roman[skin])}`), l.and);
};
export const rangeOf = (lo, hi, lang = 'en') => {
  const l = L(lang);
  return series(SKINS.map((skin, i) => `${burnMinutes(lo, skin)} ${l.to} ${burnMinutes(hi, skin)}${i === 0 ? ` ${l.minutes}` : ''} ${l.type(l.roman[skin])}`), l.and);
};
export const categoryOf = (uv, lang = 'en') => L(lang).cat[S.uvCategory(uv)].toLowerCase();
export function timeOf(uv, skin, spf) {
  const s = S.safeTime(uv, skin, spf);
  if (s.sunDown || s.minutes === null || s.capped) throw new Error(`data-t="${uv},${skin},${spf}" isn't a plain time (${JSON.stringify(s)})`);
  return S.formatDuration(s.minutes);
}


export { faqOf, faqLd };

export function build(html, lang = 'en') {
  const { anchor } = L(lang);
  let out = html.replace(/(<tbody id="burn-body">)[\s\S]*?(<\/tbody>)/, (_, a, b) => `${a}\n${tableRows(lang)}\n${b}`);
  out = out.replace(/(<span data-list="(\d+)">)[^<]*(<\/span>)/g, (_, a, uv, b) => a + listAt(Number(uv), lang) + b);
  out = out.replace(/(<span data-range="(\d+),(\d+)">)[^<]*(<\/span>)/g, (_, a, lo, hi, b) => a + rangeOf(Number(lo), Number(hi), lang) + b);
  out = out.replace(/(<span data-cat="(\d+)">)[^<]*(<\/span>)/g, (_, a, uv, b) => a + categoryOf(Number(uv), lang) + b);
  out = out.replace(/(<span data-t="(\d+),(\d),(\d+)">)[^<]*(<\/span>)/g, (_, a, uv, skin, spf, b) => a + timeOf(Number(uv), Number(skin), Number(spf)) + b);
  return withFaqLd(out, anchor);
}

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  for (const [lang, { page: file }] of Object.entries(LANGS)) {
    if (!existsSync(file)) { console.log(`${lang}: no page yet (${file})`); continue; }
    const html = readFileSync(file, 'utf8');
    const out = build(html, lang);
    writeFileSync(file, out);
    console.log(`${lang}: ${out === html ? 'unchanged' : 'written'}, ${faqOf(out).length} questions in the FAQ`);
  }
}
