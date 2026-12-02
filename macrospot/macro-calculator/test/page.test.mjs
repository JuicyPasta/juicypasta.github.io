// The page's own numbers and words come from the calculator, and the page
// keeps its promises: no dashes, one store link (the App Store button), nothing sent anywhere.
// Run: node --test macrospot/macro-calculator/test/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as C from '../calc.js';
import { withFaqLd, faqOf } from '../../../_tools/solei-pages/faq.mjs';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const html = read('../index.html');
const URL_ = 'https://juicypasta.github.io/macrospot/macro-calculator/';
const SHIPPED = { 'index.html': html, 'app.js': read('../app.js'), 'calc.js': read('../calc.js'), 'page.css': read('../page.css') };
const plain = (h) => h.replace(/<[^>]+>/g, '').replace(/&times;/g, '\u00d7').replace(/&minus;/g, '\u2212').replace(/\s+/g, ' ').trim();
const whole = (n) => C.round(n).toLocaleString('en-US');
const values = (name) => [...html.matchAll(new RegExp(`name="${name}" value="([A-Za-z]+)"`, 'g'))].map((m) => m[1]);

test('title, heading and addresses', () => {
  const title = html.match(/<title>([^<]+)<\/title>/)[1];
  const h1 = html.match(/<h1>([^<]+)<\/h1>/)[1];
  const description = html.match(/<meta name="description" content="([^"]+)">/)[1];
  for (const words of [title, h1]) {
    assert.match(words, /macro calculator/i);
    assert.match(words, /weight loss/i);
    assert.match(words, /cutting/i);
    assert.match(words, /IIFYM/);
  }
  assert.ok(title.length <= 65, `title is ${title.length} characters`);
  assert.ok(description.length <= 160, `description is ${description.length} characters`);
  assert.equal((html.match(/<h1>/g) || []).length, 1);
  assert.ok(html.includes(`<link rel="canonical" href="${URL_}">`));
  assert.ok(html.includes(`<meta property="og:url" content="${URL_}">`));
  assert.ok(html.includes(`"@type":"WebApplication","name":"Macrospot macro calculator","url":"${URL_}"`));
  const blocks = [...html.matchAll(/<script type="application\/ld\+json">\n([\s\S]*?)\n<\/script>/g)].map((m) => JSON.parse(m[1]));
  assert.deepEqual(blocks.map((b) => b['@type']), ['WebApplication', 'FAQPage']);
});

test('both sitemaps list the page, and the support page links to it', () => {
  assert.ok(read('../../../sitemap.xml').includes(`<url><loc>${URL_}</loc><lastmod>`));
  assert.ok(read('../../../sitemap.txt').split('\n').includes(URL_));
  assert.ok(read('../../index.html').includes('<a href="macro-calculator/">'));
});

test('the form offers exactly the app\'s choices', () => {
  assert.deepEqual(values('units'), ['imperial', 'metric']);
  assert.deepEqual(values('sex'), ['male', 'female']);
  assert.deepEqual(values('activity'), Object.keys(C.ACTIVITY));
  assert.deepEqual(values('goal'), Object.keys(C.GOAL));
  assert.deepEqual(values('split'), Object.keys(C.SHARES));
  // The goal labels as first shown (pounds), from the app's lbPerWeek.
  for (const goal of Object.keys(C.GOAL)) {
    const label = html.match(new RegExp(`<span data-goal="${goal}">([^<]+)</span>`))[1];
    const pace = C.GOAL[goal];
    assert.equal(label, pace === 0 ? 'Stay at this weight' : `${pace < 0 ? 'Lose' : 'Gain'} ${C.lbPerWeek(goal)} lb a week`, goal);
  }
  // Under the age field, before anything is typed.
  assert.ok(html.includes('<p class="hint" id="age-hint">This calculator is for people 18 and over.</p>'));
  assert.equal(C.MIN_AGE, 18);
});

