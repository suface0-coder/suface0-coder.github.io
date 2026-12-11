/* ============================================================
   main.js — 서울 나이트 · Day 1 : 이태원의 밤
   ============================================================ */
import { CLOCK_START_MIN, CLOCK_MIN_PER_SEC, TILE } from './config.js?v=r33';
import { buildSprites } from './sprites.js?v=r33';
import { createWorld } from './world.js?v=r33';
import { Renderer } from './render.js?v=r33';
import { Player } from './player.js?v=r33';
import { Input } from './input.js?v=r33';
import { Dialogue } from './dialogue.js?v=r33';
import { CutscenePlayer, CUTSCENES, preloadCutsceneAssets } from './cutscene.js?v=r33';
import { Audio } from './audio.js?v=r33';
import { pad2 } from './util.js?v=r33';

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
  toast: $('#toast'),
};

const audio = new Audio();
const sprites = buildSprites();
const world = createWorld();
const lightCanvas = document.createElement('canvas');
const renderer = new Renderer(el.world, lightCanvas);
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

/* ---------------- 환경 인물 (분위기용) ---------------- */
const npcs = [
  { x: 646, y: 654, dir: 'left', set: 'npcA', frame: 0, moving: false },   // 포차 앞 보도
  { x: 492, y: 736, dir: 'up', set: 'npcB', frame: 0, moving: false },     // 횡단보도
  { x: 518, y: 486, dir: 'down', set: 'npcA', frame: 0, moving: false },   // 네온 골목
];

/* ---------------- 상태 ---------------- */
const state = {
  started: false,
  startedAt: 0,
  minutes: CLOCK_START_MIN,
  visited: new Set(),
  nearSpot: null,
  zone: '이태원',
  showMinimap: false,
  busy: false,
  toastTimer: 0,
};

/* ---------------- 초기화 ---------------- */
async function boot() {
  setupUI();
  if (input.isTouch) {
    document.body.classList.add('touch');
    el.touch.hidden = false;
  }
  el.promptKey.textContent = input.isTouch ? 'A' : 'Space';
  el.day.textContent = 'DAY 1';
  updateObjective();
  updateClock();
  requestAnimationFrame(loop);

  try {
    await world.load();
  } catch (e) {
    (window.__errors = window.__errors || []).push('WORLD_LOAD: ' + e);
  }
  renderer.prerender(world);
  renderer.follow(player, 1, world);
  renderer.dirty = true;
  setTimeout(() => { try { preloadCutsceneAssets(); } catch (e) {} }, 2000);
}

function setupUI() {
  const onStart = (e) => {
    if (e && e.type === 'touchend') e.preventDefault();
    startGame();
  };
  el.btnStart.addEventListener('click', onStart);
  el.btnStart.addEventListener('touchend', onStart, { passive: false });
  el.title.addEventListener('click', (e) => {
    if (!state.started && e.target.closest('#btn-start, .title-inner')) startGame();
  });
  window.addEventListener('keydown', (e) => {
    if (!state.started && (e.code === 'Space' || e.code === 'Enter')) startGame();
    if (e.code === 'KeyM' && state.started) toggleMinimap();
    if (e.code === 'Escape') {
      el.help.hidden = true;
      el.minimap.hidden = true;
      state.showMinimap = false;
    }
  });
  el.btnHelp.addEventListener('click', () => { el.help.hidden = false; });
  el.btnMap.addEventListener('click', () => toggleMinimap());
  el.btnSound.addEventListener('click', () => {
    audio.init();
    audio.setMuted(!audio.muted);
    el.btnSound.classList.toggle('off', audio.muted);
    toast(audio.muted ? '소리 끔' : '소리 켬', 1200);
  });
  el.btnSound.classList.toggle('off', audio.muted);

  document.querySelectorAll('[data-close]').forEach((b) => {
    b.addEventListener('click', () => { el.help.hidden = true; });
  });
  el.help.addEventListener('click', (e) => {
    if (e.target === el.help) el.help.hidden = true;
  });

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
  el.title.style.pointerEvents = 'none';
  el.title.classList.add('hide');
  el.title.style.display = 'none';
  toast('이태원 · 금요일 밤 21:00', 2600);
}
window.__enterGame = startGame;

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
  const t = now / 1000;

  if (state.started) {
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
      handleInteraction(dt);
    }

    renderer.follow(player, dt, world);
    updateZone();
  }

  renderer.draw(world, player, npcs, dt);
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
    el.promptText.textContent = best.label;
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
  const first = !state.visited.has(spot.id);
  if (first) {
    state.visited.add(spot.id);
    updateObjective();
    if (spot.title) toast(`${spot.title} · ${state.visited.size}/${world.spots.length}`, 1600);
  }
  dialogue.open(spot.dialogue, {
    title: spot.title,
    onEnd: () => {
      if (spot.cutscene && CUTSCENES[spot.cutscene]) {
        setTimeout(() => cutscene.play(CUTSCENES[spot.cutscene], () => {
          input.clearQueue();
          if (!state.visited.has('__cut')) {
            state.visited.add('__cut');
          }
        }), 220);
      }
    },
  });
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

