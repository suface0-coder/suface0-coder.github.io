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

  /* ── iOS 가로 쏠림(화면 밀림) 방지 ───────────────────────
     iOS 사파리 · WKWebView(텔레그램 인앱 브라우저)는 scrollIntoView 로
     요소를 보여주려 할 때 안쪽 컨테이너 대신 문서(window)를 가로로 밀어
     버리는 버그가 있다. 한 번 밀리면 되돌릴 수 없어 화면 왼쪽이 잘린 채
     남는다. 그래서 (1) scrollIntoView 를 쓰지 않고 필요한 컨테이너만 직접
     스크롤하며 (2) 어떤 이유로든 window 가로 스크롤이 생기면 즉시 0으로
     되돌린다. */
  var HAS_SCROLL_BEHAVIOR = (function () {
    try { return 'scrollBehavior' in document.documentElement.style; } catch (e) { return false; }
  })();
  var resetTargets = null;

  function pageX() {
    var x = window.pageXOffset || window.scrollX || 0;
    if (!x && document.scrollingElement) x = document.scrollingElement.scrollLeft || 0;
    return x;
  }

  function resetPageScrollX() {
    var se = document.scrollingElement;
    if (pageX() !== 0) {
      var y = window.pageYOffset || window.scrollY || 0;
      try { window.scrollTo(0, y); } catch (e) {}
    }
    if (se && se.scrollLeft) se.scrollLeft = 0;
    /* 가로로 밀리면 안 되는 컨테이너는 좌표도 0으로 고정 (답게 목록은 한 번만 조회) */
    if (!resetTargets) resetTargets = $$('.screen, .screens');
    for (var i = 0; i < resetTargets.length; i++) {
      if (resetTargets[i].scrollLeft) resetTargets[i].scrollLeft = 0;
    }
  }

  function scrollHostOf(el) {
    var p = el && el.parentElement;
    while (p && p !== document.body) {
      if (p.classList && p.classList.contains('screen')) return p;
      p = p.parentElement;
    }
    return null;
  }

  function scrollToY(host, y) {
    y = Math.max(0, Math.min(y, host.scrollHeight - host.clientHeight));
    if (HAS_SCROLL_BEHAVIOR && typeof host.scrollTo === 'function') {
      try { host.scrollTo({ top: y, behavior: 'smooth' }); return; } catch (e) {}
    }
    host.scrollTop = y;
  }

  function scrollToX(row, x) {
    x = Math.max(0, Math.min(x, row.scrollWidth - row.clientWidth));
    if (HAS_SCROLL_BEHAVIOR && typeof row.scrollTo === 'function') {
      try { row.scrollTo({ left: x, behavior: 'smooth' }); return; } catch (e) {}
    }
    row.scrollLeft = x;
  }

  /* 세로로만 움직여 요소를 보여준다 (align: 'nearest' | 'center') */
  function revealVertical(el, align) {
    if (!el) return;
    var host = scrollHostOf(el);
    if (!host) return;
    var er = el.getBoundingClientRect();
    var hr = host.getBoundingClientRect();
    var top = er.top - hr.top + host.scrollTop;
    var target;
    if (align === 'center') {
      target = top - (host.clientHeight - er.height) / 2;
    } else if (er.top < hr.top) {
      target = top;
    } else if (er.bottom > hr.bottom) {
      target = top - host.clientHeight + er.height;
    } else {
      resetPageScrollX();
      return;
    }
    scrollToY(host, target);
    resetPageScrollX();
  }

  /* 가로 칩 줄 안에서만 가운데로 — 문서는 건드리지 않는다 */
  function centerInRow(row, el) {
    if (!row || !el) return;
    var er = el.getBoundingClientRect();
    var rr = row.getBoundingClientRect();
    var delta = (er.left - rr.left) - (rr.width - er.width) / 2;
    scrollToX(row, row.scrollLeft + delta);
    resetPageScrollX();
  }

  function installHorizontalGuard() {
    var kick = function () {
      if (window.requestAnimationFrame) requestAnimationFrame(resetPageScrollX);
      else resetPageScrollX();
    };
    window.addEventListener('scroll', resetPageScrollX, { passive: true });
    document.addEventListener('scroll', resetPageScrollX, true);
    document.addEventListener('focusin', kick, true);
    document.addEventListener('click', kick, true);
    document.addEventListener('touchend', kick, { passive: true, capture: true });
    window.addEventListener('orientationchange', kick);
    window.addEventListener('pageshow', kick);
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) kick();
    });
    if (window.visualViewport) window.visualViewport.addEventListener('resize', kick);
    resetPageScrollX();
  }

  /* ── 상태 ─────────────────────────────────────────────── */
  var defaultState = {
    v: 1,
    drink: 'soju',
    buddy: 'minsu',
    unlocked: {},          // { seoyeon: '2026-12-10', ... }
    weight: (CFG && CFG.weightDefault) || 70,
    sound: true,
    ambience: false,       // 포차/바 배경음 (기본 꺼짐)
    log: [],               // [{ t: epoch ms, g: 알코올 g, drink: 'soju' }]
    visits: {},            // { 'bar-id': '2026-12-10' } 혼술집 가봤어요
    typeId: '',            // 혼술 유형 테스트 결과
    typeDone: false,       // 유형 테스트를 한 번이라도 마쳤는지
    defense: 0,            // 10초 참기 성공 횟수
    mood: 'why',           // 마지막으로 고른 기분
    recIdx: 0              // 볼거리·노래 추천 인덱스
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
  var BD = window.BAR_DATA || { areas: [], styles: [], bars: [] };
  var barArea = 'all';
  var barStyle = 'all';
  var barQuery = '';

  function loadState() {
    var s = {};
    try {
      var raw = localStorage.getItem(LS_KEY);
      if (raw) s = JSON.parse(raw) || {};
    } catch (e) { s = {}; }
    var out = Object.assign({}, defaultState, s);
    out.unlocked = s.unlocked || {};
    out.log = Array.isArray(s.log) ? s.log.filter(isValidEntry) : [];
    out.visits = (s.visits && typeof s.visits === 'object' && !Array.isArray(s.visits)) ? s.visits : {};
    out.typeId = typeof s.typeId === 'string' ? s.typeId : '';
    out.typeDone = !!s.typeDone || !!s.typeId;
    out.defense = clampNum(s.defense || 0, 0, 99999, 0);
    out.mood = typeof s.mood === 'string' ? s.mood : defaultState.mood;
    out.recIdx = clampNum(s.recIdx || 0, 0, 9999, 0);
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
    bubble.scrollTop = 0;
    var i = 0;
    (function step() {
      if (token !== typeToken) return;
      if (i >= text.length) { bubble.classList.remove('is-typing'); bubble.scrollTop = bubble.scrollHeight; return; }
      i += 1;
      textEl.textContent = text.slice(0, i);
      bubble.scrollTop = bubble.scrollHeight;
      setTimeout(step, 26 + Math.random() * 22);
    })();
  }
  function speakNow(text) {
    var textEl = $('#bubbleText');
    var bubble = $('#bubble');
    typeToken++;
    if (textEl) textEl.textContent = text;
    if (bubble) bubble.classList.remove('is-typing');
  }

  /* ── 소리 (실제 녹음 효과음 · 배경음) ────────────────── */
  var audioCtx = null;
  function getCtx() {
    if (audioCtx) return audioCtx;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try { audioCtx = new AC(); } catch (e) { audioCtx = null; }
    return audioCtx;
  }
  /* ── 효과음·배경음 (정적 에셋, 유지비 0원) ─────────────── */
  var CONTENT = window.APP_CONTENT || {};
  var VQ = '?v=' + ((CFG && CFG.version) || '1');   // 파일이 바뀌면 캐시도 같이 갱신
  var SFX = {
    clink: 'assets/sfx/clink.mp3' + VQ,
    pour: 'assets/sfx/pour.mp3' + VQ,
    ice: 'assets/sfx/ice.mp3' + VQ,
    pop: 'assets/sfx/pop.mp3' + VQ
  };
  var AMBIENCE_SRC = 'assets/sfx/ambience.mp3' + VQ;
  var sfxCache = {};
  var ambienceAudio = null;
  var speakTimer = null;
  var lastSfxAt = 0;
  var audioUnlocked = false;

  function preloadSfx() {
    Object.keys(SFX).forEach(function (k) {
      try {
        var a = new Audio();
        a.preload = 'auto';
        a.src = SFX[k];
        sfxCache[k] = a;
      } catch (e) { /* 무시 */ }
    });
  }
  function playSfx(name, vol, rate) {
    if (!state.sound) return;
    var src = SFX[name];
    if (!src) return;
    try {
      var a = new Audio(src);
      a.volume = vol == null ? 0.8 : Math.max(0, Math.min(1, vol));
      if (rate) a.playbackRate = rate;
      a.play().catch(function () { /* 자동재생 차단 */ });
    } catch (e) { /* 무시 */ }
  }
  function setEq(on) {
    var eq = $('#stageEq');
    var card = $('#buddyCard');
    if (eq) eq.classList.toggle('is-on', !!on);
    if (card) card.classList.toggle('is-speaking', !!on);
  }
  function stopSpeaking() {
    clearTimeout(speakTimer);
    speakTimer = null;
    setEq(false);
  }
  /* 말풍선이 뜰 때: 짧은 팝 + 타이핑·읽을 시간만큼 대화 호흡을 잡아준다 */
  function bubbleBeat(text, done) {
    playSfx('pop', 0.42, 1);
    setEq(true);
    var len = (text || '').length;
    var typing = Math.min(3200, len * 34);
    var beat = Math.min(9000, Math.max(1300, typing + 900 + len * 26));
    clearTimeout(speakTimer);
    speakTimer = setTimeout(function () {
      speakTimer = null;
      setEq(false);
      if (done) done();
    }, beat);
  }
  function say(text, key, opts) {
    opts = opts || {};
    lastSaid = { text: text || '', key: key || '' };
    setBubbleLabel(opts.label || currentBuddy().short);
    speak(text);
    if (opts.silent) { stopSpeaking(); if (opts.onEnd) opts.onEnd(); return; }
    bubbleBeat(text, opts.onEnd);
  }
  var lastSaid = { text: '', key: '' };
  var greetingPending = true;
  function sayGreeting() {
    var b = currentBuddy();
    var greet = contentOf(b.id).greet || [];
    var gi = pickIndex(greet, 'greet-' + b.id);
    if (gi < 0) return;
    greetingPending = false;
    say(greet[gi], 'greet-' + b.id + '-' + gi);
  }

  function setBubbleLabel(txt) {
    var el = $('#bubbleLabel');
    if (el) el.textContent = txt || '';
  }
  /* ── 배경음(포차 ASMR) ───────────────────────────────── */
  function renderAmbienceBtn() {
    var btn = $('#ambienceBtn');
    if (!btn) return;
    var on = !!state.ambience;
    btn.classList.toggle('is-on', on);
    btn.classList.toggle('is-off', !on);
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    btn.setAttribute('aria-label', on ? '배경음 끄기' : '배경음 켜기');
  }
  function applyAmbience() {
    var on = !!state.ambience && !!state.sound;
    if (on) {
      if (!ambienceAudio) {
        try {
          ambienceAudio = new Audio(AMBIENCE_SRC);
          ambienceAudio.loop = true;
          ambienceAudio.preload = 'auto';
          ambienceAudio.volume = 0.22;
        } catch (e) { ambienceAudio = null; return; }
      }
      var p = ambienceAudio.play();
      if (p && p.catch) p.catch(function () { /* 자동재생 차단 */ });
    } else if (ambienceAudio) {
      try { ambienceAudio.pause(); } catch (e) { /* 무시 */ }
    }
  }
  function unlockAudio() {
    if (audioUnlocked) return;
    audioUnlocked = true;
    var ctx = getCtx();
    if (ctx) {
      try {
        var b = ctx.createBuffer(1, 1, 22050);
        var s = ctx.createBufferSource();
        s.buffer = b; s.connect(ctx.destination); s.start(0);
      } catch (e) { /* 무시 */ }
      if (ctx.state === 'suspended') ctx.resume().catch(function () {});
    }
    // iOS/Android: 무음 재생으로 오디오 잠금 해제
    ['clink', 'pour', 'pop'].forEach(function (k) {
      try {
        var a = new Audio(SFX[k]);
        a.volume = 0; a.muted = true;
        a.play().then(function () { a.pause(); }).catch(function () {});
      } catch (e) { /* 무시 */ }
    });
    // 지난번에 켜 둔 배경음이 있으면 이 첫 터치에서 이어서 재생
    if (state.ambience) applyAmbience();
  }
  function playClink() {
    if (!state.sound) return;
    var now = Date.now();
    var withPour = now - lastSfxAt > 6000;
    lastSfxAt = now;
    if (withPour) {
      playSfx('pour', 0.42);
      setTimeout(function () { playSfx('clink', 0.8, 0.98 + Math.random() * 0.05); }, 300);
      setTimeout(function () { playSfx('ice', 0.3, 1.0); }, 780);
    } else {
      playSfx('clink', 0.8, 0.96 + Math.random() * 0.08);
      if (Math.random() < 0.5) playSfx('ice', 0.24, 1);
    }
  }
  function vibrate(ms) {
    if (navigator.vibrate) { try { navigator.vibrate(ms || 18); } catch (e) {} }
  }

  /* ── 짠! 이펙트 ───────────────────────────────────────── */
  function clinkFx() {
    var layer = $('#fxLayer');
    var app = $('#app');
    var card = $('#buddyCard');
    var stage = $('#buddyStage');
    if (card) {
      card.classList.remove('is-clink');
      void card.offsetWidth;
      card.classList.add('is-clink');
    }
    if (stage) {
      stage.classList.remove('is-clink');
      void stage.offsetWidth;
      stage.classList.add('is-clink');
    }
    setTimeout(function () {
      if (card) card.classList.remove('is-clink');
      if (stage) stage.classList.remove('is-clink');
    }, 820);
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
      sp.style.background = i % 3 === 0 ? '#F3B35B' : (i % 3 === 1 ? '#F0B429' : '#D97706');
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
        renderReco();
      });
      row.appendChild(b);
    });
    var meta = $('#drinkMeta');
    if (meta) meta.textContent = drinkById(state.drink).name + ' · ' + drinkById(state.drink).abv + '도';
  }

  /* ── 콘텐츠 조회 ─────────────────────────────────────── */
  function contentOf(id) { return CONTENT[id] || {}; }
  function pickIndex(list, key) {
    if (!list || !list.length) return -1;
    if (list.length === 1) return 0;
    var last = lastTalk[key];
    var i = Math.floor(Math.random() * list.length);
    var guard = 0;
    while (i === last && guard++ < 8) i = Math.floor(Math.random() * list.length);
    lastTalk[key] = i;
    return i;
  }

  /* ── 홈: 술친구 캐릭터 카드 ───────────────────────────── */
  function stageArt(b) {
    var img = $('#buddyImg');
    var video = $('#buddyVideo');
    var stage = $('#buddyStage');
    if (img) {
      if (img.dataset.buddy !== b.id) {
        img.dataset.buddy = b.id;
        img.src = b.image;
        img.alt = b.name;
      }
      img.style.objectPosition = b.focus || '50% 30%';
    }
    if (stage) stage.style.setProperty('--tone', b.tone);
    if (video && video.dataset.buddy !== b.id) {
      video.dataset.buddy = b.id;
      video.classList.remove('is-on');
      if (b.video) { video.src = b.video; video.load(); } else { video.removeAttribute('src'); }
    }
  }
  function playStageVideo(restart) {
    var v = $('#buddyVideo');
    var b = currentBuddy();
    if (!v || !b.video) return;
    try {
      if (restart) { v.currentTime = 0; }
      v.classList.add('is-on');
      var p = v.play();
      if (p && p.catch) p.catch(function () { v.classList.remove('is-on'); });
    } catch (e) { /* 무시 */ }
  }

  function renderBuddies() {
    var b = currentBuddy();
    var nameEl = $('#buddyName');
    var tagEl = $('#buddyTag');
    var descEl = $('#buddyDesc');
    var unlockBtn = $('#adUnlockBtn');
    stageArt(b);
    if (nameEl) nameEl.textContent = b.name;
    if (tagEl) {
      tagEl.textContent = b.free ? '기본 무료' : (isUnlocked(b) ? '오늘 해제됨' : '광고 보면 오늘 무료');
      tagEl.style.color = b.free ? '#8A5A18' : (isUnlocked(b) ? '#0F8A5F' : '#8A5A18');
      tagEl.style.background = b.free ? 'rgba(217,119,6,0.14)' : (isUnlocked(b) ? 'rgba(15,138,95,0.12)' : 'rgba(217,119,6,0.14)');
      tagEl.style.borderColor = b.free ? 'rgba(217,119,6,0.32)' : (isUnlocked(b) ? 'rgba(15,138,95,0.3)' : 'rgba(217,119,6,0.32)');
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
      el.style.setProperty('--tone', bb.tone);
      el.innerHTML =
        (locked ? '<span class="lock-dot">🔒</span>' : '') +
        '<span class="bp-pic"><img src="' + bb.thumb + '" alt="" loading="lazy" draggable="false"></span>' +
        '<span class="bp-text"><span class="bp-name">' + bb.short + '</span>' +
        '<span class="bp-state">' + (locked ? '광고 보고 열기' : (bb.free ? '무료 · ' + bb.role : '오늘 해제됨')) + '</span></span>';
      el.addEventListener('click', function () { selectBuddy(bb.id); });
      row.appendChild(el);
    });
  }
  function selectBuddy(id) {
    var b = buddyById(id);
    lastInteraction = Date.now();
    if (!isUnlocked(b)) { openAd(b.id); return; }
    var changed = state.buddy !== id;
    state.buddy = id;
    save();
    renderBuddies();
    resetTalk();
    var greet = contentOf(id).greet || [];
    var gi = pickIndex(greet, 'greet-' + id);
    setBubbleLabel(b.short);
    say(greet[gi] || b.desc, 'greet-' + id + '-' + gi);
    playStageVideo(true);
    vibrate(12);
    if (!changed) playStageVideo(true);
  }
  function hexA(hex, a) {
    var h = hex.replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var n = parseInt(h, 16);
    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
  }

  /* ── 홈: 기분 칩 → 티키타카 대화 ───────────────────────── */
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
        centerInRow(row, b);
        startTalk(m.id);
        vibrate(12);
      });
      row.appendChild(b);
    });
  }

  var MOOD_LABEL = {};
  (D.moods || []).forEach(function (m) { MOOD_LABEL[m.id] = m.label; });
  var talk = { mood: null, set: null, setIndex: -1, turn: 0, ended: false };
  var TALK_KEY = 'honsulMate.recentTalks.v1';
  var recentTalks = loadRecentTalks();   // '캐릭터:기분' → 최근에 본 시나리오 인덱스(최근 2개) 기억

  function loadRecentTalks() {
    try {
      var raw = localStorage.getItem(TALK_KEY);
      var o = raw ? JSON.parse(raw) : null;
      return (o && typeof o === 'object') ? o : {};
    } catch (e) { return {}; }
  }
  function saveRecentTalks() {
    try { localStorage.setItem(TALK_KEY, JSON.stringify(recentTalks)); } catch (e) { /* 저장 공간 없음 */ }
  }

  function resetTalk() {
    talk = { mood: null, set: null, setIndex: -1, turn: 0, ended: false };
    var area = $('#talkArea');
    if (area) area.hidden = true;
    var c = $('#talkChoices');
    if (c) c.innerHTML = '';
    var q = $('#talkQ');
    if (q) q.textContent = '';
  }

  /* (기분, 캐릭터) 시나리오 세트 목록 — 예전 1세트 형식도 그대로 읽는다 */
  function talkSets(c, mood) {
    var t = c.talk && c.talk[mood];
    if (!t) return [];
    return Array.isArray(t) ? t : [{ turns: t.turns || [], end: t.end || '' }];
  }

  /* 최근에 본 세트는 빼고 고른다 — 같은 기분을 다시 눌러도 직전과 다른 대화가 나온다 */
  function pickTalkSet(count, key) {
    if (count <= 0) return -1;
    var recent = recentTalks[key] || [];
    var pool = [];
    var i;
    for (i = 0; i < count; i++) if (recent.indexOf(i) < 0) pool.push(i);
    if (!pool.length) { for (i = 0; i < count; i++) pool.push(i); }
    var pick = pool[Math.floor(Math.random() * pool.length)];
    recent.push(pick);
    var keep = Math.min(2, Math.max(1, count - 1));
    while (recent.length > keep) recent.shift();
    recentTalks[key] = recent;
    saveRecentTalks();
    return pick;
  }

  /* 기분 도입 한마디 — 여러 개면 겹치지 않게 랜덤 */
  function moodLine(c, mood, buddyId) {
    var v = (c.mood || {})[mood];
    if (!v) return '';
    if (Array.isArray(v)) return pickLine(v, 'mood-' + buddyId + '-' + mood);
    return v;
  }

  function startTalk(mood) {
    var b = currentBuddy();
    var c = contentOf(b.id);
    if (state.mood !== mood) { state.mood = mood; state.recIdx = 0; save(); renderReco(); }
    var sets = talkSets(c, mood);
    if (!sets.length) { resetTalk(); return; }
    var setIndex = pickTalkSet(sets.length, b.id + ':' + mood);
    var set = sets[setIndex] || sets[0];
    talk = { mood: mood, set: set, setIndex: setIndex, turn: 0, ended: false };
    var area = $('#talkArea');
    if (area) area.hidden = false;
    var moodEl = $('#talkMood');
    if (moodEl) moodEl.textContent = MOOD_LABEL[mood] || mood;
    var stepEl = $('#talkStep');
    if (stepEl) stepEl.textContent = '시작';
    var qEl = $('#talkQ');
    if (qEl) qEl.textContent = '';
    var chEl = $('#talkChoices');
    if (chEl) chEl.innerHTML = '';
    say(moodLine(c, mood, b.id), 'mood-' + b.id + '-' + mood + '-' + setIndex, { onEnd: function () { showTurn(1); } });
    setTimeout(function () {
      var card = $('#buddyCard');
      if (card && area) {
        var r = area.getBoundingClientRect();
        if (r.bottom > window.innerHeight) revealVertical(area, 'nearest');
      }
    }, 260);
  }

  function showTurn(n) {
    var b = currentBuddy();
    var t = talk.set;
    if (!t) return;
    var turn = (t.turns || [])[n - 1];
    if (!turn) { endTalk(); return; }
    talk.turn = n;
    talk.ended = false;
    var stepEl = $('#talkStep');
    if (stepEl) stepEl.textContent = n + ' / ' + t.turns.length;
    var qEl = $('#talkQ');
    if (qEl) qEl.textContent = '어떻게 답해볼까요?';
    renderChoices(turn.choices, 't');
    say(turn.prompt, 't' + n + '-' + b.id + '-' + talk.mood + '-' + talk.setIndex);
  }

  function renderChoices(choices, kind) {
    var box = $('#talkChoices');
    if (!box) return;
    box.innerHTML = '';
    box.dataset.kind = kind;
    choices.forEach(function (ch, i) {
      var el = document.createElement('button');
      el.type = 'button';
      el.className = 'talk-choice';
      el.dataset.idx = i;
      el.innerHTML = '<span class="tc-num">' + (i + 1) + '</span><span>' + ch.label + '</span>';
      el.addEventListener('click', function () { onChoice(i); });
      box.appendChild(el);
    });
  }

  function onChoice(idx) {
    var box = $('#talkChoices');
    if (box && box.dataset.kind === 'end') {
      if (idx === 0) { startTalk(talk.mood || 'angry'); }
      else { clink(); }
      return;
    }
    var b = currentBuddy();
    var t = talk.set;
    if (!t) return;
    var turn = (t.turns || [])[talk.turn - 1];
    if (!turn || !turn.choices[idx]) return;
    var ch = turn.choices[idx];
    lastInteraction = Date.now();
    vibrate(10);
    $$('#talkChoices .talk-choice').forEach(function (el) {
      el.classList.toggle('is-picked', Number(el.dataset.idx) === idx);
    });
    var letter = 'abc'[idx];
    say(ch.reply, 't' + talk.turn + letter + '-' + b.id + '-' + talk.mood + '-' + talk.setIndex, {
      onEnd: function () {
        if (talk.turn < t.turns.length) showTurn(talk.turn + 1);
        else endTalk();
      }
    });
  }

  function endTalk() {
    var b = currentBuddy();
    var t = talk.set;
    if (!t) return;
    talk.ended = true;
    var stepEl = $('#talkStep');
    if (stepEl) stepEl.textContent = '끝';
    var qEl = $('#talkQ');
    if (qEl) qEl.textContent = '대화 끝! 기분을 바꾸거나 한잔 해볼까요?';  
    var box = $('#talkChoices');
    if (box) {
      box.dataset.kind = 'end';
      box.innerHTML = '';
      ['다른 대화 듣기', '짠! 건배하기'].forEach(function (label, i) {
        var el = document.createElement('button');
        el.type = 'button';
        el.className = 'talk-choice' + (i === 1 ? ' is-cta' : '');
        el.dataset.idx = i;
        el.innerHTML = '<span class="tc-num">' + (i === 0 ? '↺' : '🍻') + '</span><span>' + label + '</span>';
        el.addEventListener('click', function () { onChoice(i); });
        box.appendChild(el);
      });
    }
    say(t.end, 'end-' + b.id + '-' + talk.mood);
  }

  /* ── 카드: 건배사 / 썰 / 안주 궁합 ─────────────────────── */
  function showCard(kind) {
    var b = currentBuddy();
    var c = contentOf(b.id);
    var cards = c.cards || {};
    lastInteraction = Date.now();
    if (kind === 'anju') {
      var map = cards.anju || {};
      var drink = state.drink;
      if (!map[drink]) drink = 'soju';
      var text = map[drink] || '안주는 천천히 골라도 괜찮아요.';
      say(text, 'anju-' + b.id + '-' + drink, { label: b.short + ' · ' + drinkById(drink).name + ' 안주 궁합' });
      toast('오늘의 안주 궁합이에요 🍽');
      return;
    }
    var list = cards[kind] || [];
    if (!list.length) return;
    var i = pickIndex(list, 'card-' + kind + '-' + (talk.mood || ''));
    var item = list[i];
    var label = kind === 'toast' ? '오늘의 건배사' : '술자리 썰';
    say(item.text, (kind === 'toast' ? 'toast-' : 'story-') + b.id + '-' + i, {
      label: b.short + ' · ' + label
    });
    toast(item.title + ' 🍻');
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
    playStageVideo(true);
    // 술친구가 잔을 드는 장면이 보이도록 무대를 화면 안으로
    var stageEl = $('#buddyStage');
    if (stageEl) {
      var r = stageEl.getBoundingClientRect();
      if (r.bottom < 140 || r.top > window.innerHeight - 140) {
        revealVertical(stageEl, 'center');
      }
    }
    updateTimer();
    if (view === 'log') renderLog();
    renderLevel();
    var buddy = currentBuddy();
    var lv = levelIndex(bacNow().bac);
    var lines = contentOf(buddy.id).clink || [];
    var idx = Math.min(lv, Math.max(0, lines.length - 1));
    say(lines[idx] || '짠!', 'clink-' + buddy.id + '-' + idx, { label: buddy.short + ' · ' + d.name + ' 짠' });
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
    if (fromHome) {
      var greet = contentOf(id).greet || [];
      var gi = pickIndex(greet, 'greet-' + id);
      say(greet[gi] || b.desc, 'greet-' + id + '-' + gi);
      playStageVideo(true);
    }
    toast(josa(b.short, '과', '와') + ' 함께하는 하루! 🍻');
  }
  // 네이티브 AdMob 콜백 (Android WebView)
  window.onRewardedAdComplete = function (id) { completeAd(id); };
  window.onRewardedAdFailed = function () {
    toast('광고를 불러오지 못했어요. 잠시 뒤 다시 시도해 주세요.');
    closeAd();
  };

  /* ── 혼술집 안내 ──────────────────────────────────────── */
  function normText(s) {
    return String(s || '').toLowerCase().replace(/[\s·.\-]/g, '');
  }
  function barAreaLabel(id) {
    if (BD.subAreas && BD.subAreas[id]) return BD.subAreas[id];
    for (var i = 0; i < BD.areas.length; i++) if (BD.areas[i].id === id) return BD.areas[i].label;
    return '';
  }
  function barAreaGroup(id) {
    for (var i = 0; i < BD.areas.length; i++) if (BD.areas[i].id === id) return BD.areas[i];
    return null;
  }
  function barStyleInfo(id) {
    for (var i = 0; i < BD.styles.length; i++) if (BD.styles[i].id === id) return BD.styles[i];
    return null;
  }
  function barMapAddr(b) {
    // 층·호수는 지도 검색에서 결과를 가릴 때가 있어 도로명 주소까지만 쓴다.
    return String(b.addr || '')
      .replace(/\s*(?:지하\s*)?\d+(?:,\d+)*층\s*$/, '')
      .replace(/\s*\d+호\s*$/, '')
      .replace(/\s*B\d+\s*$/, '')
      .trim();
  }
  function barMapUrl(kind, b) {
    // 상호+주소를 한 번에 넣으면 지점명이 다른 체인에서 결과가 없어서,
    // 두 지도 모두 주소로 찾는다. (주소 패널에 그 자리의 가게가 함께 나온다)
    var q = encodeURIComponent(barMapAddr(b));
    return kind === 'kakao'
      ? 'https://map.kakao.com/?q=' + q
      : 'https://map.naver.com/p/search/' + q;
  }
  function barMatches(b) {
    if (barArea !== 'all') {
      var group = barAreaGroup(barArea);
      var hit = group && group.match ? group.match.indexOf(b.area) >= 0 : b.area === barArea;
      if (!hit) return false;
    }
    if (barStyle !== 'all' && (b.styles || []).indexOf(barStyle) < 0) return false;
    if (!barQuery) return true;
    var styles = (b.styles || []).map(function (s) {
      var st = barStyleInfo(s);
      return st ? st.label + ' ' + st.emoji : s;
    }).join(' ');
    var group2 = barAreaGroup(b.area);
    var hay = normText([b.name, b.addr, b.station, b.hours, b.note, b.price || '',
      barAreaLabel(b.area), group2 ? group2.label : '', styles].join(' '));
    return hay.indexOf(barQuery) >= 0;
  }
  function renderBars() {
    var list = $('#barList');
    if (!list || !BD.bars) return;
    var all = BD.bars;
    var items = all.filter(barMatches);
    var countEl = $('#barCountLabel');
    if (countEl) countEl.textContent = all.length + '곳';
    var resultEl = $('#barResult');
    if (resultEl) {
      resultEl.textContent = (barQuery || barArea !== 'all' || barStyle !== 'all')
        ? items.length + ' / ' + all.length + '곳'
        : all.length + '곳';
    }
    if (!items.length) {
      list.innerHTML = '<div class="bar-empty">조건에 맞는 혼술집이 없어요.<br>필터를 풀거나 다른 지역을 골라 보세요.</div>';
      return;
    }
    var html = '';
    for (var i = 0; i < items.length; i++) {
      var b = items[i];
      var badges = '';
      for (var j = 0; j < (b.styles || []).length; j++) {
        var st = barStyleInfo(b.styles[j]);
        if (st) badges += '<span class="bar-badge is-' + st.id + '">' + st.emoji + ' ' + st.label + '</span>';
      }
      var visited = !!(state.visits && state.visits[b.id]);
      html += '<article class="bar-card" data-bar="' + b.id + '">'
        + '<div class="bar-card-top"><h3 class="bar-name">' + b.name + '</h3>'
        + '<span class="bar-area">' + barAreaLabel(b.area) + '</span>'
        + '<div class="bar-badges">' + badges + '</div></div>'
        + '<p class="bar-line">' + b.note + '</p>'
        + '<dl class="bar-meta">'
        + '<div><dt aria-hidden="true">🚉</dt><dd>' + b.station + '</dd></div>'
        + '<div><dt aria-hidden="true">📍</dt><dd>' + b.addr + '</dd></div>'
        + '<div><dt aria-hidden="true">🕒</dt><dd>' + b.hours + '</dd></div>'
        + (b.price ? '<div><dt aria-hidden="true">💸</dt><dd>' + b.price + '</dd></div>' : '')
        + '</dl>'
        + '<div class="bar-card-foot"><span class="bar-src">정보: ' + b.src + '</span>'
        + '<div class="bar-foot-btns">'
        + '<button class="visit-btn' + (visited ? ' is-on' : '') + '" type="button" data-visit="' + b.id + '" aria-pressed="' + (visited ? 'true' : 'false') + '">'
        + (visited ? '✓ 가봤어요' : '가봤어요') + '</button>'
        + '<a class="bar-map is-kakao" href="' + barMapUrl('kakao', b) + '" target="_blank" rel="noopener noreferrer">카카오맵</a>'
        + '<a class="bar-map is-naver" href="' + barMapUrl('naver', b) + '" target="_blank" rel="noopener noreferrer">네이버지도</a>'
        + '</div></div></article>';
    }
    list.innerHTML = html;
  }
  function setBarFilter(kind, value, chip) {
    if (kind === 'area') barArea = value; else barStyle = value;
    var root = kind === 'area' ? '#areaFilter' : '#styleFilter';
    $$(root + ' .bar-chip').forEach(function (c) {
      var on = c === chip;
      c.classList.toggle('is-on', on);
      c.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    renderBars();
  }
  function clearBarSearch() {
    var input = $('#barSearch');
    var clear = $('#barSearchClear');
    if (input) input.value = '';
    if (clear) clear.hidden = true;
    barQuery = '';
    renderBars();
  }
  function toggleVisit(id) {
    if (!state.visits) state.visits = {};
    if (state.visits[id]) {
      delete state.visits[id];
      toast('방문 체크를 해제했어요');
    } else {
      state.visits[id] = todayKey();
      toast('가봤어요 +1 🏮 오늘까지 ' + visitCount() + '곳');
      playSfx('pop', 0.3);
      vibrate(10);
    }
    save();
    renderBars();
    renderLevel();
  }

  /* ── 내 혼술 유형 테스트 ──────────────────────────────── */
  var typeStep = 0;
  var typeScore = {};

  function typeById(id) {
    for (var i = 0; i < D.soloTypes.length; i++) if (D.soloTypes[i].id === id) return D.soloTypes[i];
    return null;
  }
  function renderType() {
    var card = $('#typeCard');
    var res = $('#typeResult');
    var retry = $('#typeRetry');
    var prog = $('#typeProgress');
    if (!card || !res) return;
    if (state.typeId) {
      card.hidden = true;
      if (retry) retry.hidden = false;
      if (prog) prog.textContent = '결과';
      showTypeResult(state.typeId);
      return;
    }
    card.hidden = false;
    res.hidden = true;
    if (retry) retry.hidden = true;
    var qs = D.typeTest;
    if (typeStep >= qs.length) typeStep = 0;
    var q = qs[typeStep];
    if (prog) prog.textContent = (typeStep + 1) + ' / ' + qs.length;
    var num = $('#typeNum');
    if (num) num.textContent = 'Q' + (typeStep + 1);
    var qEl = $('#typeQ');
    if (qEl) qEl.textContent = q.q;
    var box = $('#typeOpts');
    if (!box) return;
    box.innerHTML = '';
    ['a', 'b'].forEach(function (k) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'opt-btn';
      btn.innerHTML = '<span class="opt-key">' + (k === 'a' ? 'A' : 'B') + '</span><span>' + q[k].text + '</span>';
      btn.addEventListener('click', function () { answerType(q[k].w); });
      box.appendChild(btn);
    });
  }
  function answerType(w) {
    Object.keys(w || {}).forEach(function (k) { typeScore[k] = (typeScore[k] || 0) + w[k]; });
    vibrate(8);
    playSfx('pop', 0.25);
    typeStep += 1;
    if (typeStep >= D.typeTest.length) {
      var best = null;
      var bestV = -1;
      D.soloTypes.forEach(function (t) {
        var v = typeScore[t.id] || 0;
        if (v > bestV) { bestV = v; best = t; }
      });
      state.typeId = best ? best.id : 'midnight';
      state.typeDone = true;
      save();
      renderType();
      renderLevel();
      toast('내 혼술 유형은 「' + (best ? best.name : '') + '」 ' + (best ? best.emoji : ''));
      return;
    }
    renderType();
  }
  function showTypeResult(id) {
    var t = typeById(id);
    var box = $('#typeResult');
    if (!t || !box || box.dataset.for === id) {
      if (!t || !box) return;
      if (box.dataset.for === id && !box.hidden) return;
    }
    var pts = (t.points || []).map(function (p) { return '<li>' + p + '</li>'; }).join('');
    box.dataset.for = id;
    box.innerHTML =
      '<div class="type-result-card">'
      + '<span class="type-emoji" aria-hidden="true">' + t.emoji + '</span>'
      + '<p class="type-kicker">내 혼술 유형</p>'
      + '<h3 class="type-name">' + t.name + '</h3>'
      + '<p class="type-tag">' + t.tag + '</p>'
      + '<p class="type-desc">' + t.desc + '</p>'
      + '<ul class="type-points">' + pts + '</ul>'
      + '<p class="type-rec">' + t.rec + '</p>'
      + '<button class="primary-btn type-share" id="typeShare" type="button">🔗 결과 공유하기</button>'
      + '</div>';
    box.hidden = false;
    var btn = $('#typeShare');
    if (btn) btn.addEventListener('click', shareType);
  }
  function shareType() {
    var t = typeById(state.typeId);
    if (!t) return;
    var text = '내 혼술 유형은 「' + t.name + '」 ' + t.emoji + ' — ' + t.tag;
    var url = (CFG.share && CFG.share.url) || location.href;
    if (navigator.share) {
      navigator.share({ title: '짠! 오늘의 혼술 — 혼술 유형 테스트', text: text, url: url })
        .catch(function (err) {
          if (err && err.name === 'AbortError') return;
          copyShareText(text + '\n' + url);
        });
      return;
    }
    copyShareText(text + '\n' + url);
  }
  function resetType() {
    typeStep = 0;
    typeScore = {};
    state.typeId = '';
    save();
    renderType();
  }

  /* ── 흑역사 방지: 연락 전 10초 참기 ───────────────────── */
  var STOP_SECONDS = 10;
  var stopTargetId = '';
  var stopLeft = STOP_SECONDS;
  var stopTimer = null;

  function renderStopTargets() {
    var box = $('#stopTargets');
    if (!box) return;
    box.innerHTML = '';
    (D.stopTargets || []).forEach(function (t) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'stop-chip' + (stopTargetId === t.id ? ' is-on' : '');
      b.setAttribute('aria-pressed', stopTargetId === t.id ? 'true' : 'false');
      b.innerHTML = '<span aria-hidden="true">' + t.emoji + '</span>' + t.label;
      b.addEventListener('click', function () {
        stopTargetId = t.id;
        renderStopTargets();
        var line = $('#stopLine');
        if (line && !stopTimer) line.textContent = (D.stopOpen || {})[t.id] || '10초만 버텨 보세요.';
        vibrate(6);
      });
      box.appendChild(b);
    });
  }
  function renderStop() {
    var c = $('#stopCount');
    if (c) c.textContent = '방어 ' + (state.defense || 0) + '회';
    var num = $('#stopNum');
    if (num) num.textContent = String(stopLeft);
    var ring = $('#stopRing');
    if (ring) ring.style.setProperty('--p', Math.round(((STOP_SECONDS - stopLeft) / STOP_SECONDS) * 100) + '%');
    var win = $('#stopWin');
    if (win) win.disabled = !!stopTimer || stopLeft > 0;
    var startBtn = $('#stopStart');
    if (startBtn) startBtn.textContent = stopTimer ? '참는 중…' : (stopLeft === STOP_SECONDS ? '10초 참기 시작' : '한 번 더 참기');
  }
  function stopTick() {
    stopLeft -= 1;
    var b = currentBuddy();
    var lines = (D.stopLines || {})[b.id] || D.stopFallback || [];
    var num = $('#stopNum');
    if (num) num.textContent = String(stopLeft);
    var ring = $('#stopRing');
    if (ring) ring.style.setProperty('--p', Math.round(((STOP_SECONDS - stopLeft) / STOP_SECONDS) * 100) + '%');
    if (stopLeft === 8 || stopLeft === 5 || stopLeft === 2) {
      var line = $('#stopLine');
      if (line) line.textContent = lines[Math.floor(Math.random() * lines.length)] || '';
      playSfx('pop', 0.2);
      vibrate(10);
    }
    if (stopLeft <= 0) {
      clearInterval(stopTimer);
      stopTimer = null;
      var line2 = $('#stopLine');
      if (line2) line2.textContent = '0초! 지금 보내면 내일 아침의 내가 읽습니다.';
      playChime(0.5);
      vibrate(25);
      renderStop();
    }
  }
  function startStop() {
    if (stopTimer) return;
    if (!stopTargetId) { toast('먼저 연락할 상대를 골라 주세요'); return; }
    stopLeft = STOP_SECONDS;
    var l = $('#stopLine');
    if (l) l.textContent = '숨 한 번 고르고… 10초 시작합니다.';
    var lose = $('#stopLose');
    if (lose) lose.hidden = false;
    stopTimer = setInterval(stopTick, 1000);
    renderStop();
    playSfx('pour', 0.25);
  }
  function winStop() {
    if (stopTimer || stopLeft > 0) return;
    state.defense = (state.defense || 0) + 1;
    save();
    var b = currentBuddy();
    var lines = (D.stopLines || {})[b.id] || [];
    var box = $('#stopLine');
    if (box) box.textContent = '방어 성공! ' + (lines[0] || '내일 아침의 내가 고마워할 거예요.');
    var lose = $('#stopLose');
    if (lose) lose.hidden = true;
    stopLeft = STOP_SECONDS;
    renderStop();
    renderLevel();
    playChime(0.55);
    vibrate(20);
    toast('흑역사 방어 +1 🛡️ 오늘 밤은 이겼어요');
  }
  function loseStop() {
    if (stopTimer) { clearInterval(stopTimer); stopTimer = null; }
    var box = $('#stopLine');
    if (box) box.textContent = '보냈어요… 괜찮아요. 내일 아침에 물 한 잔과 함께 지우개를 찾아봐요.';
    var lose = $('#stopLose');
    if (lose) lose.hidden = true;
    stopLeft = STOP_SECONDS;
    renderStop();
    toast('다음엔 10초만 버텨 봐요 🌙');
  }

  /* ── 오늘의 볼거리·노래 추천 ───────────────────────────── */
  function renderReco() {
    if (!D.recs) return;
    var mood = MOOD_LABEL[state.mood] ? state.mood : 'why';
    var list = D.recs[mood] || D.recs.why || [];
    if (!list.length) return;
    var item = list[(state.recIdx || 0) % list.length];
    var pair = $('#recoPair');
    if (pair) pair.textContent = drinkById(state.drink).name + ' · ' + (MOOD_LABEL[mood] || '오늘의 기분');
    var k = $('#recoKind');
    if (k) k.textContent = item.kind;
    var t = $('#recoTitle');
    if (t) t.textContent = item.title;
    var desc = $('#recoDesc');
    if (desc) desc.textContent = item.desc;
    var tip = $('#recoTip');
    if (tip) tip.textContent = (D.drinkTips || {})[state.drink] || '';
    var link = $('#recoLink');
    if (link) {
      var q = encodeURIComponent(item.q || item.title);
      link.href = item.kind === '넷플릭스'
        ? 'https://www.netflix.com/search?q=' + q
        : 'https://www.youtube.com/results?search_query=' + q;
      link.textContent = item.kind === '넷플릭스' ? '넷플릭스에서 찾기 ↗' : '유튜브에서 찾기 ↗';
    }
  }
  function nextReco() {
    state.recIdx = (state.recIdx || 0) + 1;
    save();
    renderReco();
    vibrate(8);
  }

  /* ── 혼술 레벨 · 뱃지 ─────────────────────────────────── */
  function visitCount() { return Object.keys(state.visits || {}).length; }
  function xpTotal() {
    var R = D.xpRule || { glass: 10, visit: 30, type: 50, defense: 20 };
    return (state.log.length * R.glass) + (visitCount() * R.visit) +
      (state.typeDone ? R.type : 0) + ((state.defense || 0) * R.defense);
  }
  function levelInfo() {
    var xp = xpTotal();
    var lv = D.levels[0];
    var next = null;
    for (var i = 0; i < D.levels.length; i++) {
      if (xp >= D.levels[i].xp) lv = D.levels[i];
      else { next = D.levels[i]; break; }
    }
    var base = lv.xp;
    var span = next ? (next.xp - base) : 1;
    var pct = next ? Math.min(100, Math.max(0, Math.round(((xp - base) / span) * 100))) : 100;
    return { xp: xp, lv: lv, next: next, pct: pct };
  }
  function dryDays() {
    if (!state.log.length) return 0;
    var map = {};
    state.log.forEach(function (e) { map[dateKey(new Date(e.t))] = true; });
    var n = 0;
    var d = new Date();
    for (var i = 0; i < 60; i++) {
      if (map[dateKey(d)]) break;
      n += 1;
      d.setDate(d.getDate() - 1);
    }
    return n;
  }
  function badgeOn(id) {
    switch (id) {
      case 'first': return state.log.length >= 1;
      case 'five': return state.log.length >= 5;
      case 'twenty': return state.log.length >= 20;
      case 'dry3': return dryDays() >= 3;
      case 'typetest': return !!state.typeDone;
      case 'defense': return (state.defense || 0) >= 1;
      case 'visit3': return visitCount() >= 3;
      case 'visit10': return visitCount() >= 10;
      default: return false;
    }
  }
  function renderLevel() {
    if (!D.levels) return;
    var info = levelInfo();
    var b = $('#levelBadge');
    if (b) b.textContent = 'Lv.' + info.lv.lv;
    var n = $('#levelName');
    if (n) n.textContent = info.lv.name;
    var x = $('#levelXp');
    if (x) x.textContent = info.next ? (info.xp + ' / ' + info.next.xp + ' XP') : (info.xp + ' XP · 만렙');
    var f = $('#levelFill');
    if (f) f.style.width = info.pct + '%';
    var note = $('#levelNote');
    if (note) {
      note.textContent = (info.next
        ? '다음 레벨까지 ' + (info.next.xp - info.xp) + ' XP'
        : '만렙 달성!') + ' · 혼술집 ' + visitCount() + '곳 방문';
    }
    var grid = $('#badgeGrid');
    if (!grid) return;
    grid.innerHTML = '';
    (D.badges || []).forEach(function (bd) {
      var on = badgeOn(bd.id);
      var el = document.createElement('div');
      el.className = 'badge-item' + (on ? ' is-on' : '');
      el.innerHTML = '<span class="bi-emoji" aria-hidden="true">' + (on ? bd.emoji : '🔒') + '</span>'
        + '<span class="bi-name">' + bd.name + '</span>'
        + '<span class="bi-cond">' + (on ? '획득' : bd.cond) + '</span>';
      grid.appendChild(el);
    });
  }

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
    if (next === 'bars') renderBars();
    if (next === 'games') { renderQuiz(); syncRouletteDrink(); renderType(); renderStopTargets(); renderStop(); }
    if (next === 'home') renderReco();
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
        '<div class="pct-row" style="margin-top:10px"><span>내 선택과 같은 쪽</span><strong style="color:#B45309">' + myPct + '%</strong></div>';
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
    var parts = ['<circle cx="120" cy="120" r="112" fill="#FFFDF8" stroke="rgba(180,110,30,0.3)" stroke-width="1.5"/>'];
    var g = ['<g class="wheel-rot" id="wheelRot">'];
    for (var i = 0; i < N; i++) {
      var a0 = i * seg;
      var a1 = a0 + seg;
      var p0 = wheelPt(108, a0);
      var p1 = wheelPt(108, a1);
      var fill = i % 2 === 0 ? hexA(tone, 0.42) : '#FDF1DC';
      g.push('<path d="M120 120 L' + p0[0].toFixed(2) + ' ' + p0[1].toFixed(2) +
        ' A108 108 0 0 1 ' + p1[0].toFixed(2) + ' ' + p1[1].toFixed(2) +
        ' Z" fill="' + fill + '" stroke="rgba(255,253,246,0.9)" stroke-width="1"/>');
      var mid = a0 + seg / 2;
      var lp = wheelPt(71, mid);
      g.push('<text x="' + lp[0].toFixed(1) + '" y="' + lp[1].toFixed(1) +
        '" text-anchor="middle" dominant-baseline="middle" font-size="8.4" font-weight="700" fill="#2C1A0E" style="letter-spacing:-0.3px">' +
        (items[i].w || items[i].name) + '</text>');
    }
    g.push('</g>');
    svg.innerHTML = parts.join('') + g.join('') + '<circle cx="120" cy="120" r="40" fill="#FFFDF8" stroke="rgba(180,110,30,0.3)"/>';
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
    renderLevel();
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
      '<div class="row" style="border-top:1px solid rgba(180,110,30,.18);margin-top:6px;padding-top:6px">' +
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

    var areaChips = $$('#areaFilter .bar-chip');
    areaChips.forEach(function (c) {
      c.addEventListener('click', function () { setBarFilter('area', c.dataset.area, c); vibrate(6); });
    });
    var styleChips = $$('#styleFilter .bar-chip');
    styleChips.forEach(function (c) {
      c.addEventListener('click', function () { setBarFilter('style', c.dataset.style, c); vibrate(6); });
    });
    var barSearch = $('#barSearch');
    if (barSearch) {
      barSearch.addEventListener('input', function () {
        barQuery = normText(barSearch.value);
        var clear = $('#barSearchClear');
        if (clear) clear.hidden = !barQuery;
        renderBars();
      });
      barSearch.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') { e.preventDefault(); barSearch.blur(); }
      });
    }
    var barClearBtn = $('#barSearchClear');
    if (barClearBtn) barClearBtn.addEventListener('click', clearBarSearch);

    var seg = $$('.seg-btn');
    seg.forEach(function (s) {
      s.addEventListener('click', function () {
        seg.forEach(function (x) {
          var on = x === s;
          x.classList.toggle('is-active', on);
          x.setAttribute('aria-selected', on ? 'true' : 'false');
        });
        var isBal = s.dataset.game === 'balance';
        var panels = [
          ['balance', '#panel-balance'], ['roulette', '#panel-roulette'],
          ['type', '#panel-type'], ['stop', '#panel-stop']
        ];
        panels.forEach(function (p) {
          var el = $(p[1]);
          if (el) el.hidden = p[0] !== s.dataset.game;
        });
        if (isBal) renderQuiz();
        else if (s.dataset.game === 'roulette') syncRouletteDrink();
        else if (s.dataset.game === 'type') renderType();
        else { renderStopTargets(); renderStop(); }
      });
    });

    var next = $('#nextQuizBtn');
    if (next) next.addEventListener('click', function () {
      quizIndex = (quizIndex + 1) % D.balance.length;
      quizAnswer = null;
      renderQuiz();
      var card = $('#quizOpts');
      if (card) revealVertical(card, 'center');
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
      soundBtn.setAttribute('aria-label', state.sound ? '소리 끄기' : '소리 켜기');
      soundBtn.addEventListener('click', function () {
        state.sound = !state.sound;
        save();
        soundBtn.classList.toggle('is-off', !state.sound);
        soundBtn.textContent = state.sound ? '🔊' : '🔇';
        soundBtn.setAttribute('aria-label', state.sound ? '소리 끄기' : '소리 켜기');
        if (state.sound) { playChime(0.4); applyAmbience(); toast('소리 켜짐 🔊 효과음이 나와요'); }
        else { stopSpeaking(); applyAmbience(); toast('소리 꺼짐 🔇'); }
      });
    }

    var ambienceBtn = $('#ambienceBtn');
    if (ambienceBtn) {
      renderAmbienceBtn();
      ambienceBtn.addEventListener('click', function () {
        lastInteraction = Date.now();
        state.ambience = !state.ambience;
        save();
        renderAmbienceBtn();
        applyAmbience();
        toast(state.ambience ? '포차 배경음 켜짐 🎧' : '배경음 꺼짐 🔇');
      });
    }

    var shareBtn = $('#shareBtn');
    if (shareBtn) shareBtn.addEventListener('click', shareApp);

    var recoNext = $('#recoNext');
    if (recoNext) recoNext.addEventListener('click', nextReco);
    var typeRetry = $('#typeRetry');
    if (typeRetry) typeRetry.addEventListener('click', resetType);
    var stopStartBtn = $('#stopStart');
    if (stopStartBtn) stopStartBtn.addEventListener('click', startStop);
    var stopWinBtn = $('#stopWin');
    if (stopWinBtn) stopWinBtn.addEventListener('click', winStop);
    var stopLoseBtn = $('#stopLose');
    if (stopLoseBtn) stopLoseBtn.addEventListener('click', loseStop);
    var barListEl = $('#barList');
    if (barListEl) barListEl.addEventListener('click', function (e) {
      var btn = e.target && e.target.closest ? e.target.closest('[data-visit]') : null;
      if (!btn) return;
      e.preventDefault();
      toggleVisit(btn.getAttribute('data-visit'));
    });

    var voiceBtn = $('#voiceBtn');
    if (voiceBtn) voiceBtn.addEventListener('click', function () {
      lastInteraction = Date.now();
      if (lastSaid.text) {
        say(lastSaid.text, lastSaid.key);
        toast('한 번 더 보여드릴게요 💬');
      } else {
        sayGreeting();
      }
    });

    ['cardToast', 'cardStory', 'cardAnju'].forEach(function (id) {
      var el = $('#' + id);
      if (!el) return;
      el.addEventListener('click', function () {
        var kind = id === 'cardToast' ? 'toast' : (id === 'cardStory' ? 'story' : 'anju');
        showCard(kind);
        vibrate(8);
      });
    });

    var stageEl = $('#buddyStage');
    if (stageEl) stageEl.addEventListener('click', function (e) {
      if (e.target.closest('button')) return;
      lastInteraction = Date.now();
      if (lastSaid.text) say(lastSaid.text, lastSaid.key);
      else sayGreeting();
      playStageVideo(true);
    });

    var bvid = $('#buddyVideo');
    if (bvid) {
      bvid.addEventListener('ended', function () { bvid.classList.remove('is-on'); });
      bvid.addEventListener('error', function () { bvid.classList.remove('is-on'); });
    }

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

    // 화면 상호작용 시 idle 타이머 갱신 + 첫 터치에 오디오 잠금 해제
    ['pointerdown', 'keydown', 'touchstart'].forEach(function (ev) {
      document.addEventListener(ev, function () {
        lastInteraction = Date.now();
        if (!audioUnlocked) unlockAudio();
      }, { passive: true });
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
      var idle = contentOf(b.id).idle || [];
      var ii = pickIndex(idle, 'idle-' + b.id);
      if (ii >= 0) say(idle[ii], 'idle-' + b.id + '-' + ii);
    }, 30000);
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) {
        if (ambienceAudio) { try { ambienceAudio.pause(); } catch (e) {} }
      } else {
        updateTimer();
        applyAmbience();
      }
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
    renderBars();
    syncRouletteDrink();
    updateTimer();
    renderLog();
    renderLevel();
    renderType();
    renderStopTargets();
    renderStop();
    renderReco();
    bind();
    installHorizontalGuard();
    startLoops();
    preloadSfx();
    sayGreeting();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
