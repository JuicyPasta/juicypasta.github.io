// The page's numbers come from the calculator's own maths.
// _tools/solei-pages/burn-table.mjs writes them; this fails if the page isn't
// what it writes, or if the table and the calculator would disagree.
// Run: node --test solei/uv-tanning-calculator/test/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as S from '../sun.js';
import { build, faqLd, faqOf } from '../../../_tools/solei-pages/burn-table.mjs';
import { withoutOwnStoreLinks } from '../../../_tools/app-live/switch.mjs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const whole = (uv, skin) => Math.floor(S.safeTime(uv, skin, 0).minutes + 1e-9);

test('the page is what _tools/solei-pages/burn-table.mjs writes (run it after editing the page)', () => {
  assert.equal(build(html), html);
});

test('minutes to burn: every cell is the calculator\'s safe time with no sunscreen', () => {
  const body = html.split('<tbody id="burn-body">')[1].split('</tbody>')[0];
  const rows = body.trim().split('\n');
  assert.equal(rows.length, 11);
  rows.forEach((row, i) => {
    const uv = i + 1;
    assert.ok(row.startsWith(`<tr><th scope="row">${uv === 11 ? '11+' : uv} `), `row ${uv}`);
    const cells = [...row.matchAll(/<td>(\d+)<\/td>/g)].map((m) => Number(m[1]));
    assert.deepEqual(cells, [1, 2, 3, 4, 5, 6].map((skin) => whole(uv, skin)), `row ${uv}`);
  });
  // Spot values a reader can check by hand: 200 J/m² ÷ (8 × 1.5 J/m² a minute) = 16.7 min.
  assert.match(rows[7], /<td>16<\/td>/);
  assert.equal(whole(8, 3), 16);
  assert.equal(whole(10, 1), 8);
});

const SKINS = [1, 2, 3, 4, 5, 6];
const CATEGORY = { low: 'low', moderate: 'moderate', high: 'high', veryHigh: 'very high', extreme: 'extreme' };
const plain = (h) => h.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
const listOf = (uv) => `${whole(uv, 1)} minutes for type I, ${whole(uv, 2)} for type II, ${whole(uv, 3)} for type III, ${whole(uv, 4)} for type IV, ${whole(uv, 5)} for type V and ${whole(uv, 6)} for type VI`;

test('one answer per UV level 3 to 11+, each with the calculator\'s minutes and the WHO category', () => {
  const section = html.split('<h2 id="uv-levels">')[1].split('<h2>')[0];
  for (let uv = 3; uv <= 11; uv += 1) {
    const heading = `<h3 id="uv-${uv}">How long to tan in UV ${uv}${uv === 11 ? ' and above' : ''}</h3>`;
    assert.ok(section.includes(heading), heading);
    const answer = section.split(heading)[1].split('<h3')[0];
    assert.ok(answer.includes(`<span data-cat="${uv}">${CATEGORY[S.uvCategory(uv)]}</span>`), `category at UV ${uv}`);
    assert.ok(answer.includes(`<span data-list="${uv}">${listOf(uv)}</span>`), `minutes at UV ${uv}`);
    assert.match(plain(answer), /What to do: /, `advice at UV ${uv}`);
    // safeTime with no sunscreen is the closed form ⅔ MED ÷ (UV × 1.5 J/m² a minute).
    for (const skin of SKINS) assert.equal(whole(uv, skin), Math.floor((S.MED[skin] * 2) / 3 / (uv * 1.5) + 1e-9), `UV ${uv} type ${skin}`);
  }
  // Every level links from the jump list, and the WHO bands are as the calculator has them.
  for (let uv = 3; uv <= 11; uv += 1) assert.ok(section.includes(`<a href="#uv-${uv}">`), `jump to ${uv}`);
  assert.deepEqual([3, 5, 6, 7, 8, 10, 11].map((uv) => S.uvCategory(uv)), ['moderate', 'moderate', 'high', 'high', 'veryHigh', 'veryHigh', 'extreme']);
  // Spot values a reader can check by hand: 250 J/m² × ⅔ ÷ (6 × 1.5) = 18.5 min for type II at UV 6.
  assert.equal(whole(6, 2), 18);
  assert.ok(plain(section).includes('two thirds of the dose that typically causes the first redness'));
  assert.ok(plain(section).includes('Sunscreen stretches the time'));
  const sp = S.formatDuration(S.safeTime(8, 3, 30).minutes);
  assert.ok(plain(section).includes(`SPF 30 applied generously gives type III skin about ${sp}`), sp);
  // Nothing said twice: each per-level list is on the page once.
  for (let uv = 1; uv <= 11; uv += 1) assert.ok((html.match(new RegExp(`data-list="${uv}"`, 'g')) || []).length <= 1, `data-list ${uv} once`);
});

