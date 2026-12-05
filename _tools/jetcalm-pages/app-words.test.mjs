// The pages say what the app says, and no more (#160, after #124 corrected the app's lines to what
// their sources say). The app's words at head of Jetcalm main, 2026-12-05: tool/en_strings.py
// (descLight, onb2Body) and lib/l10n/app_<lang>.arb; the app has no Italian, so the Italian lines are
// translated here from the English ones. Sources as in the app's lib/sources.dart: NTSB SS-21/01 and
// 14 CFR 25.301/25.303 for the damage line, the FAA's turbulence page for "Common".
// Run: node --test _tools/jetcalm-pages/app-words.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, relative } from 'node:path';
import { EN } from '../../jetcalm/turbulence-forecast/strings.js';
import { ENGLISH, PAGES } from './pages.mjs';
import { faqOf } from '../solei-pages/faq.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const read = (path) => readFileSync(join(ROOT, path), 'utf8');
const strings = (h) => JSON.parse(h.match(/<script type="application\/json" id="forecast-strings">([\s\S]*?)<\/script>/)[1]);

// descLight, onb2Body (the disclaimer under each forecast), how each forecast page's "Is turbulence
// dangerous?" answer now starts, and its sentence on injuries (learn5Body's first: "Most", never "almost all").
const APP = {
  en: {
    light: 'Small bumps, like a car on a gravel road. Drinks stay in the cup. Common.',
    damage: 'Turbulence is uncomfortable, and it very rarely damages an airliner. Airliners are built for far more than they meet in flight.',
    answer: 'It very rarely damages an airliner:',
    injuries: 'Most turbulence injuries happen to people who are not buckled in, which is why it is worth keeping your seatbelt fastened whenever you are seated.',
  },
  es: {
    light: 'Sacudidas pequeñas, como un coche en un camino de grava. La bebida sigue en el vaso. Es habitual.',
    damage: 'La turbulencia es incómoda, y muy rara vez daña un avión comercial. Los aviones comerciales están hechos para soportar mucho más de lo que encuentran en vuelo.',
    answer: 'Muy rara vez dañan un avión comercial:',
    injuries: 'La mayoría de las lesiones por turbulencia les ocurren a personas que no llevan el cinturón abrochado, por eso conviene llevarlo puesto siempre que estés sentado.',
  },
  pt: {
    light: 'Pequenos solavancos, como um carro em estrada de terra. A bebida fica no copo. Comum.',
    damage: 'A turbulência é desconfortável, e muito raramente danifica um avião comercial. Os aviões comerciais são construídos para aguentar muito mais do que encontram em voo.',
    answer: 'Muito raramente danifica um avião comercial:',
    injuries: 'A maioria dos ferimentos por turbulência acontece com pessoas que estavam sem o cinto, por isso vale deixá-lo afivelado sempre que você estiver sentado.',
  },
  de: {
    light: 'Kleine Ruckler, wie im Auto auf einem Schotterweg. Getränke bleiben im Becher. Kommt häufig vor.',
    damage: 'Turbulenzen sind unangenehm, und sie beschädigen ein Verkehrsflugzeug nur sehr selten. Verkehrsflugzeuge sind für weit mehr gebaut, als ihnen im Flug begegnet.',
    answer: 'Ein Verkehrsflugzeug beschädigen sie nur sehr selten:',
    injuries: 'Die meisten Verletzungen durch Turbulenzen treffen Menschen, die nicht angeschnallt sind.',
  },
  fr: {
    light: 'De petites secousses, comme en voiture sur un chemin gravillonné. Votre verre ne se renverse pas. Courant.',
    damage: 'Les turbulences sont désagréables, et elles n’endommagent que très rarement un avion de ligne. Les avions de ligne sont conçus pour supporter bien plus que ce qu’ils rencontrent en vol.',
    answer: 'Elles n’endommagent que très rarement un avion de ligne :',
    injuries: 'La plupart des blessures dues aux turbulences touchent des personnes qui n’étaient pas attachées, c’est pourquoi il vaut la peine de garder votre ceinture attachée dès que vous êtes assis.',
  },
  it: {
    light: 'Piccoli scossoni, come in auto su una strada sterrata. Le bevande restano nel bicchiere. Comune.',
    damage: 'Le turbolenze sono sgradevoli, e danneggiano un aereo di linea solo molto raramente. Gli aerei di linea sono costruiti per molto più di quello che incontrano in volo.',
    answer: 'Danneggiano un aereo di linea solo molto raramente:',
    injuries: 'La maggior parte dei feriti per turbolenza sono persone che non avevano la cintura allacciata: per questo conviene tenerla allacciata ogni volta che sei seduto.',
  },
};

