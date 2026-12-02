// The Chipotle page's numbers are Chipotle's, as saved with their source, and the
// page keeps its promises: no dashes, one store link (the App Store button), the
// source and the date said, nothing sent anywhere.
// Run: node --test macrospot/chipotle-macros/test/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import * as M from '../menu.js';
import { withFaqLd, faqOf } from '../../../_tools/solei-pages/faq.mjs';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const html = read('../index.html');
const URL_ = 'https://juicypasta.github.io/macrospot/chipotle-macros/';
const SHIPPED = { 'index.html': html, 'app.js': read('../app.js'), 'menu.js': read('../menu.js'), 'page.css': read('../page.css') };
const plain = (h) => h.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const body = html.split('<body>')[1];

// What was read from Chipotle on 2026-12-02, with the addresses. The same file is
// kept in the Macrospot repo (marketing/web/chipotle-nutrition-2026-12-02.json).
const SOURCE_TEXT = read('./chipotle-source.json');
const SOURCE = JSON.parse(SOURCE_TEXT);
const ROWS = SOURCE.calculator;
const KEYS = ['kcal', 'protein', 'carbs', 'fat'];

// The examples added up straight from the saved rows, without menu.js.
const EXAMPLE_PARTS = {
  chickenBowl: { chicken: 1, whiteRice: 1, blackBeans: 1, freshTomatoSalsa: 1, cheese: 1, lettuce: 1 },
  chickenBowlGuac: { chicken: 1, whiteRice: 1, blackBeans: 1, freshTomatoSalsa: 1, cheese: 1, lettuce: 1, guacamole: 1 },
  chickenBurrito: { burritoTortilla: 1, chicken: 1, whiteRice: 1, blackBeans: 1, freshTomatoSalsa: 1, cheese: 1, lettuce: 1 },
  doubleChickenBowl: { chicken: 2, whiteRice: 1, blackBeans: 1, freshTomatoSalsa: 1, cheese: 1, lettuce: 1 },
  chickenTacos: { cornTortillas: 1, chicken: 1, freshTomatoSalsa: 1, cheese: 1, lettuce: 1 },
  steakSalad: { lettuce: 1, steak: 1, blackBeans: 1, freshTomatoSalsa: 1, fajitaVeggies: 1, vinaigrette: 1 },
};
const fromSource = (parts) => Object.fromEntries(KEYS.map((k) => [k, Object.entries(parts).reduce((s, [id, n]) => s + ROWS[id][k] * n, 0)]));

test('the saved source: Chipotle addresses, the date read, and the copy in the Macrospot repo', () => {
  assert.equal(SOURCE.read, '2026-12-02');
  assert.equal(M.READ, SOURCE.read);
  assert.equal(SOURCE.sources.calculator.url, 'https://www.chipotle.com/nutrition-calculator');
  assert.match(SOURCE.sources.pdf.url, /^https:\/\/www\.chipotle\.com\/content\/dam\/chipotle\/menu\/nutrition\/.+\.pdf$/);
  const kept = new URL('../../../../Macrospot/marketing/web/chipotle-nutrition-2026-12-02.json', import.meta.url);
  if (existsSync(kept)) assert.equal(readFileSync(kept, 'utf8'), SOURCE_TEXT, 'the two copies of the source differ');
});

test('every number the page uses is the saved calculator row', () => {
  assert.deepEqual(Object.keys(M.ITEMS).sort(), Object.keys(ROWS).sort());
  for (const [id, item] of Object.entries(M.ITEMS)) {
    for (const k of [...KEYS, 'name', 'portion']) assert.equal(item[k], ROWS[id][k], `${id} ${k}`);
  }
  // Double is twice the row, as Chipotle's calculator shows it (double chicken: 360 kcal, 64 g protein, 0 g carbs, 14 g fat).
  assert.deepEqual(M.total({ ...M.STANDARD, salsas: [], toppings: [], rice: 'none', beans: 'none', double: true }), { kcal: 360, protein: 64, carbs: 0, fat: 14 });
});