test('"How the numbers are worked out" says what the calculator does', () => {
  const how = plain(html.split('<h2 id="how">')[1].split('<h2>')[0]);
  for (const [level, factor] of Object.entries(C.ACTIVITY)) {
    assert.ok(html.includes(`<span data-factor="${level}">${factor}</span>`), level);
  }
  for (const goal of ['loseSlow', 'lose', 'loseFast', 'gainSlow', 'gain']) {
    assert.ok(html.includes(`<span data-adjust="${goal}">${Math.abs(C.adjustmentFor(goal))}</span>`), goal);
  }
  assert.ok(how.includes('Losing 0.25, 0.5 or 0.75 kg a week') && how.includes('gaining 0.25 or 0.5 kg a week'));
  assert.deepEqual(Object.values(C.GOAL), [-0.75, -0.5, -0.25, 0, 0.25, 0.5]);
  for (const sex of ['male', 'female']) {
    assert.ok(html.includes(`<span data-floor="${sex}">${whole(C.FLOOR[sex])}</span>`), sex);
  }
  const rows = html.split('<tbody id="shares-body">')[1].split('</tbody>')[0].trim().split('\n');
  assert.deepEqual(
    rows.map((row) => [...row.matchAll(/<td>(\d+)%<\/td>/g)].map((m) => Number(m[1]))),
    Object.values(C.SHARES).map((s) => [s.protein, s.carbs, s.fat]),
  );
  assert.ok(how.includes('10 \u00d7 kg + 6.25 \u00d7 cm \u2212 5 \u00d7 age + 5'));
  assert.ok(how.includes('10 \u00d7 kg + 6.25 \u00d7 cm \u2212 5 \u00d7 age \u2212 161'));
  assert.ok(how.includes('370 + 21.6 \u00d7 lean kg'));
  assert.ok(how.includes('7,700 kcal per kg'));
  assert.equal(C.KCAL_PER_DAY_PER_KG_PER_WEEK * 7, 7700);
  // "0.5 kg a week is shown as 1 lb, and it's really 1.1."
  assert.equal(C.lbPerWeek('lose'), 1);
  assert.equal(C.kgToLb(0.5).toFixed(1), '1.1');
});

test('the FAQ: its markup is its visible text, and its numbers are the calculator\'s', () => {
  assert.equal(withFaqLd(html, '<script type="module" src="app.js"></script>'), html, 'run the FAQ writer after editing the FAQ');
  const faq = faqOf(html);
  assert.equal(faq.length, 5);
  const all = faq.map((f) => `${f.q} ${f.a}`).join(' ');
  for (const words of [/count macros/i, /macros should I eat for weight loss/i, /macros for cutting/i, /What is IIFYM/]) assert.match(all, words);

  // The cutting example: a 30 year old man, 5 ft 10 and 180 lb, moderately active, losing 1 lb a week, high protein.
  const r = C.compute({
    sex: 'male', ageYears: 30, heightCm: C.feetInchesToCm(5, 10), weightKg: C.lbToKg(180), activity: 'moderate', goal: 'lose', bodyFatPercent: null,
  }, 'highProtein');
  const ex = Object.fromEntries([...html.matchAll(/<span data-ex="([a-z]+)">([^<]+)<\/span>/g)].map((m) => [m[1], m[2]]));
  assert.deepEqual(ex, {
    maintenance: whole(r.maintenance), adjustment: whole(-r.adjustment), kcal: whole(r.targets.kcal),
    protein: whole(r.targets.proteinG), carbs: whole(r.targets.carbsG), fat: whole(r.targets.fatG),
  });
  assert.equal(r.floorApplied, false);
  const cut = faq.find((f) => /cutting/.test(f.q)).a;
  assert.ok(cut.includes('40% of calories from protein, 35% from carbs and 25% from fat'));
  assert.deepEqual(C.SHARES.highProtein, { protein: 40, carbs: 35, fat: 25 });
  // The label arithmetic in the first answer, and the weight loss answer's numbers.
  assert.equal(C.custom(20, 30, 10).kcal, 290);
  assert.ok(faq[0].a.includes('20 g of protein, 30 g of carbs and 10 g of fat is 290 kcal'));
  assert.ok(faq[1].a.includes('275, 550 or 825 kcal a day'));
  assert.ok(faq[1].a.includes('Balanced is 30% protein, 40% carbs and 30% fat. High protein is 40%, 35% and 25%'));
  assert.ok(faq[1].a.includes('under 1,500 kcal for men or 1,200 for women'));
  assert.ok(faq[4].a.includes('five steps from 1.2 to 1.9'));
  assert.equal(Object.keys(C.ACTIVITY).length, 5);
});

