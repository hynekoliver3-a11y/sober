'use strict';

/* ---------- helpers ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36);
const SEC = 1e3, MIN = 6e4, HOUR = 36e5, DAY = 864e5, WEEK = 7 * DAY;
const nf = (v, d = 0) => Number(v).toLocaleString(undefined, { minimumFractionDigits: d, maximumFractionDigits: d });
const plural = (n, w) => `${nf(n)} ${w}${n === 1 ? '' : 's'}`;

function toLocalInput(ms) {
  const d = new Date(ms);
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}
const fromLocalInput = v => new Date(v).getTime();
const fmtDate = ms => new Date(ms).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
const fmtDateTime = ms => new Date(ms).toLocaleString(undefined, { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });
const fmtWeekday = ms => new Date(ms).toLocaleDateString(undefined, { weekday: 'long' });
const dayKey = ms => { const d = new Date(ms); return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`; };
const startOfDay = ms => { const d = new Date(ms); d.setHours(0, 0, 0, 0); return d.getTime(); };

function addMonths(ms, n) {
  const d = new Date(ms);
  const day = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + n);
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(day, last));
  return d.getTime();
}

// Calendar-accurate difference: years, months, days, h, m, s
function calDiff(a, b) {
  if (b < a) return { y: 0, mo: 0, d: 0, h: 0, m: 0, s: 0 };
  let months = (new Date(b).getFullYear() - new Date(a).getFullYear()) * 12 + (new Date(b).getMonth() - new Date(a).getMonth());
  if (addMonths(a, months) > b) months--;
  if (months < 0) months = 0;
  let rest = b - addMonths(a, months);
  const d = Math.floor(rest / DAY); rest -= d * DAY;
  const h = Math.floor(rest / HOUR); rest -= h * HOUR;
  const m = Math.floor(rest / MIN); rest -= m * MIN;
  const s = Math.floor(rest / SEC);
  return { y: Math.floor(months / 12), mo: months % 12, d, h, m, s };
}

function shortDuration(ms) {
  if (ms < HOUR) return plural(Math.max(0, Math.floor(ms / MIN)), 'minute');
  if (ms < DAY) return plural(Math.floor(ms / HOUR), 'hour');
  const c = calDiff(0, ms);
  const days = Math.floor(ms / DAY);
  if (days < 60) return plural(days, 'day');
  const parts = [];
  if (c.y) parts.push(plural(c.y, 'year'));
  if (c.mo) parts.push(plural(c.mo, 'month'));
  if (c.d && !c.y) parts.push(plural(c.d, 'day'));
  return parts.join(', ') || plural(days, 'day');
}

/* ---------- state ---------- */
const KEY = 'sober.v1';
const COMMON_CURRENCIES = ['USD', 'EUR', 'GBP', 'CZK', 'PLN', 'CHF', 'CAD', 'AUD', 'JPY', 'INR'];
const FALLBACK_CURRENCIES = ['AED', 'ARS', 'AUD', 'BGN', 'BRL', 'CAD', 'CHF', 'CLP', 'CNY', 'COP', 'CZK', 'DKK', 'EGP', 'EUR', 'GBP', 'HKD', 'HUF', 'IDR', 'ILS', 'INR', 'ISK', 'JPY', 'KES', 'KRW', 'MAD', 'MXN', 'MYR', 'NGN', 'NOK', 'NZD', 'PEN', 'PHP', 'PKR', 'PLN', 'RON', 'RSD', 'SAR', 'SEK', 'SGD', 'THB', 'TRY', 'TWD', 'UAH', 'USD', 'VND', 'ZAR'];
// Legacy/fund codes that Intl lists but nobody spends
const SKIP_CURRENCIES = new Set(['ADP', 'AFA', 'ALK', 'AOK', 'AON', 'AOR', 'ARA', 'ARL', 'ARM', 'ARP', 'ATS', 'AZM', 'BAD', 'BAN', 'BEC', 'BEF', 'BEL', 'BGL', 'BGM', 'BGO', 'BOL', 'BOP', 'BOV', 'BRB', 'BRC', 'BRE', 'BRN', 'BRR', 'BRZ', 'BUK', 'BYB', 'BYR', 'CHE', 'CHW', 'CLE', 'CLF', 'CNH', 'CNX', 'COU', 'CSD', 'CSK', 'CUC', 'CYP', 'DDM', 'DEM', 'ECS', 'ECV', 'EEK', 'ESA', 'ESB', 'ESP', 'FIM', 'FRF', 'GEK', 'GHC', 'GNS', 'GQE', 'GRD', 'GWE', 'GWP', 'HRD', 'HRK', 'IEP', 'ILP', 'ILR', 'ISJ', 'ITL', 'KRH', 'KRO', 'LTL', 'LTT', 'LUC', 'LUF', 'LUL', 'LVL', 'LVR', 'MAF', 'MCF', 'MDC', 'MGF', 'MKN', 'MLF', 'MRO', 'MTL', 'MTP', 'MVP', 'MXP', 'MXV', 'MZE', 'MZM', 'NIC', 'NLG', 'PEI', 'PES', 'PLZ', 'PTE', 'RHD', 'ROL', 'RUR', 'SDD', 'SDP', 'SIT', 'SKK', 'SLL', 'SRG', 'STD', 'SUR', 'TJR', 'TMM', 'TPE', 'TRL', 'UAK', 'UGS', 'USN', 'USS', 'UYI', 'UYP', 'UYW', 'VEB', 'VEF', 'VED', 'VNN', 'XAG', 'XAU', 'XBA', 'XBB', 'XBC', 'XBD', 'XDR', 'XEU', 'XFO', 'XFU', 'XPD', 'XPT', 'XRE', 'XSU', 'XTS', 'XUA', 'XXX', 'YDD', 'YUD', 'YUM', 'YUN', 'YUR', 'ZAL', 'ZMK', 'ZRN', 'ZRZ', 'ZWD', 'ZWL', 'ZWR']);
const REGION_CURRENCY = { US: 'USD', GB: 'GBP', CZ: 'CZK', SK: 'EUR', DE: 'EUR', AT: 'EUR', FR: 'EUR', ES: 'EUR', IT: 'EUR', NL: 'EUR', BE: 'EUR', IE: 'EUR', PT: 'EUR', FI: 'EUR', GR: 'EUR', PL: 'PLN', HU: 'HUF', CH: 'CHF', SE: 'SEK', NO: 'NOK', DK: 'DKK', CA: 'CAD', AU: 'AUD', NZ: 'NZD', JP: 'JPY', IN: 'INR', BR: 'BRL', MX: 'MXN', ZA: 'ZAR', RO: 'RON', UA: 'UAH', TR: 'TRY', IL: 'ILS', SG: 'SGD', HK: 'HKD', KR: 'KRW', CN: 'CNY', AE: 'AED', PH: 'PHP' };