// What the pages said before (2026-12-05), in every language: none of it may come back.
const OLD = [
  'not dangerous to the aircraft', 'for the aircraft, no', 'the record says no', 'very common', 'most flights have a few light bumps',
  'most of it is light', 'almost all turbulence injuries', 'fast alle verletzungen', 'presque toutes les blessures',
  'casi todas las lesiones', 'quase todas as lesões', 'quasi tutti i feriti',
  'nicht gefährlich: verkehrsflugzeuge', 'für das flugzeug nicht', 'ganz alltäglich', 'auf den meisten flügen ruckelt',
  'pas dangereuses pour l’avion', 'pour l’avion, non', 'très courant', 'la plupart des vols connaissent',
  'no son peligrosas para el avión', 'para el avión, no', 'muy habitual', 'en la mayoría de los vuelos hay algunas sacudidas',
  'não é perigosa para o avião', 'para o avião, não', 'muito comum', 'a maioria dos voos tem alguns solavancos',
  'non sono pericolose per l’aereo', 'per l’aereo, no', 'molto comune', 'la maggior parte dei voli',
];

const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
  if (e.name === 'test' || e.name.startsWith('.')) return [];
  return e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)];
});

test('each forecast page: the light level and the damage line are the app\'s, word for word', () => {
  for (const page of [ENGLISH, ...PAGES]) {
    const h = read(`${page.path}index.html`);
    const want = APP[page.lang];
    const light = page.lang === 'en' ? EN.descriptions[1] : strings(h).descriptions[1];
    assert.equal(light, want.light, page.path);
    assert.ok(h.includes(`</span>${page.lang === 'en' ? 'Light' : strings(h).levels[1]}</td><td>${want.light}</td>`), `${page.path}: the levels table`);
    assert.ok(h.includes(`</strong> ${want.damage} `), `${page.path}: the line under the forecast`);
    // the visible question and its answer (the FAQPage markup is checked against them by i18n.test.mjs)
    const danger = [...h.matchAll(/<h3>([^<]*)<\/h3>\s*<p>([^<]*)/g)].find(([, q]) => /dangerous|peligrosas|perigosa|gefährlich|dangereuses|pericolose/.test(q));
    assert.ok(danger, `${page.path}: the danger question`);
    assert.ok(danger[2].startsWith(want.answer), `${page.path}: ${danger[2].slice(0, 60)}`);
    assert.ok(danger[2].includes(` ${want.injuries}`), `${page.path}: the sentence on injuries`);
    assert.equal(h.split(want.injuries).length - 1, 2, `${page.path}: the sentence on injuries, shown and in the FAQPage markup`);
    // the English page's markup is written by hand: it says the same
    assert.ok(h.includes(`"text": "${want.answer}`) || h.includes(`"text":"${want.answer}`), `${page.path}: the FAQPage markup`);
  }
});

test('the map, the tracker, support and the questions page say it the same way', () => {
  for (const f of ['jetcalm/turbulence-map/index.html', 'jetcalm/turbulence-tracker/index.html']) {
    assert.ok(read(f).includes(`<p>${APP.en.damage} `), f);
  }
  for (const f of ['jetcalm/turbulence-map/index.html', 'jetcalm/turbulence-tracker/index.html', 'jetcalm/support.html', 'jetcalm/is-turbulence-dangerous/index.html']) {
    assert.ok(read(f).includes(`Light</td><td>${APP.en.light}</td>`), f);
  }
  const questions = faqOf(read('jetcalm/is-turbulence-dangerous/index.html'));
  assert.ok(questions[0].a.startsWith('It very rarely damages an airliner. The NTSB studied'), questions[0].a.slice(0, 60));
  assert.ok(read('jetcalm/is-turbulence-dangerous/index.html').includes('turbulence very rarely damages an airliner'));
  // "Is turbulence normal?": light is "Common" (descLight), shown and in the FAQPage markup.
  assert.equal(read('jetcalm/is-turbulence-dangerous/index.html').split('Light turbulence is common: small bumps, like a car on a gravel road, and drinks stay in the cup.').length - 1, 2);
});

test('no Jetcalm page or script says turbulence is not dangerous to the aircraft, or that light bumps are very common', () => {
  const files = walk(join(ROOT, 'jetcalm')).filter((f) => /\.(html|js|json)$/.test(f) && !f.endsWith('airports.json') && !f.endsWith('land.json'));
  assert.ok(files.length >= 20, `${files.length} files`);
  for (const f of files) {
    const text = readFileSync(f, 'utf8').toLowerCase();
    for (const old of OLD) assert.ok(!text.includes(old), `${relative(ROOT, f)}: "${old}"`);
  }
});
