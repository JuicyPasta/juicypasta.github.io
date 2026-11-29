// The page: inputs and rendering. The maths lives in sun.js (a port of the
// app's); the words in strings.js, picked by the page's <html lang>, so the
// Spanish and Portuguese calculators run this same file.
import * as S from './sun.js';
import { stringsFor, fill } from './strings.js';

const T = stringsFor(document.documentElement.lang);
const ROMAN = T.roman;
const CATEGORY = T.cat;
// The app's advice line for each WHO category (uvAdvice* in app_<lang>.arb).
const ADVICE = T.advice;
const SPF_NAME = T.spfName;
const MAX_UV = 15;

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

const form = $('calc');
const uvInput = $('uv');
const uvRange = $('uv-range');

function readUv() {
  const raw = uvInput.value.trim().replace(',', '.');
  if (raw === '') return null;
  const v = Number(raw);
  if (!Number.isFinite(v) || v < 0) return null;
  return Math.min(MAX_UV, v);
}

const state = () => ({
  uv: readUv(),
  skin: Number(form.querySelector('input[name=skin]:checked')?.value ?? 3),
  spf: Number(form.querySelector('input[name=spf]:checked')?.value ?? 0),
  swim: $('swim').checked,
});

const fmtUv = (uv) => (Number.isInteger(uv) ? String(uv) : uv.toFixed(1).replace('.', T.decimal));
const timeText = (s) => {
  if (s.sunDown) return T.noUv;
  if (s.minutes === null) return T.moreThanDay;
  return S.formatDuration(s.minutes);
};

function headline(st, safe, cat) {
  const kicker = fill(T.kicker, { uv: fmtUv(st.uv), cat: CATEGORY[cat] });
  const big = el('p', { class: 'big', id: 'big' }, timeText(safe));
  if (safe.capped) big.append(el('span', { class: 'then' }, T.thenReapplyBig));
  const who = fill(T.who, { type: ROMAN[st.skin], spf: SPF_NAME[st.spf] }) + (st.spf && st.swim ? T.whoSwim : '');
  return el('div', { class: `headline c-${cat}` }, el('p', { class: 'kicker' }, kicker), big, el('p', { class: 'who' }, who));
}

function pair(st) {
  const items = [[0, SPF_NAME[0]]];
  const other = st.spf || 30;
  items.push([other, st.spf ? SPF_NAME[st.spf] : T.withSpf30]);
  return el('div', { class: 'pair' }, items.map(([spf, label]) => {
    const s = S.safeTime(st.uv, st.skin, spf, st.swim);
    return el('div', { class: 'pair-item' + (spf === st.spf ? ' on' : '') },
      el('span', { class: 'pair-label' }, label),
      el('span', { class: 'pair-value' }, timeText(s)),
      s.capped ? el('span', { class: 'pair-sub' }, T.thenReapply) : null);
  }));
}

// Durations inside sentences don't break across lines.
const dur = (m) => S.formatDuration(m).replace(/ /g, '\u00a0');

function notes(st, safe, cat) {
  const out = [];
  const add = (cls, ...text) => out.push(el('li', { class: cls }, ...text));
  const skin = fill(T.skin, { type: ROMAN[st.skin] });
  const interval = S.reapplyEvery(st.swim);
  const intervalText = dur(interval);
  const uvText = fill(T.uvAt, { uv: fmtUv(st.uv) });

  if (safe.sunDown) {
    add('n-sun', T.sunDown);
  } else if (safe.minutes === null) {
    add('n-sun', fill(T.noLimit, { uv: uvText, skin }));
  } else if (st.spf === 0) {
    add('n-sun', fill(T.noSpf, { uv: uvText, skin, time: dur(safe.minutes) }));
  } else if (!safe.capped) {
    add('n-sun', fill(T.withSpf, { spf: SPF_NAME[st.spf], skin, time: dur(safe.minutes), uv: uvText }));
  } else {
    const onTime = S.limitReapplyingOnTime(st.uv, st.skin, st.spf);
    add('n-sun', fill(T.capped, { spf: SPF_NAME[st.spf], interval: intervalText })
      + (onTime === null
        ? fill(T.cappedNoLimit, { uv: uvText })
        : fill(T.cappedOnTime, { skin, time: dur(onTime), uv: uvText })));
  }
  if (!safe.sunDown) add('n-advice', fill(T.adviceLine, { cat: CATEGORY[cat], catLower: CATEGORY[cat].toLowerCase(), advice: ADVICE[cat] }));
  add('n-reapply', st.spf
    ? fill(T.reapply, { interval: intervalText, swim: st.swim ? T.reapplySwim : '' })
    : T.reapplyNone);
  if (!safe.sunDown && safe.minutes !== null) {
    add('n-flip', fill(T.flip, { n: S.autoFlipMinutes(safe.minutes) }));
  }
  add('n-curve', T.curve);
  return el('ul', { class: 'notes' }, out);
}

