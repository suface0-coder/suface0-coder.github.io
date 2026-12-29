/* DoseLog — privacy-safe GA4 event helper.
   Only the allowlisted strings below can ever be sent.
   No user-entered number, amount, date, or health value is accepted as a parameter. */
(function (w) {
  'use strict';

  var TOOLS = { half_life: 1, cost_supply: 1, unit_converter: 1 };
  var ACTIONS = { add_entry: 1, load_example: 1, save: 1, calculate: 1, mode_switch: 1 };
  var GUIDES = {
    'glp1-half-life-how-it-works': 1,
    'how-to-track-pen-supply-expiration': 1,
    'mg-ml-units-conversion-math': 1,
    'how-to-budget-monthly-glp1-cost': 1,
    'glp1-shot-day-log-template': 1
  };

  function send(name, params) {
    if (typeof w.gtag !== 'function') return;
    try { w.gtag('event', name, params); } catch (err) { /* analytics is optional */ }
  }

  w.DoseTrack = {
    calc: function (tool, action) {
      if (TOOLS[tool] !== 1 || ACTIONS[action] !== 1) return;
      send('calc_interact', { tool: tool, action: action });
    },
    csv: function (tool) {
      if (tool !== 'half_life') return;
      send('csv_export', { tool: tool });
    },
    guide: function (slug) {
      if (GUIDES[slug] !== 1) return;
      send('guide_widget_used', { guide: slug });
    },
    launchAlert: function () {
      send('launch_alert_click', {});
    }
  };

  /* Launch-alert mailto link on the home page */
  if (typeof document !== 'undefined') {
    document.addEventListener('click', function (ev) {
      var t = ev.target;
      var a = t && t.closest ? t.closest('a[href^="mailto:suface0@gmail.com?subject=DoseLog%20Launch%20Alert"]') : null;
      if (a) w.DoseTrack.launchAlert();
    });
  }
})(typeof window !== 'undefined' ? window : this);
