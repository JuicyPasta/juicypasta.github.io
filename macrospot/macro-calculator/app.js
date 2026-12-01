// The page: inputs and rendering. The math lives in calc.js (a port of the
// app's). Nothing here talks to a server or stores what is typed.
import * as C from './calc.js';

const $ = (id) => document.getElementById(id);
const el = (tag, attrs = {}, ...children) => {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') node.className = v;
    else node.setAttribute(k, v);
  }
  for (const c of children.flat()) {
    if (c === null || c === undefined || c === false) continue;
    node.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return node;
};

const MINUS = '−';
const TIMES = '×';
const DOT = '·';

const TEXT = {
  adultsOnly: 'This calculator is for people 18 and over.',
  ageError: `Enter an age from ${C.MIN_AGE} to ${C.MAX_AGE}.`,
  bodyFatHelp: 'If you know it, the estimate uses your lean mass.',
  bodyFatError: `Enter ${C.LIMITS.minBodyFat} to ${C.LIMITS.maxBodyFat}, or leave it empty.`,
  wait: 'Fill in the fields above and your numbers show up here.',
  needs: 'Still needed: ',
  field: { sex: 'sex', age: 'age', height: 'height', weight: 'weight', activity: 'activity' },
  split: { balanced: 'Balanced', highProtein: 'High protein', lowCarb: 'Low carb', lowFat: 'Low fat' },
};

// "1,240": rounded to a whole number, with group separators (the app's Fmt.whole).
const whole = (n) => C.round(n).toLocaleString('en-US');
// At most `digits` decimals, none when it is whole.
const upTo = (n, digits) => String(Number(n.toFixed(digits)));
// "+275" or "-550" with a real minus sign (the app's Fmt.signed).
const signed = (n) => `${n < 0 ? MINUS : '+'}${whole(Math.abs(n))}`;
// A typed number shown back in a field: at most one decimal (the app's fieldNumber).
const fieldNumber = (n) => upTo(n, 1);

// "Lose 1 lb a week", "Stay at this weight", "Gain 0.25 kg a week" (the app's Fmt.goal).
function goalLabel(goal, imperial) {
  const pace = C.GOAL[goal];
  if (pace === 0) return 'Stay at this weight';
  const amount = imperial ? `${upTo(C.lbPerWeek(goal), 1)} lb` : `${upTo(Math.abs(pace), 3)} kg`;
  return `${pace < 0 ? 'Lose' : 'Gain'} ${amount} a week`;
}

const form = $('calc');
const result = $('result');
const checked = (name) => form.querySelector(`input[name=${name}]:checked`)?.value ?? '';
const isImperial = () => checked('units') === 'imperial';

const typed = () => ({
  imperial: isImperial(),
  sex: checked('sex'),
  age: $('age').value,
  feet: $('feet').value,
  inches: $('inches').value,
  cm: $('cm').value,
  weight: $('weight').value,
  bodyFat: $('bodyfat').value,
  activity: checked('activity'),
  goal: checked('goal'),
});

// A field's error shows once the field has been left, not while the first
// digit of "18" is being typed. An age under 18 is said once it has two
// digits.
const touched = new Set();
const ageShown = (errors) => {
  if (touched.has('age')) return errors.age;
  return errors.age === 'tooYoung' && $('age').value.trim().length >= 2 ? errors.age : undefined;
};

function mark(fieldId, bad) {
  $(fieldId).classList.toggle('bad', bad);
}

function showFieldErrors(errors) {
  const age = ageShown(errors);
  mark('f-age', Boolean(age));
  $('age-hint').textContent = age === 'range' ? TEXT.ageError : TEXT.adultsOnly;
  $('age').setAttribute('aria-invalid', age ? 'true' : 'false');

  const height = touched.has('height') && errors.height;
  mark('f-height', Boolean(height));
  $('height-hint').hidden = !height;

  const weight = touched.has('weight') && errors.weight;
  mark('f-weight', Boolean(weight));
  $('weight-hint').hidden = !weight;

  const bodyFat = touched.has('bodyfat') && errors.bodyFat;
  mark('f-bodyfat', Boolean(bodyFat));
  $('bodyfat-hint').textContent = bodyFat ? TEXT.bodyFatError : TEXT.bodyFatHelp;
}

