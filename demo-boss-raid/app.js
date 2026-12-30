/* ==========================================================================
   視聴者参加型 ボス討伐ゲージ — Interactive demo logic
   No localStorage, no external requests, no tracking. Everything is simulated.
   ========================================================================== */
(function () {
  'use strict';

  /* ------------------------------------------------------------------ *
   *  Data
   * ------------------------------------------------------------------ */
  var THEMES = {
    slime: {
      accent: '#34D399',
      names: { ko: '슬라임 킹', ja: 'スライムキング' },
      spark: ['#34D399', '#A7F3D0', '#6EE7B7', '#FDE68A', '#FFFFFF', '#10B981'],
      ring: '#A7F3D0'
    },
    dragon: {
      accent: '#FB923C',
      names: { ko: '메카 드래곤', ja: 'メカドラゴン' },
      spark: ['#FB923C', '#FDE047', '#FDBA74', '#F43F5E', '#FFFFFF', '#F97316'],
      ring: '#FDBA74'
    },
    ghost: {
      accent: '#A78BFA',
      names: { ko: '네온 고스트', ja: 'ネオンゴースト' },
      spark: ['#A78BFA', '#22D3EE', '#F472B6', '#C4B5FD', '#FFFFFF', '#818CF8'],
      ring: '#C4B5FD'
    }
  };

  var VIEWERS = {
    ko: ['달빛고래', '민트초코', '새벽세시', '감자수프', '한강러버', '구름산책', '초코비', '별헤는밤', '오늘도야근', '복숭아티', '겨울바다', '네온토끼'],
    ja: ['ねこまる', 'たなか', 'ゆうき', 'さくら', 'あおい', 'りょう', 'みなと', 'こはる', 'そら', 'ひなた', 'なつめ', 'くろねこ']
  };

  var CHAT_MSGS = {
    ko: ['가자!', '딜 넣어!', 'ㅋㅋㅋ', '한 방!', '보스 잡자', '출근!', '밥 먹고 왔어요'],
    ja: ['いけー', '888', 'とどめ!', 'がんばれ', 'きたー', 'それな', 'ねむい']
  };

  var I18N = {
    ko: {
      docTitle: '시청자 참여형 보스 레이드 게이지 — 인터랙티브 데모',
      appTitle: '시청자 참여형 보스 레이드 게이지',
      appSub: '視聴者参加型 ボス討伐ゲージ · OBS 오버레이 인터랙티브 데모',
      stagePreview: '오버레이 미리보기',
      bgGame: '게임 화면', bgCheck: '투명 체크', bgLight: '라이트 배경',
      tagGame: '게임 화면 (예시)', tagCheck: '투명 배경 (체크)', tagLight: '라이트 배경',
      liveFeed: '실시간 반응',
      top3: '기여도 TOP 3', top3Empty: '아직 기여자 없음',
      panelTitle: '체험 컨트롤', panelHint: '버튼을 눌러 시청자 공격을 시뮬레이션해 보세요',
      secAttack: '공격 시뮬레이션', secAttackHint: '클릭 1회 = 시청자 1명의 반응',
      btnChat: '일반 채팅', btnChatSub: '채팅 1건',
      btnLike: '좋아요 / 草', btnLikeSub: '좋아요 · 반응',
      btnFirst: '첫 방문', btnFirstSub: '첫 방문 인사',
      btnSuper: '슈퍼챗', btnSuperSub: '¥500 슈퍼챗',
      btnCombo: '연타 테스트', btnComboSub: '자동 10회',
      btnReset: '리셋', btnResetSub: 'Lv.1부터',
      secTheme: '보스 테마',
      thSlime: '슬라임 킹', thDragon: '메카 드래곤', thGhost: '네온 고스트',
      thSlimeTag: '초급 보스', thDragonTag: '중급 보스', thGhostTag: '상급 보스',
      secUpload: '커스텀 이미지 업로드', secUploadHint: '완전판 기능 미리보기',
      uploadTitle: '보스 캐릭터 교체', uploadDesc: 'PNG · JPG · WebP · GIF · SVG',
      uploadPick: '이미지 선택', uploadActive: '적용 중', uploadClear: '해제',
      uploadErr: '이미지 파일만 올릴 수 있습니다 (최대 8MB)',
      mvpTotal: '총 데미지', mvpShare: '기여율',
      nextBoss: '다음 보스 Lv.{n} 등장', levelToast: 'Lv.{n} 등장!',
      evLike: '좋아요', evFirst: '첫 방문', evSuper: '슈퍼챗 ¥500',
      footnote: '체험용 데모입니다. 누른 기록과 업로드한 이미지는 저장·전송되지 않으며 외부 추적도 없습니다.'
    },
    ja: {
      docTitle: '視聴者参加型 ボス討伐ゲージ — インタラクティブデモ',
      appTitle: '視聴者参加型 ボス討伐ゲージ',
      appSub: '視聴者参加型 ボス討伐ゲージ · OBSオーバーレイ インタラクティブデモ',
      stagePreview: 'オーバーレイ プレビュー',
      bgGame: 'ゲーム画面', bgCheck: '透過チェック', bgLight: 'ライト背景',
      tagGame: 'ゲーム画面（サンプル）', tagCheck: '透過背景（チェック）', tagLight: 'ライト背景',
      liveFeed: 'リアルタイム反応',
      top3: '貢献度 TOP 3', top3Empty: 'まだ貢献者なし',
      panelTitle: '体験コントロール', panelHint: 'ボタンを押して視聴者の攻撃をシミュレーション',
      secAttack: '攻撃シミュレーション', secAttackHint: '1クリック = 視聴者1人の反応',
      btnChat: '通常チャット', btnChatSub: 'チャット1件',
      btnLike: 'いいね / 草', btnLikeSub: 'いいね・リアクション',
      btnFirst: '初見', btnFirstSub: '初見あいさつ',
      btnSuper: 'スーパーチャット', btnSuperSub: '¥500 スーパーチャット',
      btnCombo: '連打テスト', btnComboSub: '自動10回',
      btnReset: 'リセット', btnResetSub: 'Lv.1から',
      secTheme: 'ボステーマ',
      thSlime: 'スライムキング', thDragon: 'メカドラゴン', thGhost: 'ネオンゴースト',
      thSlimeTag: '初級ボス', thDragonTag: '中級ボス', thGhostTag: '上級ボス',
      secUpload: 'カスタム画像アップロード', secUploadHint: '完全版機能プレビュー',
      uploadTitle: 'ボスキャラクター差し替え', uploadDesc: 'PNG・JPG・WebP・GIF・SVG',
      uploadPick: '画像を選択', uploadActive: '適用中', uploadClear: '解除',
      uploadErr: '画像ファイルのみアップロードできます（最大8MB）',
      mvpTotal: '合計ダメージ', mvpShare: '貢献率',
      nextBoss: '次のボス Lv.{n} 登場', levelToast: 'Lv.{n} 登場！',
      evLike: '草', evFirst: '初見', evSuper: 'スーパーチャット ¥500',
      footnote: '体験用デモです。クリック履歴やアップロード画像は保存・送信されず、外部トラッキングもありません。'
    }
  };

  var AMOUNTS = { chat: 5, like: 15, first: 30, super: 150 };
  var HP_BASE = 500;
  var HP_STEP = 250;
  var NEXT_DELAY = 3200;
  var GHOST_DELAY = 0.36;
  var GHOST_DRAIN_SEC = 0.75;

  /* ------------------------------------------------------------------ *
   *  DOM
   * ------------------------------------------------------------------ */
  function $(sel) { return document.querySelector(sel); }
  function $all(sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); }

  var app = $('#app');
  var stage = $('#stage');
  var stageTag = $('#stageTag');
  var bgBtns = $all('#bgSeg .seg-btn');
  var langBtns = $all('#langSeg .lang-btn');
  var atkBtns = $all('#atkGrid .atk');
  var comboBtn = $('.atk--combo');
  var themeCards = $all('#themes .theme-card');
  var boss = $('#boss');
  var bossSlot = $('#bossSlot');
  var bossFigs = $all('.boss-fig');
  var bossCustom = $('#bossCustom');
  var bossLv = $('#bossLv');
  var bossName = $('#bossName');
  var hpNow = $('#hpNow');
  var hpMax = $('#hpMax');
  var hpFill = $('#hpFill');
  var hpGhost = $('#hpGhost');
  var hpbar = $('#hpbar');
  var floatLayer = $('#floatLayer');
  var feedWrap = $('#feedWrap');
  var feed = $('#feed');
  var top3List = $('#top3List');
  var mvpBanner = $('#mvpBanner');
  var mvpBannerName = $('#mvpBannerName');
  var flashEl = $('#flash');
  var defeatEl = $('#defeat');
  var mvpName = $('#mvpName');
  var mvpDmg = $('#mvpDmg');
  var mvpShare = $('#mvpShare');
  var nextLabel = $('#nextLabel');
  var enterToast = $('#enterToast');
  var canvas = $('#fxCanvas');
  var ctx = canvas.getContext('2d');
  var uploadBtn = $('#uploadBtn');
  var uploadPreview = $('#uploadPreview');
  var uploadThumb = $('#uploadThumb');
  var uploadFileName = $('#uploadFileName');
  var uploadDesc = $('#uploadDesc');
  var uploadClear = $('#uploadClear');
  var fileInput = $('#fileInput');

  /* ------------------------------------------------------------------ *
   *  State
   * ------------------------------------------------------------------ */
  var state = {
    lang: 'ko',
    theme: 'slime',
    bg: 'game',
    level: 1,
    maxHp: HP_BASE,
    hp: HP_BASE,
    ghostHp: HP_BASE,
    ghostDelay: 0,
    contributors: new Map(),
    feed: [],
    defeated: false,
    comboBusy: false,
    lastMvp: -1,
    lastViewer: -1,
    customUrl: null,
    unitPx: 8,
    timers: { defeat: null, combo: null, enter: null, banner: null, hit: null, toast: null, uploadErr: null }
  };

  /* ------------------------------------------------------------------ *
   *  Small helpers
   * ------------------------------------------------------------------ */
  function t(key, vars) {
    var s = (I18N[state.lang] && I18N[state.lang][key]) || key;
    if (vars) {
      Object.keys(vars).forEach(function (k) { s = s.replace('{' + k + '}', vars[k]); });
    }
    return s;
  }
  function fmt(n) { return Math.round(n).toLocaleString('en-US'); }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function hpForLevel(lv) { return HP_BASE + (lv - 1) * HP_STEP; }
  function viewerName(idx) { return VIEWERS[state.lang][idx % VIEWERS[state.lang].length]; }
  function viewerHue(idx) { return (idx * 47 + 160) % 360; }
  function initialOf(name) { return String(name || '?').trim().charAt(0) || '?'; }
  function randomViewer() {
    var n = VIEWERS.ko.length;
    var i;
    do { i = Math.floor(Math.random() * n); } while (n > 1 && i === state.lastViewer);
    state.lastViewer = i;
    return i;
  }

  /* ------------------------------------------------------------------ *
   *  Layout metrics (--u = 1% of stage width)
   * ------------------------------------------------------------------ */
  var canvasW = 0, canvasH = 0, dpr = 1;
  function sizeCanvas() {
    var w = stage.clientWidth || 1;
    var h = stage.clientHeight || 1;
    if (w === canvasW && h === canvasH) return;
    canvasW = w; canvasH = h;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    particles.length = 0;
    rings.length = 0;
    ctx.clearRect(0, 0, canvasW, canvasH);
  }
  function layoutMetrics() {
    var w = stage.clientWidth || 1;
    state.unitPx = w / 100;
    stage.style.setProperty('--u', state.unitPx.toFixed(3) + 'px');
    sizeCanvas();
  }

  /* ------------------------------------------------------------------ *
   *  FX canvas (particles & shockwave rings)
   * ------------------------------------------------------------------ */
  var particles = [];
  var rings = [];

  function bossCenter() {
    var s = stage.getBoundingClientRect();
    var b = bossSlot.getBoundingClientRect();
    return {
      x: b.left - s.left + b.width / 2,
      y: b.top - s.top + b.height * 0.5,
      r: Math.max(10, b.width * 0.4)
    };
  }

  function addParticle(p) { if (particles.length < 420) particles.push(p); }

  function hitSparks(type) {
    var c = bossCenter();
    var th = THEMES[state.theme];
    var n = type === 'super' ? 34 : type === 'first' ? 17 : type === 'like' ? 13 : 10;
    var speed = type === 'super' ? 380 : type === 'first' ? 260 : 210;
    for (var i = 0; i < n; i++) {
      var a = Math.random() * Math.PI * 2;
      var sp = (0.25 + Math.random() * 0.95) * speed;
      var life = 0.3 + Math.random() * 0.35;
      addParticle({
        x: c.x + Math.cos(a) * c.r * 0.4 * Math.random(),
        y: c.y + Math.sin(a) * c.r * 0.4 * Math.random(),
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 40,
        g: 260, drag: 0.985,
        life: life, maxLife: life,
        size: 1.5 + Math.random() * 2.8,
        color: pick(th.spark),
        shape: Math.random() < 0.32 ? 'line' : 'dot',
        rot: 0, vr: 0
      });
    }
    if (type === 'super' || type === 'first') {
      var rl = type === 'super' ? 0.5 : 0.34;
      rings.push({
        x: c.x, y: c.y, r: c.r * 0.3,
        maxR: c.r * (type === 'super' ? 1.6 : 1.0),
        life: rl, maxLife: rl,
        color: th.ring, alpha: 0.85, width: type === 'super' ? 6 : 4
      });
    }
    ensureLoop();
  }

  function explodeFx() {
    var c = bossCenter();
    var th = THEMES[state.theme];
    var colors = [th.accent, '#FFFFFF', '#FDE68A', th.ring].concat(th.spark);
    var i, a, sp, life, shape;

    for (i = 0; i < 115; i++) {
      a = Math.random() * Math.PI * 2;
      sp = 140 + Math.pow(Math.random(), 0.6) * 700;
      life = 0.7 + Math.random() * 0.85;
      shape = Math.random() < 0.36 ? 'rect' : (Math.random() < 0.3 ? 'line' : 'dot');
      addParticle({
        x: c.x + Math.cos(a) * c.r * 0.22,
        y: c.y + Math.sin(a) * c.r * 0.22,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 90,
        g: 430, drag: 0.976,
        life: life, maxLife: life,
        size: shape === 'rect' ? 3 + Math.random() * 4.5 : 2 + Math.random() * 4.5,
        color: pick(colors),
        shape: shape,
        rot: Math.random() * 6.28,
        vr: (Math.random() * 2 - 1) * 9
      });
    }
    for (i = 0; i < 36; i++) {
      life = 1.1 + Math.random() * 0.9;
      addParticle({
        x: c.x + (Math.random() * 2 - 1) * c.r * 0.7,
        y: c.y + (Math.random() * 2 - 1) * c.r * 0.5,
        vx: (Math.random() * 2 - 1) * 130,
        vy: -(60 + Math.random() * 190),
        g: -30, drag: 0.99,
        life: life, maxLife: life,
        size: 1.5 + Math.random() * 2.6,
        color: pick(colors),
        shape: 'dot',
        rot: 0, vr: 0
      });
    }

    rings.push({ x: c.x, y: c.y, r: c.r * 0.25, maxR: c.r * 3.6, life: 0.78, maxLife: 0.78, color: '#FFFFFF', alpha: 0.95, width: 9 });
    rings.push({ x: c.x, y: c.y, r: c.r * 0.2, maxR: c.r * 2.5, life: 0.6, maxLife: 0.6, color: th.accent, alpha: 0.9, width: 6 });

    window.setTimeout(function () {
      rings.push({ x: c.x, y: c.y, r: c.r * 0.4, maxR: c.r * 5.2, life: 0.9, maxLife: 0.9, color: th.ring, alpha: 0.6, width: 4 });
      ensureLoop();
    }, 110);
    ensureLoop();
  }

  var rafId = null;
  var lastFrame = 0;

  function ensureLoop() {
    if (rafId == null) {
      lastFrame = 0;
      rafId = window.requestAnimationFrame(tick);
    }
  }

  function tick(now) {
    var dt = lastFrame ? Math.min(0.05, (now - lastFrame) / 1000) : 0.016;
    lastFrame = now;

    /* delayed residual HP bar */
    if (state.ghostDelay > 0) {
      state.ghostDelay -= dt;
    } else if (state.ghostHp > state.hp) {
      state.ghostHp = Math.max(state.hp, state.ghostHp - (state.maxHp / GHOST_DRAIN_SEC) * dt);
      hpGhost.style.width = ((state.ghostHp / state.maxHp) * 100).toFixed(2) + '%';
    }

    drawFx(dt);

    var active = particles.length > 0 || rings.length > 0 || state.ghostHp > state.hp + 0.01 || state.ghostDelay > 0;
    if (active) {
      rafId = window.requestAnimationFrame(tick);
    } else {
      rafId = null;
      lastFrame = 0;
    }
  }

  function drawFx(dt) {
    if (!canvasW || !canvasH) return;
    ctx.clearRect(0, 0, canvasW, canvasH);
    if (!particles.length && !rings.length) return;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    var i, p, k;
    for (i = rings.length - 1; i >= 0; i--) {
      var r = rings[i];
      r.life -= dt;
      if (r.life <= 0) { rings.splice(i, 1); continue; }
      var pr = 1 - r.life / r.maxLife;
      var rad = r.r + (r.maxR - r.r) * (1 - Math.pow(1 - pr, 3));
      ctx.beginPath();
      ctx.arc(r.x, r.y, rad, 0, Math.PI * 2);
      ctx.strokeStyle = r.color;
      ctx.globalAlpha = Math.max(0, 1 - pr) * r.alpha;
      ctx.lineWidth = r.width * (1 - pr) + 0.6;
      ctx.stroke();
    }

    for (i = particles.length - 1; i >= 0; i--) {
      p = particles[i];
      p.life -= dt;
      if (p.life <= 0) { particles.splice(i, 1); continue; }
      p.vy += p.g * dt;
      p.vx *= p.drag;
      p.vy *= p.drag;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
      k = p.life / p.maxLife;
      ctx.globalAlpha = Math.min(1, k * 1.7);
      ctx.fillStyle = p.color;
      if (p.shape === 'rect') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillRect(-p.size, -p.size * 0.45, p.size * 2, p.size * 0.9);
        ctx.restore();
      } else if (p.shape === 'line') {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(1, p.size * 0.6);
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 0.035, p.y - p.vy * 0.035);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * k + 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  /* ------------------------------------------------------------------ *
   *  HUD rendering
   * ------------------------------------------------------------------ */
  function updateHud() {
    var th = THEMES[state.theme];
    bossLv.textContent = 'Lv.' + state.level;
    bossName.textContent = th.names[state.lang];
    hpNow.textContent = fmt(Math.max(0, Math.ceil(state.hp)));
    hpMax.textContent = fmt(state.maxHp);
    var ratio = clamp(state.hp / state.maxHp, 0, 1);
    hpFill.style.width = (ratio * 100).toFixed(2) + '%';
    hpGhost.style.width = ((state.ghostHp / state.maxHp) * 100).toFixed(2) + '%';
    hpbar.setAttribute('aria-valuenow', String(Math.round(Math.max(0, state.hp))));
    hpbar.setAttribute('aria-valuemax', String(state.maxHp));
    hpbar.classList.toggle('is-low', ratio > 0 && ratio <= 0.25 && !state.defeated);
  }

  function sortedContributors() {
    return Array.from(state.contributors.entries())
      .map(function (e) { return { idx: e[0], dmg: e[1] }; })
      .sort(function (a, b) { return b.dmg - a.dmg || a.idx - b.idx; });
  }

  function renderTop3() {
    var list = sortedContributors().slice(0, 3);
    var max = list.length ? list[0].dmg : 1;
    var medals = ['r1', 'r2', 'r3'];
    var html = '';
    for (var i = 0; i < 3; i++) {
      var row = list[i];
      if (!row) {
        html += '<li class="t3-row t3-row--empty">' +
          '<span class="t3-rank ' + medals[i] + '">' + (i + 1) + '</span>' +
          '<span class="t3-main"><span class="t3-line">' +
          '<span class="t3-av t3-av--empty"></span>' +
          '<span class="t3-name">' + (i === 0 ? esc(t('top3Empty')) : '—') + '</span>' +
          '</span></span></li>';
        continue;
      }
      var name = viewerName(row.idx);
      var w = Math.max(5, Math.round((row.dmg / max) * 100));
      html += '<li class="t3-row' + (i === 0 ? ' is-mvp' : '') + '">' +
        '<span class="t3-rank ' + medals[i] + '">' + (i + 1) + '</span>' +
        '<span class="t3-main">' +
          '<span class="t3-line">' +
            '<span class="t3-av" style="--h:' + viewerHue(row.idx) + '">' + esc(initialOf(name)) + '</span>' +
            '<span class="t3-name">' + esc(name) + '</span>' +
            (i === 0 ? '<span class="t3-mvp">MVP</span>' : '') +
            '<span class="t3-dmg num">' + fmt(row.dmg) + '</span>' +
          '</span>' +
          '<span class="t3-bar"><i style="width:' + w + '%"></i></span>' +
        '</span></li>';
    }
    top3List.innerHTML = html;
  }

  function feedMsg(ev) {
    var L = state.lang;
    if (ev.type === 'chat') {
      var arr = CHAT_MSGS[L];
      return arr[ev.msgIdx % arr.length];
    }
    if (ev.type === 'like') return I18N[L].evLike;
    if (ev.type === 'first') return I18N[L].evFirst;
    return I18N[L].evSuper;
  }

  function renderFeed() {
    var items = state.feed.slice(-3).reverse();
    if (!items.length) {
      feed.innerHTML = '';
      feedWrap.classList.remove('has-items');
      return;
    }
    feedWrap.classList.add('has-items');
    feed.innerHTML = items.map(function (ev, i) {
      var name = viewerName(ev.idx);
      return '<li class="feed-item feed-item--' + ev.type + (i === 0 ? ' is-new' : '') + '">' +
        '<span class="feed-av" style="--h:' + viewerHue(ev.idx) + '">' + esc(initialOf(name)) + '</span>' +
        '<span class="feed-main"><b class="feed-name">' + esc(name) + '</b><span class="feed-msg">' + esc(feedMsg(ev)) + '</span></span>' +
        '<span class="feed-dmg num">-' + ev.amount + '</span>' +
        '</li>';
    }).join('');
  }

  /* ------------------------------------------------------------------ *
   *  Damage floats
   * ------------------------------------------------------------------ */
  var floatSeq = 0;
  var FLOAT_SPOTS = [
    [50, 41], [40, 44], [60, 43], [45, 36],
    [56, 37], [34, 40], [66, 40], [51, 34]
  ];
  function spawnFloat(type, amount) {
    var u = state.unitPx;
    var el = document.createElement('div');
    el.className = 'float float--' + type;
    var spot = FLOAT_SPOTS[floatSeq % FLOAT_SPOTS.length];
    floatSeq += 1;
    var spreadX = type === 'super' ? 2.5 : 3.2;
    var spreadY = type === 'super' ? 2.5 : 3.2;
    el.style.setProperty('--x', (spot[0] + (Math.random() * 2 - 1) * spreadX).toFixed(2) + '%');
    el.style.setProperty('--y', (spot[1] + (Math.random() * 2 - 1) * spreadY).toFixed(2) + '%');
    el.style.setProperty('--dx', ((Math.random() * 2 - 1) * u * 6).toFixed(1) + 'px');
    el.style.setProperty('--rot', ((Math.random() * 2 - 1) * 6).toFixed(1) + 'deg');
    if (type === 'super') {
      var tag = document.createElement('span');
      tag.className = 'float-tag';
      tag.textContent = 'SUPER CHAT';
      el.appendChild(tag);
    }
    var num = document.createElement('span');
    num.className = 'float-num num';
    num.textContent = '-' + amount;
    el.appendChild(num);
    floatLayer.appendChild(el);
    var remove = function () { if (el.parentNode) el.parentNode.removeChild(el); };
    el.addEventListener('animationend', remove, { once: true });
    window.setTimeout(remove, 1800);
  }

  /* ------------------------------------------------------------------ *
   *  Hit feedback
   * ------------------------------------------------------------------ */
  function triggerHit() {
    boss.classList.remove('is-hit');
    void boss.offsetWidth;
    boss.classList.add('is-hit');
    window.clearTimeout(state.timers.hit);
    state.timers.hit = window.setTimeout(function () { boss.classList.remove('is-hit'); }, 320);
  }

  function flash(big) {
    flashEl.classList.remove('is-on', 'is-mini');
    void flashEl.offsetWidth;
    flashEl.classList.add(big ? 'is-on' : 'is-mini');
  }

  function pulseStage() {
    stage.classList.remove('is-thump');
    void stage.offsetWidth;
    stage.classList.add('is-thump');
  }

  function showMvpBanner(name) {
    mvpBannerName.textContent = name;
    mvpBanner.classList.remove('is-on');
    void mvpBanner.offsetWidth;
    mvpBanner.classList.add('is-on');
  }
  function hideMvpBanner() { mvpBanner.classList.remove('is-on'); }

  function checkMvpChange() {
    var list = sortedContributors();
    var leader = list.length ? list[0].idx : -1;
    if (leader !== state.lastMvp) {
      state.lastMvp = leader;
      if (leader !== -1) showMvpBanner(viewerName(leader));
      else hideMvpBanner();
    }
  }

  /* ------------------------------------------------------------------ *
   *  Attack / defeat / next boss / reset
   * ------------------------------------------------------------------ */
  function attack(type, opts) {
    if (state.defeated) return false;
    opts = opts || {};
    var amount = AMOUNTS[type];
    if (!amount) return false;
    var idx = opts.idx != null ? opts.idx : randomViewer();
    var msgIdx = type === 'chat' ? Math.floor(Math.random() * CHAT_MSGS[state.lang].length) : 0;

    state.hp = Math.max(0, state.hp - amount);
    state.ghostDelay = GHOST_DELAY;
    state.contributors.set(idx, (state.contributors.get(idx) || 0) + amount);

    if (!opts.quiet) {
      state.feed.push({ idx: idx, type: type, amount: amount, msgIdx: msgIdx });
      if (state.feed.length > 12) state.feed.shift();
    }

    spawnFloat(type, amount);
    hitSparks(type);
    triggerHit();
    if (type === 'super') { flash(false); pulseStage(); }

    updateHud();
    renderTop3();
    if (!opts.quiet) renderFeed();
    checkMvpChange();

    if (state.hp <= 0) {
      startDefeat();
    } else {
      ensureLoop();
    }
    return true;
  }

  function startDefeat() {
    state.defeated = true;
    stopCombo();
    hideMvpBanner();

    var list = sortedContributors();
    var mvp = list[0];
    var total = list.reduce(function (s, c) { return s + c.dmg; }, 0) || 1;

    mvpName.textContent = mvp ? viewerName(mvp.idx) : '—';
    mvpDmg.textContent = fmt(mvp ? mvp.dmg : 0);
    mvpShare.textContent = Math.round(((mvp ? mvp.dmg : 0) / total) * 100) + '%';
    nextLabel.textContent = t('nextBoss', { n: state.level + 1 });
    defeatEl.style.setProperty('--next-ms', NEXT_DELAY + 'ms');

    window.clearTimeout(state.timers.hit);
    boss.classList.remove('is-hit');
    boss.classList.add('is-defeated');

    explodeFx();
    flash(true);
    stage.classList.remove('is-shaking');
    void stage.offsetWidth;
    stage.classList.add('is-shaking');

    defeatEl.classList.add('is-on');
    defeatEl.setAttribute('aria-hidden', 'false');

    updateHud();
    hpbar.classList.remove('is-low');

    window.clearTimeout(state.timers.defeat);
    state.timers.defeat = window.setTimeout(nextBoss, NEXT_DELAY);
  }

  function showEnterToast() {
    var th = THEMES[state.theme];
    enterToast.textContent = t('levelToast', { n: state.level }) + ' · ' + th.names[state.lang];
    enterToast.classList.remove('is-on');
    void enterToast.offsetWidth;
    enterToast.classList.add('is-on');
  }

  function nextBoss() {
    state.timers.defeat = null;
    state.defeated = false;
    state.level += 1;
    state.maxHp = hpForLevel(state.level);
    state.hp = state.maxHp;
    state.ghostHp = state.maxHp;
    state.ghostDelay = 0;
    state.contributors.clear();
    state.lastMvp = -1;
    state.feed.length = 0;

    defeatEl.classList.remove('is-on');
    defeatEl.setAttribute('aria-hidden', 'true');
    boss.classList.remove('is-defeated');

    hpbar.classList.add('is-refill');
    window.setTimeout(function () { hpbar.classList.remove('is-refill'); }, 850);

    void boss.offsetWidth;
    boss.classList.add('is-entering');
    window.clearTimeout(state.timers.enter);
    state.timers.enter = window.setTimeout(function () { boss.classList.remove('is-entering'); }, 760);

    updateHud();
    renderTop3();
    renderFeed();
    showEnterToast();
  }

  function resetAll() {
    window.clearTimeout(state.timers.defeat);
    window.clearTimeout(state.timers.enter);
    window.clearTimeout(state.timers.hit);
    state.timers.defeat = null;
    stopCombo();

    state.defeated = false;
    state.level = 1;
    state.maxHp = hpForLevel(1);
    state.hp = state.maxHp;
    state.ghostHp = state.maxHp;
    state.ghostDelay = 0;
    state.contributors.clear();
    state.lastMvp = -1;
    state.lastViewer = -1;
    floatSeq = 0;
    state.feed.length = 0;

    particles.length = 0;
    rings.length = 0;
    if (canvasW && canvasH) ctx.clearRect(0, 0, canvasW, canvasH);
    floatLayer.innerHTML = '';

    defeatEl.classList.remove('is-on');
    defeatEl.setAttribute('aria-hidden', 'true');
    boss.classList.remove('is-defeated', 'is-entering', 'is-hit');
    flashEl.classList.remove('is-on', 'is-mini');
    stage.classList.remove('is-shaking', 'is-thump');
    hideMvpBanner();
    enterToast.classList.remove('is-on');

    hpbar.classList.remove('is-low');
    updateHud();
    renderTop3();
    renderFeed();

    void boss.offsetWidth;
    boss.classList.add('is-entering');
    state.timers.enter = window.setTimeout(function () { boss.classList.remove('is-entering'); }, 760);
  }

  /* ------------------------------------------------------------------ *
   *  Combo test
   * ------------------------------------------------------------------ */
  function stopCombo() {
    if (state.timers.combo) {
      window.clearInterval(state.timers.combo);
      state.timers.combo = null;
    }
    state.comboBusy = false;
    comboBtn.classList.remove('is-busy');
    comboBtn.removeAttribute('aria-disabled');
  }

  function runCombo() {
    if (state.defeated || state.comboBusy) return;
    state.comboBusy = true;
    comboBtn.classList.add('is-busy');
    comboBtn.setAttribute('aria-disabled', 'true');
    var idx = randomViewer();
    var count = 0;
    state.timers.combo = window.setInterval(function () {
      if (state.defeated) { stopCombo(); return; }
      attack('chat', { idx: idx, quiet: count > 0 && count < 9 });
      count += 1;
      if (count >= 10 || state.defeated) stopCombo();
    }, 95);
  }

  /* ------------------------------------------------------------------ *
   *  Language / background / theme
   * ------------------------------------------------------------------ */
  function updateStageTag() {
    var key = state.bg === 'game' ? 'tagGame' : state.bg === 'check' ? 'tagCheck' : 'tagLight';
    stageTag.textContent = t(key);
  }

  function setLang(lang) {
    if (!I18N[lang]) return;
    state.lang = lang;
    document.documentElement.lang = lang;
    document.title = I18N[lang].docTitle;
    $all('[data-i18n]').forEach(function (el) {
      var key = el.getAttribute('data-i18n');
      if (I18N[lang][key] != null) el.textContent = I18N[lang][key];
    });
    langBtns.forEach(function (b) {
      var on = b.getAttribute('data-lang') === lang;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    if (defeatEl.classList.contains('is-on')) {
      nextLabel.textContent = t('nextBoss', { n: state.level + 1 });
    }
    updateStageTag();
    updateHud();
    renderTop3();
    renderFeed();
  }

  function setBg(bg) {
    state.bg = bg;
    stage.setAttribute('data-bg', bg);
    bgBtns.forEach(function (b) {
      var on = b.getAttribute('data-bg') === bg;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    updateStageTag();
  }

  function applyTheme(theme) {
    if (!THEMES[theme]) return;
    state.theme = theme;
    stage.setAttribute('data-theme', theme);
    app.setAttribute('data-theme', theme);
    bossFigs.forEach(function (f) {
      f.classList.toggle('is-active', f.getAttribute('data-fig') === theme);
    });
    themeCards.forEach(function (c) {
      var on = c.getAttribute('data-theme') === theme;
      c.classList.toggle('is-active', on);
      c.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    clearCustom();
    updateHud();

    if (!state.defeated) {
      void boss.offsetWidth;
      boss.classList.remove('is-entering');
      boss.classList.add('is-entering');
      window.clearTimeout(state.timers.enter);
      state.timers.enter = window.setTimeout(function () { boss.classList.remove('is-entering'); }, 760);

      var c = bossCenter();
      var th = THEMES[theme];
      rings.push({ x: c.x, y: c.y, r: c.r * 0.3, maxR: c.r * 1.9, life: 0.5, maxLife: 0.5, color: th.ring, alpha: 0.8, width: 5 });
      ensureLiveSparks(th, c);
      ensureLoop();
    }
  }

  function ensureLiveSparks(th, c) {
    for (var i = 0; i < 18; i++) {
      var a = Math.random() * Math.PI * 2;
      var sp = 90 + Math.random() * 220;
      var life = 0.5 + Math.random() * 0.4;
      addParticle({
        x: c.x + Math.cos(a) * c.r * 0.3,
        y: c.y + Math.sin(a) * c.r * 0.3,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 30,
        g: 120, drag: 0.97,
        life: life, maxLife: life,
        size: 1.5 + Math.random() * 2.4,
        color: pick(th.spark),
        shape: 'dot', rot: 0, vr: 0
      });
    }
  }

  /* ------------------------------------------------------------------ *
   *  Custom image upload
   * ------------------------------------------------------------------ */
  function formatBytes(n) {
    if (n < 1024) return n + ' B';
    if (n < 1024 * 1024) return Math.round(n / 1024) + ' KB';
    return (n / (1024 * 1024)).toFixed(1) + ' MB';
  }

  function showUploadError() {
    uploadBtn.classList.remove('is-error');
    void uploadBtn.offsetWidth;
    uploadBtn.classList.add('is-error');
    uploadDesc.textContent = t('uploadErr');
    window.clearTimeout(state.timers.uploadErr);
    state.timers.uploadErr = window.setTimeout(function () {
      uploadBtn.classList.remove('is-error');
      uploadDesc.textContent = t('uploadDesc');
    }, 2400);
  }

  function clearCustom() {
    if (state.customUrl) {
      window.URL.revokeObjectURL(state.customUrl);
      state.customUrl = null;
    }
    boss.classList.remove('is-custom');
    bossCustom.hidden = true;
    bossCustom.removeAttribute('src');
    uploadPreview.hidden = true;
    uploadBtn.hidden = false;
    uploadThumb.removeAttribute('src');
    uploadFileName.textContent = '—';
    fileInput.value = '';
  }

  function handleFile(file) {
    if (!file) return;
    var okType = file.type && file.type.indexOf('image/') === 0;
    if (!okType || file.size > 8 * 1024 * 1024) {
      showUploadError();
      fileInput.value = '';
      return;
    }
    clearCustom();
    var url = window.URL.createObjectURL(file);
    state.customUrl = url;
    bossCustom.src = url;
    bossCustom.hidden = false;
    boss.classList.add('is-custom');
    uploadThumb.src = url;
    uploadFileName.textContent = file.name + ' · ' + formatBytes(file.size);
    uploadPreview.hidden = false;
    uploadBtn.hidden = true;

    if (!state.defeated) {
      void boss.offsetWidth;
      boss.classList.remove('is-entering');
      boss.classList.add('is-entering');
      window.clearTimeout(state.timers.enter);
      state.timers.enter = window.setTimeout(function () { boss.classList.remove('is-entering'); }, 760);
    }
  }

  /* ------------------------------------------------------------------ *
   *  Event wiring
   * ------------------------------------------------------------------ */
  bgBtns.forEach(function (btn) {
    btn.addEventListener('click', function () { setBg(btn.getAttribute('data-bg')); });
  });

  langBtns.forEach(function (btn) {
    btn.addEventListener('click', function () { setLang(btn.getAttribute('data-lang')); });
  });

  atkBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var atk = btn.getAttribute('data-atk');
      if (atk === 'combo') { runCombo(); return; }
      if (atk === 'reset') { resetAll(); return; }
      attack(atk);
    });
  });

  themeCards.forEach(function (card) {
    card.addEventListener('click', function () { applyTheme(card.getAttribute('data-theme')); });
  });

  uploadBtn.addEventListener('click', function () { fileInput.click(); });
  uploadClear.addEventListener('click', clearCustom);

  fileInput.addEventListener('change', function () {
    handleFile(fileInput.files && fileInput.files[0]);
  });

  ['dragenter', 'dragover'].forEach(function (evt) {
    uploadBtn.addEventListener(evt, function (e) {
      e.preventDefault();
      uploadBtn.classList.add('is-drag');
    });
  });
  ['dragleave', 'dragend'].forEach(function (evt) {
    uploadBtn.addEventListener(evt, function () { uploadBtn.classList.remove('is-drag'); });
  });
  uploadBtn.addEventListener('drop', function (e) {
    e.preventDefault();
    uploadBtn.classList.remove('is-drag');
    var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    handleFile(f);
  });

  /* animation-end cleanup for classes applied directly to stage/flash */
  stage.addEventListener('animationend', function (e) {
    if (e.target === stage) stage.classList.remove('is-shaking', 'is-thump');
  });
  flashEl.addEventListener('animationend', function () {
    flashEl.classList.remove('is-on', 'is-mini');
  });
  mvpBanner.addEventListener('animationend', function () { mvpBanner.classList.remove('is-on'); });
  enterToast.addEventListener('animationend', function () { enterToast.classList.remove('is-on'); });

  window.addEventListener('pagehide', function () {
    if (state.customUrl) window.URL.revokeObjectURL(state.customUrl);
  });

  /* ------------------------------------------------------------------ *
   *  Boot
   * ------------------------------------------------------------------ */
  function init() {
    state.level = 1;
    state.maxHp = hpForLevel(1);
    state.hp = state.maxHp;
    state.ghostHp = state.maxHp;

    setLang('ko');
    setBg('game');
    applyTheme('slime');
    layoutMetrics();
    renderTop3();
    renderFeed();
    updateHud();
    updateStageTag();

    if (window.ResizeObserver) {
      var ro = new ResizeObserver(function () { layoutMetrics(); });
      ro.observe(stage);
    }
    window.addEventListener('resize', layoutMetrics);
    window.addEventListener('orientationchange', function () { window.setTimeout(layoutMetrics, 120); });
  }

  init();
})();