function currencyName(code) {
  try { return new Intl.DisplayNames([navigator.language || 'en'], { type: 'currency' }).of(code); } catch (e) { return code; }
}
function allCurrencies() {
  let list = FALLBACK_CURRENCIES;
  try { if (Intl.supportedValuesOf) list = Intl.supportedValuesOf('currency').filter(c => !SKIP_CURRENCIES.has(c)); } catch (e) { /* keep fallback */ }
  return list.map(c => [c, currencyName(c)]).sort((a, b) => a[1].localeCompare(b[1]));
}
function guessCurrency() {
  for (const l of navigator.languages || [navigator.language || '']) {
    const region = (l.split('-')[1] || '').toUpperCase();
    if (REGION_CURRENCY[region]) return REGION_CURRENCY[region];
  }
  return 'USD';
}
function currencyOptions(selected) {
  const opt = ([c, n]) => `<option value="${c}" ${c === selected ? 'selected' : ''}>${esc(n)} (${c})</option>`;
  const all = allCurrencies();
  if (!all.some(([c]) => c === selected)) all.push([selected, currencyName(selected)]);
  return `<optgroup label="Common">${COMMON_CURRENCIES.map(c => opt([c, currencyName(c)])).join('')}</optgroup>
    <optgroup label="All currencies">${all.map(opt).join('')}</optgroup>`;
}
const PRESETS = ['Alcohol', 'Smoking', 'Vaping', 'Cannabis', 'Gambling', 'Porn', 'Sugar', 'Caffeine', 'Social media', 'Other'];
const TRIGGERS = ['Stress', 'Boredom', 'Loneliness', 'Anxiety', 'Anger', 'Sadness', 'Tired', 'Social', 'Celebration', 'Habit / time of day', 'Saw it / smelled it', 'Pain', 'Other'];

const MILESTONES = [
  { label: '24 hours', ms: DAY }, { label: '2 days', ms: 2 * DAY }, { label: '3 days', ms: 3 * DAY },
  { label: '5 days', ms: 5 * DAY }, { label: '1 week', ms: WEEK }, { label: '10 days', ms: 10 * DAY },
  { label: '2 weeks', ms: 2 * WEEK }, { label: '3 weeks', ms: 3 * WEEK }, { label: '1 month', mo: 1 },
  { label: '45 days', ms: 45 * DAY }, { label: '2 months', mo: 2 }, { label: '3 months', mo: 3 },
  { label: '100 days', ms: 100 * DAY }, { label: '4 months', mo: 4 }, { label: '5 months', mo: 5 },
  { label: '6 months', mo: 6 }, { label: '200 days', ms: 200 * DAY }, { label: '9 months', mo: 9 },
  { label: '1 year', mo: 12 }, { label: '500 days', ms: 500 * DAY }, { label: '18 months', mo: 18 },
  { label: '2 years', mo: 24 }, { label: '1,000 days', ms: 1000 * DAY }, { label: '3 years', mo: 36 },
  { label: '4 years', mo: 48 }, { label: '5 years', mo: 60 }, { label: '2,000 days', ms: 2000 * DAY },
  { label: '7 years', mo: 84 }, { label: '10 years', mo: 120 }, { label: '15 years', mo: 180 },
  { label: '20 years', mo: 240 }, { label: '25 years', mo: 300 }
];
const milestoneAt = (start, m) => m.mo ? addMonths(start, m.mo) : start + m.ms;

function blank() {
  return { version: 1, activeId: null, currency: guessCurrency(), trackers: [], customQuotes: [] };
}
function migrate(s) {
  s.customQuotes ||= [];
  s.currency ||= 'USD';
  s.trackers.forEach(t => {
    t.relapses ||= []; t.urges ||= []; t.reasons ||= []; t.goals ||= [];
    t.note ??= ''; t.originStart ??= t.start; t.seenMilestone ??= -1;
    t.costPerDay = +t.costPerDay || 0; t.hoursPerDay = +t.hoursPerDay || 0;
  });
  return s;
}
function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s && Array.isArray(s.trackers)) return migrate(s);
  } catch (e) { /* fall through */ }
  return blank();
}
let S = load();
function save() { localStorage.setItem(KEY, JSON.stringify(S)); }
const T = () => S.trackers.find(t => t.id === S.activeId) || S.trackers[0];

// dec omitted = the currency's own minor units (2 for EUR, 0 for JPY, 3 for KWD)
function money(v, dec) {
  const o = { style: 'currency', currency: S.currency };
  if (dec != null) { o.minimumFractionDigits = dec; o.maximumFractionDigits = dec; }
  try { return new Intl.NumberFormat(undefined, o).format(v); } catch (e) { return `${nf(v, dec ?? 2)} ${S.currency}`; }
}

/* ---------- derived stats ---------- */
function stats(t, now = Date.now()) {
  const ms = Math.max(0, now - t.start);
  const pastStreaks = t.relapses.map(r => r.streakMs);
  const longest = Math.max(ms, ...pastStreaks, 0);
  const allTime = ms + pastStreaks.reduce((a, b) => a + b, 0);
  const saved = (ms / DAY) * t.costPerDay;
  const savedAll = (allTime / DAY) * t.costPerDay;
  const hoursBack = (ms / DAY) * t.hoursPerDay;
  let nextIdx = MILESTONES.findIndex(m => milestoneAt(t.start, m) > now);
  if (nextIdx < 0) nextIdx = MILESTONES.length;
  const prevAt = nextIdx > 0 ? milestoneAt(t.start, MILESTONES[nextIdx - 1]) : t.start;
  const nextAt = nextIdx < MILESTONES.length ? milestoneAt(t.start, MILESTONES[nextIdx]) : null;
  const pct = nextAt ? Math.min(1, (now - prevAt) / (nextAt - prevAt)) : 1;
  return { ms, longest, allTime, saved, savedAll, hoursBack, nextIdx, nextAt, pct, diff: calDiff(t.start, now), achieved: nextIdx };
}

function quoteOfDay() {
  const pool = [...window.QUOTES, ...S.customQuotes];
  const n = Math.floor(startOfDay(Date.now()) / DAY);
  return pool[((n % pool.length) + pool.length) % pool.length];
}
function randomQuote(except) {
  const pool = [...window.QUOTES, ...S.customQuotes].filter(q => q !== except);
  return pool[Math.floor(Math.random() * pool.length)] || except;
}

