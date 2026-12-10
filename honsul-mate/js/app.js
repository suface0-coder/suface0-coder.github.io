/* ══════════════════════════════════════════════════════════
   짠! 오늘의 혼술 — app.js
   순수 바닐라 JS · 서버/빌드 없음 · Android WebView 패키징 가능
   ══════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  var CFG = window.APP_CONFIG || {};
  var D = window.APP_DATA;
  var LS_KEY = 'honsulMate.v1';
  var DECAY = 0.0145;      // 시간당 혈중알코올농도 감소(%)
  var WIDMARK_R = 0.7;     // Widmark 계수(근사)
  var BAC_MAX = 0.15;      // 게이지 최대

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var pad2 = function (n) { return (n < 10 ? '0' : '') + n; };
  var dateKey = function (d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); };
  var todayKey = function () { return dateKey(new Date()); };
  var DOW = ['일', '월', '화', '수', '목', '금', '토'];

  /* ── 상태 ─────────────────────────────────────────────── */
  var defaultState = {
    v: 1,
    drink: 'soju',
    buddy: 'minsu',
    unlocked: {},          // { seoyeon: '2026-12-10', ... }
    weight: (CFG && CFG.weightDefault) || 70,
    sound: true,
    log: []                // [{ t: epoch ms, g: 알코올 g, drink: 'soju' }]
  };
  var state = loadState();
  var view = 'home';
  var wheelRot = 0;
  var wheelSpinning = false;
  var quizIndex = 0;
  var quizAnswer = null;   // 'a' | 'b'
  var adTimer = null;
  var adTarget = null;
  var adOrigin = 'home';
  var toastTimer = null;
  var typeToken = 0;
  var lastTalk = {};
  var lastInteraction = Date.now();
  var calY = new Date().getFullYear();
  var calM = new Date().getMonth();
  var selectedDay = todayKey();

  function loadState() {
    var s = {};
    try {
      var raw = localStorage.getItem(LS_KEY);
      if (raw) s = JSON.parse(raw) || {};
    } catch (e) { s = {}; }
    var out = Object.assign({}, defaultState, s);
    out.unlocked = s.unlocked || {};
    out.log = Array.isArray(s.log) ? s.log.filter(isValidEntry) : [];
    out.weight = clampNum(out.weight, 35, 150, defaultState.weight);
    return out;
  }
  function isValidEntry(e) {
    return e && typeof e.t === 'number' && typeof e.g === 'number' && e.t > 0;
  }
  function clampNum(v, lo, hi, fallback) {
    var n = Number(v);
    if (!isFinite(n)) return fallback;
    return Math.min(hi, Math.max(lo, n));
  }
  function save() {
    try { localStorage.setItem(LS_KEY, JSON.stringify(state)); } catch (e) { /* 저장 공간 없음 */ }
  }

  /* ── 조회 헬퍼 ────────────────────────────────────────── */
  function drinkById(id) {
    for (var i = 0; i < D.drinks.length; i++) if (D.drinks[i].id === id) return D.drinks[i];
    return D.drinks[0];
  }
  function buddyById(id) {
    for (var i = 0; i < D.buddies.length; i++) if (D.buddies[i].id === id) return D.buddies[i];
    return D.buddies[0];
  }
  function isUnlocked(b) {
    if (b.free) return true;
    return state.unlocked[b.id] === todayKey();
  }
  function currentBuddy() { return buddyById(state.buddy); }

  function pickLine(list, key) {
    if (!list || !list.length) return '';
    if (list.length === 1) return list[0];
    var last = lastTalk[key];
    var line = list[Math.floor(Math.random() * list.length)];
    var guard = 0;
    while (line === last && guard++ < 8) line = list[Math.floor(Math.random() * list.length)];
    lastTalk[key] = line;
    return line;
  }

  // 한글 조사 처리: 받침 유무에 따라 '을/를', '과/와' 선택
  function hasBatchim(word) {
    if (!word) return false;
    var code = word.charCodeAt(word.length - 1);
    if (code < 0xac00 || code > 0xd7a3) return false;
    return (code - 0xac00) % 28 !== 0;
  }
  function josa(word, withBatchim, withoutBatchim) {
    return word + (hasBatchim(word) ? withBatchim : withoutBatchim);
  }

  /* ── 알코올 계산 ──────────────────────────────────────── */
  function todayEntries() {
    var tk = todayKey();
    return state.log.filter(function (e) { return dateKey(new Date(e.t)) === tk; });
  }
  function todayGlasses() { return todayEntries().length; }
  function todayCost() {
    return todayEntries().reduce(function (sum, e) { return sum + drinkById(e.drink).price; }, 0);
  }
  function bacNow() {
    var now = Date.now();
    var bac = 0;
    var zeroAt = 0;
    for (var i = 0; i < state.log.length; i++) {
      var e = state.log[i];
      var hours = (now - e.t) / 3600000;
      if (hours < 0) continue;
      var peak = (e.g / (state.weight * 1000 * WIDMARK_R)) * 100;
      var rem = peak - DECAY * hours;
      if (rem > 0) bac += rem;
      var zt = e.t + (peak / DECAY) * 3600000;
      if (zt > zeroAt) zeroAt = zt;
    }
    var remain = Math.max(0, zeroAt - now);
    return { bac: Math.max(0, bac), zeroAt: zeroAt, remain: remain };
  }
  function levelIndex(bac) {
    if (bac < 0.02) return 0;
    if (bac < 0.05) return 1;
    if (bac < 0.09) return 2;
    if (bac < 0.15) return 3;
    return 4;
  }
  function fmtDur(ms) {
    if (ms <= 0) return '0분';
    var min = Math.ceil(ms / 60000);
    if (min < 60) return min + '분';
    var h = Math.floor(min / 60);
    var m = min % 60;
    if (h >= 24) return Math.floor(h / 24) + '일 ' + (h % 24) + '시간';
    return h + '시간' + (m ? ' ' + m + '분' : '');
  }
  function fmtClock(ts) {
    var d = new Date(ts);
    var now = new Date();
    var same = dateKey(d) === dateKey(now);
    var tomorrow = new Date(now.getTime() + 86400000);
    var label = same ? '오늘' : (dateKey(d) === dateKey(tomorrow) ? '내일' : (d.getMonth() + 1) + '/' + d.getDate());
    return label + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }
  function wait(ms) { return new Promise(function (res) { setTimeout(res, ms); }); }

  /* ── 토스트 ───────────────────────────────────────────── */
  function toast(msg, ms) {
    var el = $('#toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('is-on'); }, ms || 2200);
  }

  /* ── 말풍선 타이핑 ────────────────────────────────────── */
  function speak(text) {
    var textEl = $('#bubbleText');
    var bubble = $('#bubble');
    if (!textEl || !bubble) return;
    var token = ++typeToken;
    textEl.textContent = '';
    bubble.classList.add('is-typing');
    var i = 0;
    (function step() {
      if (token !== typeToken) return;
      if (i >= text.length) { bubble.classList.remove('is-typing'); return; }
      i += 1;
      textEl.textContent = text.slice(0, i);
      setTimeout(step, 17 + Math.random() * 20);
    })();
  }
  function speakNow(text) {
    var textEl = $('#bubbleText');
    var bubble = $('#bubble');
    typeToken++;
    if (textEl) textEl.textContent = text;
    if (bubble) bubble.classList.remove('is-typing');
  }

  /* ── 효과음 (Web Audio 합성) ──────────────────────────── */
  var audioCtx = null;
  function getCtx() {
    if (audioCtx) return audioCtx;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try { audioCtx = new AC(); } catch (e) { audioCtx = null; }
    return audioCtx;
  }
  function playClink() {
    if (!state.sound) return;
    var ctx = getCtx();
    if (!ctx) return;
    if (ctx.state === 'suspended') { ctx.resume().catch(function () {}); }
    var t0 = ctx.currentTime + 0.005;
    var freq = [2420, 3180, 4720];
    for (var i = 0; i < freq.length; i++) {
      var osc = ctx.createOscillator();
      var gain = ctx.createGain();
      osc.type = i === 0 ? 'triangle' : 'sine';
      osc.frequency.value = freq[i] * (0.985 + Math.random() * 0.03);
      gain.gain.setValueAtTime(0, t0);
      gain.gain.linearRampToValueAtTime(0.2 / (i + 1), t0 + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.32 + i * 0.06);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.55);
    }
    // 유리 부딪히는 노이즈
    var dur = 0.11;
    var buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
    var data = buf.getChannelData(0);
    for (var j = 0; j < data.length; j++) {
      data[j] = (Math.random() * 2 - 1) * Math.pow(1 - j / data.length, 3.2);
    }
    var src = ctx.createBufferSource();
    src.buffer = buf;
    var bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 3300;
    bp.Q.value = 0.9;
    var ng = ctx.createGain();
    ng.gain.value = 0.17;
    src.connect(bp); bp.connect(ng); ng.connect(ctx.destination);
    src.start(t0);
  }
  function vibrate(ms) {
    if (navigator.vibrate) { try { navigator.vibrate(ms || 18); } catch (e) {} }
  }

  /* ── 짠! 이펙트 ───────────────────────────────────────── */
  function clinkFx() {
    var layer = $('#fxLayer');
    var app = $('#app');
    if (!layer) return;
    var frag = document.createDocumentFragment();
    var ring = document.createElement('div');
    ring.className = 'fx-ring';
    frag.appendChild(ring);
    var word = document.createElement('div');
    word.className = 'fx-word';
    word.textContent = '짠!';
    frag.appendChild(word);
    for (var i = 0; i < 12; i++) {
      var sp = document.createElement('div');
      sp.className = 'fx-spark';
      var ang = (Math.PI * 2 * i) / 12 + Math.random() * 0.3;
      var dist = 90 + Math.random() * 70;
      sp.style.setProperty('--dx', Math.cos(ang) * dist + 'px');
      sp.style.setProperty('--dy', Math.sin(ang) * dist + 'px');
      sp.style.background = i % 3 === 0 ? '#ff9fbc' : (i % 3 === 1 ? '#ffd98a' : '#c9a6ff');
      frag.appendChild(sp);
    }
    layer.appendChild(frag);
    if (app) {
      app.classList.remove('flash');
      void app.offsetWidth;
      app.classList.add('flash');
    }
    setTimeout(function () {
      while (layer.firstChild) layer.removeChild(layer.firstChild);
    }, 900);
  }

  /* ── 홈: 주종 ─────────────────────────────────────────── */
  function renderDrinks() {
    var row = $('#drinkRow');
    if (!row) return;
    row.innerHTML = '';
    D.drinks.forEach(function (d) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'drink' + (state.drink === d.id ? ' is-on' : '');
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', state.drink === d.id ? 'true' : 'false');
      b.setAttribute('aria-label', d.name + ' ' + d.abv + '도');
      b.dataset.id = d.id;
      b.innerHTML = '<span class="d-emoji">' + d.emoji + '</span><span class="d-name">' + d.name + '</span>';
      b.addEventListener('click', function () {
        if (state.drink === d.id) return;
        state.drink = d.id;
        save();
        lastInteraction = Date.now();
        renderDrinks();
        var meta = $('#drinkMeta');
        if (meta) meta.textContent = d.name + ' · ' + d.abv + '도';
        toast(d.name + ' 선택! ' + d.tagline);
        syncRouletteDrink();
      });
      row.appendChild(b);
    });
    var meta = $('#drinkMeta');
    if (meta) meta.textContent = drinkById(state.drink).name + ' · ' + drinkById(state.drink).abv + '도';
  }

  /* ── 홈: 술친구 ───────────────────────────────────────── */
  function renderBuddies() {
    var b = currentBuddy();
    var av = $('#buddyAvatar');
    var nameEl = $('#buddyName');
    var tagEl = $('#buddyTag');
    var descEl = $('#buddyDesc');
    var unlockBtn = $('#adUnlockBtn');
    if (av) {
      av.textContent = b.emoji;
      av.style.background = 'linear-gradient(160deg, ' + hexA(b.tone, 0.32) + ', rgba(255,255,255,0.04))';
      av.style.borderColor = hexA(b.tone, 0.42);
      av.style.boxShadow = '0 0 22px -6px ' + hexA(b.tone, 0.55);
    }
    if (nameEl) nameEl.textContent = b.name;
    if (tagEl) {
      tagEl.textContent = b.free ? '기본 무료' : (isUnlocked(b) ? '오늘 해제됨' : '광고 보면 오늘 무료');
      tagEl.style.color = b.free ? '#ffd9e7' : (isUnlocked(b) ? '#a8ffe4' : '#ffd9e7');
      tagEl.style.background = b.free ? 'rgba(255,61,129,0.18)' : (isUnlocked(b) ? 'rgba(62,230,176,0.14)' : 'rgba(255,61,129,0.18)');
      tagEl.style.borderColor = b.free ? 'rgba(255,61,129,0.35)' : (isUnlocked(b) ? 'rgba(62,230,176,0.35)' : 'rgba(255,61,129,0.35)');
    }
    if (descEl) descEl.textContent = b.desc;
    if (unlockBtn) unlockBtn.hidden = isUnlocked(b);

    var row = $('#buddyRow');
    if (!row) return;
    row.innerHTML = '';
    D.buddies.forEach(function (bb) {
      var locked = !isUnlocked(bb);
      var el = document.createElement('button');
      el.type = 'button';
      el.className = 'buddy-pill' + (state.buddy === bb.id ? ' is-on' : '') + (locked ? ' is-locked' : '');
      el.setAttribute('role', 'radio');
      el.setAttribute('aria-checked', state.buddy === bb.id ? 'true' : 'false');
      el.innerHTML =
        (locked ? '<span class="lock-dot">🔒</span>' : '') +
        '<span class="bp-emoji">' + bb.emoji + '</span>' +
        '<span><span class="bp-name">' + bb.short + '</span><br>' +
        '<span class="bp-state">' + (locked ? '광고 보고 열기' : (bb.free ? '무료' : '해제됨')) + '</span></span>';
      el.addEventListener('click', function () { selectBuddy(bb.id); });
      row.appendChild(el);
    });
  }
  function selectBuddy(id) {
    var b = buddyById(id);
    lastInteraction = Date.now();
    if (!isUnlocked(b)) { openAd(b.id); return; }
    state.buddy = id;
    save();
    renderBuddies();
    speak(pickLine(b.greeting, 'greet-' + id));
    vibrate(10);
  }
  function hexA(hex, a) {
    var h = hex.replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var n = parseInt(h, 16);
    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
  }

  /* ── 홈: 기분 칩 ──────────────────────────────────────── */
  function renderChips() {
    var row = $('#chipRow');
    if (!row) return;
    row.innerHTML = '';
    D.moods.forEach(function (m) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip';
      b.dataset.id = m.id;
      b.innerHTML = '<span>' + m.emoji + '</span>' + m.label;
      b.addEventListener('click', function () {
        lastInteraction = Date.now();
        $$('.chip').forEach(function (c) { c.classList.toggle('is-on', c === b); });
        var buddy = currentBuddy();
        speak(pickLine(buddy.moods[m.id], 'mood-' + buddy.id + '-' + m.id));
        vibrate(12);
      });
      row.appendChild(b);
    });
  }

  /* ── 홈: 짠! ──────────────────────────────────────────── */
  function clink() {
    lastInteraction = Date.now();
    var d = drinkById(state.drink);
    var g = d.ml * (d.abv / 100) * 0.789;
    state.log.push({ t: Date.now(), g: Math.round(g * 100) / 100, drink: d.id });
    trimLog();
    save();
    playClink();
    vibrate(22);
    clinkFx();
    updateTimer();
    if (view === 'log') renderLog();
    var buddy = currentBuddy();
    var bac = bacNow().bac;
    var lv = levelIndex(bac);
    speak(pickLine(buddy.levels[lv], 'lvl-' + buddy.id + '-' + lv));
    var n = todayGlasses();
    if (n === 3) toast('벌써 3잔! 물 한 잔 곁들일까요? 💧');
    else if (n === 5) toast('5잔째… 오늘 안주는 드셨나요? 🥨');
    else if (n === 7) toast('7잔! 이제 잔 내려놓을 시간이에요 🚕');
    else if (n === 1) toast('첫 잔 완료! 타이머가 시작됐어요 ⏳');
  }
  function trimLog() {
    var cutoff = Date.now() - 400 * 86400000;
    state.log = state.log.filter(function (e) { return e.t >= cutoff; }).slice(-3000);
  }

  /* ── 타이머 표시 ──────────────────────────────────────── */
  function updateTimer() {
    var info = bacNow();
    var badge = $('#bacBadge');
    var fill = $('#gaugeFill');
    var n = todayGlasses();
    if (badge) {
      badge.textContent = info.bac.toFixed(3) + '%';
      badge.className = 'badge' + (info.bac >= 0.09 ? ' lv3' : (info.bac >= 0.05 ? ' lv2' : (info.bac >= 0.02 ? ' lv1' : '')));
    }
    if (fill) fill.style.width = Math.min(100, (info.bac / BAC_MAX) * 100) + '%';
    var gEl = $('#todayGlasses');
    if (gEl) gEl.textContent = n + '잔';
    var sEl = $('#soberAt');
    if (sEl) sEl.textContent = n ? fmtClock(info.zeroAt) : '—';
    var rEl = $('#remainTime');
    if (rEl) rEl.textContent = n ? fmtDur(info.remain) : '—';
    var note = $('#timerNote');
    if (note) {
      if (!n) {
        note.innerHTML = '첫 잔을 들면 분해 시간을 계산해 드려요. (몸무게 <span>' + state.weight + '</span>kg 기준)';
      } else if (info.bac >= 0.08) {
        note.innerHTML = '지금은 운전하면 안 되는 수치예요. 물을 마시고 꼭 쉬세요. (몸무게 <span>' + state.weight + '</span>kg 기준)';
      } else if (info.bac >= 0.03) {
        note.innerHTML = '면허정지 기준(0.03%)을 넘었어요. 오늘은 운전하지 마세요.';
      } else {
        note.innerHTML = '혈중알코올농도 <span>' + info.bac.toFixed(3) + '%</span> · 개인차가 큰 추정치예요.';
      }
    }
    var wNote = $('#weightNote');
    if (wNote) wNote.textContent = state.weight;
    renderTodayLabel();
  }
  function renderTodayLabel() {
    var el = $('#todayLabel');
    if (!el) return;
    var d = new Date();
    var label = (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + DOW[d.getDay()] + '요일';
    var streak = streakDays();
    if (streak >= 2) label += ' · ' + streak + '일 연속 혼술 🍻';
    else if (todayGlasses() > 0) label += ' · 오늘 ' + todayGlasses() + '잔';
    el.textContent = label;
  }
  function streakDays() {
    var set = {};
    state.log.forEach(function (e) { set[dateKey(new Date(e.t))] = true; });
    var d = new Date();
    var n = 0;
    if (!set[dateKey(d)]) d.setDate(d.getDate() - 1);
    while (set[dateKey(d)] && n < 400) {
      n += 1;
      d.setDate(d.getDate() - 1);
    }
    return n;
  }

  /* ── 보상형 광고 ──────────────────────────────────────── */
  function openAd(targetId) {
    var b = buddyById(targetId);
    adTarget = targetId;
    adOrigin = view;
    lastInteraction = Date.now();
    var modal = $('#adModal');
    var claim = $('#adClaimBtn');
    var fill = $('#adProgressFill');
    var count = $('#adCount');
    var note = $('#adNote');
    if (!modal) return;
    modal.hidden = false;
    if (claim) { claim.disabled = true; claim.textContent = '광고 보는 중…'; }
    if (fill) fill.style.width = '0%';
    if (count) count.textContent = '광고 준비 중…';
    if (note) note.textContent = '광고를 끝까지 보면 오늘 하루 ' + josa(b.short, '을', '를') + ' 만날 수 있어요. (하루가 지나면 다시 광고)';

    // 네이티브(WebView) AdMob 연동 지점 — 있으면 네이티브에 위임
    if (window.AndroidAd && typeof window.AndroidAd.showRewarded === 'function') {
      try { window.AndroidAd.showRewarded(targetId); return; } catch (e) {}
    }

    var total = (CFG.ad && CFG.ad.demoSeconds) || 5;
    var step = 0;
    clearInterval(adTimer);
    if (count) count.textContent = '광고 재생 중… ' + total + '초';
    adTimer = setInterval(function () {
      step += 1;
      var left = Math.max(0, total - step);
      if (fill) fill.style.width = Math.min(100, (step / total) * 100) + '%';
      if (count) count.textContent = left > 0 ? '광고 재생 중… ' + left + '초' : '광고 시청 완료!';
      if (left <= 0) {
        clearInterval(adTimer);
        adTimer = null;
        if (claim) { claim.disabled = false; claim.textContent = '오늘 무료로 열기 🍻'; }
      }
    }, 1000);
  }
  function closeAd() {
    clearInterval(adTimer);
    adTimer = null;
    var modal = $('#adModal');
    if (modal) modal.hidden = true;
    adTarget = null;
  }
  function completeAd(targetId) {
    var id = targetId || adTarget;
    if (!id) return;
    state.unlocked[id] = todayKey();
    var fromHome = adOrigin === 'home';
    if (fromHome) state.buddy = id;
    save();
    closeAd();
    renderBuddies();
    renderQuiz();
    vibrate(25);
    var b = buddyById(id);
    if (fromHome) speak(pickLine(b.greeting, 'greet-' + id));
    toast(josa(b.short, '과', '와') + ' 함께하는 하루! 🍻');
  }
  // 네이티브 AdMob 콜백 (Android WebView)
  window.onRewardedAdComplete = function (id) { completeAd(id); };
  window.onRewardedAdFailed = function () {
    toast('광고를 불러오지 못했어요. 잠시 뒤 다시 시도해 주세요.');
    closeAd();
  };

  /* ── 화면 전환 ────────────────────────────────────────── */
  function setView(next) {
    view = next;
    $$('.screen').forEach(function (s) {
      s.classList.toggle('is-active', s.id === 'view-' + next);
    });
    $$('.tab').forEach(function (t) {
      var on = t.dataset.view === next;
      t.classList.toggle('is-active', on);
      t.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    if (next === 'log') renderLog();
    if (next === 'games') { renderQuiz(); syncRouletteDrink(); }
    lastInteraction = Date.now();
  }

  /* ── 밸런스 게임 ──────────────────────────────────────── */
  function pctFor(q, opt) {
    var s = q.id + opt;
    var h = 0;
    for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 9973;
    return 32 + (h % 37); // 32~68
  }
  function renderQuiz() {
    var q = D.balance[quizIndex % D.balance.length];
    var num = $('#quizNum');
    var qEl = $('#quizQ');
    var opts = $('#quizOpts');
    var result = $('#quizResult');
    var prog = $('#balanceProgress');
    if (!q || !opts) return;
    if (num) num.textContent = 'Q' + (quizIndex + 1);
    if (qEl) qEl.textContent = q.q;
    if (prog) prog.textContent = (quizIndex + 1) + ' / ' + D.balance.length;
    if (result) result.hidden = quizAnswer === null;
    opts.innerHTML = '';
    ['a', 'b'].forEach(function (key, idx) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'opt-btn' + (quizAnswer === key ? ' is-picked' : '');
      btn.dataset.key = key;
      btn.innerHTML = '<span class="opt-key">' + (idx === 0 ? 'A' : 'B') + '</span><span>' + q[key].text + '</span>';
      btn.addEventListener('click', function () { answerQuiz(key); });
      opts.appendChild(btn);
    });
    if (quizAnswer) renderQuizResult(q, quizAnswer);
  }
  function answerQuiz(key) {
    quizAnswer = key;
    lastInteraction = Date.now();
    vibrate(12);
    $$('#quizOpts .opt-btn').forEach(function (b) {
      b.classList.toggle('is-picked', b.dataset.key === key);
    });
    var q = D.balance[quizIndex % D.balance.length];
    var result = $('#quizResult');
    if (result) result.hidden = false;
    renderQuizResult(q, key);
  }
  function renderQuizResult(q, key) {
    var pa = pctFor(q, 'a');
    var pb = 100 - pa;
    var myPct = key === 'a' ? pa : pb;
    var box = $('#percentBox');
    if (box) {
      box.innerHTML =
        '<div class="pct-row"><span>A · ' + q.a.text + '</span><strong>' + pa + '%</strong></div>' +
        '<div class="pct-bar"><div class="pct-a" style="width:' + pa + '%"></div><div class="pct-b" style="width:' + pb + '%"></div></div>' +
        '<div class="pct-row" style="margin-top:6px"><span>B · ' + q.b.text + '</span><strong>' + pb + '%</strong></div>' +
        '<div class="pct-row" style="margin-top:10px"><span>내 선택과 같은 쪽</span><strong style="color:#ffb6cf">' + myPct + '%</strong></div>';
    }
    var cbox = $('#commentBox');
    if (!cbox) return;
    cbox.innerHTML = '';
    var lineKey = { minsu: 'm', seoyeon: 's', junho: 'j' };
    D.buddies.forEach(function (b) {
      var locked = !isUnlocked(b);
      var el = document.createElement('div');
      el.className = 'cmt' + (locked ? ' is-locked' : '');
      var txt = locked ? '오늘은 잠겨 있어요. 광고를 보면 ' + b.short + '의 한줄평이 열려요.' : (q[key][lineKey[b.id]] || '');
      el.innerHTML =
        '<span class="cmt-av">' + b.emoji + '</span>' +
        '<div class="cmt-body"><div class="cmt-name">' + b.short + ' · ' +
        (locked ? '잠김' : (b.free ? '무료' : '오늘 해제됨')) + '</div>' +
        '<div class="cmt-text">' + txt + '</div></div>';
      if (locked) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'cmt-lock-btn';
        btn.textContent = '🔓 광고 보고 한줄평 열기';
        btn.addEventListener('click', function () { openAd(b.id); });
        el.querySelector('.cmt-body').appendChild(btn);
      }
      cbox.appendChild(el);
    });
  }

  /* ── 안주 룰렛 ────────────────────────────────────────── */
  function wheelPt(r, deg) {
    var rad = ((deg - 90) * Math.PI) / 180;
    return [120 + r * Math.cos(rad), 120 + r * Math.sin(rad)];
  }
  function buildWheel(drinkId) {
    var svg = $('#wheel');
    if (!svg) return;
    var items = D.anju[drinkId] || D.anju.soju;
    var tone = drinkById(drinkId).tone;
    var N = items.length;
    var seg = 360 / N;
    var parts = ['<circle cx="120" cy="120" r="112" fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.16)" stroke-width="1.5"/>'];
    var g = ['<g class="wheel-rot" id="wheelRot">'];
    for (var i = 0; i < N; i++) {
      var a0 = i * seg;
      var a1 = a0 + seg;
      var p0 = wheelPt(108, a0);
      var p1 = wheelPt(108, a1);
      var fill = i % 2 === 0 ? hexA(tone, 0.3) : 'rgba(255,255,255,0.065)';
      g.push('<path d="M120 120 L' + p0[0].toFixed(2) + ' ' + p0[1].toFixed(2) +
        ' A108 108 0 0 1 ' + p1[0].toFixed(2) + ' ' + p1[1].toFixed(2) +
        ' Z" fill="' + fill + '" stroke="rgba(10,6,16,0.85)" stroke-width="1"/>');
      var mid = a0 + seg / 2;
      var lp = wheelPt(71, mid);
      g.push('<text x="' + lp[0].toFixed(1) + '" y="' + lp[1].toFixed(1) +
        '" text-anchor="middle" dominant-baseline="middle" font-size="8.4" font-weight="700" fill="#fdf6ff" style="letter-spacing:-0.3px">' +
        (items[i].w || items[i].name) + '</text>');
    }
    g.push('</g>');
    svg.innerHTML = parts.join('') + g.join('') + '<circle cx="120" cy="120" r="40" fill="#0d0716" stroke="rgba(255,255,255,0.18)"/>';
  }
  function syncRouletteDrink() {
    var d = drinkById(state.drink);
    var a = $('#rouletteDrink');
    var b = $('#rouletteDrinkName');
    if (a) a.textContent = d.name + ' 맞춤';
    if (b) b.textContent = d.name;
    wheelRot = 0;
    buildWheel(d.id);
    var res = $('#rouletteResult');
    if (res) res.hidden = true;
  }
  function spinWheel() {
    if (wheelSpinning) return;
    var svg = $('#wheel');
    var rot = $('#wheelRot');
    var items = D.anju[state.drink] || D.anju.soju;
    if (!svg || !rot) return;
    wheelSpinning = true;
    lastInteraction = Date.now();
    vibrate(15);
    var btn = $('#spinBtn');
    if (btn) { btn.disabled = true; btn.textContent = '돌아가는 중'; }
    var idx = Math.floor(Math.random() * items.length);
    var seg = 360 / items.length;
    var desired = (360 - (idx * seg + seg / 2)) % 360;
    var current = ((wheelRot % 360) + 360) % 360;
    var add = ((desired - current) % 360 + 360) % 360;
    var jitter = (Math.random() - 0.5) * seg * 0.5;
    wheelRot = wheelRot + 360 * 5 + add + jitter;
    rot.style.transform = 'rotate(' + wheelRot + 'deg)';
    var res = $('#rouletteResult');
    if (res) res.hidden = true;
    setTimeout(function () {
      var item = items[idx];
      var kind = $('#anjuKind');
      var name = $('#anjuName');
      var note = $('#anjuNote');
      if (kind) kind.textContent = item.kind + ' 추천';
      if (name) name.textContent = item.name;
      if (note) note.textContent = item.note;
      if (res) res.hidden = false;
      wheelSpinning = false;
      if (btn) { btn.disabled = false; btn.textContent = '돌리기'; }
      updateWheelHint();
      playChime(0.55);
    }, 3500);
  }
  function updateWheelHint() {}
  function playChime(vol) {
    if (!state.sound) return;
    var ctx = getCtx();
    if (!ctx) return;
    var t0 = ctx.currentTime;
    [880, 1174.7, 1568].forEach(function (f, i) {
      var o = ctx.createOscillator();
      var g = ctx.createGain();
      o.type = 'sine';
      o.frequency.value = f;
      g.gain.setValueAtTime(0, t0 + i * 0.07);
      g.gain.linearRampToValueAtTime((vol || 0.5) * 0.12, t0 + i * 0.07 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + i * 0.07 + 0.4);
      o.connect(g); g.connect(ctx.destination);
      o.start(t0 + i * 0.07); o.stop(t0 + i * 0.07 + 0.45);
    });
  }

  /* ── 내 술기록 ────────────────────────────────────────── */
  function logByDate() {
    var map = {};
    state.log.forEach(function (e) {
      var k = dateKey(new Date(e.t));
      (map[k] = map[k] || []).push(e);
    });
    return map;
  }
  function renderLog() {
    var map = logByDate();
    var monthPrefix = calY + '-' + pad2(calM + 1);
    var glasses = 0, cost = 0, days = 0;
    var drinkCount = {};
    Object.keys(map).forEach(function (k) {
      if (k.indexOf(monthPrefix) !== 0) return;
      var arr = map[k];
      glasses += arr.length;
      days += 1;
      arr.forEach(function (e) {
        cost += drinkById(e.drink).price;
        drinkCount[e.drink] = (drinkCount[e.drink] || 0) + 1;
      });
    });
    var top = '—';
    var topN = 0;
    Object.keys(drinkCount).forEach(function (id) {
      if (drinkCount[id] > topN) { topN = drinkCount[id]; top = drinkById(id).name; }
    });
    var gEl = $('#sumGlasses');
    if (gEl) gEl.textContent = glasses + '잔';
    var cEl = $('#sumCost');
    if (cEl) cEl.textContent = cost.toLocaleString('ko-KR') + '원';
    var dEl = $('#sumDays');
    if (dEl) dEl.textContent = days + '일';
    var tEl = $('#sumTop');
    if (tEl) tEl.textContent = top;
    var now = new Date();
    var isThisMonth = (calY === now.getFullYear() && calM === now.getMonth());
    var label = $$('.sum-card span')[0];
    if (label) label.textContent = isThisMonth ? '이번 달 잔 수' : (calM + 1) + '월 잔 수';

    var title = $('#calTitle');
    if (title) title.textContent = calY + '년 ' + (calM + 1) + '월';
    renderCalendar(map);
    renderDayDetail(map);
  }
  function renderCalendar(map) {
    var grid = $('#calGrid');
    if (!grid) return;
    grid.innerHTML = '';
    var first = new Date(calY, calM, 1);
    var startDow = first.getDay();
    var lastDate = new Date(calY, calM + 1, 0).getDate();
    var tk = todayKey();
    for (var i = 0; i < startDow; i++) {
      var empty = document.createElement('div');
      empty.className = 'cal-cell is-empty';
      grid.appendChild(empty);
    }
    for (var day = 1; day <= lastDate; day++) {
      var key = calY + '-' + pad2(calM + 1) + '-' + pad2(day);
      var arr = map[key] || [];
      var cell = document.createElement('button');
      cell.type = 'button';
      cell.className = 'cal-cell' + (arr.length ? ' has-drink' : '') +
        (key === tk ? ' is-today' : '') + (key === selectedDay ? ' is-selected' : '');
      cell.dataset.day = key;
      cell.innerHTML = '<span>' + day + '</span>' +
        (arr.length ? '<span class="cnt">' + arr.length + '잔</span>' : '');
      (function (cellKey) {
        cell.addEventListener('click', function () {
          selectedDay = cellKey;
          renderCalendar(map);
          renderDayDetail(map);
        });
      })(key);
      grid.appendChild(cell);
    }
  }
  function renderDayDetail(map) {
    var box = $('#dayDetail');
    if (!box) return;
    if (!selectedDay) { box.hidden = true; box.innerHTML = ''; return; }
    var arr = map[selectedDay] || [];
    var d = new Date(selectedDay + 'T00:00:00');
    if (isNaN(d.getTime())) { box.hidden = true; box.innerHTML = ''; return; }
    var head = (d.getMonth() + 1) + '월 ' + d.getDate() + '일(' + DOW[d.getDay()] + ')';
    if (!arr.length) {
      box.hidden = false;
      box.innerHTML = '<h4>' + head + '</h4><p class="empty">이 날은 기록이 없어요. 오늘 한잔 하러 가볼까요? 🍺</p>';
      return;
    }
    var cost = arr.reduce(function (s, e) { return s + drinkById(e.drink).price; }, 0);
    arr.sort(function (x, y) { return x.t - y.t; });
    var rows = arr.map(function (e, i) {
      var t = new Date(e.t);
      return '<div class="row"><span>' + (i + 1) + '. ' + pad2(t.getHours()) + ':' + pad2(t.getMinutes()) + ' ' +
        drinkById(e.drink).emoji + ' ' + drinkById(e.drink).name + '</span><b>' +
        drinkById(e.drink).price.toLocaleString('ko-KR') + '원</b></div>';
    }).join('');
    box.hidden = false;
    box.innerHTML = '<h4>' + head + ' · ' + arr.length + '잔</h4>' + rows +
      '<div class="row" style="border-top:1px solid rgba(255,255,255,.12);margin-top:6px;padding-top:6px">' +
      '<span>예상 술값</span><b>' + cost.toLocaleString('ko-KR') + '원</b></div>';
  }

  /* ── 공유 ─────────────────────────────────────────────── */
  function shareApp() {
    var b = currentBuddy();
    var n = todayGlasses();
    var text = '오늘 내 혼술 친구는 ' + b.short + '! ' + (n ? n + '잔째 짠 🍻' : '같이 한잔 해요 🍻');
    var url = (CFG.share && CFG.share.url) || location.href;
    if (navigator.share) {
      navigator.share({ title: (CFG.appName || '짠! 오늘의 혼술'), text: text, url: url })
        .catch(function (err) {
          if (err && err.name === 'AbortError') return;
          copyShareText(text + '\n' + url);
        });
      return;
    }
    copyShareText(text + '\n' + url);
  }
  function copyShareText(full) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(full).then(function () {
        toast('초대 문구를 복사했어요. 카톡에 붙여넣기! 💬');
      }).catch(function () { toast('공유가 안 되면 주소를 복사해 주세요.'); });
    } else {
      toast('공유가 안 되면 주소를 복사해 주세요.');
    }
  }

  /* ── 이벤트 연결 ──────────────────────────────────────── */
  function bind() {
    var clinkBtn = $('#clinkBtn');
    if (clinkBtn) clinkBtn.addEventListener('click', clink);

    var tabs = $$('.tab');
    tabs.forEach(function (t) {
      t.addEventListener('click', function () { setView(t.dataset.view); vibrate(8); });
    });

    var seg = $$('.seg-btn');
    seg.forEach(function (s) {
      s.addEventListener('click', function () {
        seg.forEach(function (x) {
          var on = x === s;
          x.classList.toggle('is-active', on);
          x.setAttribute('aria-selected', on ? 'true' : 'false');
        });
        var isBal = s.dataset.game === 'balance';
        var pb = $('#panel-balance');
        var pr = $('#panel-roulette');
        if (pb) pb.hidden = !isBal;
        if (pr) pr.hidden = isBal;
        if (isBal) renderQuiz(); else syncRouletteDrink();
      });
    });

    var next = $('#nextQuizBtn');
    if (next) next.addEventListener('click', function () {
      quizIndex = (quizIndex + 1) % D.balance.length;
      quizAnswer = null;
      renderQuiz();
      var card = $('#quizOpts');
      if (card) card.scrollIntoView({ behavior: 'smooth', block: 'center' });
      if (quizIndex === 0) toast('한 바퀴 다 돌았어요! 다시 Q1부터 🍻');
    });

    var spinBtn = $('#spinBtn');
    if (spinBtn) spinBtn.addEventListener('click', spinWheel);
    var respin = $('#respinBtn');
    if (respin) respin.addEventListener('click', spinWheel);

    var prev = $('#prevMonth');
    if (prev) prev.addEventListener('click', function () {
      calM -= 1;
      if (calM < 0) { calM = 11; calY -= 1; }
      selectedDay = '';
      renderLog();
    });
    var nextM = $('#nextMonth');
    if (nextM) nextM.addEventListener('click', function () {
      calM += 1;
      if (calM > 11) { calM = 0; calY += 1; }
      selectedDay = '';
      renderLog();
    });

    var saveW = $('#saveWeightBtn');
    if (saveW) saveW.addEventListener('click', function () {
      var input = $('#weightInput');
      var v = clampNum(input ? input.value : state.weight, 35, 150, state.weight);
      state.weight = v;
      if (input) input.value = v;
      save();
      updateTimer();
      toast('몸무게 ' + v + 'kg으로 저장했어요. 분해 시간에 반영됩니다.');
    });
    var wIn = $('#weightInput');
    if (wIn) wIn.value = state.weight;

    var clearBtn = $('#clearTodayBtn');
    if (clearBtn) clearBtn.addEventListener('click', function () {
      if (!todayGlasses()) { toast('오늘 기록이 없어요.'); return; }
      if (!window.confirm('오늘 마신 기록을 모두 지울까요? 되돌릴 수 없어요.')) return;
      var tk = todayKey();
      state.log = state.log.filter(function (e) { return dateKey(new Date(e.t)) !== tk; });
      save();
      updateTimer();
      renderLog();
      toast('오늘 기록을 지웠어요. 내일도 가볍게 🍀');
    });

    var soundBtn = $('#soundBtn');
    if (soundBtn) {
      soundBtn.classList.toggle('is-off', !state.sound);
      soundBtn.textContent = state.sound ? '🔊' : '🔇';
      soundBtn.setAttribute('aria-label', state.sound ? '효과음 끄기' : '효과음 켜기');
      soundBtn.addEventListener('click', function () {
        state.sound = !state.sound;
        save();
        soundBtn.classList.toggle('is-off', !state.sound);
        soundBtn.textContent = state.sound ? '🔊' : '🔇';
        soundBtn.setAttribute('aria-label', state.sound ? '효과음 끄기' : '효과음 켜기');
        if (state.sound) { playChime(0.4); toast('효과음 켜짐 🔊'); }
        else toast('효과음 꺼짐 🔇');
      });
    }

    var shareBtn = $('#shareBtn');
    if (shareBtn) shareBtn.addEventListener('click', shareApp);

    var unlockBtn = $('#adUnlockBtn');
    if (unlockBtn) unlockBtn.addEventListener('click', function () { openAd(state.buddy); });

    var claim = $('#adClaimBtn');
    if (claim) claim.addEventListener('click', function () {
      if (claim.disabled) return;
      completeAd(adTarget);
    });
    var closeBtn = $('#adCloseBtn');
    if (closeBtn) closeBtn.addEventListener('click', closeAd);
    var modal = $('#adModal');
    if (modal) modal.addEventListener('click', function (e) { if (e.target === modal) closeAd(); });

    // 화면 상호작용 시 idle 타이머 갱신
    ['pointerdown', 'keydown', 'touchstart'].forEach(function (ev) {
      document.addEventListener(ev, function () { lastInteraction = Date.now(); }, { passive: true });
    });
  }

  /* ── 주기 작업 ────────────────────────────────────────── */
  function startLoops() {
    setInterval(updateTimer, 1000);
    setInterval(function () {
      if (view !== 'home') return;
      if (document.hidden) return;
      if (Date.now() - lastInteraction < 30000) return;
      var b = currentBuddy();
      if ($('#bubble').classList.contains('is-typing')) return;
      speak(pickLine(b.idle, 'idle-' + b.id));
    }, 30000);
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) updateTimer();
    });
  }

  /* ── 시작 ─────────────────────────────────────────────── */
  function init() {
    if (!D) return;
    // 오늘 해제 상태 정리(불필요한 날짜 값 제거)
    Object.keys(state.unlocked).forEach(function (k) {
      if (state.unlocked[k] !== todayKey()) state.unlocked[k] = '';
    });
    if (!isUnlocked(buddyById(state.buddy))) state.buddy = 'minsu';
    renderDrinks();
    renderBuddies();
    renderChips();
    renderQuiz();
    syncRouletteDrink();
    updateTimer();
    renderLog();
    bind();
    startLoops();
    var b = currentBuddy();
    setTimeout(function () { speak(pickLine(b.greeting, 'greet-' + b.id)); }, 420);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
