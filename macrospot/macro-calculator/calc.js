// Macrospot's macro calculator for the web: a port of the app's pure Dart
// code (Macrospot/lib/domain/calculator.dart, with profile.dart and
// macros.dart). Same formulas, same factors, same rounding, in the same
// order of operations, so the numbers are the app's to the last digit.
// test/calc.test.mjs pins this file to values computed by the Dart code
// itself (test/dart-reference.json). No DOM in here.

// ---- profile.dart ----

// Activity levels and their multipliers on resting energy.
export const ACTIVITY = { sedentary: 1.2, light: 1.375, moderate: 1.55, active: 1.725, veryActive: 1.9 };

// The goal as a change in body weight, kg per week.
export const GOAL = { loseFast: -0.75, lose: -0.5, loseSlow: -0.25, maintain: 0, gainSlow: 0.25, gain: 0.5 };

// ---- macros.dart ----

// Energy per gram (Atwater factors).
export const KCAL_PER_GRAM = { protein: 4, carbs: 4, fat: 9 };

// ---- calculator.dart ----

export const MIN_AGE = 18;
export const MAX_AGE = 90;

// 7,700 kcal per kg of body weight, spread over a week.
export const KCAL_PER_DAY_PER_KG_PER_WEEK = 1100;

// The lowest target the calculator will set.
export const FLOOR = { male: 1500, female: 1200 };

// Share of the day's energy as protein / carbs / fat, whole percent.
export const SHARES = {
  balanced: { protein: 30, carbs: 40, fat: 30 },
  highProtein: { protein: 40, carbs: 35, fat: 25 },
  lowCarb: { protein: 35, carbs: 20, fat: 45 },
  lowFat: { protein: 30, carbs: 50, fat: 20 },
};

// Dart's double.round(): halves go away from zero. Math.round sends -2.5 to
// -2, so the sign is taken off first.
export const round = (x) => (x < 0 ? -Math.round(-x) : Math.round(x));

// Resting energy. Katch-McArdle when body fat is given, otherwise
// Mifflin-St Jeor. profile: { sex, ageYears, heightCm, weightKg, bodyFatPercent? }.
export function bmr(p) {
  const bodyFat = p.bodyFatPercent;
  if (bodyFat !== null && bodyFat !== undefined) {
    return 370 + 21.6 * p.weightKg * (1 - bodyFat / 100);
  }
  const base = 10 * p.weightKg + 6.25 * p.heightCm - 5 * p.ageYears;
  return p.sex === 'male' ? base + 5 : base - 161;
}

// The goal's change to maintenance, kcal a day.
export const adjustmentFor = (goal) => GOAL[goal] * KCAL_PER_DAY_PER_KG_PER_WEEK;

// The goal's pace in pounds a week, as the imperial labels show it
// (0.75 kg reads as 1.5 lb, 0.5 as 1, 0.25 as 0.5).
export const lbPerWeek = (goal) => Math.abs(GOAL[goal]) * 2;

// Nearest 10 (halves go up).
export const roundKcal = (kcal) => round(kcal / 10) * 10;

// Targets for kcal a day under a preset. The energy is rounded to the nearest
// 10 first and the grams are worked out from that rounded number, so the four
// numbers on screen agree with each other. Whole percent times a whole number
// of kcal is exact, so a half gram (2,760 kcal at 35% is 241.5 g) rounds up.
export function split(kcal, preset) {
  const rounded = roundKcal(kcal);
  const s = SHARES[preset];
  const grams = (percent, kcalPerGram) => round((rounded * percent) / (100 * kcalPerGram));
  return {
    kcal: rounded,
    proteinG: grams(s.protein, KCAL_PER_GRAM.protein),
    carbsG: grams(s.carbs, KCAL_PER_GRAM.carbs),
    fatG: grams(s.fat, KCAL_PER_GRAM.fat),
  };
}

// Targets from typed grams: energy follows the grams exactly (4P + 4C + 9F),
// with no rounding to 10.
export function custom(proteinG, carbsG, fatG) {
  const p = round(proteinG);
  const c = round(carbsG);
  const f = round(fatG);
  return {
    kcal: p * KCAL_PER_GRAM.protein + c * KCAL_PER_GRAM.carbs + f * KCAL_PER_GRAM.fat,
    proteinG: p,
    carbsG: c,
    fatG: f,
  };
}