/* ---------- UI plumbing ---------- */
let tab = 'home';
let logSeg = 'urges';
let currentQuote = null;

function toast(msg) {
  const el = $('#toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => el.classList.remove('show'), 3200);
}

const modal = $('#modal');
function openModal(html, onMount) {
  $('#modalBody').innerHTML = html;
  if (!modal.open) modal.showModal();
  onMount && onMount($('#modalBody'));
}
function closeModal() { if (modal.open) modal.close(); clearInterval(breathTimer); }
modal.addEventListener('click', e => { if (e.target === modal) closeModal(); });
modal.addEventListener('close', () => clearInterval(breathTimer));

function chips(list, selected = [], name = 'trig') {
  return `<div class="chips">${list.map(x => `<label class="chip"><input type="checkbox" name="${name}" value="${esc(x)}" ${selected.includes(x) ? 'checked' : ''}><span>${esc(x)}</span></label>`).join('')}</div>`;
}
const picked = (root, name = 'trig') => $$(`input[name="${name}"]:checked`, root).map(i => i.value);

function ring(pct, size = 220, stroke = 12) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r;
  return `<svg class="ring" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}">
    <circle cx="${size / 2}" cy="${size / 2}" r="${r}" class="ring-bg" stroke-width="${stroke}"/>
    <circle cx="${size / 2}" cy="${size / 2}" r="${r}" class="ring-fg" id="ringFg" stroke-width="${stroke}"
      stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - pct)}" data-c="${c}" transform="rotate(-90 ${size / 2} ${size / 2})"/>
  </svg>`;
}

/* ---------- render ---------- */
function render() {
  const t = T();
  if (!t) { $('#tabbar').hidden = true; $('.topbar').hidden = true; renderOnboarding(); return; }
  $('#tabbar').hidden = false; $('.topbar').hidden = false;
  S.activeId = t.id;
  $('#trackerSwitch').innerHTML = `<span class="dot"></span>${esc(t.name)}${S.trackers.length > 1 ? ' <svg class="caret" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="m6 9 6 6 6-6"/></svg>' : ''}`;
  $$('#tabbar button').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
  const v = $('#view');
  v.innerHTML = { home: viewHome, progress: viewProgress, money: viewMoney, log: viewLog, why: viewWhy }[tab](t);
  tick();
  checkMilestone(t);
}

/* Home */
function viewHome(t) {
  const st = stats(t);
  const next = st.nextAt ? MILESTONES[st.nextIdx].label : null;
  const reason = t.reasons.length ? t.reasons[Math.floor(Date.now() / DAY) % t.reasons.length].text : null;
  return `
  <section class="hero">
    <div class="ring-wrap">
      ${ring(st.pct, 232, 8)}
      <div class="ring-center">
        <div class="big" data-live="bigNum"></div>
        <div class="big-label" data-live="bigUnit"></div>
      </div>
    </div>
    <div class="clock" aria-label="Time since quit">
      <div><b data-live="y"></b><span>Years</span></div>
      <div><b data-live="mo"></b><span>Months</span></div>
      <div><b data-live="d"></b><span>Days</span></div>
      <div><b data-live="h"></b><span>Hours</span></div>
      <div><b data-live="m"></b><span>Min</span></div>
      <div><b data-live="s"></b><span>Sec</span></div>
    </div>
    <p class="next">${next ? `Next milestone: <b>${esc(next)}</b> <span class="muted" data-live="nextIn"></span>` : 'Every milestone reached'}</p>
  </section>

  <div class="actions">
    <button class="btn" data-act="sos">I'm having an urge</button>
    <button class="btn btn-ghost" data-act="relapse">Log a slip</button>
  </div>

  <div class="grid2">
    <div class="card stat">
      <div class="stat-label">Money saved</div>
      <div class="stat-val" data-live="saved"></div>
      <div class="stat-sub">${t.costPerDay ? money(t.costPerDay) + ' per day' : '<a href="#" data-act="editTracker">Set daily cost</a>'}</div>
    </div>
    <div class="card stat">
      <div class="stat-label">${t.hoursPerDay ? 'Time reclaimed' : 'Longest streak'}</div>
      <div class="stat-val" data-live="${t.hoursPerDay ? 'hoursBack' : 'longest'}"></div>
      <div class="stat-sub">${t.hoursPerDay ? nf(t.hoursPerDay, 1) + ' h per day' : esc(t.relapses.length ? plural(t.relapses.length, 'reset') : 'No resets')}</div>
    </div>
  </div>

  <section class="card">
    <div class="card-head"><span class="kicker">Why I'm doing this</span><button class="link" data-act="goWhy">${reason ? 'View all' : 'Add'}</button></div>
    ${reason ? `<p class="reason-big">${esc(reason)}</p>` : `<p class="muted">Write down why you quit. It shows here every day and when an urge hits.</p>`}
  </section>

  <section class="card quote">
    <div class="card-head"><span class="kicker">Daily thought</span><button class="link" data-act="newQuote">Next</button></div>
    <blockquote id="homeQuote">${esc(currentQuote || quoteOfDay())}</blockquote>
  </section>

  <p class="muted center small">Started ${fmtWeekday(t.start)}, ${fmtDateTime(t.start)}</p>`;
}

