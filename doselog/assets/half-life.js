/* DoseLog — Estimated Level (Half-Life) Curve Calculator page logic.
   Pure client-side: localStorage only, no network. */
(function () {
  'use strict';
  var C = window.DoseCore;
  var STORAGE_KEY = 'doselog.halfLife.v1';

  var state = {
    entries: [],            /* [{ id, timeMs, amount }] sorted ascending by timeMs */
    presetKey: 'semaglutide',
    halfLifeHours: 168,
    windowDays: 14
  };
  var clearArmed = false;
  var clearTimer = null;
  var resizeTimer = null;
  var lastDomain = null;

  function $(id) { return document.getElementById(id); }
  var trackTimer = null;
  function track(action) { if (window.DoseTrack) window.DoseTrack.calc('half_life', action); }

  function fmt(v, maxDec) {
    if (typeof v !== 'number' || !isFinite(v)) return '—';
    var m = typeof maxDec === 'number' ? maxDec : 2;
    var r = Number(v.toFixed(m));
    return r.toLocaleString('en-US', { maximumFractionDigits: m });
  }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function toLocalInput(ms) {
    var d = new Date(ms);
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }
  function fmtDateTime(ms) {
    return new Date(ms).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });
  }
  function fmtShortDate(ms) {
    return new Date(ms).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }
  function fmtCompact(v) {
    if (v >= 1000) return v.toLocaleString('en-US', { maximumFractionDigits: 0 });
    if (v >= 100) return String(Math.round(v));
    if (v >= 10) return String(Math.round(v * 10) / 10);
    return String(Math.round(v * 100) / 100);
  }
  function newId() { return 'e' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

  /* ---------- storage ---------- */
  function loadState() {
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      var data = JSON.parse(raw);
      if (!data || typeof data !== 'object') return;
      if (Array.isArray(data.entries)) {
        state.entries = data.entries
          .map(function (e) {
            return { id: newId(), timeMs: Number(e.timeMs), amount: Number(e.amount) };
          })
          .filter(function (e) { return isFinite(e.timeMs) && isFinite(e.amount) && e.amount > 0; })
          .sort(function (a, b) { return a.timeMs - b.timeMs; });
      }
      if (isFinite(Number(data.halfLifeHours)) && Number(data.halfLifeHours) > 0) {
        state.halfLifeHours = Number(data.halfLifeHours);
      }
      if (typeof data.presetKey === 'string') state.presetKey = data.presetKey;
      if ([7, 14, 30, 60].indexOf(Number(data.windowDays)) !== -1) state.windowDays = Number(data.windowDays);
    } catch (err) { /* storage unavailable or corrupt: start fresh */ }
  }
  function saveState() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({
        v: 1,
        entries: state.entries.map(function (e) { return { timeMs: e.timeMs, amount: e.amount }; }),
        presetKey: state.presetKey,
        halfLifeHours: state.halfLifeHours,
        windowDays: state.windowDays
      }));
      return true;
    } catch (err) { return false; }
  }

  /* ---------- status ---------- */
  function setStatus(msg, isErr) {
    var el = $('entryStatus');
    el.textContent = msg || '';
    el.className = 'status' + (isErr ? ' err' : '');
  }

  /* ---------- presets ---------- */
  function buildPresetOptions() {
    var sel = $('presetSelect');
    var html = '';
    C.HALF_LIFE_PRESETS.forEach(function (p) {
      html += '<option value="' + p.key + '">' + p.label + '</option>';
    });
    html += '<option value="custom">Custom half-life (hours you enter)</option>';
    sel.innerHTML = html;
  }
  function syncPresetSelect() {
    var sel = $('presetSelect');
    var match = null;
    C.HALF_LIFE_PRESETS.forEach(function (p) {
      if (Math.abs(p.hours - state.halfLifeHours) < 1e-9) match = p.key;
    });
    state.presetKey = match || 'custom';
    sel.value = state.presetKey;
  }

  /* ---------- entries ---------- */
  function renderTable() {
    var tbody = $('entryTbody');
    if (!state.entries.length) {
      tbody.innerHTML = '<tr><td colspan="3" class="empty">No entries yet. Add a date and amount above, or press “Load example”.</td></tr>';
      return;
    }
    var rows = '';
    state.entries.forEach(function (e) {
      rows += '<tr>' +
        '<td>' + fmtDateTime(e.timeMs) + '</td>' +
        '<td class="num">' + fmt(e.amount, 4) + '</td>' +
        '<td class="num"><button type="button" class="btn btn-sm btn-ghost" data-remove="' + e.id + '" aria-label="Remove entry from ' + fmtDateTime(e.timeMs) + '">Remove</button></td>' +
        '</tr>';
    });
    tbody.innerHTML = rows;
  }

  function addEntry(timeMs, amount) {
    state.entries.push({ id: newId(), timeMs: timeMs, amount: amount });
    state.entries.sort(function (a, b) { return a.timeMs - b.timeMs; });
  }

  function chartDomain() {
    var now = Date.now();
    var first = state.entries[0].timeMs;
    var last = state.entries[state.entries.length - 1].timeMs;
    var windowMs = state.windowDays * C.MS_PER_DAY;
    var end = Math.max(last + windowMs, now + 0.5 * C.MS_PER_DAY);
    if (end <= first) end = first + C.MS_PER_DAY;
    return { start: first, end: end, now: now };
  }

  /* ---------- chart ---------- */
  function niceMax(v) {
    if (!(v > 0)) return 1;
    var exp = Math.pow(10, Math.floor(Math.log(v) / Math.LN10));
    var f = v / exp;
    var steps = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];
    for (var i = 0; i < steps.length; i++) {
      if (f <= steps[i]) return steps[i] * exp;
    }
    return 10 * exp;
  }
  function niceFloor(v) {
    if (!(v > 0)) return 0;
    var exp = Math.pow(10, Math.floor(Math.log(v) / Math.LN10));
    var f = v / exp;
    var steps = [1, 0.8, 0.5, 0.4, 0.3, 0.25, 0.2, 0.1];
    for (var i = 0; i < steps.length; i++) {
      if (f >= steps[i]) return steps[i] * exp;
    }
    return 10 * exp;
  }

  function emptyChart(W, H, message) {
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" width="100%" role="img" aria-label="' + message + '">' +
      '<rect x="0" y="0" width="' + W + '" height="' + H + '" rx="12" fill="#0C1326" stroke="#243252"/>' +
      '<text x="' + (W / 2) + '" y="' + (H / 2) + '" text-anchor="middle" fill="#94A3B8" font-size="13" font-family="inherit">' + message + '</text>' +
      '</svg>';
  }

  function renderChart() {
    var box = $('chartBox');
    var W = Math.max(280, Math.floor(box.clientWidth || 680));
    var small = W < 480;
    var H = small ? 290 : 350;
    var M = { l: small ? 44 : 56, r: small ? 12 : 18, t: 18, b: small ? 34 : 38 };
    var hl = state.halfLifeHours;

    if (!state.entries.length || !(hl > 0)) {
      box.innerHTML = emptyChart(W, H, 'Add an entry to plot your estimated level curve');
      box.setAttribute('aria-label', 'Estimated level curve chart — no entries yet');
      lastDomain = null;
      resetReadout();
      drawHoverRefs = null;
      return;
    }

    var dom = chartDomain();
    lastDomain = dom;
    var start = dom.start, end = dom.end, now = dom.now;
    var plotW = W - M.l - M.r;
    var plotH = H - M.t - M.b;
    var samples = C.sampleCurve(state.entries, hl, start, end, small ? 160 : 260);
    var maxL = 0;
    for (var i = 0; i < samples.length; i++) if (samples[i].level > maxL) maxL = samples[i].level;
    var yMax = niceMax(maxL);

    function sx(t) { return M.l + ((t - start) / (end - start)) * plotW; }
    function sy(v) { return M.t + plotH - (v / yMax) * plotH; }

    var svg = [];
    svg.push('<svg viewBox="0 0 ' + W + ' ' + H + '" width="100%" role="img" aria-label="Estimated level curve from ' + fmtShortDate(start) + ' to ' + fmtShortDate(end) + ' using a ' + fmt(hl, 2) + ' hour half-life. Peak estimated level ' + fmt(maxL, 2) + ' entered units.">');
    svg.push('<defs><linearGradient id="hlArea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#22D3EE" stop-opacity="0.34"/><stop offset="1" stop-color="#22D3EE" stop-opacity="0.02"/></linearGradient></defs>');
    svg.push('<rect x="0" y="0" width="' + W + '" height="' + H + '" rx="12" fill="#0C1326" stroke="#243252"/>');

    /* horizontal grid + y labels */
    var yTicks = 4;
    for (var y = 0; y <= yTicks; y++) {
      var val = (yMax * y) / yTicks;
      var yy = sy(val).toFixed(1);
      svg.push('<line x1="' + M.l + '" y1="' + yy + '" x2="' + (M.l + plotW) + '" y2="' + yy + '" stroke="#243252" stroke-width="1"' + (y === 0 ? '' : ' stroke-dasharray="3 4"') + '/>');
      svg.push('<text x="' + (M.l - 6) + '" y="' + (Number(yy) + 3.5) + '" text-anchor="end" fill="#94A3B8" font-size="' + (small ? 10 : 11) + '">' + fmtCompact(val) + '</text>');
    }

    /* vertical grid + x labels */
    var xTicks = small ? 3 : 5;
    var rangeDays = (end - start) / C.MS_PER_DAY;
    for (var x = 0; x <= xTicks; x++) {
      var t = start + ((end - start) * x) / xTicks;
      var xx = sx(t);
      svg.push('<line x1="' + xx.toFixed(1) + '" y1="' + M.t + '" x2="' + xx.toFixed(1) + '" y2="' + (M.t + plotH) + '" stroke="#243252" stroke-width="1" stroke-dasharray="3 4" opacity="0.55"/>');
      var d = new Date(t);
      var lbl = rangeDays < 2.5
        ? d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) + ' ' + d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
        : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      var anchor = x === 0 ? 'start' : (x === xTicks ? 'end' : 'middle');
      var lx = x === 0 ? xx + 2 : (x === xTicks ? xx - 2 : xx);
      svg.push('<text x="' + lx.toFixed(1) + '" y="' + (H - 12) + '" text-anchor="' + anchor + '" fill="#94A3B8" font-size="' + (small ? 10 : 11) + '">' + lbl + '</text>');
    }

    /* axis titles */
    svg.push('<text x="' + M.l + '" y="' + (M.t - 5) + '" fill="#94A3B8" font-size="' + (small ? 10 : 11) + '">Estimated level (entered units)</text>');

    /* area + line */
    var pts = [];
    for (var s = 0; s < samples.length; s++) {
      pts.push(sx(samples[s].timeMs).toFixed(1) + ',' + sy(samples[s].level).toFixed(1));
    }
    var linePath = 'M' + pts.join(' L ');
    var baseY = sy(0).toFixed(1);
    var areaPath = linePath + ' L' + sx(end).toFixed(1) + ',' + baseY + ' L' + sx(start).toFixed(1) + ',' + baseY + ' Z';
    svg.push('<path d="' + areaPath + '" fill="url(#hlArea)" stroke="none"/>');
    svg.push('<path d="' + linePath + '" fill="none" stroke="#22D3EE" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>');

    /* "Now" marker */
    if (now >= start && now <= end) {
      var nx = sx(now).toFixed(1);
      svg.push('<line x1="' + nx + '" y1="' + M.t + '" x2="' + nx + '" y2="' + (M.t + plotH) + '" stroke="#94A3B8" stroke-width="1" stroke-dasharray="5 4"/>');
      var nLabelX = Math.min(Math.max(Number(nx), M.l + 14), M.l + plotW - 14);
      svg.push('<text x="' + nLabelX.toFixed(1) + '" y="' + (M.t + 11) + '" text-anchor="middle" fill="#CBD5E1" font-size="' + (small ? 10 : 11) + '">Now</text>');
      var nowLevel = C.levelAt(state.entries, hl, now);
      svg.push('<circle cx="' + nx + '" cy="' + sy(nowLevel).toFixed(1) + '" r="4.5" fill="#22D3EE" stroke="#0C1326" stroke-width="2"/>');
    }

    /* entry markers */
    for (var k = 0; k < state.entries.length; k++) {
      var e = state.entries[k];
      if (e.timeMs < start || e.timeMs > end) continue;
      var ex = sx(e.timeMs);
      var ey = sy(C.levelAt(state.entries, hl, e.timeMs));
      svg.push('<line x1="' + ex.toFixed(1) + '" y1="' + ey.toFixed(1) + '" x2="' + ex.toFixed(1) + '" y2="' + (M.t + plotH) + '" stroke="#38BDF8" stroke-width="1" opacity="0.35"/>');
      svg.push('<circle cx="' + ex.toFixed(1) + '" cy="' + ey.toFixed(1) + '" r="4" fill="#F8FAFC" stroke="#22D3EE" stroke-width="2"/>');
    }

    /* hover crosshair (hidden until pointer moves) */
    svg.push('<g id="hoverGroup" style="display:none;pointer-events:none">' +
      '<line id="hoverLine" x1="0" y1="' + M.t + '" x2="0" y2="' + (M.t + plotH) + '" stroke="#F8FAFC" stroke-width="1" stroke-dasharray="3 4" opacity="0.6"/>' +
      '<circle id="hoverDot" cx="0" cy="0" r="4.5" fill="#F8FAFC" stroke="#0B1020" stroke-width="2"/>' +
      '</g>');
    svg.push('</svg>');

    box.innerHTML = svg.join('');
    box.setAttribute('aria-label', 'Estimated level curve chart, ' + fmtShortDate(start) + ' to ' + fmtShortDate(end));

    /* pointer interaction */
    var svgEl = box.querySelector('svg');
    var hoverGroup = box.querySelector('#hoverGroup');
    var hoverLine = box.querySelector('#hoverLine');
    var hoverDot = box.querySelector('#hoverDot');
    var readout = $('chartReadout');

    function moveHover(ev) {
      var rect = svgEl.getBoundingClientRect();
      if (!rect.width) return;
      var px = ((ev.clientX - rect.left) * W) / rect.width;
      if (px < M.l || px > M.l + plotW) { hideHover(); return; }
      var frac = (px - M.l) / plotW;
      var tt = start + frac * (end - start);
      var lvl = C.levelAt(state.entries, hl, tt);
      var yy = Math.max(M.t, Math.min(M.t + plotH, sy(lvl)));
      hoverLine.setAttribute('x1', px.toFixed(1));
      hoverLine.setAttribute('x2', px.toFixed(1));
      hoverDot.setAttribute('cx', px.toFixed(1));
      hoverDot.setAttribute('cy', yy.toFixed(1));
      hoverGroup.style.display = '';
      var dd = new Date(tt);
      var stamp = rangeDays < 2.5
        ? dd.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
        : dd.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
      readout.textContent = stamp + ' · Estimated level ≈ ' + fmt(lvl, 2) + ' entered units';
    }
    function hideHover() {
      if (hoverGroup) hoverGroup.style.display = 'none';
      resetReadout();
    }
    svgEl.addEventListener('pointermove', moveHover);
    svgEl.addEventListener('pointerdown', moveHover);
    svgEl.addEventListener('pointerleave', hideHover);
  }

  function resetReadout() {
    var el = $('chartReadout');
    if (el && !el.dataset.pinned) {
      el.textContent = 'Move your pointer over the chart to estimate a level at any point in time.';
    }
  }

  /* ---------- stats ---------- */
  function statCard(k, v, s, small) {
    return '<div class="stat"><div class="k">' + k + '</div><div class="v' + (small ? ' small' : '') + '">' + v + '</div><div class="s">' + s + '</div></div>';
  }
  function renderStats() {
    var hl = state.halfLifeHours;
    var has = state.entries.length > 0 && hl > 0;
    var now = Date.now();
    var html = '';

    var nowLevel = has ? C.levelAt(state.entries, hl, now) : NaN;
    html += statCard('Estimated level now', has ? fmt(nowLevel, 2) : '—', 'entered units (model)');

    if (has && lastDomain) {
      var peak = C.peakInWindow(state.entries, hl, lastDomain.start, lastDomain.end);
      html += statCard('Peak in view window', fmt(peak.level, 2), fmtShortDate(peak.timeMs));
    } else {
      html += statCard('Peak in view window', '—', 'add an entry to see');
    }

    html += statCard('Reference half-life', has ? fmt(hl, 2) + ' h' : '—', has ? '≈ ' + fmt(hl / 24, 2) + ' days (reference)' : 'enter hours above', true);

    html += statCard('Time to half (no new entries)', has ? fmt(hl / 24, 2) + ' days' : '—', has ? '≈ ' + fmt(hl, 1) + ' h for the estimate to halve' : 'based on half-life used', true);

    $('stats').innerHTML = html;
  }

  /* ---------- main render ---------- */
  function renderAll() {
    var hlInput = $('halfLifeHours');
    if (document.activeElement !== hlInput) hlInput.value = String(state.halfLifeHours);
    $('windowSelect').value = String(state.windowDays);
    syncPresetSelect();
    renderTable();
    renderChart();
    renderStats();
  }

  /* ---------- events ---------- */
  function bind() {
    buildPresetOptions();

    $('presetSelect').addEventListener('change', function () {
      var key = this.value;
      if (key === 'custom') {
        state.presetKey = 'custom';
        $('halfLifeHours').focus();
        saveState();
        return;
      }
      var p = null;
      C.HALF_LIFE_PRESETS.forEach(function (x) { if (x.key === key) p = x; });
      if (p) {
        state.halfLifeHours = p.hours;
        state.presetKey = p.key;
        $('halfLifeHours').value = String(p.hours);
        saveState();
        renderAll();
        setStatus('Half-life set to ' + p.label + '.', false);
        track('calculate');
      }
    });

    $('halfLifeHours').addEventListener('input', function () {
      var v = parseFloat(this.value);
      if (isFinite(v) && v > 0) {
        state.halfLifeHours = v;
        syncPresetSelect();
        saveState();
        renderAll();
        clearTimeout(trackTimer);
        trackTimer = setTimeout(function () { track('calculate'); }, 900);
      }
      this.setAttribute('aria-invalid', (!isFinite(v) || v <= 0) ? 'true' : 'false');
    });

    $('windowSelect').addEventListener('change', function () {
      var v = Number(this.value);
      if ([7, 14, 30, 60].indexOf(v) !== -1) {
        state.windowDays = v;
        saveState();
        renderAll();
      }
    });

    $('entryForm').addEventListener('submit', function (ev) {
      ev.preventDefault();
      var dateVal = $('entryDate').value;
      var amtVal = $('entryAmount').value;
      var timeMs = dateVal ? new Date(dateVal).getTime() : NaN;
      var amount = Number(amtVal);
      var dateOk = isFinite(timeMs);
      var amtOk = isFinite(amount) && amount > 0;
      $('entryDate').setAttribute('aria-invalid', dateOk ? 'false' : 'true');
      $('entryAmount').setAttribute('aria-invalid', amtOk ? 'false' : 'true');
      if (!dateOk || !amtOk) {
        setStatus('Enter a valid date and time and a positive numeric amount.', true);
        return;
      }
      addEntry(timeMs, amount);
      track('add_entry');
      if (!saveState()) setStatus('Entry added, but this browser blocked local storage — it will be lost on reload.', true);
      else setStatus('Added ' + fmt(amount, 4) + ' on ' + fmtDateTime(timeMs) + ' — saved in this browser.', false);
      $('entryAmount').value = '';
      renderAll();
    });

    $('entryTbody').addEventListener('click', function (ev) {
      var btn = ev.target.closest ? ev.target.closest('button[data-remove]') : null;
      if (!btn) return;
      var id = btn.getAttribute('data-remove');
      state.entries = state.entries.filter(function (e) { return e.id !== id; });
      saveState();
      renderAll();
      setStatus('Entry removed.', false);
    });

    $('exampleBtn').addEventListener('click', function () {
      var base = new Date();
      base.setHours(9, 0, 0, 0);
      var bms = base.getTime();
      state.entries = [];
      addEntry(bms - 21 * C.MS_PER_DAY, 10);
      addEntry(bms - 14 * C.MS_PER_DAY, 10);
      addEntry(bms - 10 * C.MS_PER_DAY, 20);
      state.halfLifeHours = 168;
      state.presetKey = 'semaglutide';
      state.windowDays = 14;
      saveState();
      renderAll();
      track('load_example');
      setStatus('Example entries loaded (arbitrary units — not a dosing suggestion).', false);
    });

    $('saveBtn').addEventListener('click', function () {
      if (saveState()) {
        track('save');
        setStatus('Saved in this browser at ' + new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + '.', false);
      } else {
        setStatus('This browser blocked local storage. Use “Export CSV” to keep a copy.', true);
      }
    });

    $('csvBtn').addEventListener('click', function () {
      if (!state.entries.length) {
        setStatus('No entries to export yet.', true);
        return;
      }
      var lines = ['datetime,amount'];
      state.entries.forEach(function (e) {
        var iso = new Date(e.timeMs).toISOString();
        lines.push(iso + ',' + e.amount);
      });
      var csv = lines.join('\n') + '\n';
      var blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = 'doselog-half-life-entries.csv';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
      if (window.DoseTrack) window.DoseTrack.csv('half_life');
      setStatus('CSV exported (' + state.entries.length + ' entries).', false);
    });

    $('clearBtn').addEventListener('click', function () {
      var btn = this;
      if (!clearArmed) {
        clearArmed = true;
        btn.textContent = 'Click again to confirm';
        btn.classList.add('is-confirming');
        setStatus('Click again within 4 seconds to clear all entries and settings.', false);
        clearTimeout(clearTimer);
        clearTimer = setTimeout(function () {
          clearArmed = false;
          btn.textContent = 'Clear all';
          btn.classList.remove('is-confirming');
        }, 4000);
        return;
      }
      clearArmed = false;
      clearTimeout(clearTimer);
      btn.textContent = 'Clear all';
      btn.classList.remove('is-confirming');
      state.entries = [];
      state.halfLifeHours = 168;
      state.presetKey = 'semaglutide';
      state.windowDays = 14;
      try { window.localStorage.removeItem(STORAGE_KEY); } catch (err) { /* ignore */ }
      $('entryAmount').value = '';
      renderAll();
      setStatus('All entries and saved settings cleared from this browser.', false);
    });

    window.addEventListener('resize', function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function () { renderChart(); }, 120);
    });
  }

  /* ---------- init ---------- */
  var drawHoverRefs = null;
  loadState();
  bind();
  $('entryDate').value = toLocalInput(Date.now());
  renderAll();

  /* expose a tiny read-only hook for automated checks */
  window.__doseLogHalfLife = {
    getState: function () { return JSON.parse(JSON.stringify(state)); }
  };
})();