function table(st) {
  const cols = [0];
  if (st.spf) cols.push(st.spf);
  const now = S.roundUvi(st.uv);
  const head = el('tr', {}, el('th', { scope: 'col' }, T.colUv),
    cols.map((spf) => el('th', { scope: 'col' }, spf ? `${SPF_NAME[spf]}${st.swim ? T.colWet : ''}` : SPF_NAME[0])));
  const rows = [];
  for (let uv = 1; uv <= 11; uv++) {
    const cat = S.uvCategory(uv);
    rows.push(el('tr', { class: uv === now ? 'here' : '' },
      el('th', { scope: 'row' }, el('span', { class: `dot c-${cat}` }), `${uv} `, el('small', {}, CATEGORY[cat])),
      cols.map((spf) => {
        const s = S.safeTime(uv, st.skin, spf, st.swim);
        return el('td', {}, el('span', { class: 't' }, timeText(s)), s.capped ? el('small', { class: 'then-cell' }, T.thenReapply) : null);
      })));
  }
  return el('div', { class: 'table-wrap' }, el('table', { class: 'mine' },
    el('caption', {}, fill(T.caption, { type: ROMAN[st.skin] })),
    el('thead', {}, head), el('tbody', {}, rows)));
}

function render() {
  const st = state();
  const result = $('result');
  const chip = $('uv-cat');
  if (st.uv === null) {
    chip.hidden = true;
    result.replaceChildren(el('p', { class: 'card error', role: 'alert' }, T.error));
    result.hidden = false;
    return;
  }
  const cat = S.uvCategory(st.uv);
  chip.hidden = false;
  chip.className = `cat-chip c-${cat}`;
  chip.textContent = `${S.roundUvi(st.uv)} · ${CATEGORY[cat]}`;
  const safe = S.safeTime(st.uv, st.skin, st.spf, st.swim);
  result.replaceChildren(el('div', { class: 'card result' },
    headline(st, safe, cat),
    el('div', { class: 'body' },
      pair(st),
      notes(st, safe, cat),
      el('p', { class: 'disclaimer' }, el('strong', {}, T.disclaimerStrong), T.disclaimer),
      table(st))));
  result.hidden = false;
  const q = new URLSearchParams({ uv: fmtUv(st.uv), skin: st.skin, spf: st.spf });
  if (st.swim) q.set('swim', '1');
  history.replaceState(null, '', `?${q}`);
}

function setRadio(name, value) {
  const r = form.querySelector(`input[name=${name}][value="${value}"]`);
  if (r) r.checked = true;
}

// Restore a shared link (?uv=8&skin=2&spf=30&swim=1).
const params = new URLSearchParams(location.search);
if (params.has('uv')) {
  const v = Number(params.get('uv'));
  if (Number.isFinite(v) && v >= 0) uvInput.value = String(Math.min(MAX_UV, v));
}
if (params.has('skin')) setRadio('skin', params.get('skin'));
if (params.has('spf')) setRadio('spf', params.get('spf'));
$('swim').checked = params.get('swim') === '1';
uvRange.value = String(Math.round(readUv() ?? 0));

uvInput.addEventListener('input', () => {
  const v = readUv();
  if (v !== null) uvRange.value = String(Math.round(v));
  render();
});
uvRange.addEventListener('input', () => {
  uvInput.value = uvRange.value;
  render();
});
form.addEventListener('change', (e) => {
  if (e.target.matches('#quiz select')) {
    const answers = ['q1', 'q2', 'q3'].map((id) => $(id).value);
    const out = $('quiz-result');
    if (answers.every((a) => a !== '')) {
      const type = S.skinTypeFromQuiz(...answers.map(Number));
      setRadio('skin', type);
      out.textContent = fill(T.quizResult, { type: ROMAN[type] });
      out.hidden = false;
    } else {
      out.hidden = true;
    }
  }
  render();
});
form.addEventListener('submit', (e) => e.preventDefault());
render();