function showUnits() {
  const imperial = isImperial();
  $('height-imperial').hidden = !imperial;
  $('height-metric').hidden = imperial;
  $('weight-unit').textContent = imperial ? 'lb' : 'kg';
  for (const span of form.querySelectorAll('[data-goal]')) span.textContent = goalLabel(span.dataset.goal, imperial);
}

// Switching units carries what was typed across, as the app does: whole
// inches and pounds one way, whole cm and a tenth of a kg the other.
let units = checked('units');
function switchUnits() {
  if (checked('units') === units) return;
  units = checked('units');
  const imperial = isImperial();
  if (imperial) {
    const cm = C.parseNumber($('cm').value);
    if (cm !== null && cm > 0) {
      const h = C.cmToFeetInches(cm);
      $('feet').value = String(h.feet);
      $('inches').value = String(h.inches);
    }
    const kg = C.parseNumber($('weight').value);
    if (kg !== null) $('weight').value = fieldNumber(C.round(C.kgToLb(kg)));
  } else {
    const feet = C.parseNumber($('feet').value);
    if (feet !== null) $('cm').value = fieldNumber(C.round(C.feetInchesToCm(feet, C.parseNumber($('inches').value) ?? 0)));
    const lb = C.parseNumber($('weight').value);
    if (lb !== null) $('weight').value = fieldNumber(C.round(C.lbToKg(lb) * 10) / 10);
  }
  showUnits();
}

function showShares() {
  const s = C.SHARES[checked('split')];
  $('split-shares').textContent = `${s.protein}% protein ${DOT} ${s.carbs}% carbs ${DOT} ${s.fat}% fat`;
}

function restingDetail(p, r) {
  const kg = upTo(p.weightKg, 1);
  if (r.usedBodyFat) {
    return `Katch-McArdle formula, from body fat: 370 + 21.6 ${TIMES} ${kg} kg ${TIMES} (1 ${MINUS} ${upTo(p.bodyFatPercent / 100, 3)})`;
  }
  const tail = p.sex === 'male' ? '+ 5' : `${MINUS} 161`;
  return `Mifflin-St Jeor formula: 10 ${TIMES} ${kg} kg + 6.25 ${TIMES} ${upTo(p.heightCm, 1)} cm ${MINUS} 5 ${TIMES} ${p.ageYears} ${tail}`;
}

const workingRow = (label, detail, value, strong = false) => el('tr', strong ? { class: 'strong' } : {},
  el('th', { scope: 'row' }, label, el('small', {}, detail)), el('td', {}, value));

function macroTile(cls, name, grams, kcal, percent) {
  return el('div', { class: `macro ${cls}` },
    el('span', { class: 'm-name' }, name),
    el('span', { class: 'm-g', id: `out-${cls}` }, whole(grams), el('small', {}, ' g')),
    el('span', { class: 'm-sub' }, `${whole(kcal)} kcal`),
    el('span', { class: 'm-sub' }, `${percent}% of calories`));
}

