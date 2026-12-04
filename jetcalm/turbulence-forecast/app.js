// The page: airport pickers, data loading, rendering. Logic lives in forecast.js
// (flights.js for the flight-number box, link.js for the page's own address).
import * as F from './forecast.js';
import * as Fl from './flights.js';
import { readLink, writeLink, adStoreHref } from './link.js';
import { EN } from './strings.js';

// First, before a shown forecast rewrites the address and drops the ad's parameters.
for (const a of document.querySelectorAll('a[href^="https://apps.apple.com/"]')) a.href = adStoreHref(a.href, location.search);

const DATA_BASE = 'https://juicypasta.github.io/jetcalm-data/v1/';

// The words: English (strings.js), or the translated page's own block.
const pageStrings = document.getElementById('forecast-strings');
const PAGE = pageStrings ? JSON.parse(pageStrings.textContent) : {};
const T = { ...EN, ...PAGE, flight: { ...EN.flight, ...PAGE.flight } };
const LOCALE = T.locale;
const fill = (s, vars = {}) => s.replace(/\{(\w+)\}/g, (_, k) => (k in vars ? vars[k] : `{${k}}`));
const STALE_MS = 18 * 3600e3;

const $ = (id) => document.getElementById(id);
const el = (tag, attrs = {}, ...children) => {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') node.className = v;
    else if (k === 'style') node.style.cssText = v;
    else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v);
  }
  for (const c of children.flat()) if (c !== null && c !== undefined && c !== false) node.append(c);
  return node;
};

// ---------- airports ----------
let airports = [];
const byIata = new Map();
const fold = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
// "Londres", "Múnich": the page's own names for cities the list has in English. Typed, they find
// the English one; a city whose English name is one of them is shown with the page's (the first).
const PLACES = Object.entries(T.places).map(([local, english]) => [fold(local), fold(english)]);
const LOCAL_NAME = new Map();
for (const [local, english] of Object.entries(T.places)) if (!LOCAL_NAME.has(fold(english))) LOCAL_NAME.set(fold(english), local);

async function loadAirports() {
  const res = await fetch(new URL('airports.json', import.meta.url));
  const json = await res.json();
  // also: other names the search finds an airport by and never shows, joined with "|": the
  // municipality its city replaced ("Spata-Artemida" for Athens), an island ("Aruba" for Oranjestad).
  airports = json.a.map(([iata, name, city, country, lat, lon, tz, size, also]) => {
    const a = { iata, name, city, country, lat, lon, tz, size, place: LOCAL_NAME.get(fold(city)) ?? (city || name) };
    a.key = { iata: iata.toLowerCase(), city: fold(city), name: fold(name), also: (also ?? '').split('|').filter(Boolean).map(fold) };
    byIata.set(iata, a);
    return a;
  });
}

function search(query) {
  const q = fold(query.trim());
  if (!q) return [];
  const english = q.length >= 3 ? PLACES.filter(([local]) => local.startsWith(q)).map(([, en]) => en) : [];
  const scored = [];
  for (const a of airports) {
    const k = a.key;
    let score = null;
    if (k.iata === q) score = 0;
    else if (q.length <= 3 && k.iata.startsWith(q)) score = 2;
    else if (k.city.startsWith(q) || k.also.some((o) => o.startsWith(q))) score = 1;
    else if (english.some((en) => k.city.startsWith(en) || k.name.startsWith(en))) score = 1;
    else if (k.name.startsWith(q)) score = 3;
    else if (k.city.includes(` ${q}`) || k.name.includes(` ${q}`) || k.also.some((o) => o.includes(` ${q}`))) score = 4;
    else if (q.length >= 3 && (k.name.includes(q) || k.city.includes(q) || k.also.some((o) => o.includes(q)))) score = 5;
    if (score !== null) scored.push([score, a]);
  }
  scored.sort((x, y) => x[0] - y[0] || x[1].size - y[1].size || x[1].place.localeCompare(y[1].place));
  return scored.slice(0, 8).map((s) => s[1]);
}

const label = (a) => `${a.place} (${a.iata})`;

