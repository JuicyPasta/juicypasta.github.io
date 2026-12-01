// Pins the web port (../calc.js) to the Macrospot app's Dart calculator.
// dart-reference.json is the output of dart_reference.dart, run against the
// app's own lib/domain files (see the comment at its top).
// Run: node --test macrospot/macro-calculator/test/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as C from '../calc.js';

const ref = JSON.parse(readFileSync(new URL('./dart-reference.json', import.meta.url)));
const PRESETS = ['balanced', 'highProtein', 'lowCarb', 'lowFat'];
const asList = (m) => [m.kcal, m.proteinG, m.carbsG, m.fatG];

// The profile the page builds from what was typed, through the port's own
// unit conversion.
function profileOf(input) {
  const imperial = input.units === 'imperial';
  return {
    sex: input.sex,
    ageYears: input.age,
    heightCm: imperial ? C.feetInchesToCm(input.ft, input.in) : input.cm,
    weightKg: imperial ? C.lbToKg(input.lb) : input.kg,
    activity: input.activity,
    goal: input.goal,
    bodyFatPercent: input.body_fat ?? null,
  };
}

// Every number exactly as Dart has it: no tolerance.
function sameAsDart(row) {
  const name = JSON.stringify(row.input);
  const p = profileOf(row.input);
  assert.equal(p.heightCm, row.height_cm, `height ${name}`);
  assert.equal(p.weightKg, row.weight_kg, `weight ${name}`);
  for (const preset of PRESETS) {
    const r = C.compute(p, preset);
    assert.equal(r.bmr, row.bmr, `bmr ${name}`);
    assert.equal(r.maintenance, row.maintenance, `maintenance ${name}`);
    assert.equal(r.adjustment, row.adjustment, `adjustment ${name}`);
    assert.equal(r.goalKcal, row.goal_kcal, `goal ${name}`);
    assert.equal(r.floorKcal, row.floor_kcal, `floor ${name}`);
    assert.equal(r.floorApplied, row.floor_applied, `floor applied ${name}`);
    assert.equal(r.maintenanceOnly, row.maintenance_only, `maintenance only ${name}`);
    assert.equal(r.usedBodyFat, row.used_body_fat, `body fat ${name}`);
    assert.deepEqual(asList(r.targets), row.targets[preset], `${preset} ${name}`);
  }
}

test('constants match the app', () => {
  assert.equal(C.MIN_AGE, ref.min_age);
  assert.equal(C.MAX_AGE, ref.max_age);
  assert.equal(C.KCAL_PER_DAY_PER_KG_PER_WEEK, ref.kcal_per_day_per_kg_per_week);
  assert.deepEqual(C.FLOOR, ref.floor);
  assert.deepEqual(C.ACTIVITY, ref.activity);
  assert.deepEqual(Object.keys(C.GOAL), Object.keys(ref.goal));
  for (const [goal, g] of Object.entries(ref.goal)) {
    assert.equal(C.GOAL[goal], g.kg_per_week, goal);
    assert.equal(C.lbPerWeek(goal), g.lb_per_week, `${goal} lb`);
    assert.equal(C.adjustmentFor(goal), g.adjustment, `${goal} kcal`);
  }
  assert.deepEqual(Object.keys(C.SHARES), PRESETS);
  for (const preset of PRESETS) {
    const s = C.SHARES[preset];
    assert.deepEqual([s.protein, s.carbs, s.fat], ref.shares[preset], preset);
    assert.equal(s.protein + s.carbs + s.fat, 100, preset);
  }
  assert.deepEqual(C.KCAL_PER_GRAM, ref.kcal_per_gram);
  assert.equal(C.KG_PER_LB, ref.units.kg_per_lb);
  assert.equal(C.CM_PER_INCH, ref.units.cm_per_inch);
});

test('units convert as the app does', () => {
  for (const row of ref.units.cm_to_feet_inches) {
    assert.deepEqual(C.cmToFeetInches(row.cm), { feet: row.feet, inches: row.inches }, `${row.cm} cm`);
  }
  for (const row of ref.units.kg_to_lb) assert.equal(C.kgToLb(row.kg), row.lb, `${row.kg} kg`);
});

test('kcal round to the nearest 10, halves up', () => {
  for (const row of ref.round_kcal) assert.equal(C.roundKcal(row.kcal), row.rounded, `${row.kcal}`);
  assert.equal(C.round(2.5), 3);
  assert.equal(C.round(-2.5), -3);
  assert.equal(C.round(0.49999999999999994), 0);
});

test('the split of every target from 1,200 to 4,500 kcal, every preset', () => {
  assert.equal(ref.split.length, 331);
  for (const row of ref.split) {
    for (const preset of PRESETS) assert.deepEqual(asList(C.split(row.kcal, preset)), row[preset], `${row.kcal} ${preset}`);
  }
  // The half gram the app's comment names: 2,760 kcal at 35% is 241.5 g, which rounds up.
  assert.equal(C.split(2760, 'lowCarb').proteinG, 242);
});

test('typed grams: calories follow, 4P + 4C + 9F', () => {
  for (const row of ref.custom) assert.deepEqual(asList(C.custom(...row.typed)), row.macros, `${row.typed}`);
});

