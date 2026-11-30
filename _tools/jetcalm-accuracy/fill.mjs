// Fills the Jetcalm forecast page's accuracy answer from jetcalm-data's daily verification summary,
// so the numbers on the page are never older than a day (they were typed by hand on 2026-11-26).
// Since 2026-11-29 it fills the translated copies too (es, pt, de, fr, and it since 2026-11-30:
// _tools/jetcalm-pages/pages.mjs). Italian says "in N casi su 100": no article to agree with the number.
//
//   node _tools/jetcalm-accuracy/fill.mjs                 # fetch latest.json from GitHub, rewrite the page
//   node _tools/jetcalm-accuracy/fill.mjs --summary f.json # use a local summary (tests)
//   node _tools/jetcalm-accuracy/fill.mjs --page p.html    # rewrite another file (tests)
//
// Only the numbers inside the known sentence change; if the sentence is not found exactly twice
// (visible FAQ + FAQPage markup) the script changes nothing and exits 1.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PAGES } from '../jetcalm-pages/pages.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
const SUMMARY_URL = 'https://raw.githubusercontent.com/JuicyPasta/jetcalm-data/main/verification/latest.json';

const arg = (name) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : undefined; };
const pct = (rate) => `${Math.round(rate * 100)}%`;

export function numbers(summary) {
  const a = summary.all;
  return {
    since: String(summary.first_report).slice(0, 10),
    reports: a.n.toLocaleString('en-US'),
    agree: pct(a.agree_rate),
    inRange: pct(a.within_range_rate),
    modExpected: pct(a.moderate_or_greater.hit_rate_expected),
    modCouldReach: pct(a.moderate_or_greater.hit_rate_could_reach),
    calm: pct(a.smooth_reports.calm_rate),
  };
}

// The sentence as written on the page; every number is a capture we replace.
const PATTERN = new RegExp(
  'Since (\\d{4}-\\d{2}-\\d{2}) this forecast has been scored against ([\\d,]+) pilot reports, mostly over the United States: '
  + 'the expected level matched what the pilot reported (\\d+%) of the time, and the report fell inside the range the page shows '
  + '\\(expected to could reach\\) (\\d+%) of the time\\. Of the reports of moderate or worse turbulence, the forecast showed moderate or more '
  + '(\\d+%) of the time on the expected level and (\\d+%) on could reach\\. Smooth reports are where it is weakest: the forecast said calm for only (\\d+%) of them',
  'g');

export function fill(html, n) {
  const found = html.match(PATTERN) || [];
  if (found.length !== 2) throw new Error(`accuracy sentence found ${found.length} times, expected 2`);
  return html.replace(PATTERN, () =>
    `Since ${n.since} this forecast has been scored against ${n.reports} pilot reports, mostly over the United States: `
    + `the expected level matched what the pilot reported ${n.agree} of the time, and the report fell inside the range the page shows `
    + `(expected to could reach) ${n.inRange} of the time. Of the reports of moderate or worse turbulence, the forecast showed moderate or more `
    + `${n.modExpected} of the time on the expected level and ${n.modCouldReach} on could reach. Smooth reports are where it is weakest: the forecast said calm for only ${n.calm} of them`);
}

