/* DoseLog — mg, mL & U-100 Units Converter page logic.
   Pure client-side: localStorage only, no network. */
(function () {
  'use strict';
  var C = window.DoseCore;
  var STORAGE_KEY = 'doselog.unitConverter.v1';

  var state = { conc: '', mode: 'mg', value: '', pairMl: '', pairUnits: '' };

  function $(id) { return document.getElementById(id); }
  var trackTimer = null;
  function track(action) { if (window.DoseTrack) window.DoseTrack.calc('unit_converter', action); }
  function scheduleCalc() {
    clearTimeout(trackTimer);
    trackTimer = setTimeout(function () {
      var c = state.conc.trim() === '' ? NaN : Number(state.conc);
      var v = state.value.trim() === '' ? NaN : Number(state.value);
      if (isFinite(c) && c > 0 && isFinite(v) && v >= 0) track('calculate');
    }, 1200);
  }

  function fmtNum(v, maxDec) {
    if (typeof v !== 'number' || !isFinite(v)) return '—';
    var m = typeof maxDec === 'number' ? maxDec : 4;
    var r = Number(v.toFixed(m));
    return r.toLocaleString('en-US', { maximumFractionDigits: m });
  }
  function plain(v, maxDec) {
    if (typeof v !== 'number' || !isFinite(v)) return '—';
    var m = typeof maxDec === 'number' ? maxDec : 4;
    return String(Number(v.toFixed(m)));
  }

  /* ---------- storage ---------- */
  function loadState() {
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      var data = JSON.parse(raw);
      if (!data || typeof data !== 'object') return;
      ['conc', 'value', 'pairMl', 'pairUnits'].forEach(function (f) {
        if (typeof data[f] === 'string') state[f] = data[f];
      });
      if (data.mode === 'ml' || data.mode === 'mg') state.mode = data.mode;
    } catch (err) { /* ignore */ }
  }
  function saveState() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({
        v: 1, conc: state.conc, mode: state.mode, value: state.value, pairMl: state.pairMl, pairUnits: state.pairUnits
      }));
      return true;
    } catch (err) { return false; }
  }

  function setStatus(msg, isErr) {
    var el = $('unitStatus');
    el.textContent = msg || '';
    el.className = 'status' + (isErr ? ' err' : '');
  }

  function statCard(k, v, s, small) {
    return '<div class="stat"><div class="k">' + k + '</div><div class="v' + (small ? ' small' : '') + '">' + v + '</div><div class="s">' + s + '</div></div>';
  }

  /* ---------- render ---------- */
  function syncModeUi() {
    var mg = state.mode === 'mg';
    $('modeMg').setAttribute('aria-pressed', mg ? 'true' : 'false');
    $('modeMl').setAttribute('aria-pressed', mg ? 'false' : 'true');
    $('valueLabel').textContent = mg ? 'Amount (mg)' : 'Volume (mL)';
    $('valueInput').placeholder = mg ? 'e.g., 5' : 'e.g., 0.5';
  }

  function render() {
    syncModeUi();
    var conc = state.conc.trim() === '' ? NaN : Number(state.conc);
    var val = state.value.trim() === '' ? NaN : Number(state.value);
    var concOk = isFinite(conc) && conc > 0;
    var valOk = isFinite(val) && val >= 0;

    if (!concOk || !valOk) {
      $('unitStats').innerHTML =
        statCard('Volume', '—', 'mL') +
        statCard('Amount', '—', 'mg') +
        statCard('U-100 syringe units', '—', 'mL × 100');
      $('unitSteps').textContent = 'Enter a concentration (mg/mL) and a value above to see each formula step.';
      return;
    }

    var ml, mg, units, steps;
    if (state.mode === 'mg') {
      mg = val;
      ml = C.mgToMl(mg, conc);
      units = C.mlToUnits(ml);
      steps = [
        'Step 1  Volume (mL) = mg ÷ (mg/mL)',
        '        = ' + plain(mg) + ' ÷ ' + plain(conc) + ' = ' + plain(ml) + ' mL',
        'Step 2  U-100 units = mL × 100',
        '        = ' + plain(ml) + ' × 100 = ' + plain(units) + ' units'
      ].join('\n');
    } else {
      ml = val;
      mg = C.mlToMg(ml, conc);
      units = C.mlToUnits(ml);
      steps = [
        'Step 1  Amount (mg) = mL × (mg/mL)',
        '        = ' + plain(ml) + ' × ' + plain(conc) + ' = ' + plain(mg) + ' mg',
        'Step 2  U-100 units = mL × 100',
        '        = ' + plain(ml) + ' × 100 = ' + plain(units) + ' units'
      ].join('\n');
    }

    $('unitStats').innerHTML =
      statCard('Volume', fmtNum(ml), 'mL') +
      statCard('Amount', fmtNum(mg), 'mg') +
      statCard('U-100 syringe units', fmtNum(units), 'mL × 100');
    $('unitSteps').textContent = steps;
  }

  function renderPair(source) {
    /* source: 'ml' | 'units' | null (sync both from state) */
    if (source === 'ml') {
      var mlv = state.pairMl.trim() === '' ? NaN : Number(state.pairMl);
      state.pairUnits = (isFinite(mlv) && mlv >= 0) ? plain(C.mlToUnits(mlv)) : '';
      $('pairUnits').value = state.pairUnits;
    } else if (source === 'units') {
      var uv = state.pairUnits.trim() === '' ? NaN : Number(state.pairUnits);
      state.pairMl = (isFinite(uv) && uv >= 0) ? plain(C.unitsToMl(uv)) : '';
      $('pairMl').value = state.pairMl;
    } else {
      $('pairMl').value = state.pairMl;
      $('pairUnits').value = state.pairUnits;
    }
  }

  /* ---------- bind ---------- */
  function bind() {
    $('conc').addEventListener('input', function () {
      state.conc = this.value;
      this.setAttribute('aria-invalid', (this.value !== '' && !(Number(this.value) > 0)) ? 'true' : 'false');
      saveState();
      render();
      scheduleCalc();
    });
    $('valueInput').addEventListener('input', function () {
      state.value = this.value;
      this.setAttribute('aria-invalid', (this.value !== '' && !(Number(this.value) >= 0)) ? 'true' : 'false');
      saveState();
      render();
      scheduleCalc();
    });

    $('modeMg').addEventListener('click', function () {
      var changed = state.mode !== 'mg';
      state.mode = 'mg';
      saveState();
      render();
      if (changed) track('mode_switch');
    });
    $('modeMl').addEventListener('click', function () {
      var changed = state.mode !== 'ml';
      state.mode = 'ml';
      saveState();
      render();
      if (changed) track('mode_switch');
    });

    $('pairMl').addEventListener('input', function () {
      state.pairMl = this.value;
      renderPair('ml');
      saveState();
    });
    $('pairUnits').addEventListener('input', function () {
      state.pairUnits = this.value;
      renderPair('units');
      saveState();
    });

    $('saveBtn').addEventListener('click', function () {
      if (saveState()) {
        track('save');
        setStatus('Saved in this browser at ' + new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + '.', false);
      } else setStatus('This browser blocked local storage — values will be lost on reload.', true);
    });

    $('resetBtn').addEventListener('click', function () {
      state = { conc: '', mode: 'mg', value: '', pairMl: '', pairUnits: '' };
      try { window.localStorage.removeItem(STORAGE_KEY); } catch (err) { /* ignore */ }
      ['conc', 'valueInput', 'pairMl', 'pairUnits'].forEach(function (id) {
        $(id).value = '';
        $(id).setAttribute('aria-invalid', 'false');
      });
      render();
      renderPair(null);
      setStatus('Reset to blank defaults.', false);
    });
  }

  /* ---------- init ---------- */
  loadState();
  bind();
  $('conc').value = state.conc;
  $('valueInput').value = state.value;
  render();
  renderPair(null);

  window.__doseLogUnit = {
    getState: function () { return JSON.parse(JSON.stringify(state)); }
  };
})();
