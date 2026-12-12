/* ============================================================
   main.js — 서울 나이트 · 전국 10개 도시
   ============================================================ */
import { CLOCK_START_MIN, CLOCK_MIN_PER_SEC, TILE } from './config.js?v=r54';
import { buildSprites } from './sprites.js?v=r54';
import { createWorld } from './world.js?v=r54';
import { Renderer } from './render.js?v=r54';
import { Player } from './player.js?v=r54';
import { Input } from './input.js?v=r54';
import { Dialogue } from './dialogue.js?v=r54';
import { CutscenePlayer, CUTSCENES, preloadCutsceneAssets } from './cutscene.js?v=r54';
import { Audio } from './audio.js?v=r54';
import { pad2 } from './util.js?v=r54';
import { CITIES, TOTAL_CHARACTERS, cityById } from './cities.js?v=r54';

const $ = (s) => document.querySelector(s);

const el = {
  world: $('#world'),
  zone: $('#zone-name'),
  clock: $('#clock'),
  day: $('#day-label'),
  prompt: $('#prompt'),
  promptKey: $('#prompt-key'),
  promptText: $('#prompt-text'),
  obj: $('#obj-text'),
  dialogue: $('#dialogue'),
  cutscene: $('#cutscene'),
  csCanvas: $('#cutscene-canvas'),
  csCaption: $('#cs-caption'),
  csSkip: $('#cs-skip'),
  touch: $('#touch'),
  stick: $('#stick'),
  knob: $('#stick-knob'),
  btnA: $('#btn-a'),
  minimap: $('#minimap'),
  minimapCanvas: $('#minimap-canvas'),
  help: $('#help'),
  title: $('#title'),
  btnStart: $('#btn-start'),
  btnSound: $('#btn-sound'),
  btnHelp: $('#btn-help'),
  btnMap: $('#btn-map'),
  btnTravel: $('#btn-travel'),
  travel: $('#travel'),
  travelList: $('#travel-list'),
  fade: $('#travel-fade'),
  fadeMain: $('#fade-main'),
  fadeSub: $('#fade-sub'),
  toast: $('#toast'),
  money: $('#money'),
  btnJobs: $('#btn-jobs'), btnShop: $('#btn-shop'), btnCodex: $('#btn-codex'), btnBag: $('#btn-bag'),
  bag: $('#bag'), bagList: $('#bag-list'), bagDesc: $('#bag-desc'),
  routeMap: $('#route-map'), tfWindow: $('#tf-window'),
  jobs: $('#jobs'), jobsList: $('#jobs-list'), jobsDesc: $('#jobs-desc'),
  shop: $('#shop'), shopList: $('#shop-list'), shopDesc: $('#shop-desc'),
  codex: $('#codex'), codexList: $('#codex-list'), codexDesc: $('#codex-desc'),
  special: $('#special-cutscene'), spVideo: $('#sp-video'), spFallback: $('#sp-fallback'),
  spBg: $('#sp-bg'), spPortrait: $('#sp-portrait'), spDiary: $('#sp-diary'),
  spTitle: $('#sp-title'), spClose: $('#sp-close'), spParticles: $('#sp-particles'),
};

const audio = new Audio();
const sprites = buildSprites();
const world = createWorld();
const renderer = new Renderer(el.world);
const player = new Player(world);

const input = new Input({
  stick: el.stick,
  knob: el.knob,
  btnA: el.btnA,
  onFirstInput: () => { audio.unlock(); },
});

// 첫 화면 어떤 터치/클릭/키 입력에서도 BGM 시작 (거부되면 다음 입력에서 재시도)
['pointerdown','touchstart','click','keydown'].forEach((ev)=>window.addEventListener(ev,()=>{ try{audio.unlock();}catch(_){} },{capture:true,passive:true}));

const dialogue = new Dialogue(el.dialogue, {
  onLine: (isNar, typing) => {
    if (typing) audio.blip(isNar ? 460 : 640, 0.04, 0.028);
  },
  onClose: () => { audio.setBgm('city'); input.clearQueue(); updateTouchBars(); },
});

const cutscene = new CutscenePlayer({
  container: el.cutscene,
  canvas: el.csCanvas,
  captionEl: el.csCaption,
  skipBtn: el.csSkip,
});

/* ---------------- 상태 ---------------- */
const state = {
  started: false,
  startedAt: 0,
  minutes: CLOCK_START_MIN,
  met: new Set(),          // 만난 캐릭터 스팟 id
  seen: new Set(),         // 둘러본 모든 스팟 id (랜드마크 포함)
  nearSpot: null,
  cityId: null,
  showMinimap: false,
  busy: false,
  money: 200000,
  day: 1,
  affinity: {},       // 캐릭터 번호('11') -> 호감도 0~100
  inventory: {},      // 선물 이름 -> 개수
  stageDone: {},      // '11-1' -> true
  lovers: {},         // '11' -> true (고백 엔딩 달성)
  cutsceneUnlocked: {}, // '11' -> true (스페셜 컷신 해금)
  scenarios: null,
};
try {
  const saved = JSON.parse(localStorage.getItem('seoul-nights-r41') || 'null');
  if (saved) Object.assign(state, saved);
} catch (_) {}
function saveState() {
  try { localStorage.setItem('seoul-nights-r41', JSON.stringify({
    money: state.money, day: state.day, affinity: state.affinity,
    inventory: state.inventory, stageDone: state.stageDone,
    lovers: state.lovers, cutsceneUnlocked: state.cutsceneUnlocked,
  })); } catch (_) {}
}
const won = (n) => `${Math.round(n).toLocaleString('ko-KR')}원`;
const charNum = (spot) => (spot.char || '').slice(0, 2);
const DATE_BGS = ['16-hangang-picnic','17-namsan-tower','18-hotel-suite','19-aquarium','20-carousel-night','21-cinema-couple-seat','22-spa-terrace','23-rooftop-wine-restaurant','24-cocktail-bar-private','25-hangang-bridge-drive']
  .map((n) => `muse-pack/date_backgrounds/${n}.webp`);