/* Progress: time views, streaks, calendar, milestones */
function viewProgress(t) {
  const st = stats(t);
  const now = Date.now();
  const nights = Math.max(0, Math.round((startOfDay(now) - startOfDay(t.start)) / DAY));
  let weekends = 0;
  for (let d = startOfDay(t.start) + DAY; d <= now && weekends < 5000; d += DAY) if (new Date(d).getDay() === 6 && d + DAY <= now + DAY) weekends++;
  const avg = t.relapses.length ? st.allTime / (t.relapses.length + 1) : st.ms;

  const ms = MILESTONES.map((m, i) => {
    const at = milestoneAt(t.start, m);
    const done = at <= now;
    const isNext = i === st.nextIdx;
    return `<li class="ms ${done ? 'done' : ''} ${isNext ? 'next' : ''}">
      <span class="ms-dot">${done ? '✓' : ''}</span>
      <span class="ms-label">${esc(m.label)}</span>
      <span class="ms-date">${done ? fmtDate(at) : isNext ? `<span data-live="nextIn"></span>` : fmtDate(at)}</span>
      ${isNext ? `<span class="ms-bar"><i style="width:${(st.pct * 100).toFixed(1)}%" data-live-bar></i></span>` : ''}
    </li>`;
  }).join('');

  return `
  <h2>Ways to see it</h2>
  <div class="units">
    ${unit('years', 'yearsDec')}${unit('months', 'monthsDec')}${unit('weeks', 'weeksDec')}
    ${unit('days', 'daysTot')}${unit('hours', 'hoursTot')}${unit('minutes', 'minsTot')}
    ${unit('seconds', 'secsTot')}${unit('nights slept', null, nf(nights))}${unit('weekends', null, nf(weekends))}
    ${unit('of a year', 'yearPct')}${unit('heartbeats*', 'beats')}${unit('breaths*', 'breaths')}
  </div>
  <p class="muted small">*Estimated at 70 beats and 15 breaths per minute.</p>

  <h2>Streaks</h2>
  <div class="grid2">
    <div class="card stat"><div class="stat-label">Current</div><div class="stat-val">${shortDuration(st.ms)}</div></div>
    <div class="card stat"><div class="stat-label">Longest</div><div class="stat-val">${shortDuration(st.longest)}</div>${st.longest === st.ms && t.relapses.length ? '<div class="stat-sub accent">You\'re on your best run</div>' : ''}</div>
    <div class="card stat"><div class="stat-label">Total sober time</div><div class="stat-val">${shortDuration(st.allTime)}</div><div class="stat-sub">since ${fmtDate(t.originStart)}</div></div>
    <div class="card stat"><div class="stat-label">Average streak</div><div class="stat-val">${shortDuration(avg)}</div><div class="stat-sub">${plural(t.relapses.length + 1, 'streak')}</div></div>
  </div>

  <h2>Calendar</h2>
  ${calendar(t)}

  <h2>Milestones <span class="muted small">${st.achieved}/${MILESTONES.length}</span></h2>
  <ul class="milestones">${ms}</ul>`;
}
const unit = (label, live, val = '') => `<div class="unit"><b ${live ? `data-live="${live}"` : ''}>${val}</b><span>${esc(label)}</span></div>`;

function calendar(t) {
  const weeks = 17;
  const now = Date.now();
  const today = startOfDay(now);
  const dow = (new Date(today).getDay() + 6) % 7; // Monday = 0
  const first = today - (dow + (weeks - 1) * 7) * DAY;
  const relapseDays = new Set(t.relapses.map(r => dayKey(r.at)));
  const urgeDays = new Set(t.urges.map(u => dayKey(u.at)));
  const origin = startOfDay(t.originStart);
  let cells = '';
  for (let w = 0; w < weeks; w++) {
    for (let d = 0; d < 7; d++) {
      // build via calendar date to stay correct across DST
      const dt = new Date(first); dt.setDate(dt.getDate() + w * 7 + d);
      const ms = dt.getTime(); const k = dayKey(ms);
      let cls = 'c-none';
      if (ms > today) cls = 'c-future';
      else if (relapseDays.has(k)) cls = 'c-bad';
      else if (ms >= origin) cls = urgeDays.has(k) ? 'c-urge' : 'c-good';
      if (ms === today) cls += ' c-today';
      cells += `<i class="${cls}" title="${fmtDate(ms)}"></i>`;
    }
  }
  return `<div class="card"><div class="cal" style="grid-template-rows:repeat(7,1fr);grid-auto-columns:1fr">${cells}</div>
    <div class="legend"><span><i class="c-good"></i>Sober</span><span><i class="c-urge"></i>Urge resisted</span><span><i class="c-bad"></i>Slip</span></div></div>`;
}

/* Money */
function viewMoney(t) {
  const st = stats(t);
  const c = t.costPerDay;
  if (!c) {
    return `<div class="card empty"><h2>How much did it cost you?</h2>
      <p class="muted">Enter what you used to spend and this tab shows how much you're keeping, projections, and progress toward things you're saving for.</p>
      <button class="btn" data-act="editTracker">Set cost</button></div>`;
  }
  const goals = t.goals.map(g => {
    const p = Math.min(1, st.saved / g.amount);
    const eta = p >= 1 ? 'Reached' : 'By ' + fmtDate(t.start + (g.amount / c) * DAY);
    return `<li class="goal ${p >= 1 ? 'done' : ''}">
      <div class="goal-top"><b>${esc(g.name)}</b><span>${money(g.amount, 0)}</span></div>
      <div class="bar"><i style="width:${(p * 100).toFixed(1)}%"></i></div>
      <div class="goal-bottom"><span>${nf(p * 100, 0)}%</span><span>${eta}</span><button class="link danger" data-act="delGoal" data-id="${g.id}">Remove</button></div>
    </li>`;
  }).join('');
  const proj = [['1 month', 30.44], ['3 months', 91.31], ['6 months', 182.62], ['1 year', 365.25], ['5 years', 1826.25], ['10 years', 3652.5]];
  return `
  <section class="card hero-money">
    <div class="kicker">Saved this streak</div>
    <div class="money-big" data-live="savedLive"></div>
    ${t.relapses.length ? `<div class="muted">All-time: <b data-live="savedAll"></b></div>` : ''}
  </section>

  <div class="grid2 four">
    <div class="card stat"><div class="stat-label">Per day</div><div class="stat-val">${money(c)}</div></div>
    <div class="card stat"><div class="stat-label">Per week</div><div class="stat-val">${money(c * 7)}</div></div>
    <div class="card stat"><div class="stat-label">Per month</div><div class="stat-val">${money(c * 30.44, 0)}</div></div>
    <div class="card stat"><div class="stat-label">Per year</div><div class="stat-val">${money(c * 365.25, 0)}</div></div>
  </div>

  <h2>Saving for</h2>
  ${goals ? `<ul class="goals">${goals}</ul>` : '<p class="muted">Pick something you want and watch your sobriety pay for it.</p>'}
  <form class="inline-form" id="goalForm">
    <input name="name" placeholder="e.g. New bike" required maxlength="60">
    <input name="amount" type="number" inputmode="decimal" min="1" step="any" placeholder="Price" required>
    <button class="btn small">Add</button>
  </form>

  <h2>If you keep going</h2>
  <div class="card"><table class="proj">${proj.map(([l, d]) => `<tr><td>In ${l}</td><td>${money(st.saved + c * d, 0)}</td></tr>`).join('')}</table>
  <p class="muted small">Total saved by then, counting what you have now.</p></div>

  ${t.hoursPerDay ? `<h2>Time reclaimed</h2>
  <div class="grid2"><div class="card stat"><div class="stat-label">Hours</div><div class="stat-val" data-live="hoursBack"></div></div>
  <div class="card stat"><div class="stat-label">Per year</div><div class="stat-val">${nf(t.hoursPerDay * 365.25)} h</div><div class="stat-sub">≈ ${nf(t.hoursPerDay * 365.25 / 24, 1)} full days</div></div></div>` : ''}
  <p class="center"><button class="link" data-act="editTracker">Change cost (${money(c)} / day)</button></p>`;
}