let lastZone = '';
function updateZone() {
  const z = world.zoneAt(player.x, player.y);
  if (z !== lastZone) {
    lastZone = z;
    el.zone.textContent = z;
  }
}

function updateObjective() {
  const n = [...state.visited].filter((k) => !k.startsWith('__')).length;
  const total = world.spots.length;
  if (n >= total) el.obj.textContent = 'Day 1 완료 — 이태원의 밤을 모두 둘러봤다';
  else el.obj.textContent = `이태원의 밤을 둘러보자 (${n}/${total})`;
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
  // 시야 사각형
  ctx.strokeStyle = 'rgba(160,200,255,.55)';
  ctx.lineWidth = 1;
  ctx.strokeRect(renderer.cam.x * sx, renderer.cam.y * sy, renderer.viewW * sx, renderer.viewH * sy);
  // 스팟
  world.spots.forEach((s) => {
    const done = state.visited.has(s.id);
    ctx.fillStyle = done ? 'rgba(120,255,200,.9)' : 'rgba(255,180,90,.95)';
    ctx.beginPath(); ctx.arc(s.x * sx, s.y * sy, 3, 0, Math.PI * 2); ctx.fill();
  });
  // 플레이어
  ctx.fillStyle = '#ff3d8b';
  ctx.shadowColor = '#ff3d8b'; ctx.shadowBlur = 8;
  ctx.beginPath(); ctx.arc(player.x * sx, player.y * sy, 3.4, 0, Math.PI * 2); ctx.fill();
  ctx.shadowBlur = 0;
}

/* ---------------- 디버그 훅 (검증용) ---------------- */
window.SN = {
  world, player, renderer, state, dialogue, cutscene, audio,
  errors: (window.__errors = window.__errors || []),
  spots: world.spots,
  teleport(tx, ty) { player.x = tx * TILE; player.y = ty * TILE; renderer.dirty = true; },
  interact(id) {
    const s = world.spots.find((x) => x.id === id);
    if (s) { player.x = s.x; player.y = s.y + 18; interact(s); }
    return !!s;
  },
  press(action = true) { input.actionQueued = action; },
  start() { startGame(); },
  overview() { renderer.setScale(Math.min(window.innerWidth / 1024, window.innerHeight / 1024)); },
  get info() {
    return {
      player: { x: player.x, y: player.y, dir: player.dir, zone: world.zoneAt(player.x, player.y) },
      scale: renderer.scale, view: [renderer.viewW, renderer.viewH],
      spots: world.spots.map((s) => ({ id: s.id, x: s.x, y: s.y, r: s.radius })),
      visited: [...state.visited],
      solidAtSpawn: world.isSolidAt(player.x, player.y),
    };
  },
};

boot();
