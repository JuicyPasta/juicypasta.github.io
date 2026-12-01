// The airport list (airports.json, the Jetcalm app's table): cities are the ones a traveller
// knows, and a row's optional ninth field holds other names for the search only.
// Run: node --test jetcalm/turbulence-forecast/test/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const list = JSON.parse(readFileSync(new URL('../airports.json', import.meta.url), 'utf8'));
const byIata = new Map(list.a.map((r) => [r[0], r]));
const fold = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const also = (code) => (byIata.get(code)[8] ?? '').split('|').filter(Boolean).map(fold);

test('rows have eight fields, or nine with other names', () => {
  assert.deepEqual(list.fields, ['iata', 'name', 'city', 'country', 'lat', 'lon', 'tz', 'size', 'also']);
  assert.equal(list.a.length, byIata.size);
  let withNames = 0;
  for (const r of list.a) {
    assert.ok(r.length === 8 || r.length === 9, r[0]);
    if (r.length === 9) {
      assert.ok(typeof r[8] === 'string' && r[8].split('|').every((n) => n.trim()), r[0]);
      withNames++;
    }
  }
  assert.ok(withNames >= 150, `${withNames} rows with other names`);
});

test('airports read the city a traveller knows, not the municipality', () => {
  const cities = {
    ATH: 'Athens', ADB: 'Izmir', KUL: 'Kuala Lumpur', OTP: 'Bucharest', TIA: 'Tirana', EDI: 'Edinburgh',
    KRK: 'Kraków', ZAG: 'Zagreb', MRS: 'Marseille', LYS: 'Lyon', NAP: 'Naples', VCE: 'Venice', CGN: 'Cologne',
    CFU: 'Corfu', CHQ: 'Chania', JTR: 'Santorini', KGS: 'Kos', NGO: 'Nagoya', DEL: 'Delhi', TRN: 'Turin',
  };
  for (const [code, city] of Object.entries(cities)) assert.equal(byIata.get(code)[2], city, code);
});

test('the name a city replaced, and the island people type, are still in the row', () => {
  const names = {
    ATH: 'spata-artemida', ADB: 'gaziemir', KUL: 'sepang', OTP: 'otopeni', TIA: 'rinas', EDI: 'ingliston',
    NAP: 'napoli', VCE: 'venezia', CGN: 'koln', CFU: 'kerkyra', DEL: 'new delhi', KGS: 'kos island',
    AUA: 'aruba', CUR: 'curacao', BDA: 'bermuda', MLE: 'maldives', DPS: 'bali', UVF: 'saint lucia',
  };
  for (const [code, name] of Object.entries(names)) assert.ok(also(code).includes(name), `${code}: ${name}`);
  // A name is only kept when neither the city nor the airport's name already holds it.
  for (const r of list.a) {
    for (const name of (r[8] ?? '').split('|').filter(Boolean)) {
      assert.ok(!fold(r[2]).includes(fold(name)), `${r[0]}: ${name} is in the city`);
    }
  }
});