function mainOf(num) { return state.scenarios?.main_heroines?.find((m) => m.id === num) || null; }
function subOf(num) { return state.scenarios?.sub_characters?.find((m) => m.id === num) || null; }
const STAGE_THRESHOLDS = [25, 50, 75, 95];
function dateBgOf(main) {
  const bg = main?.date?.bg;
  return bg ? `muse-pack/date_backgrounds/${bg}.webp` : null;
}
function outfitPath(num, kind) {
  const n = parseInt(num, 10);
  return n >= 11 && n <= 20 ? `muse-pack/outfits_11_20/${num}-${kind}.webp` : null;
}
/* 스페셜 컷신 슬롯 — assets/cutscenes/{id}-special.mp4 가 있으면 영상, 없으면 합성 폴백 */
let specialPlaying = false;
let pendingSpecial = null;
let suppressUiUntil = 0; // 컷신 닫기 직후 아래 상점 버튼으로 새는 고스트 클릭 차단
function buildSpecialParticles() {
  if (!el.spParticles || el.spParticles.childElementCount) return;
  const glyphs = ['♥','✦','♡','✧','♥','✦'];
  for (let i = 0; i < 22; i++) {
    const sp = document.createElement('span');
    sp.textContent = glyphs[i % glyphs.length];
    sp.style.setProperty('--x', `${4 + (i * 41) % 92}vw`);
    sp.style.setProperty('--s', `${11 + (i * 7) % 18}px`);
    sp.style.setProperty('--d', `${5.5 + (i % 7) * 0.9}s`);
    sp.style.setProperty('--delay', `${-(i % 11) * 0.85}s`);
    sp.style.setProperty('--drift', `${((i % 5) - 2) * 22}px`);
    el.spParticles.appendChild(sp);
  }
}

/* r53 컷신 캐릭터 워프 — 사진 전체가 아니라 몸 부위만 움직인다.
   투명 컷아웃을 가로 스트립으로 나눠 머리/머리카락은 크게, 발밑은 고정. */
let spWarpRaf = 0, spWarpImg = null;
const spReduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
function stopSpWarp() { if (spWarpRaf) cancelAnimationFrame(spWarpRaf); spWarpRaf = 0; }
function drawSpWarp(t) {
  const cv = el.spPortrait, img = spWarpImg;
  if (!cv || !img || !img.naturalWidth) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  // r53: contain fit — 가로/세로 상한을 동시에 적용해 원본 비율 유지.
  // (기존: 높이 고정 + CSS max-width 클램프가 가로만 눌러 세로로 늘어져 보였음)
  const maxW = window.innerWidth * 0.88, maxH = Math.min(window.innerHeight * 0.64, 640);
  const fit = Math.min(maxW / img.naturalWidth, maxH / img.naturalHeight);
  const cssW = Math.round(img.naturalWidth * fit), cssH = Math.round(img.naturalHeight * fit);
  if (cv.width !== Math.round(cssW * dpr) || cv.height !== Math.round(cssH * dpr)) {
    cv.width = Math.round(cssW * dpr); cv.height = Math.round(cssH * dpr);
    cv.style.width = cssW + 'px'; cv.style.height = cssH + 'px';
  }
  const ctx = cv.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cssW, cssH);
  const strips = 150, sh = cssH / strips, srcSh = img.naturalHeight / strips;
  const time = t / 1000;
  for (let i = 0; i < strips; i++) {
    const y = i / strips;               // 0 머리 ~ 1 발
    const topness = Math.max(0, 1 - y / 0.8);          // 아래 20% 진폭 0 (발 고정)
    const sway = Math.sin(time * 1.15 - y * 2.6) * 7 * topness * topness
               + Math.sin(time * 2.3 - y * 5.0) * 1.6 * topness; // 머리카락 잔흔들림
    const chest = Math.exp(-Math.pow((y - 0.30) / 0.09, 2));     // 가슴 호흡
    const shoulder = Math.exp(-Math.pow((y - 0.22) / 0.06, 2));  // 어깨
    const arm = Math.exp(-Math.pow((y - 0.42) / 0.12, 2));       // 팔
    const breathe = Math.sin(time * 1.5);
    const wScale = 1 + chest * 0.018 * breathe + arm * 0.006 * Math.sin(time * 1.5 + 0.6);
    const dy = shoulder * -2.2 * breathe - chest * 1.2 * breathe;
    const dw = cssW * wScale;
    ctx.drawImage(img, 0, i * srcSh, img.naturalWidth, srcSh + 1,
                  sway - (dw - cssW) / 2, i * sh + dy, dw, sh + 1);
  }
}
function startSpWarp(src) {
  stopSpWarp(); spWarpImg = null;
  const img = new Image();
  img.onload = () => {
    if (!specialPlaying) return;
    spWarpImg = img;
    if (spReduced()) { drawSpWarp(0); return; }
    const loop = (t) => { drawSpWarp(t); spWarpRaf = requestAnimationFrame(loop); };
    spWarpRaf = requestAnimationFrame(loop);
  };
  img.src = src;
}