/* Log: urges + relapses */
function viewLog(t) {
  const seg = `<div class="seg">
    <button class="${logSeg === 'urges' ? 'on' : ''}" data-seg="urges">Urges (${t.urges.length})</button>
    <button class="${logSeg === 'relapses' ? 'on' : ''}" data-seg="relapses">Slips (${t.relapses.length})</button>
  </div>`;
  return seg + (logSeg === 'urges' ? urgesView(t) : relapsesView(t));
}

function topCounts(arr, n = 4) {
  const m = {};
  arr.forEach(x => (x || []).forEach(k => { m[k] = (m[k] || 0) + 1; }));
  return Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, n);
}

function urgesView(t) {
  const u = [...t.urges].sort((a, b) => b.at - a.at);
  const btn = `<button class="btn btn-block" data-act="logUrge">+ Log an urge</button>`;
  if (!u.length) return btn + `<p class="muted center pad">No urges logged yet. Logging them shows you your triggers and how often you win.</p>`;
  const resisted = u.filter(x => x.resisted).length;
  const avg = u.reduce((a, b) => a + b.intensity, 0) / u.length;
  const week = u.filter(x => x.at > Date.now() - WEEK).length;
  const buckets = [['Night', 0, 6], ['Morning', 6, 12], ['Afternoon', 12, 18], ['Evening', 18, 24]].map(([l, a, b]) => [l, u.filter(x => { const h = new Date(x.at).getHours(); return h >= a && h < b; }).length]);
  const maxB = Math.max(...buckets.map(b => b[1]), 1);
  const top = topCounts(u.map(x => x.triggers));
  return btn + `
  <div class="grid2 four">
    <div class="card stat"><div class="stat-label">Logged</div><div class="stat-val">${u.length}</div></div>
    <div class="card stat"><div class="stat-label">Resisted</div><div class="stat-val accent">${nf(resisted / u.length * 100)}%</div></div>
    <div class="card stat"><div class="stat-label">Avg intensity</div><div class="stat-val">${nf(avg, 1)}/10</div></div>
    <div class="card stat"><div class="stat-label">Last 7 days</div><div class="stat-val">${week}</div></div>
  </div>
  <div class="card"><div class="kicker">When urges hit</div>
    <div class="bars">${buckets.map(([l, n]) => `<div class="bar-row"><span>${l}</span><div class="bar"><i style="width:${n / maxB * 100}%"></i></div><b>${n}</b></div>`).join('')}</div>
  </div>
  ${top.length ? `<div class="card"><div class="kicker">Top triggers</div><div class="tags">${top.map(([k, n]) => `<span class="tag">${esc(k)} <b>${n}</b></span>`).join('')}</div></div>` : ''}
  <h2>History</h2>
  <ul class="entries">${u.map(x => `<li class="entry">
    <div class="entry-top"><span class="pill ${x.resisted ? 'ok' : 'bad'}">${x.resisted ? 'Resisted' : 'Gave in'}</span><span class="intensity" title="Intensity">${'●'.repeat(Math.ceil(x.intensity / 2))}${'○'.repeat(5 - Math.ceil(x.intensity / 2))} ${x.intensity}</span></div>
    <div class="muted small">${fmtDateTime(x.at)}</div>
    ${x.triggers?.length ? `<div class="tags">${x.triggers.map(k => `<span class="tag">${esc(k)}</span>`).join('')}</div>` : ''}
    ${x.note ? `<p>${esc(x.note)}</p>` : ''}
    <button class="link danger small" data-act="delUrge" data-id="${x.id}">Delete</button>
  </li>`).join('')}</ul>`;
}

function relapsesView(t) {
  const r = [...t.relapses].sort((a, b) => b.at - a.at);
  const btn = `<button class="btn btn-block btn-ghost" data-act="relapse">Log a slip</button>`;
  if (!r.length) return btn + `<p class="muted center pad">No slips logged. If one happens, log it honestly: your history and total sober time are kept.</p>`;
  const top = topCounts(r.map(x => x.triggers));
  const gaps = r.map(x => x.streakMs);
  return btn + `
  <div class="grid2">
    <div class="card stat"><div class="stat-label">Slips</div><div class="stat-val">${r.length}</div></div>
    <div class="card stat"><div class="stat-label">Avg time between</div><div class="stat-val">${shortDuration(gaps.reduce((a, b) => a + b, 0) / gaps.length)}</div></div>
  </div>
  ${top.length ? `<div class="card"><div class="kicker">What led to slips</div><div class="tags">${top.map(([k, n]) => `<span class="tag">${esc(k)} <b>${n}</b></span>`).join('')}</div></div>` : ''}
  <h2>History</h2>
  <ul class="entries">${r.map(x => `<li class="entry">
    <div class="entry-top"><b>${fmtDateTime(x.at)}</b><span class="muted small">after ${shortDuration(x.streakMs)}</span></div>
    ${x.triggers?.length ? `<div class="tags">${x.triggers.map(k => `<span class="tag">${esc(k)}</span>`).join('')}</div>` : ''}
    ${x.note ? `<p>${esc(x.note)}</p>` : ''}
    <button class="link danger small" data-act="delRelapse" data-id="${x.id}">Delete${x.at === t.start ? ' &amp; restore streak' : ''}</button>
  </li>`).join('')}</ul>`;
}

/* Why: reasons, note to self, quotes */
function viewWhy(t) {
  return `
  <h2>Why I'm doing this</h2>
  <ul class="reasons">${t.reasons.map((r, i) => `<li><span class="num">${i + 1}</span><span class="rtext">${esc(r.text)}</span><button class="icon-x" data-act="delReason" data-id="${r.id}" aria-label="Remove">×</button></li>`).join('') || '<li class="muted">No reasons yet. Start with the biggest one.</li>'}</ul>
  <form class="inline-form" id="reasonForm">
    <input name="text" placeholder="I want to…" required maxlength="200">
    <button class="btn small">Add</button>
  </form>

  <h2>Note to self for hard moments</h2>
  <p class="muted small">Shown when you tap “I'm having an urge”. Write it while you feel strong.</p>
  <textarea id="noteToSelf" rows="4" maxlength="2000" placeholder="Hey. I know you want it right now. Remember how…">${esc(t.note)}</textarea>

  <h2>Quotes</h2>
  <section class="card quote">
    <blockquote id="whyQuote">${esc(currentQuote || quoteOfDay())}</blockquote>
    <button class="link" data-act="newQuote">Show another</button>
  </section>
  ${S.customQuotes.length ? `<ul class="reasons">${S.customQuotes.map((q, i) => `<li><span class="num">“</span><span class="rtext">${esc(q)}</span><button class="icon-x" data-act="delQuote" data-i="${i}" aria-label="Remove">×</button></li>`).join('')}</ul>` : ''}
  <form class="inline-form" id="quoteForm">
    <input name="text" placeholder="Add a quote that works for you" required maxlength="280">
    <button class="btn small">Add</button>
  </form>`;
}