test('twelve people, checked against the Dart code', () => {
  assert.equal(ref.named.length, 12);
  ref.named.forEach(sameAsDart);
  // Between them: both sexes, both unit systems, every activity level, every goal, body fat, the floor.
  const seen = (key) => new Set(ref.named.map((r) => r.input[key]));
  assert.deepEqual([...seen('sex')].sort(), ['female', 'male']);
  assert.deepEqual([...seen('units')].sort(), ['imperial', 'metric']);
  assert.deepEqual([...seen('activity')].sort(), Object.keys(C.ACTIVITY).sort());
  assert.deepEqual([...seen('goal')].sort(), Object.keys(C.GOAL).sort());
  assert.ok(ref.named.some((r) => r.used_body_fat) && ref.named.some((r) => r.floor_applied));
  // The one the app's own QA walked by hand (Macrospot STATUS.md, 2026-11-30):
  // 175 lb, 5 ft 10, 32, male, moderate, maintain, balanced.
  const first = C.compute(profileOf(ref.named[0].input), 'balanced');
  assert.deepEqual(asList(first.targets), [2710, 203, 271, 90]);
});

test('every sex, activity and goal for four bodies (240 profiles, 4 splits each)', () => {
  assert.equal(ref.grid.length, 2 * 5 * 6 * 4);
  ref.grid.forEach(sameAsDart);
  assert.ok(ref.grid.some((r) => r.floor_applied), 'the grid reaches the floor');
});

const typed = (over = {}) => ({
  imperial: true, sex: 'male', age: '32', feet: '5', inches: '10', cm: '', weight: '175', bodyFat: '', activity: 'moderate', goal: 'maintain', ...over,
});

test('what is typed becomes the profile the app would build', () => {
  const { profile, errors, missing } = C.readProfile(typed());
  assert.deepEqual(errors, {});
  assert.deepEqual(missing, []);
  assert.deepEqual(profile, {
    sex: 'male', ageYears: 32, heightCm: 177.8, weightKg: 175 * 0.45359237, activity: 'moderate', goal: 'maintain', bodyFatPercent: null,
  });
  assert.deepEqual(asList(C.compute(profile, 'balanced').targets), ref.named[0].targets.balanced);
  // Metric, with a decimal comma and body fat.
  const m = C.readProfile(typed({ imperial: false, cm: '178', weight: '82,5', bodyFat: '18', sex: 'female' })).profile;
  assert.equal(m.heightCm, 178);
  assert.equal(m.weightKg, 82.5);
  assert.equal(m.bodyFatPercent, 18);
  // Inches left empty count as 0, as in the app.
  assert.equal(C.readProfile(typed({ inches: '' })).profile.heightCm, 152.4);
});

test('ages 18 to 90 only: younger gets its own answer, not a number', () => {
  assert.equal(C.readProfile(typed({ age: '17' })).errors.age, 'tooYoung');
  assert.equal(C.readProfile(typed({ age: '17' })).profile, undefined);
  assert.equal(C.readProfile(typed({ age: '5' })).errors.age, 'tooYoung');
  assert.equal(C.readProfile(typed({ age: '0' })).errors.age, 'tooYoung');
  assert.equal(C.readProfile(typed({ age: '91' })).errors.age, 'range');
  assert.equal(C.readProfile(typed({ age: 'abc' })).errors.age, 'range');
  assert.equal(C.readProfile(typed({ age: '18' })).profile.ageYears, 18);
  assert.equal(C.readProfile(typed({ age: '90' })).profile.ageYears, 90);
  assert.deepEqual(C.readProfile(typed({ age: '' })).missing, ['age']);
});

test('the limits of the app\'s screen: height, weight, body fat', () => {
  const bad = (over) => Object.keys(C.readProfile(typed(over)).errors);
  assert.deepEqual(bad({ feet: '3', inches: '3' }), ['height']); // 99.06 cm
  assert.deepEqual(bad({ feet: '3', inches: '4' }), []); // 101.6 cm
  assert.deepEqual(bad({ feet: '8', inches: '3' }), ['height']); // 251.46 cm
  assert.deepEqual(bad({ inches: '12' }), ['height']);
  assert.deepEqual(bad({ inches: '-1' }), ['height']);
  assert.deepEqual(bad({ imperial: false, cm: '99', weight: '80' }), ['height']);
  assert.deepEqual(bad({ imperial: false, cm: '250', weight: '80' }), []);
  assert.deepEqual(bad({ weight: '55' }), ['weight']); // 24.9 kg
  assert.deepEqual(bad({ weight: '56' }), []);
  assert.deepEqual(bad({ weight: '706' }), ['weight']); // 320.2 kg
  assert.deepEqual(bad({ imperial: false, cm: '180', weight: '320' }), []);
  assert.deepEqual(bad({ imperial: false, cm: '180', weight: '321' }), ['weight']);
  assert.deepEqual(bad({ bodyFat: '2' }), ['bodyFat']);
  assert.deepEqual(bad({ bodyFat: '61' }), ['bodyFat']);
  assert.deepEqual(bad({ bodyFat: '3' }), []);
  assert.deepEqual(bad({ bodyFat: '60' }), []);
  assert.deepEqual(C.readProfile(typed({ sex: '', activity: '' })).missing, ['sex', 'activity']);
});