// The same sentence on the translated pages (_tools/jetcalm-pages/pages.mjs), in their words and number formats.
export const LOCALIZED = {
  es: "Desde el {since} este pronóstico se ha comparado con {reports} reportes de pilotos, casi todos sobre Estados Unidos: el nivel previsto coincidió con lo que informó el piloto el {agree}% de las veces, y el reporte cayó dentro del rango que muestra la página (de «previsto» a «podría llegar a») el {inRange}% de las veces. De los reportes de turbulencia moderada o peor, el pronóstico mostró moderada o más el {modExpected}% de las veces en el nivel previsto y el {modCouldReach}% en «podría llegar a». Donde más falla es con los reportes de aire tranquilo: el pronóstico dijo calma solo en el {calm}% de ellos",
  pt: "Desde {since} esta previsão foi comparada com {reports} relatos de pilotos, quase todos sobre os Estados Unidos: o nível esperado bateu com o que o piloto relatou em {agree}% das vezes, e o relato ficou dentro da faixa que a página mostra (de “esperado” a “pode chegar a”) em {inRange}% das vezes. Dos relatos de turbulência moderada ou pior, a previsão mostrou moderada ou mais em {modExpected}% das vezes no nível esperado e em {modCouldReach}% no “pode chegar a”. Onde ela mais erra é nos relatos de ar tranquilo: a previsão disse calmo em só {calm}% deles",
  de: "Seit dem {since} wurde diese Vorhersage mit {reports} Pilotenmeldungen verglichen, die meisten über den USA: Die erwartete Stufe stimmte in {agree} % der Fälle mit der Meldung des Piloten überein, und die Meldung lag in {inRange} % der Fälle in der Spanne, die die Seite zeigt (von „erwartet“ bis „möglich bis“). Bei Meldungen von mäßigen oder stärkeren Turbulenzen zeigte die Vorhersage in {modExpected} % der Fälle mäßig oder mehr bei „erwartet“ und in {modCouldReach} % bei „möglich bis“. Am schwächsten ist sie bei ruhiger Luft: Bei nur {calm} % dieser Meldungen sagte sie ruhig",
  fr: "Depuis le {since}, cette prévision a été comparée à {reports} signalements de pilotes, surtout au-dessus des États-Unis : le niveau prévu correspondait à ce que le pilote a signalé dans {agree} % des cas, et le signalement tombait dans la fourchette affichée par la page (de « prévu » à « maximum possible ») dans {inRange} % des cas. Pour les signalements de turbulences modérées ou plus fortes, la prévision indiquait modérée ou plus dans {modExpected} % des cas au niveau prévu et dans {modCouldReach} % au maximum possible. C’est avec l’air calme qu’elle est la plus faible : elle n’a dit calme que pour {calm} % de ces signalements",
  it: "Dal {since} questa previsione è stata confrontata con {reports} segnalazioni di piloti, quasi tutte sopra gli Stati Uniti: il livello previsto corrispondeva a quello segnalato dal pilota in {agree} casi su 100, e la segnalazione rientrava nell’intervallo mostrato dalla pagina (da «prevista» a «può arrivare a») in {inRange} casi su 100. Per le segnalazioni di turbolenza moderata o più forte, la previsione indicava moderata o più in {modExpected} casi su 100 con il livello previsto e in {modCouldReach} casi su 100 con «può arrivare a». Il punto più debole è l’aria calma: per le segnalazioni senza turbolenza la previsione diceva calma solo in {calm} casi su 100",
};

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// Counts as each language writes them; any space (fr's narrow no-break one) as a plain space,
// because the FAQPage markup is the visible text with its whitespace collapsed.
const count = (n, locale) => n.toLocaleString(locale).replace(/\s/g, ' ');
const pctOf = (rate) => String(Math.round(rate * 100));

export function localizedNumbers(summary, locale) {
  const a = summary.all;
  return {
    since: String(summary.first_report).slice(0, 10),
    reports: count(a.n, locale),
    agree: pctOf(a.agree_rate),
    inRange: pctOf(a.within_range_rate),
    modExpected: pctOf(a.moderate_or_greater.hit_rate_expected),
    modCouldReach: pctOf(a.moderate_or_greater.hit_rate_could_reach),
    calm: pctOf(a.smooth_reports.calm_rate),
  };
}

// The template as a pattern: {since} a date, {reports} a count with any separator, the rest whole numbers.
const patternOf = (template) => new RegExp(escape(template).replace(/\\\{(\w+)\\\}/g, (_, k) =>
  (k === 'since' ? '\\d{4}-\\d{2}-\\d{2}' : k === 'reports' ? '(?:\\d[\\d., ]*\\d|\\d)' : '\\d+')), 'g');

export function fillLocalized(html, lang, n) {
  const template = LOCALIZED[lang];
  if (!template) throw new Error(`no accuracy sentence for ${lang}`);
  const pattern = patternOf(template);
  const found = html.match(pattern) || [];
  if (found.length !== 2) throw new Error(`${lang}: accuracy sentence found ${found.length} times, expected 2`);
  const sentence = template.replace(/\{(\w+)\}/g, (_, k) => n[k]);
  return html.replace(pattern, () => sentence);
}

async function main() {
  const page = arg('--page') || join(ROOT, 'jetcalm', 'turbulence-forecast', 'index.html');
  const local = arg('--summary');
  const summary = local ? JSON.parse(readFileSync(local, 'utf8')) : await (await fetch(SUMMARY_URL)).json();
  if (!summary?.all?.n || summary.all.n < 1000) throw new Error('summary looks wrong (fewer than 1,000 reports); page left as it was');
  // Every page is rewritten in memory first: one page without its sentence changes nothing anywhere.
  const jobs = [{ file: page, fill: (html) => fill(html, numbers(summary)) }];
  if (!arg('--page')) {
    for (const p of PAGES) {
      jobs.push({ file: join(ROOT, p.path, 'index.html'), fill: (html) => fillLocalized(html, p.lang, localizedNumbers(summary, p.locale)) });
    }
  }
  const results = jobs.map((job) => {
    const before = readFileSync(job.file, 'utf8');
    return { ...job, before, after: job.fill(before) };
  });
  for (const r of results) if (r.after !== r.before) writeFileSync(r.file, r.after);
  const changed = results.filter((r) => r.after !== r.before).length;
  console.log(changed ? `accuracy numbers updated on ${changed} page(s): ${numbers(summary).reports} reports` : 'accuracy numbers unchanged');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((e) => { console.error(e.message); process.exit(1); });
}