test('the answers state the same minutes as the table', () => {
  const answers = faqOf(html);
  const at = (q) => answers.find((a) => a.q === q).a;
  const t = (uv, skin) => S.formatDuration(S.safeTime(uv, skin, 0).minutes);
  assert.ok(at('Can you tan in UV 4?').includes(`type I skin reaches its safe limit after about ${t(4, 1)} and type II after about ${t(4, 2)}`));
  assert.ok(at('Is UV 6 good for tanning?').includes(`type II skin reaches its safe limit after about ${t(6, 2)} and type III after about ${t(6, 3)}`));
  assert.ok(at('Is UV 7 good for tanning?').includes(`type II skin reaches its safe limit after about ${t(7, 2)} and type IV after about ${t(7, 4)}`));
  assert.equal(t(6, 2), `${whole(6, 2)} min`);
  assert.ok(at('What UV index is best for tanning?').includes(`about ${t(8, 2)}`));
  assert.ok(plain(html).includes(`from about ${whole(3, 1)} to ${whole(8, 1)} minutes for type I, ${whole(3, 2)} to ${whole(8, 2)} for type II`));
  // Yesterday's per-UV FAQ entries now live in the per-level section, not twice.
  for (const q of answers.map((a) => a.q)) assert.ok(!/^How long (can I stay|at UV|can I tan)/.test(q), q);
});

test('sunbeds: answered from the WHO and IARC sources it links, and the calculator is for sunlight', () => {
  const answers = faqOf(html);
  const worse = answers.find((a) => a.q === 'Is a tanning bed worse than the sun?').a;
  const index = answers.find((a) => a.q === 'What UV index is a tanning bed?').a;
  assert.match(worse, /IARC/);
  assert.match(worse, /carcinogenic to humans \(Group 1\)/);
  assert.match(worse, /20% higher risk of melanoma/);
  assert.match(worse, /before age 35 raises it by 59%/);
  assert.match(worse, /SPF 3 /);
  assert.match(index, /midday tropical sun/);
  assert.match(index, /This calculator is for sunlight only/);
  for (const url of ['https://www.who.int/publications/i/item/9789241512596', 'https://www.who.int/news-room/fact-sheets/detail/ultraviolet-radiation', 'https://publications.iarc.who.int/121']) {
    assert.ok(html.includes(`href="${url}"`), url);
  }
});

test('never a safe tan: the banned phrases are nowhere on the page, markup included', () => {
  for (const text of [html, plain(html), JSON.stringify(faqLd(html))]) {
    assert.ok(!/safe[\s-]+tan|safe tanning|safe to tan|safely tan|tan safely/i.test(text), text.match(/.{0,40}safe[\s-]*(to )?tan.{0,40}/i)?.[0]);
  }
});

test('title, description and honesty', () => {
  const title = html.match(/<title>([^<]+)<\/title>/)[1];
  const desc = html.match(/<meta name="description" content="([^"]+)">/)[1];
  assert.ok(title.length <= 60, title);
  assert.ok(desc.length <= 155, desc);
  assert.match(title, /UV Index for Tanning/i);
  assert.match(title, /calculator/i);
  // No "best tanning UV", no safe tan, no store link but Solei's own App Store button (_tools/app-live, after approval).
  assert.ok(!/safe tan|tan safely|tan faster|best uv (index )?(for tanning )?is \d/i.test(html.replace(/<[^>]+>/g, ' ')));
  assert.ok(html.includes('No UV level makes a tan safe'));
  assert.ok(!/apps\.apple\.com|play\.google\.com/.test(withoutOwnStoreLinks(html, 'solei')));
  assert.match(html, /<strong>Coming soon to the App Store and Google Play\.<\/strong>|Download Solei on the App Store<\/a> <span class="store-note">iPhone and iPad\. Android is coming to Google Play\./);
});