async function playSpecialCutscene(num) {
  const main = mainOf(num); const canon = canonOf(num);
  if (!main || !el.special || specialPlaying) return false;
  specialPlaying = true;
  closeModals();
  const name = canon?.name || main.name;
  const videoSrc = main.ending?.cutscene_video || `assets/cutscenes/${num}-special.mp4`;
  const bg = main.ending?.cutscene_bg ? `muse-pack/date_backgrounds/${main.ending.cutscene_bg}.webp` : dateBgOf(main);
  el.spTitle.textContent = `💘 ${name} · 스페셜 컷신`;
  el.spDiary.innerHTML = `<b>“${main.ending?.confession || ''}”</b><span>${main.ending?.diary || ''}</span>`;
  if (el.spBg) el.spBg.style.backgroundImage = bg ? `url(${bg})` : '';
  // 투명 컷아웃만 워프 (데이트복은 회색 배경 포함이라 사진째 움직임)
  startSpWarp(`assets/characters/${canon?.spot?.char || num}.webp`);
  buildSpecialParticles();
  el.special.hidden = false;
  document.body.classList.add('special-open');
  audio.setBgm('date');
  // 영상 파일 존재 확인 (스팀판에서 mp4만 넣으면 자동 재생)
  let hasVideo = false;
  try { const r = await fetch(videoSrc, { method: 'HEAD' }); hasVideo = r.ok; } catch (_) {}
  if (hasVideo && el.spVideo) {
    stopSpWarp();
    el.spFallback.hidden = true;
    el.spVideo.hidden = false;
    el.spVideo.src = videoSrc;
    el.spVideo.muted = !!audio.muted;
    el.spVideo.onended = () => closeSpecialCutscene();
    try { await el.spVideo.play(); } catch (_) { el.spVideo.muted = true; el.spVideo.play().catch(()=>{}); }
  } else {
    if (el.spVideo) { el.spVideo.pause(); el.spVideo.removeAttribute('src'); el.spVideo.hidden = true; }
    el.spFallback.hidden = false;
  }
  return true;
}
function closeSpecialCutscene(e) {
  if (e) { e.preventDefault?.(); e.stopPropagation?.(); e.stopImmediatePropagation?.(); }
  if (!el.special) return;
  // 오버레이가 사라진 뒤 같은 좌표의 상점 등 HUD 버튼으로 합성 클릭이
  // 재타깃되는 모바일 고스트 클릭을 잠시 전부 삼킨다.
  suppressUiUntil = Date.now() + 700;
  stopSpWarp(); spWarpImg = null;
  if (el.spVideo) { el.spVideo.pause(); el.spVideo.removeAttribute('src'); el.spVideo.load?.(); el.spVideo.hidden = true; }
  el.special.hidden = true;
  document.body.classList.remove('special-open');
  closeModals(); // 상점 포함 모달 전부 닫힌 게임 화면으로만 복귀
  specialPlaying = false;
  audio.setBgm('city');
  input.clearQueue();
}
function addAffinity(num, delta, label) {
  if (!num || !delta) return;
  state.affinity[num] = Math.max(0, Math.min(100, (state.affinity[num] || 0) + delta));
  saveState();
  toast(`💗 호감도 ${delta > 0 ? '+' : ''}${delta} (${state.affinity[num]}/100)${label ? ' · ' + label : ''}`, 2200);
}
function advanceMinutes(min) {
  state.minutes += min;
  while (state.minutes >= 24 * 60) { state.minutes -= 24 * 60; state.day += 1; }
  updateClock(); saveState();
}
function updateMoney() { if (el.money) el.money.textContent = `💰 ${won(state.money)}`; }
async function loadScenarios() {
  try {
    const r = await fetch('muse-pack/game_scenarios.json?v=r54');
    if (r.ok) state.scenarios = await r.json();
  } catch (_) {}
  buildTravelList(); updateMoney();
}
function routeTo(target) {
  const from = cityById(state.cityId);
  if (!from || !state.scenarios) return null;
  return state.scenarios.travel_routes?.find((r) => r.from === from.name && r.to === target.name) || null;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function onTap(target, fn) {
  let sx = 0, sy = 0, moved = false, lastTouch = 0;
  target.addEventListener('touchstart', (e) => {
    const t = e.touches && e.touches[0];
    if (t) { sx = t.clientX; sy = t.clientY; }
    moved = false;
  }, { passive: true });
  target.addEventListener('touchmove', (e) => {
    const t = e.touches && e.touches[0];
    if (t && Math.hypot(t.clientX - sx, t.clientY - sy) > 12) moved = true;
  }, { passive: true });
  target.addEventListener('touchend', (e) => {
    if (Date.now() < suppressUiUntil && target !== el.spClose) { e.preventDefault(); return; }
    if (moved) return;
    lastTouch = Date.now();
    e.preventDefault();
    fn(e);
  }, { passive: false });
  target.addEventListener('click', (e) => {
    if (Date.now() < suppressUiUntil && target !== el.spClose) { e.preventDefault(); e.stopPropagation(); return; }
    if (Date.now() - lastTouch < 400) return;
    fn(e);
  });
}

/* ---------------- 초기화 ---------------- */
async function boot() {
  setupUI();
  buildTravelList();
  updateMoney();
  loadScenarios();

  if (input.isTouch) {
    document.body.classList.add('touch');
    el.touch.hidden = false;
  }
  el.promptKey.textContent = input.isTouch ? 'A' : 'Space';
  el.day.textContent = `DAY ${state.day} · r54`;
  updateObjective();
  updateClock();
  requestAnimationFrame(loop);

  // 접속 즉시 입장 — 타이틀 오버레이가 진입을 막지 않는다
  startGame();

  const want = new URLSearchParams(location.search).get('city');
  const firstId = CITIES.some((c) => c.id === want) ? want : CITIES[1].id;
  await enterCity(firstId, { silent: true });
  setTimeout(() => { try { preloadCutsceneAssets(); } catch (e) {} }, 2000);
}

const MODALS = () => [el.help, el.travel, el.jobs, el.shop, el.codex, el.bag].filter(Boolean);
function syncModalBodyClass() {
  document.body.classList.toggle('modal-open', MODALS().some((m) => !m.hidden));
}
function openModal(m) { MODALS().forEach((x) => { x.hidden = x !== m; }); syncModalBodyClass(); }
function closeModals() { MODALS().forEach((x) => { x.hidden = true; }); syncModalBodyClass(); }

function setupUI() {
  window.__closeModal = (id) => {
    const m = document.getElementById(id);
    if (m) m.hidden = true;
    syncModalBodyClass();
  };
  window.__travelTo = (id) => travelTo(id);
  // 타이틀은 기본 숨김. 남겨 둔 버튼은 호환용으로 동작만 유지한다.
  if (el.title) { el.title.hidden = true; el.title.style.display = 'none'; }
  if (el.btnStart) {
    const onStart = (e) => { if (e && e.type === 'touchend') e.preventDefault(); startGame(); };
    el.btnStart.addEventListener('click', onStart);
    el.btnStart.addEventListener('touchend', onStart, { passive: false });
  }

  window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyT' && state.started) { e.preventDefault(); toggleTravel(); }
    if (e.code === 'KeyM' && state.started) toggleMinimap();
    if (e.code === 'Escape') {
      closeModals();
      el.minimap.hidden = true;
      state.showMinimap = false;
    }
  });

  onTap(el.btnHelp, () => { el.help.hidden = false; syncModalBodyClass(); });
  onTap(el.btnMap, () => toggleMinimap());
  onTap(el.btnTravel, () => toggleTravel());
  onTap(el.btnJobs, () => { buildJobs(); openModal(el.jobs); });
  onTap(el.btnShop, () => { buildShop(); openModal(el.shop); });
  onTap(el.btnCodex, () => { buildCodex(); openModal(el.codex); });
  onTap(el.btnBag, () => { buildBag(); openModal(el.bag); });
  if (el.spClose) onTap(el.spClose, (e) => closeSpecialCutscene(e));
  onTap(el.btnSound, () => {
    audio.init();
    audio.setMuted(!audio.muted);
    el.btnSound.classList.toggle('off', audio.muted);
    toast(audio.muted ? '소리 끔' : '소리 켬', 1200);
  });
  el.btnSound.classList.toggle('off', audio.muted);

  document.querySelectorAll('[data-close]').forEach((b) => {
    onTap(b, () => window.__closeModal(b.getAttribute('data-close')));
  });
  MODALS().forEach((m) => m.addEventListener('click', (e) => {
    if (e.target === m) { m.hidden = true; syncModalBodyClass(); }
  }));

  window.addEventListener('resize', () => {
    renderer.resize();
    if (cutscene.active) cutscene.resize();
    updateMinimapScale();
  });

  // 대화창 탭으로도 진행
  el.dialogue.addEventListener('click', (e) => {
    if (e.target.closest('.dlg-choices')) return;
    if (dialogue.isOpen()) dialogue.advance();
  });
  el.cutscene.addEventListener('click', (e) => {
    if (e.target.closest('.cs-skip')) return;
    cutscene.skip();
  });

  window.addEventListener('keydown', (e) => {
    if (cutscene.active && (e.code === 'Space' || e.code === 'Escape')) {
      e.preventDefault();
      cutscene.skip();
    }
  });
}

