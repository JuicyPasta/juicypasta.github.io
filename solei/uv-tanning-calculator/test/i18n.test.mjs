// The Portuguese calculator: same maths, same honesty rules as the English one.
// (strings.js also has Spanish, checked below, for a Spanish page later.)
// _tools/solei-pages/burn-table.mjs writes their numbers in each language;
// this fails if a page isn't what it writes, if a minute differs from
// safeTime(), or if a page promises a safe tan.
// Run: node --test solei/uv-tanning-calculator/test/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as S from '../sun.js';
import { STRINGS, stringsFor, fill } from '../strings.js';
import { build, faqLd, faqOf, LANGS } from '../../../_tools/solei-pages/burn-table.mjs';
import { withoutOwnStoreLinks } from '../../../_tools/app-live/switch.mjs';

const whole = (uv, skin) => Math.floor(S.safeTime(uv, skin, 0).minutes + 1e-9);
const plain = (h) => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const read = (lang) => readFileSync(LANGS[lang].page, 'utf8');
const urlOf = (lang) => `https://solei.ottoapp.dev/${LANGS[lang].page.split('/solei/')[1].replace(/index\.html$/, '')}`;
const HREFLANG = { en: 'en', pt: 'pt-BR' };

const L10N = {
  pt: {
    heading: (uv) => `Quanto tempo tomar sol com índice UV ${uv}${uv === 11 ? ' ou mais' : ''}`,
    list: (uv) => `${whole(uv, 1)} minutos para o tipo I, ${whole(uv, 2)} para o tipo II, ${whole(uv, 3)} para o tipo III, ${whole(uv, 4)} para o tipo IV, ${whole(uv, 5)} para o tipo V e ${whole(uv, 6)} para o tipo VI`,
    todo: /O que fazer: /,
    best: 'Em nenhum nível de UV o bronzeado é inofensivo',
    who: 'baixo (0 a 2), moderado (3 a 5), alto (6 e 7), muito alto (8 a 10) e extremo (11 ou mais)',
    banned: /bronzeado(s)? (é |são )?segur|segur[oa] para (se )?bronzear|bronzear(-se)? com seguran|bronzear(-se)? de forma segura|bronzeamento segur|bronzear sem risco|bronzeado saud[aá]vel/i,
    uvPage: '../indice-uv-hoje/',
    cta: /<strong>Em breve na App Store e no Google Play\.<\/strong>|Baixar o Solei na App Store<\/a> <span class="store-note">iPhone e iPad\. O Android chega em breve ao Google Play\./,
  },
};