// Words about a later date. Put together from halves so that this file passes its own check.
const LATER = new RegExp([`so${'on'}`, `on its ${'way'}`, `on the ${'way'}`, `stay ${'tuned'}`, `launch${'ing'}`, `not yet ${'(available|out)'}`].join('|'), 'i');

// The one store link since the app went on sale (2026-12-02): the App Store button in
// "About Macrospot", with this page's campaign token so App Store Connect can credit it.
const STORE = 'https://apps.apple.com/app/id6841261589?pt=126820905&amp;ct=web-calculator&amp;mt=8';

test('the words: no dashes, nothing promised for later, one App Store link and no other store link', () => {
  for (const [name, text] of Object.entries(SHIPPED)) {
    assert.ok(!/[‒-―]/.test(text), `${name} has an en or em dash`);
    assert.ok(!LATER.test(text), `${name} talks about later`);
    assert.ok(!/apps\.apple\.com|itunes\.apple\.com|play\.google\.com|testflight/i.test(text.split(STORE).join('')), `${name} links a store other than the App Store button`);
  }
  const storeLinks = [...html.matchAll(/href="([^"]*(?:apple\.com|play\.google\.com|testflight)[^"]*)"/gi)].map((m) => m[1]);
  assert.deepEqual(storeLinks, [STORE], 'exactly one store link: the App Store, id6841261589, ct=web-calculator');
  assert.ok(STORE.includes('/id6841261589?') && STORE.includes('ct=web-calculator&'));
  const text = plain(html.split('<body>')[1]);
  // Said once: who to ask instead.
  assert.equal((text.match(/dietitian/g) || []).length, 1);
  assert.equal((text.match(/\bdoctor\b/g) || []).length, 1);
  assert.match(text, /estimate/);
  assert.match(text, /not medical advice/);
  // About the app: what it does today, and as links the support page and the App Store button.
  const about = html.split('<h2 id="about-app">')[1].split('<footer>')[0];
  assert.match(plain(about), /iPhone and iPad app I made/);
  assert.match(plain(about), /photo of the plate, a receipt or a nutrition label/);
  assert.match(plain(about), /3 scans a day are free/);
  assert.match(plain(about), /no ads and no account/);
  assert.deepEqual([...about.matchAll(/href="([^"]+)"/g)].map((m) => m[1]), ['../', STORE]);
  assert.ok(about.includes(`<a class="store-btn" href="${STORE}" rel="noopener">Download Macrospot on the App Store</a> <span class="store-note">iPhone and iPad.</span>`));
});

test('nothing leaves the browser and nothing is stored', () => {
  for (const name of ['app.js', 'calc.js']) {
    assert.ok(!/fetch\(|XMLHttpRequest|sendBeacon|WebSocket|EventSource|localStorage|sessionStorage|indexedDB|document\.cookie|import\(/.test(SHIPPED[name]), name);
    assert.ok(!/https?:\/\//.test(SHIPPED[name]), `${name} names an address`);
  }
  assert.ok(!/url\(|@import/.test(SHIPPED['page.css']));
  // The page loads its own files only.
  const loaded = [...html.matchAll(/<(?:script|link|img|iframe)[^>]*?(?:src|href)="([^"]+)"/g)]
    .filter((m) => !/rel="(canonical|alternate)"/.test(m[0])).map((m) => m[1]);
  assert.deepEqual(loaded.sort(), ['../icon.png', '../icon.png', '../style.css', 'app.js', 'page.css'].sort());
  // Links a reader can follow: the support page, and the Chipotle macros page (2026-12-02).
  assert.deepEqual([...new Set([...html.split('<body>')[1].matchAll(/<a href="([^"]+)"/g)].map((m) => m[1]))], ['../', '../chipotle-macros/']);
});