function combo(inputId, onChoose = () => {}) {
  const input = $(inputId);
  const list = $(`${inputId}-list`);
  const state = { selected: null, options: [], active: -1 };
  const close = () => {
    list.hidden = true;
    input.setAttribute('aria-expanded', 'false');
    input.removeAttribute('aria-activedescendant');
    state.active = -1;
  };
  const choose = (a) => {
    state.selected = a;
    input.value = label(a);
    input.setCustomValidity('');
    close();
    onChoose(a);
  };
  const highlight = (i) => {
    state.active = i;
    [...list.children].forEach((li, j) => li.setAttribute('aria-selected', String(j === i)));
    if (i >= 0) input.setAttribute('aria-activedescendant', `${inputId}-opt-${i}`);
  };
  const render = () => {
    state.options = search(input.value);
    list.replaceChildren(...state.options.map((a, i) => el('li', {
      id: `${inputId}-opt-${i}`, role: 'option', 'aria-selected': 'false',
      onmousedown: (e) => { e.preventDefault(); choose(a); },
    }, el('b', {}, a.iata), ' ', el('span', {}, `${a.place}`), el('small', {}, `${a.name}, ${a.country}`))));
    const open = state.options.length > 0;
    list.hidden = !open;
    input.setAttribute('aria-expanded', String(open));
    if (open) highlight(0);
  };
  input.addEventListener('input', () => { state.selected = null; render(); });
  input.addEventListener('focus', () => { if (!state.selected && input.value) render(); else input.select(); });
  input.addEventListener('blur', () => {
    if (!state.selected) {
      const exact = byIata.get(input.value.trim().toUpperCase());
      if (exact) choose(exact);
    }
    close();
  });
  input.addEventListener('keydown', (e) => {
    if (list.hidden) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); highlight(Math.min(state.options.length - 1, state.active + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); highlight(Math.max(0, state.active - 1)); }
    else if (e.key === 'Enter' && state.active >= 0) { e.preventDefault(); choose(state.options[state.active]); }
    else if (e.key === 'Escape') close();
  });
  return {
    get value() {
      if (state.selected) return state.selected;
      const text = input.value.trim();
      const exact = byIata.get(text.toUpperCase());
      if (exact) return exact;
      const m = /\(([A-Z]{3})\)$/.exec(text);
      return m ? byIata.get(m[1]) ?? null : null;
    },
    set(a) { if (a) choose(a); },
  };
}

// ---------- flight number ----------
// The optional box above the airports only fills them; flights.js has the
// rules and the words. flightFill is the flight that filled the airports now
// picked, so the shareable URL can carry it while they still match.
let airportsReady = null;
let flightFill = null;
let flightIndex = null;
const airlineFiles = new Map();