test('the worked examples: the same totals from the saved rows, from menu.js and on the page', () => {
  assert.deepEqual(Object.keys(M.EXAMPLES), Object.keys(EXAMPLE_PARTS));
  const rows = body.split('<tbody id="examples-body">')[1].split('</tbody>')[0].trim().split('\n');
  assert.equal(rows.length, Object.keys(EXAMPLE_PARTS).length);
  for (const [id, parts] of Object.entries(EXAMPLE_PARTS)) {
    const want = fromSource(parts);
    assert.deepEqual(M.total(M.EXAMPLES[id].order), want, id);
    assert.deepEqual(Object.fromEntries(M.parts(M.EXAMPLES[id].order)), parts, `${id} parts`);
    const row = rows.find((r) => r.includes(`data-ex="${id}"`));
    assert.ok(row, id);
    assert.equal(row, `<tr data-ex="${id}"><th scope="row">${M.EXAMPLES[id].label}</th><td>${want.kcal}</td><td>${want.protein} g</td><td>${want.carbs} g</td><td>${want.fat} g</td></tr>`);
  }
  // The two the brief named, written out.
  assert.deepEqual(fromSource(EXAMPLE_PARTS.chickenBowl), { kcal: 660, protein: 50, carbs: 68, fat: 21 });
  assert.deepEqual(fromSource(EXAMPLE_PARTS.chickenBowlGuac), { kcal: 890, protein: 52, carbs: 76, fat: 43 });
});

test('the ingredient table is the data, row for row', () => {
  const rows = body.split('<tbody id="ingredients-body">')[1].split('</tbody>')[0].trim().split('\n');
  assert.deepEqual(rows.map((r) => r.match(/data-id="([A-Za-z]+)"/)[1]).sort(), Object.keys(ROWS).sort());
  for (const r of rows) {
    const id = r.match(/data-id="([A-Za-z]+)"/)[1];
    const s = ROWS[id];
    assert.equal(r, `<tr data-id="${id}"><th scope="row">${s.name}</th><td>${s.portion}</td><td>${s.kcal}</td><td>${s.protein} g</td><td>${s.carbs} g</td><td>${s.fat} g</td></tr>`);
  }
});

test('the picker: its choices are menu.js\'s, its calorie labels are the rows, and the first total is the usual bowl', () => {
  const values = (name) => [...html.matchAll(new RegExp(`name="${name}" value="([A-Za-z]+)"`, 'g'))].map((m) => m[1]);
  assert.deepEqual(values('entree'), Object.keys(M.ENTREES));
  assert.deepEqual(values('tortilla'), M.TACO_TORTILLAS);
  assert.deepEqual(values('protein'), [...M.PROTEINS, 'none']);
  assert.deepEqual(values('portion'), ['normal', 'double']);
  assert.deepEqual(values('rice'), [...M.RICE, 'none']);
  assert.deepEqual(values('beans'), [...M.BEANS, 'none']);
  assert.deepEqual(values('salsa'), M.SALSAS);
  assert.deepEqual(values('topping'), M.TOPPINGS);
  assert.deepEqual(values('extra'), M.EXTRAS);
  for (const [, id, kcal] of html.matchAll(/<small data-kcal="([A-Za-z]+)">(\d+) kcal<\/small>/g)) assert.equal(Number(kcal), ROWS[id].kcal, id);
  // What is checked when the page loads is the standard bowl, and the shown total is its total.
  const on = (name) => [...html.matchAll(new RegExp(`name="${name}" value="([A-Za-z]+)" checked`, 'g'))].map((m) => m[1]);
  assert.deepEqual({
    entree: on('entree')[0], protein: on('protein')[0], double: on('portion')[0] === 'double', tortilla: on('tortilla')[0],
    rice: on('rice')[0], beans: on('beans')[0], salsas: on('salsa'), toppings: on('topping'), extras: on('extra'),
  }, M.STANDARD);
  const t = M.total(M.STANDARD);
  for (const k of KEYS) assert.ok(html.includes(`<span id="r-${k}">${t[k]}</span>`), k);
  assert.ok(html.includes('<p class="small muted" id="r-parts">Counted: chicken, white rice, black beans, fresh tomato salsa, cheese, romaine lettuce.</p>'));
  // A salad counts its romaine once, even with the lettuce topping ticked.
  assert.deepEqual(M.parts({ ...M.STANDARD, entree: 'salad' }).filter(([id]) => id === 'lettuce'), [['lettuce', 1]]);
  // Every input has a label: each one sits inside its <label>.
  assert.equal((html.match(/<input /g) || []).length, (html.match(/<label><input /g) || []).length);
});

