/* ============================================================
   main.js — 서울 나이트 · 전국 10개 도시
   ============================================================ */
import { CLOCK_START_MIN, CLOCK_MIN_PER_SEC, TILE } from './config.js?v=r36';
import { buildSprites } from './sprites.js?v=r36';
import { createWorld } from './world.js?v=r36';
import { Renderer } from './render.js?v=r36';
import { Player } from './player.js?v=r36';
import { Input } from './input.js?v=r36';
import { Dialogue } from './dialogue.js?v=r36';
import { CutscenePlayer, CUTSCENES, preloadCutsceneAssets } from './cutscene.js?v=r36';
import { Audio } from './audio.js?v=r36';
import { pad2 } from './util.js?v=r36';
import { CITIES, TOTAL_CHARACTERS, cityById } from './cities.js?v=r36';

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
  onFirstInput: () => { audio.init(); audio.resume(); },
});

const dialogue = new Dialogue(el.dialogue, {
  onLine: (isNar, typing) => {
    if (typing) audio.blip(isNar ? 460 : 640, 0.04, 0.028);
  },
  onClose: () => { input.clearQueue(); updateTouchBars(); },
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
};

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
    if (moved) return;
    lastTouch = Date.now();
    e.preventDefault();
    fn(e);
  }, { passive: false });
  target.addEventListener('click', (e) => {
    if (Date.now() - lastTouch < 400) return;
    fn(e);
  });
}

/* ---------------- 초기화 ---------------- */
async function boot() {
  setupUI();
  buildTravelList();

  if (input.isTouch) {
    document.body.classList.add('touch');
    el.touch.hidden = false;
  }
  el.promptKey.textContent = input.isTouch ? 'A' : 'Space';
  el.day.textContent = 'DAY 1 · r40';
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

function syncModalBodyClass() {
  const open = (el.help && !el.help.hidden) || (el.travel && !el.travel.hidden);
  document.body.classList.toggle('modal-open', Boolean(open));
}

function setupUI() {
  window.__closeModal = (id) => {
    if (id === 'help' && el.help) el.help.hidden = true;
    else if (id === 'travel' && el.travel) el.travel.hidden = true;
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
      el.help.hidden = true;
      el.minimap.hidden = true;
      el.travel.hidden = true;
      state.showMinimap = false;
    }
  });

  onTap(el.btnHelp, () => { el.help.hidden = false; syncModalBodyClass(); });
  onTap(el.btnMap, () => toggleMinimap());
  onTap(el.btnTravel, () => toggleTravel());
  onTap(el.btnSound, () => {
    audio.init();
    audio.setMuted(!audio.muted);
    el.btnSound.classList.toggle('off', audio.muted);
    toast(audio.muted ? '소리 끔' : '소리 켬', 1200);
  });
  el.btnSound.classList.toggle('off', audio.muted);

  document.querySelectorAll('[data-close]').forEach((b) => {
    onTap(b, () => {
      const id = b.getAttribute('data-close');
      if (id === 'help') el.help.hidden = true;
      else if (id === 'travel') el.travel.hidden = true;
      syncModalBodyClass();
    });
  });
  el.help.addEventListener('click', (e) => { if (e.target === el.help) { el.help.hidden = true; syncModalBodyClass(); } });
  el.travel.addEventListener('click', (e) => { if (e.target === el.travel) { el.travel.hidden = true; syncModalBodyClass(); } });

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
  try { audio.init(); audio.resume(); } catch (_) {}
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
    b.innerHTML =
      `<span class="tc-line">${c.line}</span>` +
      `<span class="tc-main"><b>${c.name}</b><i>${c.zone}</i></span>` +
      `<span class="tc-n">${chars}명</span>`;
    onTap(b, () => travelTo(c.id));
    el.travelList.appendChild(b);
  });
}

function toggleTravel() {
  if (state.busy) return;
  const open = el.travel.hidden;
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
  el.fadeMain.textContent = `${from.name} → ${target.name}`;
  el.fadeSub.textContent = `${target.line} · 10개 도시 노선`;
  el.fade.hidden = false;
  void el.fade.offsetWidth;
  el.fade.classList.add('on');
  await sleep(420);

  await enterCity(id, { silent: true });
  toast(`${target.name} 도착 · ${target.zone}`, 2600);
  await sleep(220);

  el.fade.classList.remove('on');
  await sleep(420);
  el.fade.hidden = true;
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
      const axis = input.axis();
      player.update(dt, axis, world, { onStep: () => audio.step() });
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
    dialogue.open(spot.lines, {
      name: spot.name,
      job: spot.job,
      char: spot.char,
      onEnd: () => {},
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

/* ---------------- UI 갱신 ---------------- */
function updatePromptPos() {
  if (el.prompt.hidden || !state.nearSpot) return;
  const p = renderer.worldToScreen(state.nearSpot.x, state.nearSpot.y - 30);
  el.prompt.style.left = `${Math.round(p.x)}px`;
  el.prompt.style.top = `${Math.round(p.y)}px`;
}

function updateClock() {
  const m = Math.floor(state.minutes);
  const hh = Math.floor(m / 60) % 24;
  const mm = m % 60;
  el.clock.textContent = `금요일 ${pad2(hh)}:${pad2(mm)}`;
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
  ctx.strokeRect(renderer.cam.x * sx, renderer.cam.y * sy, renderer.viewW * sx, renderer.viewH * sy);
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
  teleport(tx, ty) { player.x = tx * TILE; player.y = ty * TILE; renderer.dirty = true; },
  moveTo(px, py) { player.x = px; player.y = py; renderer.dirty = true; renderer.follow(player, 1); },
  interact(id) {
    const s = world.spots.find((x) => x.id === id);
    if (s) { player.x = s.x; player.y = s.y + 18; renderer.follow(player, 1); interact(s); }
    return !!s;
  },
  press(action = true) { input.actionQueued = action; },
  start() { startGame(); },
  overview() { renderer.setScale(Math.min(window.innerWidth / 1024, window.innerHeight / 1024)); renderer.follow(player, 1); },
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
    renderer.setScale(Math.min(window.innerWidth / 1024, window.innerHeight / 1024));
    renderer.follow(player, 1);
    state.busy = false;
  },
};

boot();