for (const lang of Object.keys(L10N)) {
  const html = read(lang);
  const l = L10N[lang];
  const T = STRINGS[lang];

  test(`${lang}: the page is what burn-table.mjs writes (run it after editing the page)`, () => {
    assert.equal(build(html, lang), html);
  });

  test(`${lang}: every table cell is safeTime() with no sunscreen, with the category in ${lang}`, () => {
    const rows = html.split('<tbody id="burn-body">')[1].split('</tbody>')[0].trim().split('\n');
    assert.equal(rows.length, 11);
    rows.forEach((row, i) => {
      const uv = i + 1;
      assert.ok(row.startsWith(`<tr><th scope="row">${uv === 11 ? '11+' : uv} <small>${T.cat[S.uvCategory(uv)]}</small>`), `row ${uv}`);
      const cells = [...row.matchAll(/<td>(\d+)<\/td>/g)].map((m) => Number(m[1]));
      assert.deepEqual(cells, [1, 2, 3, 4, 5, 6].map((skin) => whole(uv, skin)), `row ${uv}`);
    });
    // 200 J/m² × ⅔ ÷ (8 × 1.5 J/m² a minute) = 11.1 min for type I at UV 8.
    assert.match(rows[7], /^<tr><th scope="row">8 <small>[^<]+<\/small><\/th><td>11<\/td>/);
  });

  test(`${lang}: one answer per UV level 3 to 11+, with safeTime() minutes and the WHO category`, () => {
    const section = html.split('<h2 id="uv-levels">')[1].split('<h2>')[0];
    assert.ok(plain(section).includes(l.who), 'WHO bands by name');
    for (let uv = 3; uv <= 11; uv += 1) {
      const heading = `<h3 id="uv-${uv}">${l.heading(uv)}</h3>`;
      assert.ok(section.includes(heading), heading);
      const answer = section.split(heading)[1].split('<h3')[0];
      assert.ok(answer.includes(`<span data-cat="${uv}">${T.cat[S.uvCategory(uv)].toLowerCase()}</span>`), `category at UV ${uv}`);
      assert.ok(answer.includes(`<span data-list="${uv}">${l.list(uv)}</span>`), `minutes at UV ${uv}`);
      assert.match(plain(answer), l.todo, `advice at UV ${uv}`);
      assert.ok(section.includes(`<a href="#uv-${uv}">`), `jump to ${uv}`);
    }
    assert.ok(section.includes(`<span data-t="8,3,30">${S.formatDuration(S.safeTime(8, 3, 30).minutes)}</span>`));
  });

  test(`${lang}: the FAQ (visible and FAQPage) states safeTime() minutes`, () => {
    const answers = faqOf(html);
    assert.ok(answers.length >= 5);
    assert.deepEqual(faqLd(html).mainEntity.map((q) => q.name), answers.map((a) => a.q));
    assert.ok(html.includes(JSON.stringify(faqLd(html))), 'FAQPage block is the visible FAQ');
    for (const [, uv, skin, spf, shown] of html.matchAll(/<span data-t="(\d+),(\d),(\d+)">([^<]*)<\/span>/g)) {
      assert.equal(shown, S.formatDuration(S.safeTime(Number(uv), Number(skin), Number(spf)).minutes), `${uv},${skin},${spf}`);
    }
    assert.ok(answers[0].a.startsWith('Nenhum.'));
    // The top searches: "índice uv para bronzear hoje" and "melhor horário para tomar sol".
    assert.ok(answers.some((x) => x.q === 'Qual o índice UV para bronzear hoje?'));
    assert.ok(answers.some((x) => x.q === 'Qual o melhor horário para tomar sol?'));
    assert.ok(plain(html).includes(l.best));
  });

  test(`${lang}: never a safe tan, anywhere on the page or in its markup`, () => {
    for (const text of [html, plain(html), JSON.stringify(faqLd(html))]) {
      assert.ok(!l.banned.test(text), text.match(new RegExp(`.{0,40}(${l.banned.source}).{0,40}`, 'i'))?.[0]);
      assert.ok(!/safe[\s-]+tan|safe to tan|tan safely|tan faster/i.test(text));
    }
    for (const s of Object.values(T).flatMap((v) => (typeof v === 'object' ? Object.values(v) : [v]))) {
      assert.ok(!l.banned.test(String(s)), `strings.js: ${s}`);
    }
    // Coming soon, or (after _tools/app-live/switch.mjs) Solei's own App Store button and nothing else.
    assert.ok(!/apps\.apple\.com|play\.google\.com/.test(withoutOwnStoreLinks(html, 'solei')), 'no other store links');
    assert.match(html, l.cta);
  });

  test(`${lang}: title, description, hreflang both ways, links`, () => {
    const title = html.match(/<title>([^<]+)<\/title>/)[1];
    const desc = html.match(/<meta name="description" content="([^"]+)">/)[1];
    assert.ok(title.length <= 60, `${title} (${title.length})`);
    assert.ok(desc.length <= 160, `${desc} (${desc.length})`);
    assert.ok(!/[A-Z]{2,}_/.test(html), 'no placeholders left');
    assert.ok(html.includes(`<html lang="${HREFLANG[lang]}">`));
    assert.ok(html.includes(`<link rel="canonical" href="${urlOf(lang)}">`));
    for (const other of ['en', 'pt']) {
      const tag = `<link rel="alternate" hreflang="${HREFLANG[other]}" href="${urlOf(other)}">`;
      assert.ok(html.includes(tag), `${lang} → ${other}`);
      assert.ok(read(other).includes(`<link rel="alternate" hreflang="${HREFLANG[lang]}" href="${urlOf(lang)}">`), `${other} → ${lang}`);
      assert.ok(read(other).includes(`<link rel="alternate" hreflang="x-default" href="${urlOf('en')}">`), `${other} x-default`);
    }
    assert.ok(html.includes(`href="${l.uvPage}"`), 'links today\'s UV page');
    const uvPage = readFileSync(new URL(l.uvPage + 'index.html', `file://${LANGS[lang].page}`), 'utf8');
    assert.ok(uvPage.includes(`href="../${urlOf(lang).split(`solei.ottoapp.dev/${lang}/`)[1]}"`), 'today\'s UV page links back');
    const sitemap = readFileSync(new URL('../../../sitemap.xml', import.meta.url), 'utf8');
    const txt = readFileSync(new URL('../../../sitemap.txt', import.meta.url), 'utf8');
    assert.ok(sitemap.includes(`<loc>${urlOf(lang)}</loc>`) && txt.split('\n').includes(urlOf(lang)), 'in both sitemaps');
    const index = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
    assert.ok(index.includes(`href="${urlOf(lang).split('solei.ottoapp.dev/')[1]}"`) || index.includes('uv-tanning-calculator/'), 'linked from /solei/');
  });
}

test('strings.js: every language has every key the calculator uses', () => {
  const keys = (o) => Object.keys(o).sort();
  for (const lang of ['pt', 'es']) {
    assert.deepEqual(keys(STRINGS[lang]), keys(STRINGS.en), lang);
    for (const k of ['cat', 'advice', 'spfName']) assert.deepEqual(keys(STRINGS[lang][k]), keys(STRINGS.en[k]), `${lang}.${k}`);
    // Every placeholder in English is in the translation too.
    for (const [k, v] of Object.entries(STRINGS.en)) {
      if (typeof v !== 'string') continue;
      const ph = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).filter((p) => p !== 'cat' && p !== 'catLower').sort();
      assert.deepEqual(ph(STRINGS[lang][k]), ph(v), `${lang}.${k}`);
    }
  }
  assert.equal(stringsFor('pt-BR'), STRINGS.pt);
  assert.equal(stringsFor('es'), STRINGS.es);
  assert.equal(stringsFor('en'), STRINGS.en);
  assert.equal(stringsFor('fr'), STRINGS.en);
  assert.equal(fill(STRINGS.pt.kicker, { uv: '7', cat: 'Alto' }), 'Tempo seguro de sol com UV 7 · Alto');
  // The category names are the app's (uvCategory* in app_pt.arb / app_es.arb).
  assert.deepEqual(Object.values(STRINGS.pt.cat), ['Baixo', 'Moderado', 'Alto', 'Muito alto', 'Extremo']);
  assert.deepEqual(Object.values(STRINGS.es.cat), ['Bajo', 'Moderado', 'Alto', 'Muy alto', 'Extremo']);
});