/* Onboarding / tracker form */
function trackerForm(t, isNew) {
  const cost = t?.costPerDay ?? '';
  return `
  <form id="trackerForm" class="form">
    <label>What are you quitting?</label>
    <div class="presets">${PRESETS.map(n => `<button type="button" class="preset ${t?.name === n ? 'on' : ''}" data-name="${n}">${n}</button>`).join('')}</div>
    <input name="name" value="${esc(t?.name || '')}" placeholder="Name" required maxlength="40">
    <label>When did you quit?</label>
    <input name="start" type="datetime-local" value="${toLocalInput(t?.start ?? Date.now())}" max="${toLocalInput(Date.now())}" required>
    ${!S.trackers.length ? `<label>Currency</label><select name="currency">${currencyOptions(S.currency)}</select>` : ''}
    <label>How much did you spend on it? <span class="muted" id="curLbl">(${esc(S.currency)})</span></label>
    <div class="row">
      <input name="cost" type="number" inputmode="decimal" min="0" step="any" value="${cost === 0 ? '' : cost}" placeholder="0">
      <select name="period"><option value="1">per day</option><option value="7">per week</option><option value="30.44">per month</option></select>
    </div>
    <label>Hours per day it took up <span class="muted">(optional)</span></label>
    <input name="hours" type="number" inputmode="decimal" min="0" max="24" step="any" value="${t?.hoursPerDay || ''}" placeholder="0">
    ${isNew ? `<label>Your #1 reason for quitting</label><input name="reason" maxlength="200" placeholder="I want to be present for my family">` : ''}
    <button class="btn btn-block">${isNew ? 'Start tracking' : 'Save'}</button>
  </form>`;
}

function bindTrackerForm(root, t, isNew, after) {
  const f = $('#trackerForm', root);
  $$('.preset', f).forEach(b => b.onclick = () => {
    $$('.preset', f).forEach(x => x.classList.remove('on')); b.classList.add('on');
    f.name.value = b.dataset.name === 'Other' ? '' : b.dataset.name;
    if (b.dataset.name === 'Other') f.name.focus();
  });
  if (f.currency) f.currency.onchange = () => { $('#curLbl').textContent = `(${f.currency.value})`; };
  f.onsubmit = e => {
    e.preventDefault();
    const start = fromLocalInput(f.start.value);
    if (!start || start > Date.now() + MIN) { toast('Quit date can\'t be in the future.'); return; }
    const costPerDay = (+f.cost.value || 0) / +f.period.value;
    if (f.currency) S.currency = f.currency.value;
    const data = { name: f.name.value.trim(), start, costPerDay, hoursPerDay: Math.min(24, +f.hours.value || 0) };
    if (isNew) {
      const nt = migrate({ trackers: [{ id: uid(), createdAt: Date.now(), ...data, originStart: start }] }).trackers[0];
      if (f.reason.value.trim()) nt.reasons.push({ id: uid(), text: f.reason.value.trim() });
      S.trackers.push(nt); S.activeId = nt.id;
      // don't celebrate milestones already passed when back-dating
      nt.seenMilestone = stats(nt).achieved - 1;
    } else {
      const startChanged = data.start !== t.start;
      Object.assign(t, data);
      if (start < t.originStart || !t.relapses.length) t.originStart = start;
      if (startChanged) t.seenMilestone = stats(t).achieved - 1;
    }
    save(); after && after(); render();
  };
}

function renderOnboarding() {
  $('#view').innerHTML = `<section class="onboard">
    <div class="logo">${logoSvg(64)}</div>
    <h1>Start your clean count</h1>
    <p class="muted">Everything stays on this device. No account, no tracking.</p>
    ${trackerForm(null, true)}
    <p class="center small"><button class="link" id="importOnboard">Restore from backup</button></p>
  </section>`;
  bindTrackerForm($('#view'), null, true);
  $('#importOnboard').onclick = importData;
}
const logoSvg = s => `<svg width="${s}" height="${s}" viewBox="0 0 64 64"><circle cx="32" cy="32" r="28" fill="none" stroke="currentColor" stroke-width="5" stroke-dasharray="150 40" stroke-linecap="round" transform="rotate(-100 32 32)"/><circle cx="32" cy="32" r="6" fill="currentColor"/></svg>`;

/* ---------- live ticking ---------- */
const LIVE = {
  bigNum: (st) => { const d = Math.floor(st.ms / DAY); return d >= 1 ? nf(d) : nf(Math.floor(st.ms / HOUR)); },
  bigUnit: (st) => { const d = Math.floor(st.ms / DAY); return d >= 1 ? (d === 1 ? 'day' : 'days') : (Math.floor(st.ms / HOUR) === 1 ? 'hour' : 'hours'); },
  y: st => st.diff.y, mo: st => st.diff.mo, d: st => st.diff.d,
  h: st => String(st.diff.h).padStart(2, '0'), m: st => String(st.diff.m).padStart(2, '0'), s: st => String(st.diff.s).padStart(2, '0'),
  saved: st => money(st.saved), savedLive: st => money(st.saved), savedAll: st => money(st.savedAll),
  hoursBack: st => nf(st.hoursBack, 1) + ' h',
  longest: st => shortDuration(st.longest),
  nextIn: st => st.nextAt ? 'in ' + countdown(st.nextAt - Date.now()) : '',
  yearsDec: st => nf(st.ms / (365.25 * DAY), 4), monthsDec: st => nf(st.ms / (30.4375 * DAY), 3),
  weeksDec: st => nf(st.ms / WEEK, 2), daysTot: st => nf(st.ms / DAY, 2), hoursTot: st => nf(Math.floor(st.ms / HOUR)),
  minsTot: st => nf(Math.floor(st.ms / MIN)), secsTot: st => nf(Math.floor(st.ms / SEC)),
  yearPct: st => nf(st.ms / (365.25 * DAY) * 100, 2) + '%',
  beats: st => nf(Math.floor(st.ms / MIN * 70)), breaths: st => nf(Math.floor(st.ms / MIN * 15))
};
function countdown(ms) {
  if (ms <= 0) return 'now';
  const d = Math.floor(ms / DAY), h = Math.floor(ms % DAY / HOUR), m = Math.floor(ms % HOUR / MIN), s = Math.floor(ms % MIN / SEC);
  if (d) return `${d}d ${h}h`;
  if (h) return `${h}h ${m}m`;
  return `${m}m ${s}s`;
}
function tick() {
  const t = T(); if (!t) return;
  const st = stats(t);
  $$('[data-live]').forEach(el => { const f = LIVE[el.dataset.live]; if (f) { const v = String(f(st)); if (el.textContent !== v) el.textContent = v; } });
  const fg = $('#ringFg'); if (fg) fg.style.strokeDashoffset = fg.dataset.c * (1 - st.pct);
  $$('[data-live-bar]').forEach(el => el.style.width = (st.pct * 100).toFixed(1) + '%');
  if (st.achieved - 1 > t.seenMilestone && !modal.open) checkMilestone(t);
}
setInterval(tick, 1000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) render(); });

function checkMilestone(t) {
  const st = stats(t);
  const idx = st.achieved - 1;
  if (idx > t.seenMilestone && idx >= 0) {
    t.seenMilestone = idx; save();
    const m = MILESTONES[idx];
    openModal(`<div class="celebrate">
      <div class="burst"><svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg></div><div class="kicker">Milestone reached</div>
      <h2>${esc(m.label)} without ${esc(t.name.toLowerCase())}</h2>
      <p>${esc(randomQuote())}</p>
      ${t.costPerDay ? `<p class="muted">You've kept <b>${money(st.saved)}</b> so far.</p>` : ''}
      <button class="btn btn-block" data-close>Continue</button></div>`);
  }
}

/* ---------- modals: SOS, urge, relapse ---------- */
let breathTimer = null;
function openSOS() {
  const t = T();
  openModal(`<div class="sos">
    <h2>Ride it out</h2>
    <p class="muted">Urges rise, peak and fade, usually within 15–30 minutes. Breathe with the circle.</p>
    <div class="breath"><div class="breath-circle" id="breathCircle"></div><div class="breath-label" id="breathLabel">Breathe in</div></div>
    ${t.reasons.length ? `<div class="kicker">Remember why</div><ul class="sos-reasons">${t.reasons.map(r => `<li>${esc(r.text)}</li>`).join('')}</ul>` : ''}
    ${t.note ? `<div class="kicker">From you, earlier</div><p class="note-self">${esc(t.note)}</p>` : ''}
    <p class="sos-stat">You've made it <b>${shortDuration(stats(t).ms)}</b>${t.costPerDay ? ` and kept <b>${money(stats(t).saved)}</b>` : ''}. Don't trade that for ten minutes.</p>
    <blockquote>${esc(randomQuote())}</blockquote>
    <button class="btn btn-block" data-act="urgePassed">It passed — log it</button>
    <button class="btn btn-block btn-ghost" data-close>Close</button>
  </div>`, () => {
    const steps = [['Breathe in', 'grow'], ['Hold', 'hold'], ['Breathe out', 'shrink'], ['Hold', 'rest']];
    let i = 0;
    const step = () => {
      const c = $('#breathCircle'), l = $('#breathLabel'); if (!c) return clearInterval(breathTimer);
      c.className = 'breath-circle ' + steps[i][1]; l.textContent = steps[i][0]; i = (i + 1) % 4;
    };
    clearInterval(breathTimer); step(); breathTimer = setInterval(step, 4000);
  });
}

function openUrgeForm(prefillResisted = true) {
  openModal(`<form class="form" id="urgeForm">
    <h2>Log an urge</h2>
    <label>Intensity: <b id="intVal">5</b>/10</label>
    <input type="range" name="intensity" min="1" max="10" value="5">
    <label>What triggered it?</label>
    ${chips(TRIGGERS)}
    <label>When</label>
    <input type="datetime-local" name="at" value="${toLocalInput(Date.now())}" max="${toLocalInput(Date.now())}">
    <label>Notes</label>
    <textarea name="note" rows="3" maxlength="1000" placeholder="Where were you, what were you feeling, what helped?"></textarea>
    <div class="seg">
      <label><input type="radio" name="outcome" value="1" ${prefillResisted ? 'checked' : ''}><span>I resisted</span></label>
      <label><input type="radio" name="outcome" value="0" ${prefillResisted ? '' : 'checked'}><span>I gave in</span></label>
    </div>
    <button class="btn btn-block">Save</button>
    <button type="button" class="btn btn-block btn-ghost" data-close>Cancel</button>
  </form>`, root => {
    const f = $('#urgeForm', root);
    f.intensity.oninput = () => $('#intVal').textContent = f.intensity.value;
    f.onsubmit = e => {
      e.preventDefault();
      const t = T();
      const at = Math.min(Date.now(), fromLocalInput(f.at.value) || Date.now());
      const resisted = f.outcome.value === '1';
      const triggers = picked(f);
      t.urges.push({ id: uid(), at, intensity: +f.intensity.value, triggers, note: f.note.value.trim(), resisted });
      save();
      if (!resisted && at >= t.start) { openRelapseForm({ at, triggers, note: f.note.value.trim() }); return; }
      closeModal(); render();
      toast(resisted ? 'Urge logged as resisted.' : 'Urge logged.');
    };
  });
}

function openRelapseForm(pre = {}) {
  const t = T();
  openModal(`<form class="form" id="relapseForm">
    <h2>Log a slip</h2>
    <p class="muted">This resets your current count. Your history, longest streak and total sober time stay. One slip doesn't erase what you've built.</p>
    <label>When did it happen?</label>
    <input type="datetime-local" name="at" value="${toLocalInput(pre.at ?? Date.now())}" min="${toLocalInput(t.start)}" max="${toLocalInput(Date.now())}" required>
    <label>What led to it?</label>
    ${chips(TRIGGERS, pre.triggers || [])}
    <label>What will you do differently next time?</label>
    <textarea name="note" rows="3" maxlength="1000">${esc(pre.note || '')}</textarea>
    <button class="btn btn-block btn-danger">Reset my count</button>
    <button type="button" class="btn btn-block btn-ghost" data-close>Cancel</button>
  </form>`, root => {
    const f = $('#relapseForm', root);
    f.onsubmit = e => {
      e.preventDefault();
      let at = fromLocalInput(f.at.value);
      if (!at) return;
      at = Math.min(Date.now(), Math.max(t.start, at));
      t.relapses.push({ id: uid(), at, prevStart: t.start, streakMs: at - t.start, triggers: picked(f), note: f.note.value.trim() });
      t.start = at; t.seenMilestone = stats(t).achieved - 1;
      save(); closeModal(); render();
      toast('Slip logged. Your counter has been reset.');
    };
  });
}

/* ---------- settings ---------- */
function openSettings() {
  openModal(`<div class="settings">
    <h2>Trackers</h2>
    <ul class="tlist">${S.trackers.map(t => `<li class="${t.id === S.activeId ? 'on' : ''}">
      <button class="tpick" data-act="pickTracker" data-id="${t.id}">${esc(t.name)} <span class="muted small">${shortDuration(Date.now() - t.start)}</span></button>
      <button class="link" data-act="editTracker" data-id="${t.id}">Edit</button>
    </li>`).join('')}</ul>
    <button class="btn btn-block btn-ghost" data-act="addTracker">+ Track something else</button>

    <h2>Currency</h2>
    <select id="currencySel">${currencyOptions(S.currency)}</select>
    <p class="muted small">Changes the symbol and format only. Amounts you entered are not converted.</p>

    <h2>Your data</h2>
    <p class="muted small">Stored only in this browser. Back it up before clearing browser data or switching phones.</p>
    <div class="row"><button class="btn btn-ghost" data-act="export">Export backup</button><button class="btn btn-ghost" data-act="import">Import backup</button></div>
    <button class="btn btn-block btn-ghost danger" data-act="deleteTracker">Delete “${esc(T().name)}”</button>
    <button class="btn btn-block" data-close>Done</button>
  </div>`, root => {
    $('#currencySel', root).onchange = e => { S.currency = e.target.value; save(); render(); };
  });
}

function editTracker(id) {
  const t = S.trackers.find(x => x.id === id) || T();
  openModal(`<h2>${esc(t.name)}</h2>${trackerForm(t, false)}<button class="btn btn-block btn-ghost" data-close>Cancel</button>`,
    root => bindTrackerForm(root, t, false, closeModal));
}

function exportData() {
  const blob = new Blob([JSON.stringify(S, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `sober-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  toast('Backup downloaded.');
}
function importData() {
  const inp = document.createElement('input');
  inp.type = 'file'; inp.accept = 'application/json,.json';
  inp.onchange = async () => {
    try {
      const data = JSON.parse(await inp.files[0].text());
      if (!data || !Array.isArray(data.trackers) || data.trackers.some(t => !t.id || !Number.isFinite(t.start))) throw new Error('bad');
      if (S.trackers.length && !confirm('Replace all current data with this backup?')) return;
      S = migrate(data); save(); closeModal(); render(); toast('Backup restored.');
    } catch (e) { toast('That file isn\'t a valid backup.'); }
  };
  inp.click();
}