function startGame() {
  if (state.started) return;
  state.started = true;
  state.startedAt = performance.now();
  try { audio.unlock(); } catch (_) {}
  if (el.title) {
    el.title.classList.add('hide');
    el.title.style.pointerEvents = 'none';
    el.title.style.display = 'none';
    el.title.hidden = true;
  }
  document.body.classList.add('playing');
}
window.__enterGame = startGame;

/* ---------------- 도시 이동 ---------------- */
function buildTravelList() {
  if (!el.travelList) return;
  el.travelList.innerHTML = '';
  CITIES.forEach((c) => {
    const chars = c.spots.filter((s) => s.char).length;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'travel-city';
    b.dataset.city = c.id;
    const route = state.cityId && c.id !== state.cityId ? routeTo(c) : null;
    b.innerHTML =
      `<span class="tc-line">${c.line}</span>` +
      `<span class="tc-main"><b>${c.name}</b><i>${c.zone}${route ? ` · ${route.transport} ${won(route.fare_krw)} · ${route.duration_min}분` : ''}</i></span>` +
      `<span class="tc-n">${chars}명</span>`;
    onTap(b, () => travelTo(c.id));
    el.travelList.appendChild(b);
  });
}

function toggleTravel() {
  if (state.busy) return;
  const open = el.travel.hidden;
  if (open) buildTravelList();
  el.travel.hidden = !open;
  if (open) {
    el.travelList.querySelectorAll('.travel-city').forEach((b) => {
      b.classList.toggle('here', b.dataset.city === state.cityId);
    });
    el.minimap.hidden = true;
    state.showMinimap = false;
  }
  syncModalBodyClass();
}

/** 도시 진입 — 맵 · 충돌 · 스팟 · 조명 재구성 */
async function enterCity(id, { silent = false } = {}) {
  const city = await world.setCity(id);
  state.cityId = city.id;
  player.x = world.spawn.x;
  player.y = world.spawn.y;
  player.dir = 'down';
  player.frame = 0;
  renderer.prerender(world);
  renderer.follow(player, 1);
  minimapBase = null;
  state.nearSpot = null;
  el.prompt.hidden = true;
  el.zone.textContent = city.name;
  el.travelList.querySelectorAll('.travel-city').forEach((b) => {
    b.classList.toggle('here', b.dataset.city === city.id);
  });
  preloadPortraits(city);
  updateObjective();
  if (!silent) toast(`${city.name} 도착`, 2200);
  return city;
}

function preloadPortraits(city) {
  city.spots.forEach((s) => {
    if (!s.char) return;
    const img = new Image();
    img.decoding = 'async';
    img.src = `assets/characters/${s.char}.webp`;
  });
}

async function travelTo(id) {
  if (state.busy) return;
  const target = cityById(id);
  el.travel.hidden = true;
  syncModalBodyClass();
  if (id === state.cityId) { toast('이미 이 도시에 있습니다', 1500); return; }

  state.busy = true;
  input.clearQueue();
  if (el.dialogue && !el.dialogue.hidden) dialogue.close();

  const from = cityById(state.cityId);
  const route = routeTo(target);
  if (route && state.money < route.fare_krw) {
    state.busy = false;
    toast(`💰 소지금 부족 — ${route.transport} 요금 ${won(route.fare_krw)} 필요 (보유 ${won(state.money)})`, 3000);
    return;
  }
  if (route) {
    state.money -= route.fare_krw;
    advanceMinutes(route.duration_min);
    updateMoney(); saveState();
  }
  el.fadeMain.textContent = `${from.name} → ${target.name}`;
  el.fadeSub.textContent = route
    ? `${route.transport} · ${won(route.fare_krw)} · ${route.duration_min}분 소요`
    : `${target.line} · 10개 도시 노선`;
  el.fade.hidden = false;
  void el.fade.offsetWidth;
  el.fade.classList.add('on');
  // 한국 전체 노선도 위 아이콘 이동 + 야간 창가 스쳐 지나감 (도시별 분리 로딩 유지)
  const icon = buildRouteMap(from, target, route);
  const enterP = enterCity(id, { silent: true }); // 이동 연출 중 목적지 맵/캐릭터 프리로드
  await animateRoute(icon, from, target, route);
  await enterP;
  toast(`${target.name} 도착 · ${target.zone}`, 2600);
  await sleep(180);
  el.fade.classList.remove('on');
  await sleep(380);
  el.fade.hidden = true;
  if (el.tfWindow) el.tfWindow.classList.remove('on');
  state.busy = false;
}

/* ---------------- 루프 ---------------- */
let last = performance.now();
window.addEventListener('error', (e) => {
  (window.__errors = window.__errors || []).push(`${e.message} @ ${e.filename}:${e.lineno}`);
});
function loop(now) {
  try { tick(now); } catch (err) {
    (window.__errors = window.__errors || []).push('LOOP: ' + (err && err.stack ? err.stack : err));
  }
  requestAnimationFrame(loop);
}

