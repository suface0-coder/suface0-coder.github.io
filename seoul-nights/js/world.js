/* ============================================================
   world.js — 이태원 밤거리 맵
   · 타일 그리드 충돌(solid)
   · 절차적 픽셀 아트 페인팅(정적 레이어)
   · 광원 / 인터랙션 스팟 / 구역명
   ============================================================ */
import { TILE, MAP_W, MAP_H, WORLD_W, WORLD_H, C } from './config.js?v=r20';
import { px, pxa, rng, sign, vSign, hexA } from './util.js?v=r20';

const T = (n) => n * TILE;

/* ------------------------------------------------------------
   레이아웃 (타일 단위)
   ------------------------------------------------------------ */
// 걸을 수 있는 구역
const WALK = [
  { x: 2,  y: 49, w: 60, h: 2 },  // 북측 인도
  { x: 2,  y: 51, w: 60, h: 5 },  // 이태원로 (51~55)
  { x: 2,  y: 56, w: 60, h: 2 },  // 남측 인도
  { x: 28, y: 13, w: 7,  h: 38 }, // 해밀톤 뒷골목 (13~50)
  { x: 20, y: 7,  w: 24, h: 7 },  // 남산 전망 테라스 (7~13)
  { x: 35, y: 44, w: 14, h: 7 },  // 포차 앞 광장 (44~50)
];

// 건물 (앞면이 향하는 방향)
const BUILDINGS = [
  // ── 골목 왼편 : 동쪽면이 골목을 향함
  { x: 18, y: 14, w: 10, h: 11, face: 'east', kind: 'record' },
  { x: 18, y: 25, w: 10, h: 12, face: 'east', kind: 'vinyl' },
  { x: 18, y: 37, w: 10, h: 13, face: 'east', kind: 'bbq' },

  // ── 골목 오른편 : 서쪽면이 골목을 향함
  { x: 35, y: 14, w: 10, h: 9,  face: 'west', kind: 'cvs' },
  { x: 35, y: 23, w: 11, h: 12, face: 'west', kind: 'rooftop' },
  { x: 35, y: 35, w: 9,  h: 9,  face: 'west', kind: 'karaoke' },

  // ── 이태원로 남측
  { x: 4,  y: 58, w: 19, h: 6, face: 'up', kind: 'station' },
  { x: 0,  y: 58, w: 4,  h: 6, face: 'up', kind: 'plain' },
  { x: 23, y: 58, w: 20, h: 6, face: 'up', kind: 'plain' },
  { x: 43, y: 58, w: 21, h: 6, face: 'up', kind: 'plain' },

  // ── 배경 블록 (지나갈 수 없음, 원경용)
  { x: 2,  y: 14, w: 15, h: 14, face: 'east', kind: 'bg' },
  { x: 2,  y: 29, w: 15, h: 10, face: 'east', kind: 'bg' },
  { x: 2,  y: 40, w: 15, h: 9,  face: 'east', kind: 'bg' },
  { x: 44, y: 14, w: 19, h: 12, face: 'west', kind: 'bg' },
  { x: 44, y: 27, w: 19, h: 8,  face: 'west', kind: 'bg' },
  { x: 44, y: 36, w: 19, h: 7,  face: 'west', kind: 'bg' },
  { x: 49, y: 44, w: 15, h: 6,  face: 'up',   kind: 'bg' },
  { x: 2,  y: 44, w: 15, h: 4,  face: 'up',   kind: 'bg' },
];

// 주차된 차량 (충돌 포함)
const CARS = [
  { x: 6, y: 52, w: 4, h: 2, dir: 'east', body: '#39405a', taxi: true },
  { x: 45, y: 54, w: 4, h: 2, dir: 'west', body: '#3b3138', taxi: false },
];

// 구역 (우선순위 순)
const ZONES = [
  { x: 2,  y: 55, w: 24, h: 5,  name: '이태원역 1번 출구' },
  { x: 20, y: 0,  w: 24, h: 14, name: '남산 전망 테라스' },
  { x: 34, y: 43, w: 15, h: 9,  name: '포장마차 골목' },
  { x: 26, y: 12, w: 10, h: 40, name: '해밀톤 뒷골목' },
  { x: 2,  y: 48, w: 60, h: 9,  name: '이태원로' },
];

/* ------------------------------------------------------------ */
export function createWorld() {
  const solid = new Uint8Array(MAP_W * MAP_H).fill(1); // 기본: 막힘
  const lights = [];
  const spots = [];
  const npcs = [];

  const inb = (x, y) => x >= 0 && y >= 0 && x < MAP_W && y < MAP_H;
  const setWalk = (x, y, w, h, v) => {
    for (let ty = y; ty < y + h; ty++)
      for (let tx = x; tx < x + w; tx++)
        if (inb(tx, ty)) solid[ty * MAP_W + tx] = v ? 0 : 1;
  };

  WALK.forEach((r) => setWalk(r.x, r.y, r.w, r.h, true));
  CARS.forEach((c) => setWalk(c.x, c.y, c.w, c.h, false));
  // 테라스 난간 (맨 윗줄은 막는다)
  setWalk(20, 6, 24, 1, false);
  // 테라스 양옆 난간
  setWalk(19, 6, 1, 8, false);
  setWalk(44, 6, 1, 8, false);

  /* ---------------- 인터랙션 스팟 ---------------- */
  const S = (id, tx, ty, label, radius, dialogue, extra = {}) => {
    spots.push({
      id, x: T(tx) + 8, y: T(ty) + 8, label, radius: radius || 26,
      dialogue, visited: false, ...extra,
    });
  };

  S('station', 11.5, 56.4, '이태원역 1번 출구 살펴보기', 30, [
    { nar: '이태원역 1번 출구. 계단 위로 축축한 바람이 올라온다.' },
    { nar: '금요일 밤 9시. 사람들이 하나둘씩 네온 속으로 빨려 들어간다.' },
    { nar: '오늘은 이 거리에서 무언가 시작될 것 같은 예감이 든다.' },
  ], { title: '이태원역 1번 출구' });

  S('conv', 33.4, 18.2, '편의점 들어가기', 28, [
    { nar: '형광등이 하얗게 내리쬐는 24시 편의점. 이 밤의 유일한 안식처다.' },
    { name: '점원', text: '어서 오세요— 오늘 루프탑 파티 있다던데, 가보셨어요?' },
    { nar: '캔맥주 하나와 삼각김밥을 집어 든다. 계산대 위 시계가 21시를 가리킨다.' },
    { nar: '(소지품 · 인벤토리는 Day 2에서 열립니다)' },
  ], { title: '24시 편의점' });

  S('rooftop', 34.4, 27.5, '루프탑 바 올라가 보기', 28, [
    { nar: '옥상으로 통하는 철문. 오늘은 굳게 닫혀 있다.' },
    { nar: '문 틈으로 낮은 베이스와 웃음소리가 새어 나온다.' },
    { nar: '초대받지 못한 밤은 언제나 조금 아쉽다.' },
    { nar: '— 다음 업데이트에서 이 문이 열립니다.' },
  ], { title: '루프탑 바 LUNA' });

  S('vinyl', 27.6, 30.5, '골목 바이닐 바 살펴보기', 30, [
    { nar: '골목 안쪽, 계단 아래로 이어지는 작은 문. 간판엔 VINYL.' },
    { nar: '문 손잡이에 손을 얹자, 낮은 음악 소리가 손끝으로 전해진다.' },
  ], { title: '바이닐 바 VINYL', cutscene: 'vinyl_teaser' });

  S('pocha', 36.4, 47.5, '포장마차 살펴보기', 30, [
    { nar: '붉은 천막 아래에서 김이 모락모락. 국물 냄새가 발목을 붙든다.' },
    { name: '포차 주인', text: '이봐 청년, 금요일 밤에 혼자야? 한 잔 할래?' },
    {
      choices: [
        { label: '소주 한 잔을 받는다', next: [
          { nar: '따뜻한 소주잔이 손끝을 데운다. 옆 테이블에서 웃음이 터진다.' },
          { name: '포차 주인', text: '오늘 밤은 길어질 것 같구만. 여기 앉아 있어.' },
        ]},
        { label: '오뎅 국물만 얻어먹는다', next: [
          { nar: '국물 한 컵. 손이 녹는다. 이 정도면 충분하다.' },
          { name: '포차 주인', text: '그래, 몸 녹여. 다음에 또 봐.' },
        ]},
        { label: '조용히 지나간다', next: [
          { nar: '냄새는 뒤로 두고, 발걸음을 옮긴다.' },
        ]},
      ],
    },
  ], { title: '길거리 포차' });

  S('bench', 38.5, 9.4, '벤치에 앉아 보기', 32, [
    { nar: '남산 자락이 도시의 불빛을 등에 업고 어둡게 솟아 있다.' },
    { nar: '벤치에 앉아 잠깐 숨을 고른다.' },
    { nar: '멀리 이태원로의 차 소리가 잦아들고, 골목의 음악만 남는다.' },
  ], { title: '남산 전망 벤치' });

  /* ---------------- 광원 ---------------- */
  const lamp = (tx, ty, color, r, a, flick) => lights.push({
    x: T(tx), y: T(ty), r, a, color,
    flick: flick || null,
  });

  // 가로등
  [[8, 49.4], [24, 49.4], [44, 49.4], [58, 49.4]].forEach(([tx, ty]) =>
    lamp(tx, ty, '#ffcf8e', 78, 0.95));
  [[26, 56.6], [44, 56.6]].forEach(([tx, ty]) => lamp(tx, ty, '#ffcf8e', 74, 0.9));

  // 상점 네온
  lamp(34.6, 18.4, '#d9ffe8', 66, 1.0);              // 편의점
  lamp(27.8, 30.6, '#b98cff', 62, 0.95, { spd: 2.1, amp: 0.12, ph: 0 });  // 바이닐
  lamp(27.9, 21.0, '#ffb35c', 52, 0.8);              // 레코드숍
  lamp(27.9, 42.0, '#ff5a4d', 56, 0.85);             // 고깃집
  lamp(34.6, 27.6, '#6ea8ff', 60, 0.85);             // 루프탑
  lamp(34.6, 38.6, '#3fe6ff', 52, 0.8, { spd: 3.4, amp: 0.06, ph: 1.4 }); // 노래방
  lamp(41.0, 47.4, '#ff9a4d', 92, 1.0);              // 포차
  lamp(12.0, 57.2, '#cfe4ff', 86, 0.9);              // 역
  lamp(29.5, 56.4, '#ffcf8e', 60, 0.75);             // 포차 앞 인도
  lamp(41.0, 9.6, '#ffd9a0', 54, 0.7);               // 테라스 랜턴
  lamp(23.0, 9.6, '#ffd9a0', 48, 0.6);
  lamp(31.6, 13.2, '#7a8cff', 48, 0.45);             // 골목 초입
  lamp(31.6, 46.0, '#ffb35c', 44, 0.5);              // 골목 아래

  const world = {
    solid, lights, spots, npcs,
    spawn: { x: T(11.5) + 8, y: T(56.5) + 10 },
    skyHeight: T(5),
    W: WORLD_W, H: WORLD_H,
    isSolidAt(pxX, pxY) {
      const tx = Math.floor(pxX / TILE), ty = Math.floor(pxY / TILE);
      if (tx < 0 || ty < 0 || tx >= MAP_W || ty >= MAP_H) return true;
      return solid[ty * MAP_W + tx] === 1;
    },
    zoneAt(pxX, pxY) {
      const tx = pxX / TILE, ty = pxY / TILE;
      for (const z of ZONES)
        if (tx >= z.x && tx < z.x + z.w && ty >= z.y && ty < z.y + z.h) return z.name;
      return '이태원';
    },
    paint(ctx) {
      paintGround(ctx);
      paintSky(ctx);
      BUILDINGS.forEach((b) => paintBuilding(ctx, b, lights));
      paintProps(ctx, lights);
      paintPocha(ctx);
      paintStationStairs(ctx);
      paintRailing(ctx);
    },
  };

  return world;
}

