/* DoseLog — Supply & Monthly Cost Calculator page logic.
   Pure client-side: localStorage only, no network. */
(function () {
  'use strict';
  var C = window.DoseCore;
  var STORAGE_KEY = 'doselog.costSupply.v1';

  var CURRENCIES = [
    { code: 'USD', locale: 'en-US', label: 'USD ($)' },
    { code: 'KRW', locale: 'ko-KR', label: 'KRW (₩)' },
    { code: 'EUR', locale: 'de-DE', label: 'EUR (€)' },
    { code: 'GBP', locale: 'en-GB', label: 'GBP (£)' },
    { code: 'CAD', locale: 'en-CA', label: 'CAD (C$)' },
    { code: 'AUD', locale: 'en-AU', label: 'AUD (A$)' },
    { code: 'PHP', locale: 'en-PH', label: 'PHP (₱)' }
  ];
  var FIELDS = ['currency', 'packCost', 'unitsPerPack', 'mgPerUnit', 'weeklyMg', 'startDate'];

  var state = { currency: 'USD', packCost: '', unitsPerPack: '1', mgPerUnit: '', weeklyMg: '', startDate: '' };

  function $(id) { return document.getElementById(id); }
  var trackTimer = null;
  function track(action) { if (window.DoseTrack) window.DoseTrack.calc('cost_supply', action); }
  function scheduleCalc() {
    clearTimeout(trackTimer);
    trackTimer = setTimeout(function () { if (compute()) track('calculate'); }, 1200);
  }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function todayInput() {
    var d = new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }
  function currencyInfo(code) {
    for (var i = 0; i < CURRENCIES.length; i++) if (CURRENCIES[i].code === code) return CURRENCIES[i];
    return CURRENCIES[0];
  }
  function fmtNum(v, maxDec) {
    if (typeof v !== 'number' || !isFinite(v)) return '—';
    var m = typeof maxDec === 'number' ? maxDec : 2;
    var r = Number(v.toFixed(m));
    return r.toLocaleString('en-US', { maximumFractionDigits: m });
  }
  function fmtMoney(v, code) {
    if (typeof v !== 'number' || !isFinite(v)) return '—';
    var info = currencyInfo(code);
    var digits = info.code === 'KRW' ? 0 : 2;
    try {
      if (v > 0 && digits > 0 && v < 0.01) {
        var tiny = new Intl.NumberFormat(info.locale, { style: 'currency', currency: info.code, minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(0.01);
        return '< ' + tiny;
      }
      return new Intl.NumberFormat(info.locale, { style: 'currency', currency: info.code, minimumFractionDigits: digits, maximumFractionDigits: digits }).format(v);
    } catch (err) {
      return info.code + ' ' + fmtNum(v, digits);
    }
  }

  /* ---------- storage ---------- */
  function loadState() {
    state.startDate = todayInput();
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      var data = JSON.parse(raw);
      if (!data || typeof data !== 'object') return;
      FIELDS.forEach(function (f) {
        if (typeof data[f] === 'string') state[f] = data[f];
      });
      if (!state.currency) state.currency = 'USD';
      if (!/^\d{4}-\d{2}-\d{2}$/.test(state.startDate)) state.startDate = todayInput();
    } catch (err) { /* ignore */ }
  }
  function saveState() {
    try {
      var out = { v: 1 };
      FIELDS.forEach(function (f) { out[f] = state[f]; });
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(out));
      return true;
    } catch (err) { return false; }
  }

  function syncInputs() {
    FIELDS.forEach(function (f) {
      var el = $(f);
      if (el && document.activeElement !== el) el.value = state[f];
    });
  }

  /* ---------- parse ---------- */
  function parseStart(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
    if (!m) return NaN;
    return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 0, 0, 0, 0).getTime();
  }
  function compute() {
    var costRaw = state.packCost.trim();
    var unitsRaw = state.unitsPerPack.trim();
    var mgRaw = state.mgPerUnit.trim();
    var weeklyRaw = state.weeklyMg.trim();
    if (costRaw === '' || unitsRaw === '' || mgRaw === '' || weeklyRaw === '') return null;
    var startMs = parseStart(state.startDate);
    if (!isFinite(startMs)) return null;
    return C.supplySummary({
      packCost: Number(costRaw),
      unitsPerPack: Number(unitsRaw),
      mgPerUnit: Number(mgRaw),
      weeklyMg: Number(weeklyRaw),
      startMs: startMs
    });
  }

  /* ---------- render ---------- */
  function statCard(k, v, s, small) {
    return '<div class="stat"><div class="k">' + k + '</div><div class="v' + (small ? ' small' : '') + '">' + v + '</div><div class="s">' + s + '</div></div>';
  }

  function render() {
    var s = compute();
    var code = state.currency;
    var hint = $('costHint');
    var statsEl = $('costStats');

    if (!s) {
      statsEl.innerHTML =
        statCard('Weeks of supply', '—', 'enter details above') +
        statCard('Days of supply', '—', 'enter details above') +
        statCard('Projected refill date', '—', 'enter details above', true) +
        statCard('Cost per week', '—', 'enter details above', true) +
        statCard('Cost per month', '—', 'enter details above', true) +
        statCard('Cost per year', '—', 'enter details above', true);
      ['Week', 'Month', 'Year'].forEach(function (k) {
        $('bar' + k).style.width = '0%';
        $('val' + k).textContent = '—';
      });
      $('costSteps').textContent = 'Enter your purchase and usage details above to see the arithmetic step by step.';
      hint.textContent = 'Enter a package cost, quantity, total mg per pen or vial, your weekly amount, and a start date.';
      return;
    }

    hint.textContent = 'Showing estimates based on the numbers you entered. Adjust any field to update.';

    var refillStr = new Date(s.refillMs).toLocaleDateString('en-US', { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' });
    var startStr = new Date(parseStart(state.startDate)).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
    var totalMgStr = fmtNum(s.totalMg, 3);
    var weeksStr = fmtNum(s.weeks, 2);
    var daysStr = fmtNum(s.days, 1);

    statsEl.innerHTML =
      statCard('Weeks of supply', weeksStr, 'from ' + totalMgStr + ' mg total') +
      statCard('Days of supply', daysStr, '≈ ' + fmtNum(s.weeks, 2) + ' weekly amounts') +
      statCard('Projected refill date', refillStr, 'start ' + startStr + ' + ' + daysStr + ' days', true) +
      statCard('Cost per week', fmtMoney(s.costPerWeek, code), 'per day ' + fmtMoney(s.costPerDay, code), true) +
      statCard('Cost per month', fmtMoney(s.costPerMonth, code), '30.4375 days', true) +
      statCard('Cost per year', fmtMoney(s.costPerYear, code), '365.25 days', true);

    /* bars scaled to the yearly cost */
    var maxVal = s.costPerYear > 0 ? s.costPerYear : 1;
    var defs = [
      { key: 'Week', val: s.costPerWeek },
      { key: 'Month', val: s.costPerMonth },
      { key: 'Year', val: s.costPerYear }
    ];
    defs.forEach(function (d) {
      var pct = Math.max(0, Math.min(100, (d.val / maxVal) * 100));
      if (d.val > 0 && pct < 1.5) pct = 1.5;
      $('bar' + d.key).style.width = pct.toFixed(1) + '%';
      $('val' + d.key).textContent = fmtMoney(d.val, code);
    });

    /* step-by-step arithmetic */
    var lines = [];
    lines.push('Total mg     = ' + fmtNum(Number(state.unitsPerPack), 2) + ' × ' + fmtNum(Number(state.mgPerUnit), 3) + ' = ' + totalMgStr + ' mg');
    lines.push('Weeks        = ' + totalMgStr + ' mg ÷ ' + fmtNum(Number(state.weeklyMg), 3) + ' mg/week = ' + weeksStr + ' weeks');
    lines.push('Days         = ' + weeksStr + ' × 7 = ' + daysStr + ' days');
    lines.push('Refill date  = ' + startStr + ' + ' + daysStr + ' days = ' + refillStr);
    lines.push('Cost / day   = ' + fmtMoney(Number(state.packCost), code) + ' ÷ ' + daysStr + ' = ' + fmtMoney(s.costPerDay, code));
    lines.push('Cost / week  = ' + fmtMoney(s.costPerDay, code) + ' × 7 = ' + fmtMoney(s.costPerWeek, code));
    lines.push('Cost / month = ' + fmtMoney(s.costPerDay, code) + ' × 30.4375 = ' + fmtMoney(s.costPerMonth, code));
    lines.push('Cost / year  = ' + fmtMoney(s.costPerDay, code) + ' × 365.25 = ' + fmtMoney(s.costPerYear, code));
    $('costSteps').textContent = lines.join('\n');
  }

  function setStatus(msg, isErr) {
    var el = $('costStatus');
    el.textContent = msg || '';
    el.className = 'status' + (isErr ? ' err' : '');
  }

  /* ---------- bind ---------- */
  function buildCurrencyOptions() {
    var sel = $('currency');
    var html = '';
    CURRENCIES.forEach(function (c) { html += '<option value="' + c.code + '">' + c.label + '</option>'; });
    sel.innerHTML = html;
  }

  function bind() {
    buildCurrencyOptions();
    FIELDS.forEach(function (f) {
      var el = $(f);
      el.addEventListener('input', function () {
        var v = el.value;
        if (f === 'unitsPerPack' && v !== '' && !(Number(v) > 0)) el.setAttribute('aria-invalid', 'true');
        else if ((f === 'mgPerUnit' || f === 'weeklyMg') && v !== '' && !(Number(v) > 0)) el.setAttribute('aria-invalid', 'true');
        else if (f === 'packCost' && v !== '' && !(Number(v) >= 0)) el.setAttribute('aria-invalid', 'true');
        else el.setAttribute('aria-invalid', 'false');
        state[f] = v;
        saveState();
        render();
        scheduleCalc();
      });
      el.addEventListener('change', function () {
        state[f] = el.value;
        saveState();
        render();
        scheduleCalc();
      });
    });

    $('saveBtn').addEventListener('click', function () {
      if (saveState()) {
        track('save');
        setStatus('Saved in this browser at ' + new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + '.', false);
      } else setStatus('This browser blocked local storage — values will be lost on reload.', true);
    });

    $('resetBtn').addEventListener('click', function () {
      state = { currency: 'USD', packCost: '', unitsPerPack: '1', mgPerUnit: '', weeklyMg: '', startDate: todayInput() };
      try { window.localStorage.removeItem(STORAGE_KEY); } catch (err) { /* ignore */ }
      FIELDS.forEach(function (f) {
        $(f).value = state[f];
        $(f).setAttribute('aria-invalid', 'false');
      });
      render();
      setStatus('Reset to blank defaults.', false);
    });
  }

  /* ---------- init ---------- */
  loadState();
  bind();
  syncInputs();
  render();
  $('currency').value = state.currency;
  $('startDate').value = state.startDate;

  window.__doseLogCostSupply = {
    getState: function () { return JSON.parse(JSON.stringify(state)); },
    compute: compute
  };
})();