function tick(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  if (state.started && !state.busy) {
    state.minutes = (state.minutes + dt * CLOCK_MIN_PER_SEC) % (24 * 60);
    updateClock();

    if (cutscene.active) {
      cutscene.update(dt);
      if (input.takeAction()) cutscene.skip();
    } else if (dialogue.isOpen()) {
      dialogue.update(dt);
      if (input.takeAction()) { dialogue.advance(); audio.blip(520, 0.03, 0.02); }
    } else {
      const screenAxis = input.axis();
      const axis = renderer.screenAxisToWorld(screenAxis); // r54 쿼터뷰: 화면 방향→월드 방향
      player.update(dt, axis, world, { screenAxis });
      handleInteraction();
    }

    renderer.follow(player, dt);
    updateZone();
  } else if (state.busy) {
    input.takeAction();
  }

  renderer.draw(world, player, world.npcs, dt);
  if (state.showMinimap) drawMinimap();
  updatePromptPos();
}

/* ---------------- 상호작용 ---------------- */
function handleInteraction() {
  let best = null, bd = 1e9;
  for (const s of world.spots) {
    const d = Math.hypot(player.x - s.x, player.y - s.y);
    if (d < s.radius && d < bd) { bd = d; best = s; }
  }
  state.nearSpot = best;
  if (best) {
    el.prompt.hidden = false;
    el.promptText.textContent = best.label || `${best.name}에게 말 걸기`;
    if (input.takeAction()) interact(best);
  } else {
    el.prompt.hidden = true;
    input.takeAction(); // 큐 비우기
  }
}

function interact(spot) {
  audio.confirm();
  input.clearQueue();
  el.prompt.hidden = true;

  const first = !state.seen.has(spot.id);
  state.seen.add(spot.id);

  if (spot.char) {
    const isNew = !state.met.has(spot.id);
    state.met.add(spot.id);
    if (isNew) {
      toast(`${spot.name} · ${spot.job} (${state.met.size}/${TOTAL_CHARACTERS})`, 2000);
      updateObjective();
    }
    const num = charNum(spot);
    const aff = state.affinity[num] || 0;
    const main = mainOf(num);
    const sub = subOf(num);
    // 의상: 11~20번은 호감도 60+ 또는 데이트 이벤트에서 데이트복
    const outfitSrc = (kind) => {
      const n = parseInt(num, 10);
      return n >= 11 && n <= 20 ? `muse-pack/outfits_11_20/${num}-${kind}.webp` : null;
    };
    let lines = spot.lines.slice();
    let bg = null;
    let portraitSrc = outfitSrc(aff >= 60 ? '데이트복' : '일상복');
    // 메인 히로인 4단계 이벤트 (25/50/75/95 · 호감도 도달 + 미완료 단계)
    const ev = main?.events?.find((e) => aff >= e.affinity && !state.stageDone[`${num}-${e.stage}`]);
    if (ev) {
      bg = dateBgOf(main) || DATE_BGS[(parseInt(num, 10) + ev.stage) % DATE_BGS.length];
      portraitSrc = outfitSrc('데이트복') || portraitSrc;
      lines = [
        { nar: `✦ ${spot.name} · Stage ${ev.stage}/4 ${ev.title || ''} (호감도 ${aff}/100)` },
        ...(ev.lines?.length ? ev.lines : [{ text: ev.script }]),
        { choices: ev.choices.map((c) => ({
          label: c.text, affinity: c.affinity || 0,
          stage: c.retry ? null : ev.stage, ending: c.ending || null,
          next: [...(c.response_lines?.length ? c.response_lines : [{ text: c.response }]),
                 ...(c.ending === 'lover' ? [{ nar: '💘 연인 달성 — 스페셜 컷신이 해금됐어요. 도감에서 다시보기 할 수 있어요.' }] : [])],
        })) },
      ];
    } else if (sub && isNew) {
      lines = [{ text: sub.encounter }, { nar: `📖 도감 등록: ${sub.collection_line}` },
               { nar: '향후 확장 DLC 루트 오픈 예정' }, ...lines];
    }
    // 선물 주기 / 데이트 선택지 추가
    const giftsHeld = Object.entries(state.inventory).filter(([, n]) => n > 0);
    const extra = [];
    giftsHeld.forEach(([gname]) => extra.push({
      label: `🎁 ${gname} 선물하기`, gift: gname,
      next: [{ text: '어머, 이거 저한테 주는 거예요? …고마워요, 정말로.' }],
    }));
    if (aff >= 30) {
      if (state.money < 50000) {
        extra.push({ label: '🌙 데이트 신청하기 (50,000원 · 2시간)',
          next: [{ text: '오늘은… 지갑 사정이 안 좋아 보여요. 다음에 멋지게 신청해 주세요.' }] });
      } else if (main?.date) {
        extra.push({
          label: `🌙 데이트 신청하기 — ${main.date.place} (50,000원 · 2시간)`, date: true,
          next: [...main.date.lines,
            { choices: main.date.choices.map((c) => ({
              label: c.text, affinity: c.affinity || 0, next: c.response_lines || [{ text: c.response }],
            })) }],
        });
      } else {
        extra.push({
          label: '🌙 데이트 신청하기 (50,000원 · 2시간)', date: true,
          next: [{ nar: '두 사람은 밤의 데이트 스팟으로 향했다.' }, { text: '오늘 밤, 당신과 함께라서 좋아요.' }],
        });
      }
    }
    extra.push({ label: '다음에 또 봐요', next: [{ text: '네, 또 만나요. 이 도시의 밤에서요.' }] });
    lines = lines.concat([{ choices: extra }]);
    if (ev || aff >= 30) audio.setBgm('date'); // 호감도 이벤트/깊은 대화
    if (!ev) addAffinity(num, isNew ? 5 : 2, spot.name);
    dialogue.open(lines, {
      name: spot.name,
      job: `${spot.job}${main ? ' · 메인 히로인' : ''} · 💗${state.affinity[num] || 0}`,
      char: spot.char,
      portraitSrc, bg,
      onChoice: (c) => {
        if (!c) return;
        if (c.stage) { state.stageDone[`${num}-${c.stage}`] = true; saveState(); }
        if (c.ending === 'lover') {
          state.lovers[num] = true;
          state.cutsceneUnlocked[num] = true;
          state.stageDone[`${num}-4`] = true;
          pendingSpecial = num;
          saveState();
          toast(`💘 ${spot.name}와 연인이 됐어요!`, 3200);
        }
        if (c.affinity) addAffinity(num, c.affinity, spot.name);
        if (c.gift) {
          state.inventory[c.gift] = Math.max(0, (state.inventory[c.gift] || 0) - 1);
          const gift = state.scenarios?.gifts?.find((g) => g.name === c.gift);
          addAffinity(num, gift?.preferred_by?.includes(num) ? 15 : 8, c.gift);
          saveState();
        }
        if (c.date) { audio.setBgm('date');
          if (state.money >= 50000) {
            state.money -= 50000; advanceMinutes(120); updateMoney();
            if (!main?.date) addAffinity(num, 12, '데이트'); // 메인 데이트는 분기 선택지에서 호감도 상승
            // 데이트 배경 + 데이트복으로 전환
            dialogue.setPortrait({ char: spot.char, job: spot.job, name: spot.name,
              portraitSrc: outfitSrc('데이트복'), bg: dateBgOf(main) || DATE_BGS[parseInt(num, 10) % DATE_BGS.length] });
          } else toast('💰 데이트 비용 50,000원이 부족해요', 2500);
          saveState();
        }
      },
      onEnd: () => {
        if (pendingSpecial) { const n = pendingSpecial; pendingSpecial = null;
          setTimeout(() => playSpecialCutscene(n), 250); }
      },
    });
  } else {
    if (first && spot.title) toast(`${spot.title} · ${state.seen.size}/${world.spots.length}`, 1600);
    dialogue.open(spot.lines, {
      name: spot.title,
      onEnd: () => {
        if (spot.cutscene && CUTSCENES[spot.cutscene]) {
          setTimeout(() => cutscene.play(CUTSCENES[spot.cutscene], () => {
            input.clearQueue();
          }), 220);
        }
      },
    });
  }
  updateTouchBars();
}