/* ============================================================
   바닥
   ============================================================ */
function paintGround(ctx) {
  const rnd = rng(20261211);
  px(ctx, C.void, 0, 0, WORLD_W, WORLD_H);

  // ── 아스팔트 (이태원로)
  const roadY = T(51), roadH = T(5);
  px(ctx, C.asphalt, 0, roadY, WORLD_W, roadH);
  for (let i = 0; i < 2400; i++) {
    const x = Math.floor(rnd() * WORLD_W), y = roadY + Math.floor(rnd() * roadH);
    pxa(ctx, rnd() > 0.5 ? C.asphaltHi : C.asphaltDark, 0.5, x, y, 1, 1);
  }
  // 아스팔트 이음새 · 패치
  for (let i = 0; i < 9; i++) {
    const x = Math.floor(rnd() * WORLD_W), w = 30 + rnd() * 90, h = 8 + rnd() * 20;
    const y = roadY + 8 + Math.floor(rnd() * (roadH - 20));
    pxa(ctx, '#1e1f28', 0.28, x, y, w, h);
    pxa(ctx, '#333542', 0.12, x, y, w, 1);
  }
  // 중앙선 (이중 황색)
  for (const yy of [roadY + 37, roadY + 41]) pxa(ctx, '#9c8a4e', 0.6, 0, yy, WORLD_W, 1);
  // 가장자리 흰선
  pxa(ctx, '#8b91a8', 0.32, 0, roadY + 4, WORLD_W, 1);
  pxa(ctx, '#8b91a8', 0.32, 0, roadY + roadH - 5, WORLD_W, 1);

  // 젖은 노면의 네온 반사
  const refl = [[T(27), '#b98cff'], [T(34.5), '#63e8a0'], [T(41), '#ff9a4d'], [T(12), '#cfe4ff']];
  refl.forEach(([x, col]) => {
    const g = ctx.createLinearGradient(0, roadY + 4, 0, roadY + roadH);
    g.addColorStop(0, hexA(col, 0.055));
    g.addColorStop(0.5, hexA(col, 0.03));
    g.addColorStop(1, hexA(col, 0));
    ctx.fillStyle = g;
    ctx.fillRect(x, roadY + 4, 34, roadH - 6);
  });

  // ── 인도 (북 · 남)
  sidewalk(ctx, 0, T(49), WORLD_W, T(2), 'north');
  sidewalk(ctx, 0, T(56), WORLD_W, T(2), 'south');
  // 포차 앞 광장
  sidewalk(ctx, T(35), T(44), T(14), T(7), 'plaza');

  // ── 골목 바닥
  alleyFloor(ctx, T(28), T(13), T(7), T(38));

  // ── 테라스 데크
  deckFloor(ctx, T(20), T(7), T(24), T(7));

  // ── 횡단보도 (골목 앞)
  crosswalk(ctx, T(30), T(51), T(5), T(5));

  // ── 맨홀
  [T(12) + 6, T(48) + 8].forEach((mx, i) => {
    const my = roadY + (i ? 24 : 48);
    ctx.fillStyle = '#15161e';
    ctx.beginPath(); ctx.arc(mx, my, 9, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#343647'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(mx, my, 9, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(mx, my, 5, 0, Math.PI * 2); ctx.stroke();
  });

  // ── 주차된 차
  CARS.forEach((c) => car(ctx, T(c.x), T(c.y), T(c.w), T(c.h), c));

  // ── 공사 차단 (도로 양 끝)
  barrier(ctx, T(2), T(52));
  barrier(ctx, T(61), T(52));
}

function sidewalk(ctx, x, y, w, h, kind) {
  px(ctx, C.sidewalk, x, y, w, h);
  const rnd = rng(77 + w + y);
  // 보도블럭 격자
  for (let yy = y; yy < y + h; yy += 8) {
    for (let xx = x; xx < x + w; xx += 8) {
      const off = ((yy - y) / 8) % 2 === 0 ? 0 : 4;
      const shade = rnd();
      if (shade > 0.9) pxa(ctx, C.sidewalkHi, 0.3, xx + off, yy, 8, 8);
      else if (shade < 0.08) pxa(ctx, C.sidewalkDk, 0.25, xx + off, yy, 8, 8);
    }
  }
  ctx.strokeStyle = 'rgba(12,13,20,.28)';
  ctx.lineWidth = 1;
  for (let yy = y; yy <= y + h; yy += 8) {
    ctx.beginPath(); ctx.moveTo(x, yy + 0.5); ctx.lineTo(x + w, yy + 0.5); ctx.stroke();
  }
  for (let xx = x; xx <= x + w; xx += 8) {
    ctx.beginPath(); ctx.moveTo(xx + 0.5, y); ctx.lineTo(xx + 0.5, y + h); ctx.stroke();
  }
  // 연석
  if (kind === 'north') {
    px(ctx, '#3d4152', x, y + h - 3, w, 3);
    pxa(ctx, '#5a6079', 0.7, x, y + h - 3, w, 1);
  } else if (kind === 'south') {
    px(ctx, '#3d4152', x, y, w, 3);
    pxa(ctx, '#5a6079', 0.7, x, y + 2, w, 1);
  }
}

function alleyFloor(ctx, x, y, w, h) {
  px(ctx, '#2b2b37', x, y, w, h);
  const rnd = rng(4242);
  // 작은 보도블럭 (엇갈린 줄눈)
  const BW = 8, BH = 5;
  for (let yy = y; yy < y + h; yy += BH) {
    const row = Math.floor((yy - y) / BH);
    const off = (row % 2) * (BW / 2);
    for (let xx = x - BW; xx < x + w; xx += BW) {
      const v = rnd();
      const c = v > 0.88 ? '#373742' : v > 0.55 ? '#31313c' : v > 0.22 ? '#2c2c37' : '#272731';
      pxa(ctx, c, 0.95, xx + off, yy, BW - 1, BH - 1);
    }
  }
  // 기름때 · 얼룩
  for (let i = 0; i < 16; i++) {
    const ax = x + rnd() * w, ay = y + rnd() * h, r = 8 + rnd() * 22;
    const g = ctx.createRadialGradient(ax, ay, 0, ax, ay, r);
    g.addColorStop(0, 'rgba(10,10,16,.32)');
    g.addColorStop(1, 'rgba(10,10,16,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(ax, ay, r, 0, Math.PI * 2); ctx.fill();
  }
  // 배수로 (가장자리)
  const dx = x + w - 11;
  pxa(ctx, '#1b1c26', 0.9, dx, y, 6, h);
  for (let yy = y + 6; yy < y + h; yy += 9) pxa(ctx, '#3a3d50', 0.6, dx + 1, yy, 4, 4);
  // 물웅덩이 (네온 반사)
  const puddles = [[x + 18, y + 70, 26, 9, '#b98cff'], [x + 62, y + 190, 30, 10, '#ff3d8b'],
                   [x + 24, y + 330, 24, 8, '#3fe6ff'], [x + 58, y + 470, 28, 9, '#ffb35c']];
  puddles.forEach(([pxx, pyy, pw, ph, col]) => {
    ctx.save();
    // 물 자국
    ctx.globalAlpha = 0.7; ctx.fillStyle = '#1b1c26';
    ctx.beginPath(); ctx.ellipse(pxx, pyy, pw / 2, ph / 2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 0.5; ctx.fillStyle = '#25273a';
    ctx.beginPath(); ctx.ellipse(pxx, pyy - 0.5, pw / 2 * 0.8, ph / 2 * 0.62, 0, 0, Math.PI * 2); ctx.fill();
    // 네온 반사 (얇은 띠)
    ctx.globalAlpha = 0.22; ctx.fillStyle = col;
    ctx.beginPath(); ctx.ellipse(pxx, pyy + 1, pw / 2 * 0.55, ph / 2 * 0.22, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  });
}

function deckFloor(ctx, x, y, w, h) {
  px(ctx, '#2c2119', x, y, w, h);
  const rnd = rng(919);
  // 나무 널 (6px)
  for (let yy = y; yy < y + h; yy += 6) {
    let xx = x + ((Math.floor((yy - y) / 6) % 3) * 9);
    while (xx < x + w) {
      const len = 20 + Math.floor(rnd() * 26);
      const s2 = rnd();
      const c = s2 > 0.72 ? '#40342a' : s2 > 0.4 ? '#372c23' : '#31261e';
      pxa(ctx, c, 0.95, Math.max(x, xx), yy, Math.min(len, x + w - xx), 5);
      xx += len + 2;
    }
  }
  ctx.strokeStyle = 'rgba(12,9,7,.45)';
  ctx.lineWidth = 1;
  for (let yy = y; yy <= y + h; yy += 6) {
    ctx.beginPath(); ctx.moveTo(x, yy + 0.5); ctx.lineTo(x + w, yy + 0.5); ctx.stroke();
  }
  // 석재 테두리
  px(ctx, '#3a3744', x, y, w, 5);
  px(ctx, '#4a4757', x, y, w, 1);
  px(ctx, '#3a3744', x, y + h - 5, w, 5);
  px(ctx, '#33313b', x, y, 4, h);
  px(ctx, '#33313b', x + w - 4, y, 4, h);
  // 바닥 안내 문구
  ctx.save();
  ctx.globalAlpha = 0.35;
  sign(ctx, 'NAMSAN VIEW', x + w * 0.5, y + h * 0.5 + 16, { color: '#8b7f74', size: 7, font: '700', spacing: 3 });
  ctx.restore();
}

function crosswalk(ctx, x, y, w, h) {
  ctx.save();
  for (let xx = x + 2; xx < x + w - 2; xx += 11) {
    pxa(ctx, '#e6ebff', 0.55, xx, y + 3, 6, h - 6);
  }
  ctx.restore();
  // 정지선
  pxa(ctx, '#e6ebff', 0.4, x - 26, y + 2, 3, h - 4);
}

function barrier(ctx, x, y) {  // 공사 차단막 + 라바콘
  px(ctx, '#2b2e3c', x, y, 34, 6);
  for (let i = 0; i < 4; i++) pxa(ctx, '#ffb35c', 0.85, x + i * 9, y + 1, 5, 4);
  px(ctx, '#3c4052', x + 2, y + 6, 3, 10);
  px(ctx, '#3c4052', x + 28, y + 6, 3, 10);
  for (let i = 0; i < 3; i++) {
    const cx = x + i * 12 + 4, cy = y + 46 + (i % 2) * 6;
    px(ctx, '#d9532b', cx, cy, 6, 8);
    pxa(ctx, '#f2f2f2', 0.8, cx, cy + 3, 6, 2);
    px(ctx, '#8d3a20', cx, cy + 8, 8, 2);
  }
}

function rrect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** 주차된 차 */
function car(ctx, x, y, w, h, opt = {}) {
  const east = opt.dir !== 'west';
  const body = opt.body || '#3a4155';
  pxa(ctx, '#000000', 0.55, x + 2, y + 3, w - 1, h);

  // 바퀴
  px(ctx, '#0b0c12', x + 7, y - 1, 10, 4);
  px(ctx, '#0b0c12', x + w - 17, y - 1, 10, 4);
  px(ctx, '#0b0c12', x + 7, y + h - 3, 10, 4);
  px(ctx, '#0b0c12', x + w - 17, y + h - 3, 10, 4);

  // 차체
  rrect(ctx, x + 2, y + 4, w - 4, h - 8, 6);
  ctx.fillStyle = body; ctx.fill();
  rrect(ctx, x + 3, y + 5, w - 6, 5, 4);
  ctx.fillStyle = hexA('#ffffff', 0.08); ctx.fill();
  // 지붕·유리
  const cabW = w * 0.42;
  const cabX = east ? x + w * 0.34 : x + w * 0.24;
  px(ctx, '#16202e', cabX, y + 5, cabW, h - 10);
  px(ctx, hexA('#9fc4e8', 0.32), cabX + 1, y + 6, cabW * 0.40, h - 12);
  px(ctx, hexA('#2b3648', 1), cabX + cabW * 0.40, y + 5, cabW * 0.24, h - 10);
  px(ctx, hexA('#9fc4e8', 0.22), cabX + cabW * 0.70, y + 6, cabW * 0.26, h - 12);

  // 램프
  if (east) {
    pxa(ctx, '#fff4d0', 0.9, x + w - 4, y + 6, 3, 4);
    pxa(ctx, '#ff4d42', 0.85, x + 1, y + 6, 2, 4);
  } else {
    pxa(ctx, '#fff4d0', 0.9, x + 1, y + 6, 3, 4);
    pxa(ctx, '#ff4d42', 0.85, x + w - 3, y + 6, 2, 4);
  }
  // 택시 표시등
  if (opt.taxi) {
    px(ctx, '#1a1a22', cabX + cabW * 0.30, y + h / 2 - 3, 7, 4);
    pxa(ctx, '#ffd24a', 0.95, cabX + cabW * 0.30 + 1, y + h / 2 - 2, 5, 2);
  }
}

/* ============================================================
   하늘 · 남산 실루엣
   ============================================================ */
function paintSky(ctx) {
  const H = T(6);
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#070713');
  g.addColorStop(0.45, '#141029');
  g.addColorStop(0.8, '#2b1740');
  g.addColorStop(1, '#43224a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, WORLD_W, H);

  // 별
  const rnd = rng(31337);
  for (let i = 0; i < 120; i++) {
    const x = rnd() * WORLD_W, y = rnd() * (H - 46);
    pxa(ctx, '#dfe6ff', 0.12 + rnd() * 0.55, x, y, 1, 1);
  }
  // 달
  ctx.save();
  ctx.globalAlpha = 0.9;
  const mx = T(52), my = 16;
  const mg = ctx.createRadialGradient(mx, my, 2, mx, my, 30);
  mg.addColorStop(0, 'rgba(255,246,220,.9)');
  mg.addColorStop(0.3, 'rgba(255,238,200,.25)');
  mg.addColorStop(1, 'rgba(255,238,200,0)');
  ctx.fillStyle = mg;
  ctx.beginPath(); ctx.arc(mx, my, 30, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fdf4d8';
  ctx.beginPath(); ctx.arc(mx, my, 6.5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // 도시 불빛 (지평선)
  const rnd3 = rng(4243);
  for (let i = 0; i < 520; i++) {
    const x = rnd3() * WORLD_W;
    const y = H - 16 - rnd3() * 26;
    pxa(ctx, rnd3() > 0.65 ? '#ffd9a0' : '#9fd8ff', 0.10 + rnd3() * 0.45, x, y, 1, 1);
  }
  // 지평선 노을
  const hg = ctx.createLinearGradient(0, H - 40, 0, H);
  hg.addColorStop(0, 'rgba(255,140,90,0)');
  hg.addColorStop(1, 'rgba(255,140,90,0.16)');
  ctx.fillStyle = hg;
  ctx.fillRect(0, H - 40, WORLD_W, 40);

  // 남산 능선
  ctx.fillStyle = '#171528';
  ctx.beginPath();
  ctx.moveTo(0, H);
  ctx.lineTo(0, H - 26);
  for (let x = 0; x <= WORLD_W; x += 8) {
    const tt = x / WORLD_W;
    const y = H - 26 - Math.sin(tt * 3.1) * 14 - Math.sin(tt * 7.3 + 1.2) * 5;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(WORLD_W, H);
  ctx.closePath();
  ctx.fill();
  // 능선 윤곽
  ctx.strokeStyle = 'rgba(150,160,220,.26)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= WORLD_W; x += 8) {
    const tt = x / WORLD_W;
    const y = H - 26 - Math.sin(tt * 3.1) * 14 - Math.sin(tt * 7.3 + 1.2) * 5;
    if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();

  // N서울타워
  const tx = T(30), top = H - 74;
  px(ctx, '#12111f', tx - 1, top + 16, 4, 60);
  px(ctx, '#12111f', tx - 5, top + 10, 12, 8);
  px(ctx, '#12111f', tx - 8, top, 18, 11);
  px(ctx, '#12111f', tx - 1, top - 8, 3, 9);
  pxa(ctx, '#ff6b6b', 0.95, tx - 1, top - 9, 3, 2);
  // 타워 불빛
  const tg = ctx.createRadialGradient(tx, top + 5, 0, tx, top + 5, 34);
  tg.addColorStop(0, 'rgba(255,190,150,.20)');
  tg.addColorStop(1, 'rgba(255,190,150,0)');
  ctx.fillStyle = tg;
  ctx.beginPath(); ctx.arc(tx, top + 5, 34, 0, Math.PI * 2); ctx.fill();

  // 남산 아래 도시 (능선 앞)
  ctx.fillStyle = '#0f0e1c';
  for (let x = 0; x < WORLD_W; x += 10) {
    const hgt = 8 + Math.round(Math.abs(Math.sin(x * 0.31)) * 14);
    ctx.fillRect(x, H - hgt, 9, hgt);
  }
  const rnd2 = rng(808);
  for (let i = 0; i < 260; i++) {
    const x = rnd2() * WORLD_W, y = H - 4 - rnd2() * 18;
    pxa(ctx, rnd2() > 0.7 ? '#ffd9a0' : '#9fd8ff', 0.2 + rnd2() * 0.5, x, y, 1, 1);
  }
}

/* ============================================================
   건물
   ============================================================ */
const FACE_STYLE = {
  record:  { wall: '#2b2536', wallHi: '#3a3149', trim: '#4a3f5e', awn: '#c86a3e', sign: '레코드숍', neon: '#ffb35c' },
  vinyl:   { wall: '#191826', wallHi: '#262437', trim: '#3a3450', awn: '#4b3a6b', sign: 'VINYL', neon: '#b98cff' },
  bbq:     { wall: '#2a2226', wallHi: '#3a2d31', trim: '#4d3a3c', awn: '#a33a35', sign: '참숯갈비', neon: '#ff5a4d' },
  cvs:     { wall: '#1f2b2c', wallHi: '#2c3c3d', trim: '#3f5457', awn: '#2f9e6b', sign: 'CU 24', neon: '#63e8a0' },
  rooftop: { wall: '#222436', wallHi: '#2e3348', trim: '#414963', awn: '#33436b', sign: 'LUNA ROOF', neon: '#6ea8ff' },
  karaoke: { wall: '#2b2230', wallHi: '#3a2d42', trim: '#4d3a57', awn: '#6b2f6b', sign: '노래방', neon: '#3fe6ff' },
  station: { wall: '#22283a', wallHi: '#2e364c', trim: '#465272', awn: null, sign: '', neon: '#cfe4ff' },
  plain:   { wall: '#1e1d28', wallHi: '#282736', trim: '#37384a', awn: null, sign: '', neon: '#8f9bd0' },
  bg:      { wall: '#171622', wallHi: '#1f1e2c', trim: '#2b2b3c', awn: null, sign: '', neon: '#7d88b8' },
};

function paintBuilding(ctx, b, lights) {
  const st = FACE_STYLE[b.kind] || FACE_STYLE.plain;
  const X = T(b.x), Y = T(b.y), W = T(b.w), H = T(b.h);
  const rnd = rng(b.x * 131 + b.y * 17 + b.w);

  // ── 벽체 기본 + 그림자
  pxa(ctx, '#000000', 0.45, X + 3, Y + 3, W, H);
  px(ctx, st.wall, X, Y, W, H);

  if (b.face === 'east' || b.face === 'west') paintSideBuilding(ctx, b, st, rnd);
  else paintFrontBuilding(ctx, b, st, rnd);

  // 옥상 그림자 경계
  ctx.strokeStyle = 'rgba(0,0,0,.55)';
  ctx.lineWidth = 1;
  ctx.strokeRect(X + 0.5, Y + 0.5, W - 1, H - 1);
}

function roofDetail(ctx, x, y, w, h, rnd, kind) {
  px(ctx, C.roof, x, y, w, h);
  // 옥상 자갈 질감
  for (let i = 0; i < Math.floor(w * h / 90); i++) {
    pxa(ctx, rnd() > 0.5 ? '#22212d' : '#121119', 0.5, x + Math.floor(rnd() * w), y + Math.floor(rnd() * h), 1, 1);
  }
  // 옥상 외벽 두르기
  ctx.strokeStyle = 'rgba(60,62,84,.5)'; ctx.lineWidth = 1;
  ctx.strokeRect(x + 1.5, y + 1.5, w - 3, h - 3);

  // 물탱크
  if (w > 90 && h > 70) {
    const tx = x + 14, ty = y + 14;
    ctx.fillStyle = '#2c3140'; ctx.beginPath(); ctx.ellipse(tx + 11, ty + 4, 12, 5, 0, 0, Math.PI * 2); ctx.fill();
    px(ctx, '#222633', tx, ty + 4, 22, 12);
    ctx.fillStyle = '#31384a'; ctx.beginPath(); ctx.ellipse(tx + 11, ty + 16, 12, 5, 0, 0, Math.PI * 2); ctx.fill();
    px(ctx, '#1a1d27', tx + 3, ty + 16, 2, 4);
    px(ctx, '#1a1d27', tx + 17, ty + 16, 2, 4);
  }
  // 실외기 · 환기구
  const n = 2 + Math.floor(rnd() * 3);
  for (let i = 0; i < n; i++) {
    const ax = x + 10 + Math.floor(rnd() * Math.max(1, w - 40));
    const ay = y + 12 + Math.floor(rnd() * Math.max(1, h - 44));
    px(ctx, '#1b1c26', ax, ay, 16, 11);
    px(ctx, '#2a2c3a', ax + 1, ay + 1, 14, 9);
    for (let g = 0; g < 4; g++) pxa(ctx, '#3a3c4d', 0.7, ax + 2, ay + 2 + g * 2, 12, 1);
  }
  // 옥상 문
  if (h > 100) {
    px(ctx, '#14141d', x + w - 26, y + 10, 18, 14);
    px(ctx, '#22222f', x + w - 25, y + 11, 16, 12);
    pxa(ctx, '#ffcf8a', 0.25, x + w - 25, y + 20, 16, 2);
  }
  // 안테나
  if (w > 70) {
    const axx = x + w - 34;
    px(ctx, '#2c2c3a', axx, y + 8, 1, 22);
    px(ctx, '#2c2c3a', axx - 5, y + 14, 11, 1);
    px(ctx, '#2c2c3a', axx - 3, y + 18, 7, 1);
    pxa(ctx, '#ff5a4d', 0.7, axx, y + 7, 1, 1);
  }
  // 옥상 조명 (루프탑 바)
  if (kind === 'rooftop') {
    for (let i = 0; i < 8; i++) {
      const lx = x + 10 + i * ((w - 20) / 7);
      pxa(ctx, '#ffd9a0', 0.9, lx, y + h - 22 + Math.sin(i) * 2, 2, 2);
    }
    px(ctx, '#2a2c3a', x + w * 0.55, y + h * 0.4, 22, 14);
    px(ctx, '#3a3d50', x + w * 0.55 + 1, y + h * 0.4 + 1, 20, 12);
    ctx.fillStyle = '#2f3244';
    ctx.beginPath(); ctx.arc(x + 26, y + h - 40, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3d4257';
    ctx.beginPath(); ctx.arc(x + 26, y + h - 40, 6, 0, Math.PI * 2); ctx.fill();
  }
}

function frontFacade(ctx, x, y, w, h, st, kind, rnd, faceUp) {
  const fh = Math.min(46, h - 6);
  const fy = faceUp ? y : y + h - fh;
  px(ctx, st.wallHi, x, fy, w, fh);
  px(ctx, st.trim, x, fy + fh - 2, w, 2);
  pxa(ctx, '#000000', 0.28, x, fy + fh - 8, w, 6);

  // 간판
  const signY = fy + 3;
  if (st.sign) {
    const sw = Math.min(w - 10, Math.max(30, st.sign.length * 9 + 12));
    px(ctx, '#0b0c14', x + 5, signY - 1, sw + 2, 13);
    px(ctx, st.neon, x + 6, signY, sw, 11);
    sign(ctx, st.sign, x + 6 + sw / 2, signY + 5.5, { color: '#0b0c14', size: 8, font: '800' });
  }

  // 어닝
  if (st.awn) {
    const ay = signY + 14;
    px(ctx, st.awn, x + 1, ay, w - 2, 6);
    for (let i = 0; i < Math.floor(w / 10); i++) pxa(ctx, '#ffffff', 0.14, x + 2 + i * 10, ay, 5, 6);
    pxa(ctx, '#000000', 0.3, x + 1, ay + 6, w - 2, 2);
  }

  // 유리창
  const winY = signY + (st.awn ? 22 : 18);
  const winH = Math.max(8, Math.min(15, fy + fh - winY - 5));
  const cols = Math.max(2, Math.floor(w / 30));
  const cw = (w - 12) / cols;
  for (let i = 0; i < cols; i++) {
    const wx = x + 6 + i * cw;
    px(ctx, '#080910', wx, winY, cw - 4, winH);
    const lit = kind === 'cvs' ? true : rnd() > 0.35;
    if (lit) {
      const wc = kind === 'cvs' ? '#d8ffe8' : (rnd() > 0.5 ? '#ffcf8a' : '#9fc2e8');
      pxa(ctx, wc, 0.5 + rnd() * 0.3, wx + 1, winY + 1, cw - 6, winH - 2);
      pxa(ctx, '#12131c', 0.45, wx + 1, winY + winH - 4, cw - 6, 3);
      pxa(ctx, '#141824', 0.85, wx + (cw - 4) / 2, winY + 1, 1, winH - 2);
    }
  }

  // 문
  const dw = 18, dh = Math.min(26, fh - 14);
  const dx = x + w / 2 - dw / 2;
  const dy = fy + fh - dh - 3;
  px(ctx, '#06070d', dx - 1, dy - 1, dw + 2, dh + 2);
  px(ctx, '#191b27', dx, dy, dw, dh);
  pxa(ctx, st.neon, 0.32, dx + 2, dy + 2, dw - 4, Math.min(9, dh - 6));
  pxa(ctx, '#ffcf8a', 0.8, dx + dw - 5, dy + dh / 2, 2, 2);
  // 문 앞 빛
  const lg = ctx.createLinearGradient(dx, dy + dh, dx, dy + dh + 14);
  lg.addColorStop(0, hexA(st.neon, 0.16));
  lg.addColorStop(1, hexA(st.neon, 0));
  ctx.fillStyle = lg;
  ctx.fillRect(dx - 6, dy + dh, dw + 12, 14);
}

function paintFrontBuilding(ctx, b, st, rnd) {
  const X = T(b.x), Y = T(b.y), W = T(b.w), H = T(b.h);
  const faceUp = b.face === 'up';
  const fh = Math.min(46, H - 6);
  const roofY = faceUp ? Y + fh : Y;
  const roofH = H - fh;
  roofDetail(ctx, X, roofY, W, roofH, rnd, b.kind);
  frontFacade(ctx, X, Y, W, H, st, b.kind, rnd, faceUp);

  if (b.kind === 'station') {
    const gx = X + W / 2;
    const aw = 78, ah = 26;
    pxa(ctx, '#000000', 0.45, gx - aw / 2 + 2, Y - 1, aw, ah + 4);
    px(ctx, '#0b0e16', gx - aw / 2 - 2, Y - 3, aw + 4, ah + 4);
    px(ctx, '#1b2233', gx - aw / 2, Y - 1, aw, ah);
    pxa(ctx, '#cfe4ff', 0.10, gx - aw / 2 + 2, Y + 1, aw - 4, ah - 3);
    px(ctx, '#2b7fff', gx - aw / 2, Y - 1, aw, 2);
    px(ctx, '#1a4f9e', gx - aw / 2, Y + ah - 2, aw, 1);
    sign(ctx, '이태원역', gx - 8, Y + 9, { color: '#eaf2ff', size: 9, font: '800', glow: '#4f7fd0' });
    sign(ctx, 'Itaewon', gx - 8, Y + 19, { color: '#8fa6c8', size: 5, font: '700' });
    // 출구 번호
    px(ctx, '#1a4f9e', gx + 20, Y + 14, 12, 8);
    sign(ctx, '1', gx + 26, Y + 18, { color: '#eaf2ff', size: 6, font: '800' });
    ctx.fillStyle = '#2b7fff';
    ctx.beginPath(); ctx.arc(gx + 26, Y + 9, 6, 0, Math.PI * 2); ctx.fill();
    sign(ctx, '6', gx + 26, Y + 9, { color: '#ffffff', size: 6, font: '800' });
  }
  if (b.kind === 'cvs') {
    // 편의점 밝은 간판 + 자판기
    px(ctx, '#0b120f', X + W - 46, Y + H - 30, 16, 26);
    pxa(ctx, '#dfffe8', 0.75, X + W - 44, Y + H - 28, 12, 22);
    pxa(ctx, '#63e8a0', 0.5, X + W - 44, Y + H - 28, 12, 6);
  }
}

function paintSideBuilding(ctx, b, st, rnd) {
  const X = T(b.x), Y = T(b.y), W = T(b.w), H = T(b.h);
  const east = b.face === 'east';
  const fw = Math.min(66, W - 44);
  const fx = east ? X + W - fw : X;
  const roofX = east ? X : X + fw;
  const roofW = W - fw;

  roofDetail(ctx, roofX, Y, roofW, H, rnd, b.kind);

  // ── 벽
  px(ctx, st.wallHi, fx, Y, fw, H);
  px(ctx, st.trim, east ? fx + fw - 2 : fx, Y, 2, H);
  ctx.strokeStyle = 'rgba(8,9,16,.16)';
  ctx.lineWidth = 1;
  for (let yy = Y + 14; yy < Y + H; yy += 14) {
    ctx.beginPath(); ctx.moveTo(fx, yy + 0.5); ctx.lineTo(fx + fw, yy + 0.5); ctx.stroke();
  }
  // 벽 하단 그라데이션
  const wg = ctx.createLinearGradient(0, Y, 0, Y + H);
  wg.addColorStop(0, 'rgba(0,0,0,0.18)');
  wg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = wg; ctx.fillRect(fx, Y, fw, H);

  // ── 1층 상점 띠
  const shopH = 64;
  const shopY = Math.min(Y + H - shopH - 8, Math.max(Y + 20, Math.round(Y + H * 0.46)));

  // 상점 내부 (유리 안쪽)
  const gx = fx + 5, gy = shopY + 12, gw = fw - 10, gh = shopH - 26;
  const warm = b.kind === 'cvs' ? '#e4fff0'
    : b.kind === 'karaoke' ? '#ffd6f2'
    : b.kind === 'bbq' ? '#ffb27a'
    : b.kind === 'vinyl' ? '#c9a6ff'
    : b.kind === 'rooftop' ? '#a9c8ff'
    : '#ffd39a';

  px(ctx, '#0a0d14', gx - 1, gy - 1, gw + 2, gh + 2);
  const lg0 = ctx.createLinearGradient(0, gy, 0, gy + gh);
  lg0.addColorStop(0, hexA(warm, 0.62));
  lg0.addColorStop(1, hexA(warm, 0.22));
  ctx.fillStyle = lg0;
  ctx.fillRect(gx, gy, gw, gh);

  // 실내 실루엣 (업종별)
  shopInterior(ctx, b.kind, gx, gy, gw, gh, warm);
  // 창틀
  ctx.strokeStyle = 'rgba(12,14,22,.85)';
  ctx.lineWidth = 2;
  ctx.strokeRect(gx + 1, gy + 1, gw - 2, gh - 2);
  px(ctx, 'rgba(14,16,24,.9)', gx + gw * 0.5, gy + 1, 2, gh - 2);

  // ── 문 (유리 안쪽)
  const dw = Math.min(24, gw * 0.42), dh = gh - 2;
  const dx = east ? fx + fw - dw - 8 : fx + 8;
  const dy = gy + 1;
  px(ctx, '#06070d', dx - 1, dy - 1, dw + 2, dh + 2);
  px(ctx, '#1b202e', dx, dy, dw, dh);
  const dg = ctx.createLinearGradient(0, dy, 0, dy + dh);
  dg.addColorStop(0, hexA(warm, 0.5));
  dg.addColorStop(1, hexA(warm, 0.16));
  ctx.fillStyle = dg; ctx.fillRect(dx, dy, dw, dh);
  px(ctx, 'rgba(12,14,22,.9)', dx + dw / 2, dy, 1, dh);
  pxa(ctx, '#ffe6b8', 0.9, east ? dx + 4 : dx + dw - 6, dy + dh * 0.55, 2, 4);

  // ── 차양
  if (st.awn && b.kind !== 'bg') {
    const ay = gy - 9;
    px(ctx, st.awn, fx + 2, ay, fw - 4, 8);
    for (let i = 0; i < 6; i++) pxa(ctx, '#ffffff', 0.16, fx + 4 + i * ((fw - 8) / 6), ay, 6, 8);
    pxa(ctx, '#000000', 0.3, fx + 2, ay + 8, fw - 4, 2);
  }

  // ── 가게 앞 한 단 턱
  const stepX = east ? fx - 4 : fx + fw;
  px(ctx, '#33333f', stepX, shopY + 2, 4, shopH - 8);
  pxa(ctx, '#48485a', 0.6, stepX, shopY + 2, 4, 1);
  pxa(ctx, '#000000', 0.4, east ? stepX - 2 : stepX + 4, shopY + 2, 2, shopH - 8);


  // ── 위층 창문
  const upBottom = shopY - 14;
  for (let wy = Y + 16; wy < upBottom - 10; wy += 26) {
    for (let c = 0; c < 2; c++) {
      const ww = (fw - 22) / 2;
      const wx = fx + 6 + c * (ww + 10);
      const lit = rnd();
      pxa(ctx, '#000000', 0.35, wx - 2, wy + 15, ww + 4, 2);
      pxa(ctx, '#4a4a5c', 0.5, wx - 2, wy + 15, ww + 4, 1);
      px(ctx, '#080a11', wx, wy, ww, 15);
      if (lit > 0.4) {
        pxa(ctx, lit > 0.72 ? '#ffcf8a' : '#7f9ac4', 0.32 + rnd() * 0.22, wx + 1, wy + 1, ww - 2, 13);
        pxa(ctx, '#101422', 0.55, wx + 1, wy + 10, ww - 2, 4);
      }
      px(ctx, 'rgba(16,18,28,.9)', wx + ww / 2, wy, 1, 15);
    }
  }

  // ── 돌출 간판 (골목으로 튀어나온 세로 사인) — 맨 마지막에
  if (st.sign) {
    const chars = [...st.sign].length;
    const sw = 12, sl = Math.min(88, 12 + chars * 8);
    const sx = east ? fx + fw - 6 : fx - sw + 6;
    const sy = Math.max(Y + 12, shopY - sl - 2);
    // 브래킷
    px(ctx, '#14141d', east ? fx + fw - 8 : fx + 4, sy + 5, 4, 3);
    px(ctx, '#14141d', east ? fx + fw - 8 : fx + 4, sy + sl - 8, 4, 3);
    // 그림자 · 판
    pxa(ctx, '#000000', 0.55, sx + 2, sy + 3, sw, sl);
    px(ctx, '#0c0c15', sx, sy, sw, sl);
    px(ctx, '#15121f', sx + 1, sy + 1, sw - 2, sl - 2);
    // 네온 테두리
    ctx.fillStyle = st.neon;
    ctx.fillRect(sx, sy, sw, 1);
    ctx.fillRect(sx, sy + sl - 1, sw, 1);
    ctx.fillRect(sx, sy, 1, sl);
    ctx.fillRect(sx + sw - 1, sy, 1, sl);
    pxa(ctx, st.neon, 0.10, sx + 1, sy + 1, sw - 2, sl - 2);
    // 글자 (선명하게)
    vSign(ctx, st.sign, sx + sw / 2, sy + 9, {
      color: '#f2ecff', size: 6, gap: 8,
    });
  }
}

/** 업종별 상점 내부 실루엣 */
function shopInterior(ctx, kind, x, y, w, h, warm) {
  switch (kind) {
    case 'record':
      for (let i = 0; i < 5; i++) {
        const bx = x + 5 + i * ((w - 10) / 5);
        px(ctx, ['#e0574f', '#4fa8e0', '#e0c14f', '#9c6be0', '#4fe0a8'][i % 5], bx, y + h * 0.35, 8, 10);
        px(ctx, '#12141e', bx + 1, y + h * 0.35 + 3, 6, 1);
      }
      px(ctx, '#2a2118', x + 4, y + h - 12, w - 8, 5);
      break;
    case 'vinyl':
      px(ctx, '#1a1424', x, y, w, h * 0.5);
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = 'rgba(255,214,150,.75)';
        ctx.beginPath(); ctx.arc(x + 8 + i * ((w - 14) / 3), y + h * 0.28, 1.6, 0, Math.PI * 2); ctx.fill();
      }
      px(ctx, '#0f0a17', x + 3, y + h - 16, w - 6, 12);
      px(ctx, '#c9a6ff', x + w * 0.5 - 8, y + h - 26, 16, 2);
      break;
    case 'bbq':
      for (let i = 0; i < 2; i++) {
        px(ctx, '#2a2020', x + 8 + i * (w / 2), y + h * 0.42, 16, 9);
        pxa(ctx, '#ff8a5a', 0.6, x + 9 + i * (w / 2), y + h * 0.42 + 1, 14, 7);
      }
      pxa(ctx, '#ff5a4d', 0.5, x + 4, y + 4, 5, 5);
      pxa(ctx, '#ff5a4d', 0.5, x + w - 9, y + 4, 5, 5);
      break;
    case 'cvs':
      for (let r = 0; r < 2; r++) {
        px(ctx, '#2f3a3c', x + 3, y + 6 + r * 12, w - 6, 3);
        for (let i = 0; i < 6; i++) {
          pxa(ctx, ['#ff6b6b', '#ffd166', '#63e8a0', '#6ea8ff', '#ffffff'][i % 5], 0.8,
            x + 5 + i * ((w - 10) / 6), y + 2 + r * 12, 4, 4);
        }
      }
      break;
    case 'rooftop':
      px(ctx, '#121a28', x + w - 14, y + 2, 10, h - 4);
      px(ctx, '#8fb6dd', x + w - 12, y + 6, 6, 8);
      pxa(ctx, '#6ea8ff', 0.5, x + 5, y + h * 0.3, 12, 3);
      pxa(ctx, '#6ea8ff', 0.35, x + 5, y + h * 0.45, 18, 2);
      break;
    case 'karaoke':
      for (let i = 0; i < 7; i++) {
        pxa(ctx, ['#ff5ea8', '#63e8ff', '#ffe066'][i % 3], 0.75, x + 6 + i * ((w - 12) / 7), y + h * 0.3, 5, 5);
      }
      px(ctx, '#12121c', x + 4, y + h - 14, 16, 12);
      break;
    default:
      px(ctx, 'rgba(20,22,32,.5)', x + 4, y + h - 10, w - 8, 8);
  }
}

/* ============================================================
   소품
   ============================================================ */
function paintProps(ctx, lights) {
  // 가로등
  [[8, 49.4], [24, 49.4], [44, 49.4], [58, 49.4], [26, 56.6], [44, 56.6]]
    .forEach(([tx, ty]) => streetlamp(ctx, T(tx), T(ty)));

  // 전봇대 + 전선
  [[22, 48.6], [41, 48.4]].forEach(([tx, ty]) => {
    const x = T(tx), y = T(ty);
    px(ctx, '#20222e', x, y - 54, 4, 58);
    px(ctx, '#2c2f3e', x - 10, y - 50, 24, 3);
    px(ctx, '#2c2f3e', x - 8, y - 42, 20, 2);
    px(ctx, '#171922', x + 1, y - 44, 2, 42);
  });
  // 전선 (가는 곡선)
  ctx.strokeStyle = 'rgba(12,13,20,.85)';
  ctx.lineWidth = 1;
  for (let k = 0; k < 3; k++) {
    ctx.beginPath();
    ctx.moveTo(T(22), T(48.6) - 50 + k * 4);
    ctx.quadraticCurveTo(T(31), T(48.6) - 40 + k * 4, T(41), T(48.4) - 50 + k * 4);
    ctx.stroke();
  }

  // 볼라드 (횡단보도 앞)
  for (let i = 0; i < 4; i++) {
    const x = T(30.2 + i * 1.4), y = T(50.1);
    px(ctx, '#2a2c38', x, y - 10, 5, 11);
    px(ctx, '#3d4152', x, y - 10, 5, 2);
    pxa(ctx, '#ffb35c', 0.5, x, y - 7, 5, 1);
  }

  // 가로수 · 화분
  [[T(6), T(49.6)], [T(18), T(49.6)], [T(52), T(49.6)], [T(20.6), T(56.6)], [T(47.5), T(56.6)]]
    .forEach(([x, y]) => tree(ctx, x, y));
  [[T(27.2), T(16.6)], [T(27.2), T(23.4)], [T(35.4), T(21.6)], [T(35.4), T(33.6)], [T(27.2), T(36.6)]]
    .forEach(([x, y]) => planter(ctx, x, y));

  // 벤치 (테라스 · 인도)
  bench(ctx, T(37.2), T(10.4), 40);
  bench(ctx, T(23.0), T(10.4), 40);
  bench(ctx, T(50), T(49.7), 34);
  // 테라스: 망원경 · 화분 · 표지
  telescope(ctx, T(33.5), T(8.0));
  planter(ctx, T(21.2), T(12.2));
  planter(ctx, T(43.0), T(11.6));
  planter(ctx, T(21.4), T(7.8));
  board(ctx, T(26.4), T(12.4), '남산 전망', 'Namsan View');
  board(ctx, T(31.0), T(14.4), '↓ 이태원역', '3 min walk');

  // 쓰레기통 · 소화전 · 자판기
  bin(ctx, T(46.4), T(49.8));
  bin(ctx, T(24.6), T(56.8));
  hydrant(ctx, T(9.4), T(49.7));
  vending(ctx, T(45.6), T(44.4));

  // 자전거 · 스쿠터
  bicycle(ctx, T(43.4), T(50.2));
  scooter(ctx, T(34.4), T(44.9));

  // 골목을 가로지르는 전선 · 매달린 전구
  [17.5, 26.5, 35.5, 44.5].forEach((ty, i) => {
    const y = T(ty);
    for (let k = 0; k < 2; k++) {
      ctx.strokeStyle = 'rgba(9,9,15,.85)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(T(28) - 2, y + k * 3);
      ctx.quadraticCurveTo(T(31.5), y + 9 + k * 3, T(35) + 2, y + k * 3);
      ctx.stroke();
    }
    if (i % 2 === 0) {
      const bx = T(31.5);
      px(ctx, '#14141d', bx, y + 8, 1, 4);
      pxa(ctx, '#ffd9a0', 0.9, bx - 1, y + 12, 3, 2);
    }
  });

  // 골목 잡동사니
  trashBags(ctx, T(28.8), T(33.6));
  trashBags(ctx, T(34.4), T(30.2));
  crates(ctx, T(28.7), T(19.8));
  stoolStack(ctx, T(34.5), T(25.4));
  acUnit(ctx, T(28.9), T(44.6));
  cone(ctx, T(33.8), T(42.2));
  cone(ctx, T(29.2), T(47.6));

  // 골목 입간판
  board(ctx, T(29.2), T(44.4), '오늘의 공연', '22:00 VINYL');
  board(ctx, T(31.6), T(15.6), '남산 전망', '↑ 30m');

  // 테라스 랜턴
  [[T(20.8), T(8.0)], [T(42.6), T(8.0)], [T(42.6), T(12.4)], [T(20.8), T(12.4)]].forEach(([x, y]) => lantern(ctx, x, y));
}

function streetlamp(ctx, x, y) {
  px(ctx, '#20222c', x - 1, y - 46, 3, 48);
  px(ctx, '#2c2f3c', x - 1, y - 46, 1, 48);
  px(ctx, '#2c2f3c', x - 4, y - 48, 9, 3);
  px(ctx, '#3a3e50', x - 3, y - 46, 7, 3);
  pxa(ctx, '#ffd9a0', 0.95, x - 2, y - 44, 5, 2);
  ctx.save();
  const g = ctx.createLinearGradient(x, y - 44, x, y + 6);
  g.addColorStop(0, 'rgba(255,214,150,.20)');
  g.addColorStop(1, 'rgba(255,214,150,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x - 3, y - 44); ctx.lineTo(x + 4, y - 44);
  ctx.lineTo(x + 14, y + 8); ctx.lineTo(x - 13, y + 8);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  px(ctx, '#15161f', x - 3, y, 7, 3);
}

function tree(ctx, x, y) {
  // 그림자
  pxa(ctx, '#000000', 0.4, x - 13, y - 6, 26, 7);
  // 기둥
  px(ctx, '#33261a', x - 2, y - 18, 4, 19);
  px(ctx, '#4a3722', x - 1, y - 18, 1, 19);
  px(ctx, '#2a1f15', x - 4, y - 2, 8, 2);
  const blobs = [[0, -30, 11], [-8, -24, 9], [8, -24, 9], [-2, -36, 7], [4, -18, 7]];
  blobs.forEach(([dx, dy, r]) => {
    ctx.fillStyle = '#16281f';
    ctx.beginPath(); ctx.arc(x + dx, y + dy + 1.5, r, 0, Math.PI * 2); ctx.fill();
  });
  blobs.forEach(([dx, dy, r]) => {
    ctx.fillStyle = '#1f3a2b';
    ctx.beginPath(); ctx.arc(x + dx, y + dy, r - 0.5, 0, Math.PI * 2); ctx.fill();
  });
  blobs.forEach(([dx, dy, r]) => {
    ctx.fillStyle = '#2b4f39';
    ctx.beginPath(); ctx.arc(x + dx - 1.5, y + dy - 2, r * 0.55, 0, Math.PI * 2); ctx.fill();
  });
}

function planter(ctx, x, y) {
  px(ctx, '#2a2733', x - 7, y - 8, 14, 9);
  px(ctx, '#3a3646', x - 7, y - 8, 14, 2);
  px(ctx, '#16151d', x - 6, y - 7, 12, 2);
  ctx.fillStyle = '#1c3527';
  ctx.beginPath(); ctx.arc(x, y - 12, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#284b36';
  ctx.beginPath(); ctx.arc(x - 2, y - 14, 5, 0, Math.PI * 2); ctx.fill();
}

function bench(ctx, x, y, len) {
  px(ctx, '#3a2b21', x, y - 12, len, 5);
  px(ctx, '#4d3a2c', x, y - 12, len, 1);
  px(ctx, '#33261d', x, y - 7, len, 2);
  px(ctx, '#241a14', x + 3, y - 5, 3, 5);
  px(ctx, '#241a14', x + len - 6, y - 5, 3, 5);
  px(ctx, '#3a2b21', x, y - 18, len, 2);
  pxa(ctx, '#000000', 0.35, x, y, len, 3);
}

function bin(ctx, x, y) {
  px(ctx, '#2b2e3a', x - 6, y - 14, 12, 15);
  px(ctx, '#3a3e4e', x - 6, y - 14, 12, 3);
  px(ctx, '#14161f', x - 4, y - 10, 8, 3);
}

function hydrant(ctx, x, y) {
  px(ctx, '#8d2b26', x - 3, y - 12, 6, 13);
  px(ctx, '#b8423a', x - 4, y - 13, 8, 3);
  px(ctx, '#5e1c19', x - 6, y - 9, 12, 2);
}

function vending(ctx, x, y) {
  px(ctx, '#14161f', x - 12, y - 30, 24, 31);
  px(ctx, '#232a35', x - 11, y - 29, 22, 28);
  pxa(ctx, '#8fe8ff', 0.55, x - 9, y - 27, 18, 16);
  for (let i = 0; i < 3; i++) pxa(ctx, '#ffffff', 0.5, x - 8 + i * 6, y - 25, 3, 4);
  pxa(ctx, '#ff5a4d', 0.6, x - 9, y - 8, 18, 3);
}

function bicycle(ctx, x, y) {
  ctx.strokeStyle = '#4a4f66'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(x - 7, y - 5, 5, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(x + 7, y - 5, 5, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = '#6a7190';
  ctx.beginPath(); ctx.moveTo(x - 7, y - 5); ctx.lineTo(x, y - 12); ctx.lineTo(x + 7, y - 5); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x, y - 12); ctx.lineTo(x - 2, y - 13); ctx.stroke();
}

function scooter(ctx, x, y) {
  px(ctx, '#2b2f3e', x - 8, y - 12, 17, 6);
  px(ctx, '#3d4358', x - 6, y - 16, 9, 6);
  px(ctx, '#171922', x - 9, y - 6, 5, 5);
  px(ctx, '#171922', x + 7, y - 6, 5, 5);
  pxa(ctx, '#ffcf8a', 0.7, x + 3, y - 15, 4, 2);
}

function board(ctx, x, y, line1, line2) {
  px(ctx, '#232029', x - 13, y - 19, 26, 20);
  px(ctx, '#2f2b36', x - 12, y - 18, 24, 18);
  px(ctx, '#3a3542', x - 12, y - 18, 24, 1);
  sign(ctx, line1, x, y - 12, { color: '#e8dcc0', size: 5, font: '700' });
  sign(ctx, line2, x, y - 5.5, { color: '#ffb35c', size: 4.2, font: '700' });
  px(ctx, '#14121a', x - 8, y, 3, 3);
  px(ctx, '#14121a', x + 5, y, 3, 3);
}

function telescope(ctx, x, y) {
  px(ctx, '#1c1c26', x - 1, y - 16, 3, 17);
  px(ctx, '#2a2a38', x - 5, y, 11, 3);
  ctx.fillStyle = '#3a4152';
  ctx.save();
  ctx.translate(x, y - 16);
  ctx.rotate(-0.35);
  ctx.fillRect(-4, -10, 8, 12);
  ctx.fillStyle = '#5a6478';
  ctx.fillRect(-4, -10, 8, 2);
  ctx.restore();
}

function trashBags(ctx, x, y) {
  const bags = [[0, 0, 6, 8], [-7, 2, 6, 7], [5, 3, 5, 6]];
  bags.forEach(([dx, dy, w, h]) => {
    ctx.fillStyle = '#20202b';
    ctx.beginPath(); ctx.ellipse(x + dx, y + dy, w / 2, h / 2, 0.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2b2b38';
    ctx.beginPath(); ctx.ellipse(x + dx - 1, y + dy - 1, w / 3, h / 3, 0.2, 0, Math.PI * 2); ctx.fill();
  });
  pxa(ctx, '#000000', 0.4, x - 9, y + 5, 20, 3);
}

function crates(ctx, x, y) {
  px(ctx, '#3b2f24', x - 8, y - 14, 16, 15);
  px(ctx, '#4d3d2e', x - 7, y - 13, 14, 13);
  for (let i = 0; i < 3; i++) pxa(ctx, '#2c231a', 0.7, x - 7, y - 10 + i * 4, 14, 1);
  px(ctx, '#3b2f24', x - 6, y - 21, 13, 8);
  px(ctx, '#4d3d2e', x - 5, y - 20, 11, 6);
}

function stoolStack(ctx, x, y) {
  for (let i = 0; i < 3; i++) {
    px(ctx, '#4a3550', x - 7, y - 4 - i * 4, 14, 3);
    px(ctx, '#5c4364', x - 7, y - 4 - i * 4, 14, 1);
  }
  px(ctx, '#2c1f33', x - 5, y + 1, 2, 4);
  px(ctx, '#2c1f33', x + 4, y + 1, 2, 4);
}

function acUnit(ctx, x, y) {
  px(ctx, '#20222c', x - 10, y - 9, 20, 10);
  px(ctx, '#2e313e', x - 9, y - 8, 18, 8);
  for (let i = 0; i < 4; i++) pxa(ctx, '#40445a', 0.8, x - 7, y - 7 + i * 2, 14, 1);
  pxa(ctx, '#000000', 0.4, x - 10, y + 1, 20, 2);
}

function cone(ctx, x, y) {
  px(ctx, '#c8471f', x - 3, y - 9, 7, 9);
  pxa(ctx, '#f0f0f0', 0.85, x - 3, y - 6, 7, 2);
  px(ctx, '#8d3116', x - 5, y - 1, 11, 3);
}

function lantern(ctx, x, y) {
  px(ctx, '#2b2b39', x, y - 12, 1, 12);
  ctx.fillStyle = '#ffd9a0';
  ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.fill();
  ctx.save(); ctx.globalAlpha = 0.35; ctx.fillStyle = '#ffb35c';
  ctx.beginPath(); ctx.arc(x, y, 9, 0, Math.PI * 2); ctx.fill(); ctx.restore();
}

function paintPocha(ctx) {
  const x = T(37), y = T(45.6), w = T(8), h = T(4.2);
  // 바닥 그림자
  pxa(ctx, '#000000', 0.55, x + 2, y + h - 2, w, 12);
  // 내부 바닥 (데크)
  px(ctx, '#33241c', x + 6, y + 14, w - 12, h - 14);
  for (let i = 0; i < w - 12; i += 8) pxa(ctx, '#3d2c22', 0.55, x + 6 + i, y + 14, 4, h - 14);

  // 천막
  ctx.fillStyle = '#8f2b2f';
  ctx.beginPath();
  ctx.moveTo(x - 2, y + 16);
  ctx.lineTo(x + 8, y - 1);
  ctx.lineTo(x + w - 8, y - 1);
  ctx.lineTo(x + w + 2, y + 16);
  ctx.closePath();
  ctx.fill();
  for (let i = 0; i < 8; i++) {
    pxa(ctx, i % 2 ? '#a83a3d' : '#7a2326', 0.9, x + 3 + i * ((w - 4) / 8), y + 1, 4, 14);
  }
  pxa(ctx, '#d9676a', 0.3, x + 2, y, w - 4, 2);
  // 천막 앞자락
  pxa(ctx, '#6f2023', 0.95, x - 2, y + 16, w + 4, 4);

  // 기둥
  [[x + 7, y + 18], [x + w - 9, y + 18], [x + 7, y + h - 6], [x + w - 9, y + h - 6]].forEach(([px1, py1]) => {
    px(ctx, '#4c4c58', px1, py1, 2, 11);
    px(ctx, '#6a6a78', px1, py1, 1, 11);
  });

  // 카운터 (북쪽)
  px(ctx, '#5b4030', x + 12, y + 20, w - 24, 9);
  px(ctx, '#7d5a44', x + 12, y + 20, w - 24, 2);
  pxa(ctx, '#000000', 0.4, x + 12, y + 29, w - 24, 2);
  // 조리도구 · 가마솥
  ctx.fillStyle = '#3e4655';
  ctx.beginPath(); ctx.arc(x + 24, y + 24, 5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#566070';
  ctx.beginPath(); ctx.arc(x + 24, y + 23, 3.5, 0, Math.PI * 2); ctx.fill();
  pxa(ctx, '#ffd9a0', 0.5, x + 21, y + 21, 6, 2);
  // 소주병
  for (let i = 0; i < 4; i++) {
    pxa(ctx, '#2f6b45', 0.9, x + 50 + i * 4, y + 21, 2, 6);
    pxa(ctx, '#cfe8d8', 0.5, x + 50 + i * 4, y + 21, 2, 1);
  }
  // 사장님 실루엣
  ctx.fillStyle = '#0e0b10';
  ctx.beginPath(); ctx.arc(x + 74, y + 18, 4, 0, Math.PI * 2); ctx.fill();
  px(ctx, '#0e0b10', x + 69, y + 22, 10, 8);

  // 의자 · 손님
  for (let i = 0; i < 3; i++) {
    const sx = x + 20 + i * 26;
    px(ctx, '#2a2632', sx, y + h - 12, 8, 4);
    px(ctx, '#3d3846', sx, y + h - 13, 8, 2);
    px(ctx, '#1b1822', sx + 1, y + h - 8, 2, 4);
    px(ctx, '#1b1822', sx + 5, y + h - 8, 2, 4);
  }
  // 테이블 위 잔
  pxa(ctx, '#cfe8ff', 0.35, x + 43, y + 36, 3, 3);
  pxa(ctx, '#cfe8ff', 0.35, x + 69, y + 36, 3, 3);

  // 조명 (백열등)
  for (let i = 0; i < 4; i++) {
    const lx = x + 16 + i * ((w - 32) / 3);
    pxa(ctx, '#ffcf8a', 0.35, lx - 2, y + 14, 5, 5);
    ctx.fillStyle = '#ffe1ac';
    ctx.beginPath(); ctx.arc(lx, y + 16, 1.8, 0, Math.PI * 2); ctx.fill();
  }

  // 메뉴판
  px(ctx, '#1b1720', x + w - 26, y + 6, 20, 11);
  sign(ctx, '포차', x + w - 16, y + 11.5, { color: '#ff9c9c', size: 6.5, font: '800' });
  // 김이
  ctx.save();
  ctx.globalAlpha = 0.18;
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(x + 24 + i * 4, y + 12 - i * 5, 6 + i * 2, 4 + i, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function paintStationStairs(ctx) {
  const x = T(9), y = T(56.1), w = T(5.5), h = T(1.8);
  px(ctx, '#0a0b12', x, y, w, h);
  for (let i = 0; i < 6; i++) {
    pxa(ctx, '#2b2f3e', 0.9, x + 2, y + 2 + i * 4, w - 4, 2);
    pxa(ctx, '#171a24', 0.9, x + 2, y + 4 + i * 4, w - 4, 2);
  }
  // 손잡이
  px(ctx, '#4a4f66', x, y + 2, w, 2);
  px(ctx, '#252836', x, y + 2, 2, h);
  px(ctx, '#252836', x + w - 2, y + 2, 2, h);
}

function paintRailing(ctx) {
  // 테라스 난간 (맨 윗줄)
  const y = T(6) + 2;
  px(ctx, '#2a2a36', T(20), y, T(24), 3);
  px(ctx, '#3f4052', T(20), y, T(24), 1);
  for (let i = 0; i <= 12; i++) {
    const x = T(20) + i * (T(24) / 12);
    px(ctx, '#343443', x, y - 8, 2, 11);
    pxa(ctx, '#4a4b60', 0.8, x, y - 8, 2, 1);
  }
  px(ctx, '#3a3b4e', T(20), y - 8, T(24), 2);
  // 양옆 난간
  px(ctx, '#2a2a36', T(19), T(6), 3, T(8));
  px(ctx, '#2a2a36', T(44), T(6), 3, T(8));
  for (let i = 0; i < 5; i++) {
    px(ctx, '#343443', T(19), T(6) + 8 + i * 22, 3, 2);
    px(ctx, '#343443', T(44), T(6) + 8 + i * 22, 3, 2);
  }
}