function showResult(profile, imperial) {
  const preset = checked('split');
  const r = C.compute(profile, preset);
  const t = r.targets;
  const s = C.SHARES[preset];
  const k = C.KCAL_PER_GRAM;
  const fromGrams = C.custom(t.proteinG, t.carbsG, t.fatG).kcal;

  const out = [
    el('p', { class: 'kicker' }, 'Your daily numbers'),
    el('p', { class: 'big' }, el('span', { id: 'out-kcal' }, whole(t.kcal)), el('small', {}, ' kcal a day')),
    el('div', { class: 'macros' },
      macroTile('protein', 'Protein', t.proteinG, t.proteinG * k.protein, s.protein),
      macroTile('carbs', 'Carbs', t.carbsG, t.carbsG * k.carbs, s.carbs),
      macroTile('fat', 'Fat', t.fatG, t.fatG * k.fat, s.fat)),
  ];
  if (r.floorApplied) {
    out.push(el('p', { class: 'note', id: 'out-floor' },
      `That goal came out below the lowest target this calculator sets (${whole(r.floorKcal)} kcal), so it set ${whole(r.floorKcal)}.`));
  }
  out.push(
    el('h3', {}, 'How I got there'),
    el('table', { class: 'working' }, el('tbody', {},
      workingRow('Resting energy (BMR)', restingDetail(profile, r), `${whole(r.bmr)} kcal`),
      workingRow('Maintenance (TDEE)', `Resting ${TIMES} ${upTo(C.ACTIVITY[profile.activity], 3)} for activity`, `${whole(r.maintenance)} kcal`),
      workingRow('Goal', goalLabel(profile.goal, imperial), r.adjustment === 0 ? 'No change' : `${signed(r.adjustment)} kcal`),
      workingRow('Daily target', 'Rounded to the nearest 10', `${whole(t.kcal)} kcal`, true),
      workingRow('Protein', `${s.protein}% of ${whole(t.kcal)} kcal, at ${k.protein} kcal a gram`, `${whole(t.proteinG)} g`),
      workingRow('Carbs', `${s.carbs}% of ${whole(t.kcal)} kcal, at ${k.carbs} kcal a gram`, `${whole(t.carbsG)} g`),
      workingRow('Fat', `${s.fat}% of ${whole(t.kcal)} kcal, at ${k.fat} kcal a gram`, `${whole(t.fatG)} g`))),
  );
  if (fromGrams !== t.kcal) {
    out.push(el('p', { class: 'small muted' },
      `Grams are rounded to the nearest 1, so the three add up to ${whole(fromGrams)} kcal, not exactly ${whole(t.kcal)}.`));
  }
  out.push(el('p', { class: 'small muted', id: 'out-estimate' }, 'This is an estimate, not medical advice.'));
  result.replaceChildren(...out);
}

// Why there are no numbers yet, in one line.
function showWaiting(read) {
  const open = ['sex', 'age', 'height', 'weight', 'activity'].filter((f) => read.missing.includes(f) || read.errors[f]);
  let text = TEXT.wait;
  if (ageShown(read.errors) === 'tooYoung') text = TEXT.adultsOnly;
  else if (open.length && open.length < 5) text = `${TEXT.needs}${open.map((f) => TEXT.field[f]).join(', ')}.`;
  else if (!open.length && read.errors.bodyFat) text = `Body fat: ${TEXT.bodyFatError.toLowerCase()}`;
  result.replaceChildren(el('p', { class: 'wait', id: 'result-wait' }, text));
}

function render() {
  const read = C.readProfile(typed());
  showFieldErrors(read.errors);
  showShares();
  if (read.profile) showResult(read.profile, isImperial());
  else showWaiting(read);
}

const FIELD_OF = { age: 'age', feet: 'height', inches: 'height', cm: 'height', weight: 'weight', bodyfat: 'bodyfat' };

for (const type of ['input', 'change']) {
  form.addEventListener(type, () => {
    switchUnits();
    render();
  });
}
// Leaving a field counts as done with it; from then on its error shows.
form.addEventListener('focusout', (e) => {
  const field = FIELD_OF[e.target.id];
  if (!field || e.target.value.trim() === '') return;
  // Feet and inches are one field: no error while moving from one to the other.
  if (field === 'height' && FIELD_OF[e.relatedTarget?.id] === 'height') return;
  touched.add(field);
  render();
});
form.addEventListener('submit', (e) => e.preventDefault());

showUnits();
render();