/* ---------------- 노선도 이동 연출 ---------------- */
const ROUTE_POS = { // 한국 지도 개략 좌표 (viewBox 300x360)
  hongdae:[118,60], itaewon:[133,70], gangnam:[148,86], songdo:[86,80],
  dunsan:[143,168], dongseongro:[206,224], chungjangno:[104,266],
  seomyeon:[236,284], haeundae:[258,300], jeju:[118,336],
};
const ROUTE_LINES = [['songdo','hongdae'],['hongdae','itaewon'],['itaewon','gangnam'],
  ['gangnam','dunsan'],['dunsan','dongseongro'],['dunsan','chungjangno'],
  ['dongseongro','seomyeon'],['seomyeon','haeundae'],['chungjangno','jeju'],['gangnam','jeju']];
function buildRouteMap(from, target, route) {
  if (!el.routeMap) return null;
  const lines = ROUTE_LINES.map(([a,b]) => {
    const [x1,y1]=ROUTE_POS[a], [x2,y2]=ROUTE_POS[b];
    const hot = (a===from.id&&b===target.id)||(b===from.id&&a===target.id);
    return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="route-line${hot?' hot':''}"/>`;
  }).join('');
  const direct = `<line x1="${ROUTE_POS[from.id][0]}" y1="${ROUTE_POS[from.id][1]}" x2="${ROUTE_POS[target.id][0]}" y2="${ROUTE_POS[target.id][1]}" class="route-line hot dash"/>`;
  const nodes = CITIES.map((c) => {
    const [x,y]=ROUTE_POS[c.id];
    const cls = c.id===from.id?'from':c.id===target.id?'to':'';
    return `<g class="route-node ${cls}"><circle cx="${x}" cy="${y}" r="${cls?6:4}"/><text x="${x+9}" y="${y+4}">${c.name}</text></g>`;
  }).join('');
  const vehicle = /항공/.test(route?.transport||'') ? '✈️' : /KTX/.test(route?.transport||'') ? '🚄' : '🚌';
  el.routeMap.innerHTML =
    `<svg viewBox="0 0 300 360" class="route-svg" role="img" aria-label="한국 노선도">${lines}${direct}${nodes}</svg>` +
    `<div class="route-vehicle" id="route-vehicle">${vehicle}</div>`;
  return el.routeMap.querySelector('#route-vehicle');
}
async function animateRoute(icon, from, target, route) {
  if (el.tfWindow) { // 야간 창가 배경 스쳐 지나감 (기존 자산 재사용)
    el.tfWindow.style.backgroundImage = "url('muse-pack/date_backgrounds/25-hangang-bridge-drive.webp')";
    el.tfWindow.classList.add('on');
  }
  if (!icon || !el.routeMap) { await sleep(900); return; }
  const [x1,y1]=ROUTE_POS[from.id], [x2,y2]=ROUTE_POS[target.id];
  const dur = 1500;
  const anim = icon.animate([
    { left: `${x1/3}%`, top: `${y1/3.6}%`, transform:'translate(-50%,-50%) scale(1)' },
    { left: `${(x1+x2)/6}%`, top: `${(y1+y2)/7.2 - 4}%`, transform:'translate(-50%,-50%) scale(1.35)' },
    { left: `${x2/3}%`, top: `${y2/3.6}%`, transform:'translate(-50%,-50%) scale(1)' },
  ], { duration: dur, easing:'ease-in-out', fill:'forwards' });
  try { await anim.finished; } catch (_) { await sleep(dur); }
}

/* ---------------- 🎒 가방 ---------------- */
function canonOf(num) { // 정본: cities.js 배치/이름/직업
  for (const c of CITIES) for (const s of c.spots)
    if (s.char && s.char.slice(0,2)===num) return { name:s.name, job:s.job, city:c.name, spot:s };
  return null;
}
function buildBag() {
  const near = state.nearSpot && state.nearSpot.char ? state.nearSpot : null;
  const held = Object.entries(state.inventory).filter(([,n]) => n > 0);
  el.bagDesc.textContent = held.length
    ? `보유 선물 ${held.reduce((a,[,n])=>a+n,0)}개${near ? ` · 지금 ${near.name} 근처예요. 바로 건넬 수 있어요.` : ' · 캐릭터 근처에서 열면 바로 선물할 수 있어요.'}`
    : '아직 선물이 없어요. 🎁 선물 상점에서 사 보세요.';
  el.bagList.innerHTML = '';
  if (!held.length) {
    el.bagList.innerHTML = '<div class="sys-row"><div class="sys-main"><b>가방이 비어 있어요</b><i>선물을 사면 여기에 쌓여요.</i></div></div>';
    return;
  }
  held.forEach(([gname, count]) => {
    const gift = state.scenarios?.gifts?.find((g) => g.name === gname);
    const pref = (gift?.preferred_by || []).map((n) => canonOf(n)?.name).filter(Boolean).join(', ');
    const row = sysRow(
      `<b>🎁 ${gname} ×${count}</b><i>효과: 호감도 +8${pref ? ` · ${pref}에게 주면 +15` : ''}${gift ? ` · ${won(gift.price_krw)}` : ''}</i>`,
      near ? `${near.name}에게 주기` : '근처 캐릭터 없음',
      () => {
        const num = charNum(near);
        state.inventory[gname] = Math.max(0, (state.inventory[gname] || 0) - 1);
        addAffinity(num, gift?.preferred_by?.includes(num) ? 15 : 8, gname);
        saveState(); toast(`🎁 ${near.name}에게 ${gname}을(를) 건넸어요`, 2400); buildBag();
      }, !near);
    el.bagList.appendChild(row);
  });
}

/* ---------------- 알바 · 선물 · 도감 ---------------- */
function sysRow(html, btnText, fn, disabled) {
  const row = document.createElement('div'); row.className = 'sys-row';
  row.innerHTML = `<div class="sys-main">${html}</div>`;
  const b = document.createElement('button'); b.type = 'button'; b.className = 'sys-btn';
  b.textContent = btnText; b.disabled = !!disabled;
  onTap(b, () => { if (!b.disabled) fn(); });
  row.appendChild(b); return row;
}
function jobHours(job) {
  const m = /(\d+):00-(\d+):00/.exec(job.time || '');
  if (!m) return 1;
  let h = parseInt(m[2], 10) - parseInt(m[1], 10); if (h <= 0) h += 24;
  return h;
}
function buildJobs() {
  el.jobsDesc.textContent = `소지금 ${won(state.money)} · DAY ${state.day} — 일하면 돈과 시간이 함께 흘러요.`;
  el.jobsList.innerHTML = '';
  (state.scenarios?.jobs || []).forEach((job) => {
    const invest = job.pay_krw === 0;
    el.jobsList.appendChild(sysRow(
      `<b>${job.name}</b><i>${job.time}${job.note ? ' · ' + job.note : ''} · ${invest ? '원금 50,000원 투자' : '+' + won(job.pay_krw)}</i>`,
      invest ? '투자' : '일하기',
      () => {
        if (invest) {
          if (state.money < 50000) { toast('💰 투자 원금 50,000원이 부족해요', 2500); return; }
          const r = -0.5 + Math.random() * 1.3;
          const delta = Math.round(50000 * r);
          state.money += delta; advanceMinutes(60);
          toast(delta >= 0 ? `📈 투자 수익 +${won(delta)}` : `📉 투자 손실 ${won(delta)}`, 2800);
        } else {
          state.money += job.pay_krw; advanceMinutes(jobHours(job) * 60);
          toast(`💼 ${job.name} 완료 +${won(job.pay_krw)}`, 2800);
        }
        updateMoney(); saveState(); buildJobs();
      }));
  });
}
function buildShop() {
  const held = Object.entries(state.inventory).filter(([, n]) => n > 0)
    .map(([n, c]) => `${n}×${c}`).join(', ');
  el.shopDesc.textContent = `소지금 ${won(state.money)}${held ? ' · 보유: ' + held : ''} — 산 선물은 캐릭터 대화에서 줄 수 있어요.`;
  el.shopList.innerHTML = '';
  (state.scenarios?.gifts || []).forEach((g) => {
    el.shopList.appendChild(sysRow(
      `<b>${g.name}</b><i>${won(g.price_krw)} · 보유 ${state.inventory[g.name] || 0}개</i>`,
      '구매',
      () => {
        if (state.money < g.price_krw) { toast('💰 소지금이 부족해요', 2200); return; }
        state.money -= g.price_krw;
        state.inventory[g.name] = (state.inventory[g.name] || 0) + 1;
        updateMoney(); saveState(); toast(`🎁 ${g.name} 구매 완료`, 2000); buildShop();
      }, state.money < g.price_krw));
  });
}
function buildCodex() {
  const mains = state.scenarios?.main_heroines || [];
  const subs = state.scenarios?.sub_characters || [];
  el.codexDesc.textContent = `메인 히로인 ${mains.length}명 (4단계 루트 · 고백 엔딩) · 서브 인연 ${subs.length}명 — 만난 인연 ${state.met.size}/${TOTAL_CHARACTERS}`;
  el.codexList.innerHTML = '';
  const all = [...mains.map((c) => ({ ...c, main: true })), ...subs]
    .sort((a, b) => a.id.localeCompare(b.id));
  all.forEach((c) => {
    const canon = canonOf(c.id); // 도감도 cities.js 정본으로 표시
    if (canon) { c = { ...c, name: canon.name, job: canon.job, city: canon.city,
      collection_line: `${canon.city}의 ${canon.job}` }; }
    const aff = state.affinity[c.id] || 0;
    const row = document.createElement('div'); row.className = 'sys-row codex-row';
    const lover = c.main && state.lovers?.[c.id];
    row.innerHTML = `<div class="sys-main"><b>${c.id} ${c.name}</b> <span class="badge ${c.main ? 'main' : 'dlc'}">${c.main ? '메인 루트' : '향후 확장 DLC 루트 오픈 예정'}</span>` +
      (lover ? ' <span class="badge lover">💘 연인 달성</span>' : '') +
      `<i>${c.city} · ${c.main ? c.job + ' · ' + c.personality : c.collection_line} · 💗${aff}/100</i></div>`;
    if (c.main) {
      const prog = document.createElement('div'); prog.className = 'route-prog';
      prog.innerHTML = STAGE_THRESHOLDS.map((th, i) => {
        const done = !!state.stageDone[`${c.id}-${i + 1}`] || (i === 3 && lover);
        const cur = !done && aff >= th;
        return `<span class="route-seg${done ? ' done' : cur ? ' cur' : ''}"><i>Stage ${i + 1}</i><em>${th}+</em></span>`;
      }).join('');
      row.querySelector('.sys-main').appendChild(prog);
      const unlocked = !!state.cutsceneUnlocked?.[c.id] || lover;
      const b = document.createElement('button'); b.type = 'button'; b.className = 'sys-btn';
      b.textContent = unlocked ? '🎬 컷신 다시보기' : '🔒 컷신';
      b.disabled = !unlocked;
      onTap(b, () => { if (!b.disabled) playSpecialCutscene(c.id); });
      row.appendChild(b);
    }
    el.codexList.appendChild(row);
  });
}

/* ---------------- UI 갱신 ---------------- */
function updatePromptPos() {
  if (el.prompt.hidden || !state.nearSpot) return;
  const p = renderer.worldToScreen(state.nearSpot.x, state.nearSpot.y); p.y -= 92 * renderer.scale; // 머리 위
  el.prompt.style.left = `${Math.round(p.x)}px`;
  el.prompt.style.top = `${Math.round(p.y)}px`;
}

function updateClock() {
  const m = Math.floor(state.minutes);
  const hh = Math.floor(m / 60) % 24;
  const mm = m % 60;
  el.clock.textContent = `${pad2(hh)}:${pad2(mm)}`;
  if (el.day) el.day.textContent = `DAY ${state.day} · r54`;
}

let lastCity = '';
function updateZone() {
  if (!world.city) return;
  if (world.city.name !== lastCity) {
    lastCity = world.city.name;
    el.zone.textContent = world.city.name;
  }
}

function updateObjective() {
  el.obj.textContent =
    `열 개 도시, 서른 명의 사람 (${state.met.size}/${TOTAL_CHARACTERS})`;
}

let toastT = null;
function toast(msg, ms = 1800) {
  if (!el.toast) return;
  el.toast.textContent = msg;
  el.toast.hidden = false;
  el.toast.style.animation = 'none';
  void el.toast.offsetWidth;
  el.toast.style.animation = '';
  clearTimeout(toastT);
  toastT = setTimeout(() => { el.toast.hidden = true; }, ms);
}

function updateTouchBars() {
  document.body.classList.toggle('dialogue-open', dialogue.isOpen());
}

/* ---------------- 미니맵 ---------------- */
let minimapBase = null;
function toggleMinimap() {
  state.showMinimap = !state.showMinimap;
  el.minimap.hidden = !state.showMinimap;
  if (state.showMinimap && !minimapBase) {
    minimapBase = renderer.minimapImage(240);
    updateMinimapScale();
  }
  if (state.showMinimap) el.travel.hidden = true;
}
function updateMinimapScale() {
  const c = el.minimapCanvas;
  const r = el.minimap.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  c.width = Math.round(r.width * dpr);
  c.height = Math.round(r.height * dpr);
}
function drawMinimap() {
  const c = el.minimapCanvas;
  const ctx = c.getContext('2d');
  if (!minimapBase) { minimapBase = renderer.minimapImage(240); updateMinimapScale(); }
  const w = c.width, h = c.height;
  if (!w || !h) return;
  ctx.clearRect(0, 0, w, h);
  ctx.imageSmoothingEnabled = true;
  ctx.globalAlpha = 0.85;
  ctx.drawImage(minimapBase, 0, 0, w, h);
  ctx.globalAlpha = 1;
  const sx = w / world.W, sy = h / world.H;
  ctx.strokeStyle = 'rgba(160,200,255,.55)';
  ctx.lineWidth = 1;
  // 쿼터뷰 화면 영역을 월드 좌표 다이아몬드로
  const vw = renderer.viewW * renderer.scale, vh = renderer.viewH * renderer.scale;
  const corners = [[0,0],[vw,0],[vw,vh],[0,vh]].map(([x,y]) => renderer.screenToWorld(x, y));
  ctx.beginPath();
  corners.forEach((c, i) => { const X=c.x*sx, Y=c.y*sy; i ? ctx.lineTo(X,Y) : ctx.moveTo(X,Y); });
  ctx.closePath(); ctx.stroke();
  world.spots.forEach((s) => {
    const done = state.seen.has(s.id);
    ctx.fillStyle = done ? 'rgba(120,255,200,.9)' : 'rgba(255,180,90,.95)';
    ctx.beginPath(); ctx.arc(s.x * sx, s.y * sy, 3, 0, Math.PI * 2); ctx.fill();
  });
  ctx.fillStyle = '#ff3d8b';
  ctx.shadowColor = '#ff3d8b'; ctx.shadowBlur = 8;
  ctx.beginPath(); ctx.arc(player.x * sx, player.y * sy, 3.4, 0, Math.PI * 2); ctx.fill();
  ctx.shadowBlur = 0;
}

/* ---------------- 디버그 훅 (검증용) ---------------- */
window.SN = {
  world, player, renderer, state, dialogue, cutscene, audio, CITIES,
  errors: (window.__errors = window.__errors || []),
  get spots() { return world.spots; },
  travel: (id) => travelTo(id),
  buildJobs, buildShop, buildCodex, buildBag, canonOf, addAffinity, advanceMinutes,
  playSpecialCutscene, closeSpecialCutscene, saveState,
  teleport(tx, ty) { player.x = tx * TILE; player.y = ty * TILE; renderer.dirty = true; },
  moveTo(px, py) { player.x = px; player.y = py; renderer.dirty = true; renderer.follow(player, 1); },
  interact(id) {
    const s = world.spots.find((x) => x.id === id);
    if (s) { player.x = s.x; player.y = s.y + 18; renderer.follow(player, 1); interact(s); }
    return !!s;
  },
  press(action = true) { input.actionQueued = action; },
  start() { startGame(); },
  overview() { renderer.setScale(Math.min(window.innerWidth / 1850, window.innerHeight / 1100)); renderer.follow(player, 1); },
  get info() {
    return {
      cityId: state.cityId,
      player: { x: player.x, y: player.y, dir: player.dir },
      zone: el.zone.textContent,
      scale: renderer.scale,
      view: [renderer.viewW, renderer.viewH],
      spots: world.spots.map((s) => ({ id: s.id, char: s.char || null, x: Math.round(s.x), y: Math.round(s.y), r: s.radius })),
      met: [...state.met],
      solidAtSpawn: world.isSolidAt(player.x, player.y),
      lights: world.lights.length,
      busy: state.busy,
    };
  },
  /** 디버그용 — 한 도시의 충돌/스팟을 전체 화면으로 */
  async preview(id) {
    state.busy = true;
    await enterCity(id, { silent: true });
    renderer.setScale(Math.min(window.innerWidth / 1850, window.innerHeight / 1100));
    renderer.follow(player, 1);
    state.busy = false;
  },
};

boot();