async function getJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url} ${res.status}`);
  return res.json();
}

function getFlightIndex() {
  if (!flightIndex) {
    flightIndex = getJson(`${Fl.BASE}index.json`);
    flightIndex.catch(() => { flightIndex = null; });
  }
  return flightIndex;
}

function getAirline(file) {
  if (!airlineFiles.has(file)) {
    const promise = getJson(Fl.BASE + file);
    airlineFiles.set(file, promise);
    promise.catch(() => airlineFiles.delete(file));
  }
  return airlineFiles.get(file);
}

function flightParam(origin, destination) {
  return flightFill && flightFill.from === origin.iata && flightFill.to === destination.iata ? flightFill.param : null;
}

function flightBox(from, to) {
  const input = $('flight-no');
  const find = $('flight-find');
  const status = $('flight-status');
  const legs = $('flight-legs');
  const key = (s) => s.toUpperCase().replace(/[\s.-]/g, '');
  let looked = null; // what the shown answer is for
  let seq = 0;
  let pending = Promise.resolve();

  const fill = (param, a, b) => {
    from.set(a);
    to.set(b);
    flightFill = { param, from: a.iata, to: b.iata };
  };
  const clear = () => {
    status.textContent = '';
    status.className = 'flight-status';
    legs.replaceChildren();
    find.removeAttribute('aria-busy');
  };
  const answer = (o) => {
    const d = Fl.describe(o, label, T.flight);
    status.className = `flight-status ${d.found ? 'found' : 'miss'}`;
    status.textContent = d.text;
    if (o.kind === 'one') fill(o.param, ...o.legs[0]);
    legs.replaceChildren(...d.legs.map((leg) => el('button', {
      type: 'button', class: 'leg', 'aria-pressed': 'false',
      onclick: (e) => {
        for (const b of legs.children) b.setAttribute('aria-pressed', String(b === e.currentTarget));
        fill(o.param, leg.from, leg.to);
      },
    }, leg.text)));
  };
  const lookup = () => {
    const text = input.value;
    const mine = ++seq;
    clear();
    looked = key(text);
    if (!looked) {
      flightFill = null;
      pending = Promise.resolve();
      return pending;
    }
    find.setAttribute('aria-busy', 'true');
    pending = (async () => {
      let o;
      try {
        await airportsReady;
        o = await Fl.lookup(text, { index: getFlightIndex, airline: getAirline, known: (iata) => byIata.get(iata) });
      } catch (error) {
        o = { kind: 'failed', error };
      }
      if (o.kind === 'failed') console.warn('flight lookup', o.error);
      if (mine !== seq) return;
      find.removeAttribute('aria-busy');
      answer(o);
    })();
    return pending;
  };

  find.addEventListener('click', lookup);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); lookup(); }
  });
  // Leaving the box after typing a number looks it up too.
  input.addEventListener('change', () => { if (key(input.value) !== looked) lookup(); });
  input.addEventListener('input', () => {
    if (key(input.value) === looked) return;
    seq++;
    clear();
    looked = null;
  });

  return {
    settled: () => pending,
    /** ?flight=BA117: fills the box; looks it up only if the URL has no airports (they win). */
    restore(param, origin, destination) {
      const parsed = Fl.parse(param ?? '');
      if (!parsed) return null;
      input.value = `${parsed.code} ${parsed.number}`;
      if (!origin && !destination) return lookup();
      looked = key(input.value);
      flightFill = { param: `${parsed.code}${parsed.number}`, from: origin?.iata, to: destination?.iata };
      return null;
    },
  };
}

// ---------- data ----------
let manifestCache = null;
const stepCache = new Map();

async function getManifest(force = false) {
  if (manifestCache && !force && Date.now() - manifestCache.fetchedAt < 10 * 60e3) return manifestCache.manifest;
  const res = await fetch(`${DATA_BASE}manifest.json`, { cache: force ? 'no-cache' : 'default' });
  if (!res.ok) throw new Error(`manifest ${res.status}`);
  const manifest = F.parseManifest(await res.json());
  manifestCache = { manifest, fetchedAt: Date.now() };
  return manifest;
}

async function getStep(manifest, info) {
  if (stepCache.has(info.file)) return stepCache.get(info.file);
  const promise = (async () => {
    const res = await fetch(DATA_BASE + info.file);
    if (!res.ok) {
      const err = new Error(`step ${info.file} ${res.status}`);
      err.status = res.status;
      throw err;
    }
    return new F.StepGrid(info, manifest.grid, await F.inflate(await res.arrayBuffer()));
  })();
  stepCache.set(info.file, promise);
  promise.catch(() => stepCache.delete(info.file));
  return promise;
}

async function compute(origin, destination, departure) {
  let manifest = await getManifest();
  const plan = F.FlightPlan.estimated(origin, destination, departure);
  const outcome = F.freeOutcome(plan, manifest, Date.now());
  if (outcome.kind !== 'ready') return { plan, manifest, outcome };
  let steps;
  try {
    steps = await Promise.all(F.stepsFor(manifest, plan.departure, plan.arrival).map((i) => getStep(manifest, i)));
  } catch (e) {
    if (e.status !== 404) throw e;
    // The manifest is older than the files on the host: fetch it again once.
    manifest = await getManifest(true);
    steps = await Promise.all(F.stepsFor(manifest, plan.departure, plan.arrival).map((i) => getStep(manifest, i)));
  }
  const samples = F.sample(plan, steps);
  const summary = F.summarize(samples, manifest.thresholds, plan.durationMinutes);
  return { plan, manifest, outcome, samples, summary, steps };
}

// ---------- formatting ----------
const fmtWhen = (ms, tz) => new Intl.DateTimeFormat(LOCALE, {
  timeZone: tz, weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit',
}).format(new Date(ms));
const fmtClock = (ms, tz) => new Intl.DateTimeFormat(LOCALE, { timeZone: tz, hour: 'numeric', minute: '2-digit' }).format(new Date(ms));
const fmtDay = (ms, tz) => new Intl.DateTimeFormat(LOCALE, { timeZone: tz, weekday: 'long', month: 'long', day: 'numeric' }).format(new Date(ms));
const fmtUtc = (ms) => `${new Intl.DateTimeFormat(LOCALE, { timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(ms))} UTC`;
const runLabel = (run) => (run && /^\d{10}$/.test(run)
  ? fmtUtc(Date.UTC(+run.slice(0, 4), +run.slice(4, 6) - 1, +run.slice(6, 8), +run.slice(8, 10)))
  : null);
// F.formatDuration's rule (forecast.js, from the app) with the page's words.
const formatDuration = (minutes) => {
  const total = F.dartRound(minutes);
  const h = Math.trunc(total / 60);
  const m = total % 60;
  return fill(h === 0 ? T.durMin : m === 0 ? T.durH : T.durHm, { h, m });
};
const dur = (m) => formatDuration(F.roundToFive(m));
const num = (n) => n.toLocaleString(LOCALE);
const km = (d) => fill(T.distance, { km: num(Math.round(d)), mi: num(Math.round(d / 1.609344)) });

// ---------- rendering ----------
const result = () => $('result');

function show(...children) {
  const r = result();
  r.replaceChildren(...children);
  r.hidden = false;
}

function routeHeader(plan) {
  const { origin: o, destination: d } = plan;
  return el('div', { class: 'route' },
    el('p', { class: 'route-line' }, `${o.place} (${o.iata}) → ${d.place} (${d.iata})`),
    el('p', { class: 'route-times' },
      fill(T.times, { takeoff: fmtWhen(plan.departure, o.tz), from: o.place, landing: fmtWhen(plan.arrival, d.tz), to: d.place })),
    el('p', { class: 'muted small' }, fill(T.facts, { distance: km(plan.distanceKm), duration: formatDuration(plan.durationMinutes) })));
}

function renderMessage(plan, title, body, extra = null) {
  show(el('div', { class: 'card', id: 'message' }, routeHeader(plan), el('h2', { class: 'msg-title' }, title), el('p', {}, body),
    extra ? el('p', { class: 'pro-note' }, extra, ' ', el('a', { href: T.aboutHref }, T.about)) : null));
}

function bar(segments, duration, { tall, onPick }) {
  const wrap = el('div', { class: `bar ${tall ? 'tall' : 'thin'}` });
  segments.forEach((s, i) => {
    const cls = s.level === null ? 'gap' : `l${s.level}`;
    const width = ((s.end - s.start) / duration) * 100;
    const name = s.level === null ? T.noData : T.levels[s.level];
    // Overlap neighbours by a pixel so no hairline shows between them.
    const w = i < segments.length - 1 ? `calc(${width}% + 1px)` : `${width}%`;
    const seg = el(onPick ? 'button' : 'span', {
      class: `seg ${cls}`, style: `left:${(s.start / duration) * 100}%;width:${w}`,
      title: fill(T.segTitle, { level: name, start: dur(s.start), end: dur(s.end) }),
      'aria-label': fill(T.segTitle, { level: name, start: formatDuration(s.start), end: formatDuration(s.end) }).replace(': ', ', '),
    });
    if (onPick) {
      seg.type = 'button';
      seg.addEventListener('click', () => onPick(s, i));
    }
    wrap.append(seg);
  });
  return wrap;
}

/** The bracket above the bar that marks early-outlook stretches. */
function outlookRow(outlook, duration) {
  const row = el('div', { class: 'outlook-row', 'aria-hidden': 'true' });
  for (const o of outlook) {
    const width = ((o.end - o.start) / duration) * 100;
    row.append(el('span', { class: 'outlook-mark', style: `left:${(o.start / duration) * 100}%;width:${width}%` },
      width >= 22 ? T.earlyOutlook : ''));
  }
  return row;
}

function ticks(duration) {
  const hours = duration / 60;
  const every = hours <= 3 ? 0.5 : hours <= 8 ? 1 : hours <= 16 ? 2 : 3;
  const out = el('div', { class: 'ticks', 'aria-hidden': 'true' });
  for (let h = 0; h <= hours + 1e-9; h += every) {
    const left = ((h * 60) / duration) * 100;
    if (left > 96 && h > 0) break;
    out.append(el('span', { style: `left:${left}%` }, h === 0 ? '0' : fill(T.tick, { h: Number.isInteger(h) ? h : num(Math.round(h * 10) / 10) })));
  }
  return out;
}

function renderForecast(r) {
  const { plan, manifest, samples, summary } = r;
  const duration = plan.durationMinutes;
  const t = manifest.thresholds;
  const could = F.segmentsFromValues(samples.map((s) => s.couldReach), t, duration);
  const outlook = F.outlookStretches(samples, duration);
  const now = Date.now();
  const confidence = F.confidenceOf(plan.departure, now, F.outlookShare(samples));
  const lastValid = manifest.steps[manifest.steps.length - 1].valid;
  const headline = summary.headline;
  const notes = [];

  if (headline !== null && summary.worst === null && summary.noDataShare < 0.5) {
    notes.push(['ok', T.noteOk]);
  }
  if (summary.worst) {
    notes.push(['waves', fill(T.noteWorst, { start: dur(summary.worst.start), duration: dur(summary.worst.end - summary.worst.start), level: T.levelsInline[summary.worst.level] })]);
  }
  if (summary.stronger) {
    notes.push(['up', fill(T.noteStronger, { level: T.levelsInline[summary.stronger.level], start: dur(summary.stronger.start) })]);
  }
  if (summary.stormAt !== null) {
    notes.push(['storm', fill(T.noteStorm, { start: dur(summary.stormAt) })]);
  }
  const polar = samples.filter((s) => s.expected === null && Math.abs(s.lat) > 75.25);
  if (polar.length) {
    notes.push(['gap', polar[0].lat > 0 ? T.notePolarNorth : T.notePolarSouth]);
  } else if (summary.noDataShare > 0.01 && headline !== null) {
    notes.push(['gap', T.noteGap]);
  }
  if (plan.arrival > lastValid + F.MAX_STEP_DISTANCE_MS) {
    notes.push(['gap', fill(T.noteBeyond, { when: fmtWhen(lastValid, plan.destination.tz), place: plan.destination.place })]);
  }

  const shares = summary.shares
    .map((s, i) => [s, i])
    .filter(([s]) => s >= 0.005)
    .map(([s, i]) => fill(T.share, { pct: Math.round(s * 100), level: T.levelsShare[i] }));
  if (summary.noDataShare >= 0.005) shares.push(fill(T.shareNoData, { pct: Math.round(summary.noDataShare * 100) }));

  const detail = el('p', { class: 'seg-detail', id: 'seg-detail' }, T.tapHint);
  const pick = (s) => {
    const name = s.level === null ? T.noData : T.levels[s.level];
    const desc = s.level === null ? T.noDataDescription : T.descriptions[s.level];
    const from = plan.departure + s.start * 60e3;
    const to = plan.departure + s.end * 60e3;
    const range = s.start < 0.5 ? fill(T.segFromTakeoff, { end: dur(s.end) }) : fill(T.segRange, { start: dur(s.start), end: dur(s.end) });
    const reach = could.filter((c) => c.level !== null && c.start < s.end && c.end > s.start)
      .reduce((m, c) => Math.max(m, c.level), -1);
    const isOutlook = outlook.some((o) => o.start < s.end && o.end > s.start);
    detail.replaceChildren(
      el('strong', {}, `${name}. `), fill(T.segDetail, { range, from: fmtClock(from, plan.origin.tz), to: fmtClock(to, plan.origin.tz), place: plan.origin.place, description: desc }),
      s.level !== null && reach > s.level ? fill(T.segCouldReach, { level: T.levelsInline[reach] }) : '',
      isOutlook ? T.segOutlook : '',
    );
  };

  const headColor = headline === null ? 'gap' : `l${headline}`;
  const card = el('div', { class: 'card forecast' },
    el('div', { class: `headline ${headColor}` },
      el('p', { class: 'route-line' }, `${plan.origin.iata} → ${plan.destination.iata} · ${fmtDay(plan.departure, plan.origin.tz)}`),
      el('h2', { id: 'headline' }, headline === null ? T.headlineNoData : T.headlines[headline]),
      shares.length ? el('p', { class: 'shares' }, shares.join(' · ')) : null),
    el('div', { class: 'body' },
      el('ul', { class: 'notes', id: 'notes' }, notes.map(([icon, text]) => el('li', { class: `note-${icon}` }, text))),
      el('h3', {}, T.timelineTitle),
      el('div', { class: 'timeline', role: 'group', 'aria-label': T.timelineLabel },
        el('p', { class: 'bar-label' }, T.expected),
        outlook.length ? outlookRow(outlook, duration) : null,
        bar(summary.expected, duration, { tall: true, onPick: pick }),
        el('p', { class: 'bar-label' }, T.couldReach),
        bar(could, duration, { tall: false }),
        ticks(duration),
        el('div', { class: 'ends' }, el('span', {}, fill(T.takeoffAt, { time: fmtClock(plan.departure, plan.origin.tz) })), el('span', {}, fill(T.landingAt, { time: fmtClock(plan.arrival, plan.destination.tz) })))),
      outlook.length ? el('p', { class: 'outlook-note' }, el('span', { class: 'outlook-key', 'aria-hidden': 'true' }), T.outlookNote) : null,
      detail,
      el('p', { class: 'muted small' }, T.couldReachExplain),
      el('p', { class: `confidence ${confidence}` }, T.confidence[confidence]),
      routeHeader(plan),
      el('p', { class: 'asof muted small', id: 'asof' },
        fill(T.asOf, { run: runLabel(manifest.wafsRun) ?? runLabel(manifest.gfsRun) ?? T.latestRun, published: fmtWhen(manifest.generated), next: fmtClock(manifest.generated + 6 * 3600e3) })),
      now - manifest.generated > STALE_MS ? el('p', { class: 'warn' }, fill(T.stale, { when: fmtWhen(manifest.generated) })) : null,
      manifest.notice ? el('p', { class: 'warn' }, manifest.notice) : null,
      el('p', { class: 'muted small' }, T.notPromise)));
  show(card);
}

// ---------- form ----------
function pad(n) { return String(n).padStart(2, '0'); }

function defaults() {
  const d = new Date(Date.now() + 2 * 3600e3);
  $('date').value = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  $('time').value = `${pad(d.getHours())}:00`;
}

function setError(msg) {
  const e = $('form-error');
  e.textContent = msg ?? '';
  e.hidden = !msg;
}

// push: write the forecast's address; reveal: scroll to the result (a search, or a link that opens a forecast).
async function run(from, to, push = true, reveal = push) {
  const origin = from.value;
  const destination = to.value;
  if (!origin || !destination) return setError(T.errAirports);
  if (origin.iata === destination.iata) return setError(T.errSame);
  const date = /^(\d{4})-(\d{2})-(\d{2})$/.exec($('date').value);
  const time = /^(\d{1,2}):(\d{2})/.exec($('time').value);
  if (!date || !time) return setError(T.errTime);
  setError(null);
  const departure = F.zonedToUtc(origin.tz, +date[1], +date[2], +date[3], +time[1], +time[2]);
  if (push) {
    history.replaceState(null, '', writeLink({
      from: origin.iata, to: destination.iata, date: $('date').value, time: `${pad(+time[1])}:${time[2]}`, flight: flightParam(origin, destination),
    }));
  }
  const btn = $('go');
  btn.disabled = true;
  btn.textContent = T.loading;
  try {
    const r = await compute(origin, destination, departure);
    const kind = r.outcome.kind;
    if (kind === 'past') {
      renderMessage(r.plan, T.pastTitle, T.pastBody);
    } else if (kind === 'needsPro' || kind === 'opensLater') {
      const opens = r.outcome.opensAt;
      renderMessage(r.plan, fill(T.opensTitle, { when: fmtWhen(opens) }), fill(T.opensBody, { when: fmtWhen(opens) }), T.opensPro);
    } else {
      renderForecast(r);
    }
    if (reveal) result().scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch (e) {
    console.error(e);
    show(el('div', { class: 'card note' }, el('h2', { class: 'msg-title' }, T.offlineTitle), el('p', {}, T.offlineBody)));
  } finally {
    btn.disabled = false;
    btn.textContent = T.submit;
  }
}

async function main() {
  defaults();
  const from = combo('from', (a) => { $('time-hint').textContent = fill(T.timeHint, { place: a.place, iata: a.iata }); });
  const to = combo('to');
  airportsReady = loadAirports();
  const flight = flightBox(from, to);
  $('flight').addEventListener('submit', async (e) => {
    e.preventDefault();
    await flight.settled(); // a number typed and left is still being looked up
    run(from, to);
  });
  try {
    await airportsReady;
  } catch (e) {
    setError(T.errAirportList);
    return;
  }
  const link = readLink(location.search);
  from.set(byIata.get(link.from));
  to.set(byIata.get(link.to));
  if (link.date) $('date').value = link.date;
  if (link.time) $('time').value = link.time;
  await flight.restore(link.flight, from.value, to.value);
  // A link to a forecast (one shared from the app, or the page's own address) lands on the forecast, not on the form above it.
  if (from.value && to.value && link.open) run(from, to, false, true);
  getManifest().catch(() => {});
  document.body.dataset.ready = '1';
}

main();