test('title, heading, description and addresses', () => {
  const title = html.match(/<title>([^<]+)<\/title>/)[1];
  const description = html.match(/<meta name="description" content="([^"]+)">/)[1];
  assert.match(title, /^Chipotle Macros: Bowl, Burrito and Tacos/);
  assert.match(title, /Protein, Carbs and Fat/);
  assert.ok(title.length <= 65, `title is ${title.length} characters`);
  assert.ok(description.length <= 160, `description is ${description.length} characters`);
  assert.match(description, /Chipotle macros/);
  assert.equal((html.match(/<h1>/g) || []).length, 1);
  assert.match(html.match(/<h1>([^<]+)<\/h1>/)[1], /Chipotle macros/);
  assert.ok(html.includes(`<link rel="canonical" href="${URL_}">`));
  assert.ok(html.includes(`<meta property="og:url" content="${URL_}">`));
  for (const p of ['og:type', 'og:title', 'og:description', 'og:image', 'og:site_name']) assert.match(html, new RegExp(`<meta property="${p}" content="[^"]+">`), p);
  const blocks = [...html.matchAll(/<script type="application\/ld\+json">\n([\s\S]*?)\n<\/script>/g)].map((m) => JSON.parse(m[1]));
  assert.deepEqual(blocks.map((b) => b['@type']), ['WebApplication', 'FAQPage']);
  assert.equal(blocks[0].url, URL_);
});

test('the FAQ: its markup is its visible text, and its numbers are the data\'s', () => {
  assert.equal(withFaqLd(html, '<script type="module" src="app.js"></script>'), html, 'run the FAQ writer after editing the FAQ');
  const faq = faqOf(html);
  assert.ok(faq.length >= 3 && faq.length <= 5);
  assert.match(faq[0].q, /How much protein is in a Chipotle chicken bowl/);
  const bowl = M.total(M.EXAMPLES.chickenBowl.order);
  const dbl = M.total(M.EXAMPLES.doubleChickenBowl.order);
  const burrito = M.total(M.EXAMPLES.chickenBurrito.order);
  assert.ok(faq[0].a.startsWith(`${bowl.protein} g with the usual build`));
  assert.ok(faq[0].a.includes(`The chicken is ${ROWS.chicken.protein} g of that. The whole bowl is ${bowl.kcal} kcal, ${bowl.carbs} g of carbs and ${bowl.fat} g of fat.`));
  assert.ok(faq[0].a.includes(`Double chicken takes it to ${dbl.protein} g of protein and ${dbl.kcal} kcal.`));
  assert.ok(faq[1].a.includes(`Guacamole adds ${ROWS.guacamole.kcal}, queso blanco ${ROWS.queso.kcal}, sour cream ${ROWS.sourCream.kcal} and cheese ${ROWS.cheese.kcal}.`));
  const light = ['freshTomatoSalsa', 'cornSalsa', 'greenSalsa', 'redSalsa', 'lettuce', 'fajitaVeggies'].map((id) => ROWS[id].kcal);
  assert.ok(faq[1].a.includes(`${Math.min(...light)} to ${Math.max(...light)} kcal each`));
  const t = ROWS.burritoTortilla;
  assert.ok(faq[2].a.includes(`${t.kcal} kcal, ${t.protein} g of protein, ${t.carbs} g of carbs and ${t.fat} g of fat`));
  assert.ok(faq[2].a.includes(`the chicken burrito is ${burrito.kcal} kcal against the bowl's ${bowl.kcal}`));
  assert.ok(faq[3].a.includes(`Chicken, at ${ROWS.chicken.protein} g in a ${ROWS.chicken.kcal} kcal scoop. Barbacoa has ${ROWS.barbacoa.protein} g, carnitas ${ROWS.carnitas.protein} g, steak ${ROWS.steak.protein} g and sofritas ${ROWS.sofritas.protein} g.`));
  assert.deepEqual(M.PROTEINS.map((id) => ROWS[id].protein).sort((a, b) => b - a)[0], ROWS.chicken.protein);
});

