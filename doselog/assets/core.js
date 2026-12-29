/* DoseLog web calculators — pure arithmetic core.
   No network, no storage, no side effects. Exposes window.DoseCore for pages and tests. */
(function (global) {
  'use strict';

  var MS_PER_HOUR = 3600000;
  var MS_PER_DAY = 86400000;
  var DAYS_PER_MONTH = 30.4375; /* 365.25 / 12 */
  var DAYS_PER_YEAR = 365.25;

  /* Published reference elimination half-life approximations (hours).
     These are reference values for arithmetic only — not clinical blood levels
     and not dosing guidance. Individual values vary. */
  var HALF_LIFE_PRESETS = [
    { key: 'semaglutide', label: 'Semaglutide — reference ~168 h (about 7 days)', hours: 168 },
    { key: 'tirzepatide', label: 'Tirzepatide — reference ~120 h (about 5 days)', hours: 120 },
    { key: 'dulaglutide', label: 'Dulaglutide — reference ~112 h (about 4.7 days)', hours: 112 },
    { key: 'liraglutide', label: 'Liraglutide — reference ~13 h', hours: 13 }
  ];

  function isNum(v) { return typeof v === 'number' && isFinite(v); }
  function toPositive(v) { var n = Number(v); return isFinite(n) && n > 0 ? n : NaN; }
  function toNonNegative(v) { var n = Number(v); return isFinite(n) && n >= 0 ? n : NaN; }

  /* Estimated level from a list of {timeMs, amount} entries using simple
     1-compartment exponential decay:
       level(t) = Σ amount_i * 0.5 ^ ((t - t_i) / halfLifeHours)   for t >= t_i
     Amounts are in whatever numeric unit the user typed. */
  function levelAt(entries, halfLifeHours, atMs) {
    var hl = toPositive(halfLifeHours);
    if (!isNum(hl) || !entries || !entries.length || !isFinite(atMs)) return 0;
    var sum = 0;
    for (var i = 0; i < entries.length; i++) {
      var e = entries[i];
      var amt = Number(e.amount);
      if (!isFinite(amt) || amt <= 0) continue;
      var dtH = (atMs - Number(e.timeMs)) / MS_PER_HOUR;
      if (dtH < 0) continue;
      sum += amt * Math.pow(0.5, dtH / hl);
    }
    return sum;
  }

  function sampleCurve(entries, halfLifeHours, startMs, endMs, steps) {
    var out = [];
    var n = Math.max(2, (steps | 0) || 240);
    for (var i = 0; i <= n; i++) {
      var t = startMs + (endMs - startMs) * i / n;
      out.push({ timeMs: t, level: levelAt(entries, halfLifeHours, t) });
    }
    return out;
  }

  /* Peak estimated level inside [startMs, endMs]. Between entries the model only decays,
     so maxima occur at an entry time or at the window start. */
  function peakInWindow(entries, halfLifeHours, startMs, endMs) {
    var best = { timeMs: startMs, level: levelAt(entries, halfLifeHours, startMs) };
    if (!entries) return best;
    for (var i = 0; i < entries.length; i++) {
      var t = Number(entries[i].timeMs);
      if (t < startMs || t > endMs) continue;
      var v = levelAt(entries, halfLifeHours, t);
      if (v > best.level) best = { timeMs: t, level: v };
    }
    return best;
  }

  /* Single amount remaining after elapsed hours. */
  function decayAmount(amount, hoursElapsed, halfLifeHours) {
    var a = toPositive(amount), h = toNonNegative(hoursElapsed), hl = toPositive(halfLifeHours);
    if (!isNum(a) || !isNum(h) || !isNum(hl)) return NaN;
    return a * Math.pow(0.5, h / hl);
  }

  /* Supply & cost arithmetic.
     packCost        — cost of one pack / pen / vial purchase
     unitsPerPack    — how many pens / vials / cartridges are in that purchase
     mgPerUnit       — total mg in each pen / vial
     weeklyMg        — the user's own entered weekly amount (mg)
     startMs         — supply start date (ms, local) */
  function supplySummary(p) {
    var cost = toNonNegative(p.packCost);
    var units = toPositive(p.unitsPerPack);
    var mgPerUnit = toPositive(p.mgPerUnit);
    var weeklyMg = toPositive(p.weeklyMg);
    var startMs = Number(p.startMs);
    if (!isNum(cost) || !isNum(units) || !isNum(mgPerUnit) || !isNum(weeklyMg) || !isFinite(startMs)) {
      return null;
    }
    var totalMg = units * mgPerUnit;
    var weeks = totalMg / weeklyMg;
    var days = weeks * 7;
    var perDay = cost / days;
    return {
      totalMg: totalMg,
      weeks: weeks,
      days: days,
      costPerDay: perDay,
      costPerWeek: cost / weeks,
      costPerMonth: perDay * DAYS_PER_MONTH,
      costPerYear: perDay * DAYS_PER_YEAR,
      refillMs: startMs + days * MS_PER_DAY
    };
  }

  /* Pure unit arithmetic. */
  function mgToMl(mg, mgPerMl) {
    var a = toNonNegative(mg), c = toPositive(mgPerMl);
    if (!isNum(a) || !isNum(c)) return NaN;
    return a / c;
  }
  function mlToMg(ml, mgPerMl) {
    var v = toNonNegative(ml), c = toPositive(mgPerMl);
    if (!isNum(v) || !isNum(c)) return NaN;
    return v * c;
  }
  function mlToUnits(ml) {
    var v = toNonNegative(ml);
    return isNum(v) ? v * 100 : NaN; /* U-100: 100 units per 1 mL */
  }
  function unitsToMl(units) {
    var u = toNonNegative(units);
    return isNum(u) ? u / 100 : NaN;
  }

  global.DoseCore = {
    HALF_LIFE_PRESETS: HALF_LIFE_PRESETS,
    MS_PER_HOUR: MS_PER_HOUR,
    MS_PER_DAY: MS_PER_DAY,
    DAYS_PER_MONTH: DAYS_PER_MONTH,
    DAYS_PER_YEAR: DAYS_PER_YEAR,
    levelAt: levelAt,
    sampleCurve: sampleCurve,
    peakInWindow: peakInWindow,
    decayAmount: decayAmount,
    supplySummary: supplySummary,
    mgToMl: mgToMl,
    mlToMg: mlToMg,
    mlToUnits: mlToUnits,
    unitsToMl: unitsToMl
  };
})(typeof window !== 'undefined' ? window : this);