/* ---------- events ---------- */
document.addEventListener('click', e => {
  const close = e.target.closest('[data-close]');
  if (close) { closeModal(); render(); return; }
  const tb = e.target.closest('#tabbar button');
  if (tb) { tab = tb.dataset.tab; render(); window.scrollTo(0, 0); return; }
  const sg = e.target.closest('[data-seg]');
  if (sg) { logSeg = sg.dataset.seg; render(); return; }
  const a = e.target.closest('[data-act]');
  if (!a) return;
  e.preventDefault();
  const t = T(), id = a.dataset.id;
  switch (a.dataset.act) {
    case 'sos': openSOS(); break;
    case 'urgePassed': openUrgeForm(true); break;
    case 'logUrge': openUrgeForm(true); break;
    case 'relapse': openRelapseForm(); break;
    case 'newQuote': {
      currentQuote = randomQuote(currentQuote || quoteOfDay());
      $$('#homeQuote, #whyQuote').forEach(q => { q.textContent = currentQuote; q.classList.remove('fade'); void q.offsetWidth; q.classList.add('fade'); });
      break;
    }
    case 'goWhy': tab = 'why'; render(); break;
    case 'editTracker': editTracker(id); break;
    case 'addTracker': openModal(`<h2>Track something else</h2>${trackerForm(null, true)}<button class="btn btn-block btn-ghost" data-close>Cancel</button>`, root => bindTrackerForm(root, null, true, closeModal)); break;
    case 'pickTracker': S.activeId = id; save(); closeModal(); render(); break;
    case 'deleteTracker':
      if (confirm(`Delete “${t.name}” and all its history? This can't be undone.`)) {
        S.trackers = S.trackers.filter(x => x.id !== t.id); S.activeId = S.trackers[0]?.id || null; save(); closeModal(); render();
      }
      break;
    case 'export': exportData(); break;
    case 'import': importData(); break;
    case 'delUrge': if (confirm('Delete this urge?')) { t.urges = t.urges.filter(x => x.id !== id); save(); render(); } break;
    case 'delRelapse': {
      const r = t.relapses.find(x => x.id === id);
      const restore = r && r.at === t.start;
      if (confirm(restore ? 'Delete this slip and restore your previous streak?' : 'Delete this slip from history?')) {
        if (restore) t.start = r.prevStart;
        t.relapses = t.relapses.filter(x => x.id !== id);
        t.seenMilestone = stats(t).achieved - 1;
        save(); render();
      }
      break;
    }
    case 'delGoal': t.goals = t.goals.filter(x => x.id !== id); save(); render(); break;
    case 'delReason': t.reasons = t.reasons.filter(x => x.id !== id); save(); render(); break;
    case 'delQuote': S.customQuotes.splice(+a.dataset.i, 1); save(); render(); break;
  }
});

document.addEventListener('submit', e => {
  const f = e.target, t = T();
  if (f.id === 'goalForm') {
    e.preventDefault();
    const amount = +f.amount.value;
    if (amount > 0) { t.goals.push({ id: uid(), name: f.name.value.trim(), amount }); save(); render(); }
  } else if (f.id === 'reasonForm') {
    e.preventDefault();
    t.reasons.push({ id: uid(), text: f.text.value.trim() }); save(); render();
  } else if (f.id === 'quoteForm') {
    e.preventDefault();
    S.customQuotes.push(f.text.value.trim()); save(); render(); toast('Quote added.');
  }
});

document.addEventListener('input', e => {
  if (e.target.id === 'noteToSelf') { T().note = e.target.value; save(); }
});

$('#settingsBtn').onclick = openSettings;
$('#trackerSwitch').onclick = () => {
  if (S.trackers.length < 2) { editTracker(T().id); return; }
  const i = S.trackers.findIndex(x => x.id === S.activeId);
  S.activeId = S.trackers[(i + 1) % S.trackers.length].id; save(); render();
};

/* ---------- boot ---------- */
render();
if (navigator.storage?.persist) navigator.storage.persist().catch(() => {});
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