// The whole calculation, with the steps the page shows.
// profile: { sex, ageYears, heightCm, weightKg, activity, goal, bodyFatPercent? }.
export function compute(profile, preset) {
  const resting = bmr(profile);
  const maintenance = resting * ACTIVITY[profile.activity];
  // Under 18 the app ignores the goal. The page takes no age under 18, as the
  // app's screens don't, so this only keeps the port whole.
  const maintenanceOnly = profile.ageYears < MIN_AGE;
  const adjustment = maintenanceOnly ? 0 : adjustmentFor(profile.goal);
  const floor = FLOOR[profile.sex];
  const wanted = maintenance + adjustment;
  const floorApplied = wanted < floor;
  const goalKcal = floorApplied ? floor : wanted;
  return {
    bmr: resting,
    maintenance,
    adjustment,
    goalKcal,
    floorKcal: floor,
    floorApplied,
    maintenanceOnly,
    usedBodyFat: profile.bodyFatPercent !== null && profile.bodyFatPercent !== undefined,
    targets: split(goalKcal, preset),
  };
}

// ---- Units (calculator.dart). Everything is worked out in metric. ----

export const KG_PER_LB = 0.45359237;
export const CM_PER_INCH = 2.54;

export const lbToKg = (lb) => lb * KG_PER_LB;
export const kgToLb = (kg) => kg / KG_PER_LB;
export const feetInchesToCm = (feet, inches) => (feet * 12 + inches) * CM_PER_INCH;

// Whole feet and whole inches, rounded to the nearest inch.
export function cmToFeetInches(cm) {
  const total = round(cm / CM_PER_INCH);
  return { feet: Math.trunc(total / 12), inches: total % 12 };
}

// ---- What the app's calculator screen accepts (calculator_screen.dart) ----

export const LIMITS = { minCm: 100, maxCm: 250, minKg: 25, maxKg: 320, minBodyFat: 3, maxBodyFat: 60 };

// Reads a typed number. A comma or a dot is the decimal mark; null when it
// is not a number (the app's parseNumber).
export function parseNumber(text) {
  const cleaned = String(text ?? '').trim().replace(/,/g, '.');
  if (cleaned === '' || !/^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(cleaned)) return null;
  const value = Number(cleaned);
  return Number.isFinite(value) ? value : null;
}

// What was typed, checked the way the app's screen checks it. typed:
// { imperial, sex, age, feet, inches, cm, weight, bodyFat, activity, goal },
// the numbers as text. Returns { profile } when everything holds, otherwise
// { errors } with one key per field that doesn't: 'tooYoung' or 'range' for
// age, true for the rest. Empty fields are in `missing`, not in `errors`.
export function readProfile(typed) {
  const errors = {};
  const missing = [];
  const blank = (v) => v === null || v === undefined || String(v).trim() === '';

  let ageYears = null;
  if (blank(typed.age)) missing.push('age');
  else {
    const age = parseNumber(typed.age);
    if (age !== null && age < MIN_AGE) errors.age = 'tooYoung';
    else if (age === null || age > MAX_AGE) errors.age = 'range';
    else ageYears = round(age);
  }

  let heightCm = null;
  if (typed.imperial) {
    if (blank(typed.feet)) missing.push('height');
    else {
      const feet = parseNumber(typed.feet);
      // As in the app, inches that are empty or not a number count as 0.
      const inches = parseNumber(typed.inches) ?? 0;
      if (feet === null || inches < 0 || inches >= 12) errors.height = true;
      else heightCm = feetInchesToCm(feet, inches);
    }
  } else if (blank(typed.cm)) missing.push('height');
  else {
    heightCm = parseNumber(typed.cm);
    if (heightCm === null) errors.height = true;
  }
  if (heightCm !== null && (heightCm < LIMITS.minCm || heightCm > LIMITS.maxCm)) {
    errors.height = true;
    heightCm = null;
  }

  let weightKg = null;
  if (blank(typed.weight)) missing.push('weight');
  else {
    const w = parseNumber(typed.weight);
    weightKg = w === null ? null : typed.imperial ? lbToKg(w) : w;
    if (weightKg === null || weightKg < LIMITS.minKg || weightKg > LIMITS.maxKg) {
      errors.weight = true;
      weightKg = null;
    }
  }

  let bodyFatPercent = null;
  if (!blank(typed.bodyFat)) {
    bodyFatPercent = parseNumber(typed.bodyFat);
    if (bodyFatPercent === null || bodyFatPercent < LIMITS.minBodyFat || bodyFatPercent > LIMITS.maxBodyFat) {
      errors.bodyFat = true;
      bodyFatPercent = null;
    }
  }

  if (typed.sex !== 'male' && typed.sex !== 'female') missing.push('sex');
  if (!Object.hasOwn(ACTIVITY, typed.activity ?? '')) missing.push('activity');
  const goal = Object.hasOwn(GOAL, typed.goal ?? '') ? typed.goal : 'maintain';

  if (Object.keys(errors).length || missing.length) return { errors, missing };
  return {
    errors,
    missing,
    profile: { sex: typed.sex, ageYears, heightCm, weightKg, activity: typed.activity, goal, bodyFatPercent },
  };
}
