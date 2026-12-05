// Writes /jetcalm/turbulence-forecast-accuracy/ from jetcalm-data's verification summary: the whole
// scorecard (headline numbers, by reported intensity, forecast level against report, by day), the
// method and its limits. Every number on the page comes from the summary, so the daily workflow
// (.github/workflows/jetcalm-accuracy.yml) can rewrite it without anyone typing a number.
// At juicypasta.github.io the page sends visitors to jetcalm.app (the block from
// _tools/jetcalm-pages/redirect.mjs, which jetcalm-site's mirror takes out).
//
//   node _tools/jetcalm-accuracy/scorecard.mjs                  # fetch latest.json, write the page
//   node _tools/jetcalm-accuracy/scorecard.mjs --summary f.json # use a local summary (tests)
//   node _tools/jetcalm-accuracy/scorecard.mjs --out p.html     # write somewhere else (tests)
//
// A summary without the fields below, or with under 500 matched reports, is refused: the page is
// left as it was and the script exits 1.
import { readFileSync, writeFileSync, mkdirSync, realpathSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { block } from '../jetcalm-pages/redirect.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
export const SUMMARY_URL = 'https://raw.githubusercontent.com/JuicyPasta/jetcalm-data/main/verification/latest.json';
export const PAGE = join(ROOT, 'jetcalm', 'turbulence-forecast-accuracy', 'index.html');
export const URL_ = 'https://jetcalm.app/turbulence-forecast-accuracy/';
const METHOD = 'https://github.com/JuicyPasta/jetcalm-data/blob/main/docs/verification.md';
const MATCHES = 'https://github.com/JuicyPasta/jetcalm-data/tree/main/verification';

const LEVELS = ['calm', 'light', 'moderate', 'strong', 'severe'];
const LEVEL_NAME = { calm: 'Calm', light: 'Light', moderate: 'Moderate', strong: 'Strong', severe: 'Severe' };
const LEVEL_COLOR = { calm: '#6fbf9b', light: '#cfe36a', moderate: '#f2c14e', strong: '#ee8a3c', severe: '#c9503c' };
const REPORTED = ['none', 'light', 'light-moderate', 'moderate', 'severe'];
const REPORTED_NAME = { none: 'Smooth', light: 'Light', 'light-moderate': 'Light to moderate', moderate: 'Moderate', severe: 'Severe' };

const int = (n) => Math.round(n).toLocaleString('en-US');
const pct = (rate) => `${Math.round(rate * 100)}%`;
const share = (part, whole) => (whole > 0 ? pct(part / whole) : 'no reports');
const sum = (row) => REPORTED.reduce((t, k) => t + (row?.[k] ?? 0), 0);

// Everything the page prints, worked out once.
export function figures(summary) {
  const a = summary?.all;
  const need = [a?.n, a?.agree_rate, a?.within_range_rate, a?.moderate_or_greater?.reports, a?.moderate_or_greater?.hit_rate_expected,
    a?.moderate_or_greater?.hit_rate_could_reach, a?.smooth_reports?.reports, a?.smooth_reports?.calm_rate, a?.smooth_reports?.light_or_less_rate,
    a?.any_turbulence?.hit_rate, a?.median_lead_hours];
  if (need.some((v) => typeof v !== 'number' || Number.isNaN(v))) throw new Error('the summary is missing a number the page prints');
  if (!a.confusion_expected || !a.per_reported || !summary.daily) throw new Error('the summary has no tables');
  if (a.n < 500) throw new Error(`only ${a.n} matched reports: not enough to publish`);
  // The sentences around the numbers say "usually inside the range" and "warns too often". If the
  // numbers stop saying that, a person rewrites the page; the script doesn't print words that are no longer true.
  if (a.moderate_or_greater.hit_rate_could_reach < 0.6) throw new Error('could reach now catches under 60% of rough reports: rewrite the page text');
  if (a.smooth_reports.calm_rate > 0.6) throw new Error('smooth reports are now mostly forecast calm: rewrite the page text');
  const ce = a.confusion_expected;
  const calmRow = ce.calm ?? {};
  const rough = (row) => (row?.moderate ?? 0) + (row?.severe ?? 0);
  const high = ['moderate', 'strong', 'severe'];
  const highTotal = high.reduce((t, k) => t + sum(ce[k]), 0);
  const highSmooth = high.reduce((t, k) => t + (ce[k]?.none ?? 0), 0);
  const top = ['strong', 'severe'];
  const topTotal = top.reduce((t, k) => t + sum(ce[k]), 0);
  const topRough = top.reduce((t, k) => t + rough(ce[k]), 0);
  const cruise = a.by_band?.cruise ?? 0;
  return {
    since: String(summary.first_report).slice(0, 10),
    asOf: String(summary.last_report ?? summary.generated).slice(0, 10),
    recordDays: String(Math.max(1, Math.round((Date.parse(String(summary.last_report ?? summary.generated)) - Date.parse(String(summary.first_report))) / 86400000))),
    n: int(a.n),
    agree: pct(a.agree_rate),
    inRange: pct(a.within_range_rate),
    modReports: int(a.moderate_or_greater.reports),
    modExpected: pct(a.moderate_or_greater.hit_rate_expected),
    modCouldReach: pct(a.moderate_or_greater.hit_rate_could_reach),
    smoothReports: int(a.smooth_reports.reports),
    smoothCalm: pct(a.smooth_reports.calm_rate),
    smoothLightOrLess: pct(a.smooth_reports.light_or_less_rate),
    anyHit: pct(a.any_turbulence.hit_rate),
    lead: String(Math.round(a.median_lead_hours)),
    cruiseShare: share(cruise, a.n),
    calmTotal: int(sum(calmRow)),
    calmRough: share(rough(calmRow), sum(calmRow)),
    calmQuiet: share((calmRow.none ?? 0) + (calmRow.light ?? 0), sum(calmRow)),
    highTotal: int(highTotal),
    highSmooth: share(highSmooth, highTotal),
    topTotal: int(topTotal),
    topRough: share(topRough, topTotal),
    perReported: REPORTED.map((k) => ({ name: REPORTED_NAME[k], n: int(a.per_reported[k]?.n ?? 0), rate: a.per_reported[k]?.n ? pct(a.per_reported[k].rate) : 'no reports' })),
    confusion: LEVELS.map((lvl) => ({ lvl, total: int(sum(ce[lvl])), cells: REPORTED.map((k) => int(ce[lvl]?.[k] ?? 0)) })),
    days: Object.keys(summary.daily).sort().slice(-14).reverse().map((day) => {
      const d = summary.daily[day];
      return {
        day,
        n: int(d.n ?? 0),
        agree: d.n ? pct(d.agree_rate) : '',
        inRange: d.n ? pct(d.within_range_rate) : '',
        mod: d.moderate_or_greater?.reports ? `${pct(d.moderate_or_greater.hit_rate_expected)} / ${pct(d.moderate_or_greater.hit_rate_could_reach)}` : '',
        smooth: d.smooth_reports?.reports ? pct(d.smooth_reports.calm_rate) : '',
      };
    }),
  };
}

// The visible FAQ and the FAQPage markup are written from this one list, so they can't drift apart.
export function faq(f) {
  return [
    ['How accurate is a turbulence forecast?',
      `Since ${f.since} I have scored this one against ${f.n} pilot reports, mostly over the United States. The expected level matched what the pilot reported ${f.agree} of the time, and the report fell inside the range the forecast shows (expected to could reach) ${f.inRange} of the time. Of the reports of moderate or worse turbulence, the forecast showed moderate or more ${f.modExpected} of the time on the expected level and ${f.modCouldReach} on could reach.`],
    ['Why did the forecast show bumps that never came?',
      `It errs toward warning you. Of ${f.smoothReports} reports of smooth air, the forecast said calm for only ${f.smoothCalm} and calm or light for ${f.smoothLightOrLess}. A forecast describes a patch of sky about 55 km across over a three-hour step, and pilots climb, descend or go around rough air using reports from the aircraft ahead, so your flight is often smoother than the patch it flew through.`],
    ['Can it be bumpy where the forecast says calm?',
      `Yes. Of the ${f.calmTotal} pilot reports from places where the forecast said calm, ${f.calmRough} were of moderate or worse turbulence. Pilots mostly report when there are bumps, so the real share is lower than that, but it is not zero. The forecast maps also draw nothing below a set strength, so the lightest bumps show as calm. Keep your seatbelt fastened whenever you are seated.`],
    ['Where do the pilot reports come from?',
      'From the NOAA/NWS Aviation Weather Center, which publishes the reports pilots radio in (PIREPs and AIREPs). Most of the ones with a turbulence note are over North America, so these scores say more about flights there than anywhere else.'],
  ];
}

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function render(summary) {
  const f = figures(summary);
  const qa = faq(f);
  const ld = {
    '@context': 'https://schema.org', '@type': 'FAQPage',
    mainEntity: qa.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
  };
  const title = 'How accurate is a turbulence forecast? Scored against pilot reports';
  const description = `Jetcalm's turbulence forecast, checked against ${f.n} pilot reports since ${f.since}: how often it matched, where it misses, and how it is scored. Updated daily.`;
  const dot = (lvl) => `<span class="lvl" style="background:${LEVEL_COLOR[lvl]}"></span>`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
${block('turbulence-forecast-accuracy/index.html')}<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${URL_}">
<meta property="og:type" content="article">
<meta property="og:site_name" content="Jetcalm">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${URL_}">
<meta property="og:image" content="https://jetcalm.app/icon.png">
<meta name="twitter:card" content="summary">
<meta name="theme-color" content="#17695c">
<link rel="icon" href="../icon.png">
<link rel="stylesheet" href="../style.css">
<link rel="stylesheet" href="../turbulence-forecast/page.css">
<style>.scroll{overflow-x:auto}.scroll table{min-width:520px}td.num,th.num{text-align:right;font-variant-numeric:tabular-nums}.big{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin:16px 0}.big div{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:14px 16px}.big b{display:block;font-size:30px;line-height:1.1}.big span{color:var(--muted);font-size:15px}</style>
<script type="application/ld+json">
${JSON.stringify(ld)}
</script>
</head>
<body>
<main>
<header>
<a href="../"><img src="../icon.png" alt="Jetcalm" width="64" height="64"></a>
<div><p class="brand"><a href="../">Jetcalm</a></p><p>Free, no ads, no sign-up</p></div>
</header>

<h1>How accurate is a turbulence forecast?</h1>
<p class="lead">I make Jetcalm, a turbulence forecast for passengers. Four times a day a script compares what the forecast showed with what pilots reported from the air, and this page prints the result, the misses included. Numbers as of ${f.asOf}, from ${f.n} pilot reports since ${f.since}.</p>

<div class="big">
<div><b>${f.agree}</b><span>of reports matched the expected level</span></div>
<div><b>${f.inRange}</b><span>fell inside the range the forecast shows</span></div>
<div><b>${f.modCouldReach}</b><span>of moderate-or-worse reports had "could reach" at moderate or more</span></div>
<div><b>${f.smoothCalm}</b><span>of smooth reports had a calm forecast</span></div>
</div>

<div class="card">
<p><strong>Flying soon?</strong> The <a href="../turbulence-forecast/">free turbulence forecast</a> shows where bumps are expected on your route, from takeoff to landing. This page is how often that forecast has been right.</p>
</div>

<h2 id="short">The short version</h2>
<ul>
<li><strong>Rough air is usually inside the range.</strong> Of ${f.modReports} reports of moderate or worse turbulence, the forecast showed moderate or more ${f.modExpected} of the time on the expected level and ${f.modCouldReach} on could reach. Counting any turbulence at all, the forecast showed light or more for ${f.anyHit} of the reports.</li>
<li><strong>It warns too often.</strong> Of ${f.smoothReports} reports of smooth air, the forecast said calm for ${f.smoothCalm}, and calm or light for ${f.smoothLightOrLess}. When the forecast showed moderate or more, ${f.highSmooth} of the ${f.highTotal} reports from those places said the air was smooth.</li>
<li><strong>Calm is not a promise.</strong> Of the ${f.calmTotal} reports from places where the forecast said calm, ${f.calmQuiet} were smooth or light and ${f.calmRough} were moderate or worse. Pilots mostly report when there are bumps, so the real share of rough air under a calm forecast is lower than that.</li>
<li><strong>Strong and severe are rare, and uncertain.</strong> The forecast showed strong or severe for ${f.topTotal} of the ${f.n} reports. In ${f.topRough} of those the pilot reported moderate or worse.</li>
</ul>

<h2 id="flight">What that means for your flight</h2>
<p>Read the timeline as where bumps are more likely, not as a schedule. A stretch marked moderate often turns out lighter, because the forecast covers a wide patch of sky and the crew will look for a smoother height. A stretch marked calm can still have a bump or two. The seatbelt is the part that works either way: keep it fastened whenever you are seated and follow the crew's instructions.</p>

<h2 id="reported">By what the pilot reported</h2>
<p>How often the expected level agreed with the report, for each strength of turbulence the pilot gave.</p>
<div class="scroll"><table>
<tr><th>Pilot reported</th><th class="num">Reports</th><th class="num">Forecast agreed</th></tr>
${f.perReported.map((r) => `<tr><td>${r.name}</td><td class="num">${r.n}</td><td class="num">${r.rate}</td></tr>`).join('\n')}
</table></div>
<p class="small muted">"Agreed" allows the neighbouring word where two scales overlap: a calm forecast agrees with a smooth report, light with light or light to moderate, moderate with light to moderate or moderate, strong with moderate or severe, severe with severe.</p>

<h2 id="table">Forecast level against the report</h2>
<p>Each row is what the forecast expected at that place, time and height. Each column is what the pilot said.</p>
<div class="scroll"><table>
<tr><th>Forecast</th>${REPORTED.map((k) => `<th class="num">${REPORTED_NAME[k]}</th>`).join('')}<th class="num">All</th></tr>
${f.confusion.map((r) => `<tr><td>${dot(r.lvl)}${LEVEL_NAME[r.lvl]}</td>${r.cells.map((c) => `<td class="num">${c}</td>`).join('')}<td class="num">${r.total}</td></tr>`).join('\n')}
</table></div>

<h2 id="days">By day</h2>
<p>The last ${f.days.length} days with reports, newest first. Days are UTC.</p>
<div class="scroll"><table>
<tr><th>Day</th><th class="num">Reports</th><th class="num">Agreed</th><th class="num">In range</th><th class="num">Moderate or worse: expected / could reach</th><th class="num">Smooth: forecast calm</th></tr>
${f.days.map((d) => `<tr><td>${d.day}</td><td class="num">${d.n}</td><td class="num">${d.agree}</td><td class="num">${d.inRange}</td><td class="num">${d.mod}</td><td class="num">${d.smooth}</td></tr>`).join('\n')}
</table></div>

<h2 id="method">How it is scored</h2>
<ol>
<li><strong>Reports.</strong> Every six hours the script reads the pilot reports the NOAA/NWS Aviation Weather Center publishes, and keeps the ones that give a turbulence strength and a height between 13,000 and 45,000 feet. If a report gives two strengths, the worse one counts.</li>
<li><strong>What the forecast showed.</strong> Each report is matched to the published forecast step nearest in time (within 90 minutes) at the nearest point on the forecast's half-degree grid. "Expected" and "could reach" are read the same way the forecast page and the app read them. Half of the reports were matched to a forecast made at least ${f.lead} hours earlier.</li>
<li><strong>The score.</strong> The forecast level is compared with the pilot's word, as in the note under the first table. "In range" means the report agrees with some level from expected up to could reach.</li>
<li><strong>Kept.</strong> Every match is stored the first time it is made, with the forecast values it was scored against, so the numbers can be recomputed later.</li>
</ol>
<p>The <a href="${METHOD}">full method</a> and <a href="${MATCHES}">every matched report</a> are public. If you find a mistake in the scoring, I'd like to hear about it: <a href="mailto:dangochains@googlegroups.com?subject=Jetcalm%20scorecard">dangochains@googlegroups.com</a>.</p>

<h2 id="limits">Limits, before you quote a number</h2>
<ul>
<li><strong>Pilots mostly report bumps.</strong> Smooth reports are rare, so false alarms can't be measured well. A forecast that showed turbulence everywhere would catch every rough report and be useless, which is why the smooth-report number sits next to the others.</li>
<li><strong>Mostly the United States.</strong> Nearly all the matched reports are over North America. Reports from elsewhere rarely carry a turbulence note.</li>
<li><strong>A report is a point and the forecast is a patch.</strong> The forecast grid is about 55 km across and steps three hours at a time, so an exact match is a strict test.</li>
<li><strong>The lightest bumps are invisible.</strong> The forecast maps draw nothing below a set strength, so some light turbulence shows as calm.</li>
<li><strong>Aircraft differ.</strong> The same air is a light report from a large jet and a moderate one from a small turboprop.</li>
<li><strong>It started on ${f.since}.</strong> ${f.recordDays} days of reports is a short record, and one season. ${f.cruiseShare} of the reports are from cruising heights; the rest are from climb and descent.</li>
</ul>

<section id="faq" class="faq">
<h2>Questions people ask</h2>
${qa.map(([q, a]) => `<h3>${q}</h3>\n<p>${a}</p>`).join('\n')}
</section>

<section class="app-cta card">
<h2>The forecast for your flight: Jetcalm</h2>
<p>Jetcalm shows this forecast for your own flight, minute by minute, and keeps it readable in airplane mode. Free to download, no account and no ads.</p>
<p class="store-row"><a class="store-btn" href="https://apps.apple.com/app/id6838153728?pt=126820905&amp;ct=web-scorecard&amp;mt=8" rel="noopener">Download Jetcalm on the App Store</a> <span class="store-note">iPhone and iPad. Android is coming to Google Play.</span> <a href="../">About the app</a></p>
</section>

<h2 id="sources">Sources</h2>
<ul class="sources">
<li>Pilot reports: <a href="https://aviationweather.gov/data/api/">NOAA/NWS Aviation Weather Center Data API</a> (public domain).</li>
<li>Forecast: World Area Forecast System products published by the NOAA/NWS Aviation Weather Center.</li>
<li>Scores: <a href="${MATCHES}">jetcalm-data/verification</a>, rewritten every six hours. Method: <a href="${METHOD}">verification.md</a>.</li>
</ul>

<div class="card note">
<p><strong>A forecast, not a promise.</strong> Turbulence forecasts can be wrong, and pilots change route and altitude in flight. Keep your seatbelt fastened whenever you are seated and always follow the crew's instructions. Jetcalm is for passengers; it is not a flight-planning tool, and it is not affiliated with NOAA or the National Weather Service.</p>
</div>

<footer>
<p>No ads, no cookies, no tracking. <a href="../turbulence-forecast/">Turbulence forecast</a> · <a href="../turbulence-map/">Turbulence map</a> · <a href="../turbulence-tracker/">Turbulence tracker</a> · <a href="../is-turbulence-dangerous/">Is turbulence dangerous?</a> · <a href="../press/">Press</a> · <a href="../">Jetcalm</a> · <a href="../privacy.html">Privacy</a></p>
<p>Jetcalm is made by Jackson Darrow in New York City.</p>
</footer>
</main>
</body>
</html>
`;
}

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  const arg = (name) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : undefined; };
  try {
    const local = arg('--summary');
    let summary;
    if (local) summary = JSON.parse(readFileSync(local, 'utf8'));
    else {
      const res = await fetch(SUMMARY_URL);
      if (!res.ok) throw new Error(`summary: HTTP ${res.status}`);
      summary = await res.json();
    }
    const html = render(summary);
    const out = arg('--out') ?? PAGE;
    let before = '';
    try { before = readFileSync(out, 'utf8'); } catch { /* first write */ }
    mkdirSync(dirname(out), { recursive: true });
    if (html !== before) writeFileSync(out, html);
    console.log(`${out}: ${html === before ? 'unchanged' : 'written'} (${figures(summary).n} reports, as of ${figures(summary).asOf})`);
  } catch (e) {
    console.error(`scorecard not written: ${e.message}`);
    process.exit(1);
  }
}