// Words about a later date. Put together from halves so that this file passes its own check.
const LATER = new RegExp([`so${'on'}`, `com${'ing'}`, `launch${'ing'}`, `\\blaunch${'es'}?\\b`, `on its ${'way'}`, `stay ${'tuned'}`, `not yet ${'(available|out)'}`].join('|'), 'i');
const STORE = 'https://apps.apple.com/app/id6841261589?pt=126820905&amp;ct=web-chipotle&amp;mt=8';

test('the words: source and date, standard portions, not affiliated, no dashes, nothing for later, one App Store link', () => {
  const text = plain(body);
  assert.ok(text.includes("from Chipotle's published nutrition information, read 2026-12-02"), 'source line and date');
  assert.match(plain(body.split('<p id="source-line">')[1].split('</p>')[0]), /Chipotle's published nutrition information, read 2026-12-02: the nutrition calculator on chipotle\.com/);
  assert.match(text, /standard portions/);
  assert.match(text, /Real scoops vary/);
  assert.match(text, /isn't affiliated with Chipotle/);
  for (const [name, t] of Object.entries(SHIPPED)) {
    assert.ok(!/[‒-―]/.test(t), `${name} has an en or em dash`);
    assert.ok(!LATER.test(t), `${name} talks about later`);
    assert.ok(!/android|google play|play\.google|testflight/i.test(t), `${name} names another platform or store`);
    assert.ok(!/apps\.apple\.com|itunes\.apple\.com/i.test(t.split(STORE).join('')), `${name} links a store other than the App Store button`);
  }
  const storeLinks = [...html.matchAll(/href="([^"]*(?:apple\.com|play\.google\.com|testflight)[^"]*)"/gi)].map((m) => m[1]);
  assert.deepEqual(storeLinks, [STORE], 'exactly one store link: the App Store, id6841261589, ct=web-chipotle');
  const about = html.split('<h2 id="about-app">')[1].split('<footer>')[0];
  assert.match(plain(about), /iPhone and iPad app I made/);
  assert.match(plain(about), /photo of your Chipotle receipt/);
  assert.match(plain(about), /3 scans a day are free, and there are no ads and no account/);
  assert.ok(about.includes(`<a class="store-btn" href="${STORE}" rel="noopener">Download Macrospot on the App Store</a> <span class="store-note">iPhone and iPad.</span>`));
  // No Chipotle logo or pictures: the only image is the app icon.
  assert.deepEqual([...html.matchAll(/<img [^>]*src="([^"]+)"/g)].map((m) => m[1]), ['../icon.png']);
});

test('nothing leaves the browser and nothing is stored', () => {
  for (const name of ['app.js', 'menu.js']) {
    assert.ok(!/fetch\(|XMLHttpRequest|sendBeacon|WebSocket|EventSource|localStorage|sessionStorage|indexedDB|document\.cookie|import\(/.test(SHIPPED[name]), name);
    assert.ok(!/https?:\/\//.test(SHIPPED[name]), `${name} names an address`);
  }
  assert.ok(!/url\(|@import/.test(SHIPPED['page.css']));
  const loaded = [...html.matchAll(/<(?:script|link|img|iframe)[^>]*?(?:src|href)="([^"]+)"/g)]
    .filter((m) => !/rel="(canonical|alternate)"/.test(m[0])).map((m) => m[1]);
  assert.deepEqual(loaded.sort(), ['../icon.png', '../icon.png', '../style.css', 'app.js', 'page.css'].sort());
  assert.deepEqual([...new Set([...body.matchAll(/<a (?:class="[^"]+" )?href="([^"]+)"/g)].map((m) => m[1]))], [
    '../', '../macro-calculator/', SOURCE.sources.calculator.url, SOURCE.sources.pdf.url, STORE,
  ]);
});

test('the sitemaps list the page, and the support page and the macro calculator link to it', () => {
  assert.ok(read('../../../sitemap.xml').includes(`<url><loc>${URL_}</loc><lastmod>`));
  assert.ok(read('../../../sitemap.txt').split('\n').includes(URL_));
  assert.ok(read('../../index.html').includes('<a href="chipotle-macros/">'));
  const calc = read('../../macro-calculator/index.html');
  assert.equal((calc.match(/<a href="\.\.\/chipotle-macros\/">/g) || []).length, 1);
  assert.ok(!calc.split('<h2 id="about-app">')[1].includes('chipotle-macros'), 'the link sits outside the calculator\'s About section');
});
