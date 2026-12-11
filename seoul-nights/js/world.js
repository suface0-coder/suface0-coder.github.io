/* ============================================================
   world.js — 이태원 밤거리 · 실사 3D 탑다운
   ------------------------------------------------------------
   · 배경  : assets/itaewon-map.jpg (실사 3D 렌더 탑다운 맵)
   · 충돌  : 사진에서 직접 측정한 보도·차로·골목·테라스 좌표
   · 조명  : 가로등 · 네온 · 상점 불빛 (사진 위에 가산)
   · 스팟  : 6개 인터랙션 지점 + 바닥 마커
   ============================================================ */
import { TILE, MAP_W, MAP_H, WORLD_W, WORLD_H } from './config.js?v=r33';
import { hexA } from './util.js?v=r33';

/* ------------------------------------------------------------
   좌표계
   모든 수치는 원본 맵 이미지의 픽셀(1254×1254)을 그대로 읽은 값.
   IMG_K 로 월드 픽셀(1024×1024)에 맞춘다.
   ------------------------------------------------------------ */
const IMG = 1254;
const IMG_K = WORLD_W / IMG;
const w = (v) => v * IMG_K;

/* 걸을 수 있는 지형 (이미지 px) */
const WALK_IMG = [
  // 해밀톤 네온 골목 — 테라스 아래에서 인도까지
  { x: 572, y: 290, w: 114, h: 472 },
  // 북측 보도 (상점 앞 · 가로수 · 가로등)
  { x: 0, y: 738, w: 1254, h: 112 },
  // 이태원로 (왕복 차로)
  { x: 0, y: 848, w: 1254, h: 334 },
  // 역 앞 섬 (출구 캐노피 둘레)
  { x: 452, y: 1000, w: 376, h: 254 },
  // 남측 보도
  { x: 0, y: 1180, w: 1254, h: 74 },
  // 남산 전망 테라스 데크
  { x: 382, y: 194, w: 486, h: 100 },
];

/* 막히는 물체 (사진에 실제로 있는 것) : 차량 · 노점 · 역 캐노피 */
const SOLID_IMG = [
  { x: 512, y: 1022, w: 256, h: 148 }, // 이태원역 출구 캐노피
  { x: 0, y: 872, w: 94, h: 80 },      // 왼쪽 끝 승합차
  { x: 96, y: 876, w: 104, h: 76 },    // 승용차 1
  { x: 208, y: 880, w: 138, h: 74 },   // 승용차 2
  { x: 352, y: 874, w: 140, h: 76 },   // 승용차 3
  { x: 828, y: 882, w: 112, h: 74 },   // 택시 1
  { x: 956, y: 882, w: 122, h: 74 },   // 택시 2
  { x: 650, y: 700, w: 66, h: 52 },    // 골목 입구 초록 노점
  { x: 704, y: 742, w: 88, h: 40 },    // 포차 앞 트럭
];

/* 구역 (우선순위 순, 이미지 px) */
const ZONES_IMG = [
  { x: 452, y: 1000, w: 376, h: 254, name: '이태원역 1번 출구' },
  { x: 382, y: 190, w: 486, h: 108, name: '남산 전망 테라스' },
  { x: 566, y: 290, w: 126, h: 460, name: '네온 골목' },
  { x: 0, y: 1000, w: 1254, h: 254, name: '이태원로' },
  { x: 0, y: 848, w: 1254, h: 334, name: '이태원로' },
  { x: 0, y: 730, w: 1254, h: 120, name: '이태원 상점가' },
];

/* 인터랙션 스팟 — 사진 속 실제 지형 위 좌표 */
const SPOT_DEFS = [
  {
    id: 'station', icon: 'exit', color: '#9fe8ff',
    x: 640, y: 1004, radius: 34, title: '이태원역 1번 출구',
    label: '이태원역 1번 출구 살펴보기',
    dialogue: [
      { nar: '이태원역 1번 출구. 계단 위로 축축한 바람이 올라온다.' },
      { nar: '금요일 밤 9시. 사람들이 하나둘씩 네온 속으로 빨려 들어간다.' },
      { nar: '오늘은 이 거리에서 무언가 시작될 것 같은 예감이 든다.' },
    ],
  },
  {
    id: 'cvs', icon: 'store', color: '#7dffc4',
    x: 520, y: 752, radius: 32, title: '24시 편의점',
    label: '편의점 들어가기',
    dialogue: [
      { nar: '형광등이 하얗게 내리쬐는 24시 편의점. 이 밤의 유일한 안식처다.' },
      { name: '점원', text: '어서 오세요— 오늘 루프탑 파티 있다던데, 가보셨어요?' },
      { nar: '캔맥주 하나와 삼각김밥을 집어 든다. 계산대 위 시계가 21시를 가리킨다.' },
      { nar: '(소지품 · 인벤토리는 Day 2에서 열립니다)' },
    ],
  },
  {
    id: 'rooftop', icon: 'roof', color: '#7fb0ff',
    x: 666, y: 430, radius: 30, title: '루프탑 바 LUNA',
    label: '루프탑 바 올라가 보기',
    dialogue: [
      { nar: '옥상으로 통하는 철문. 오늘은 굳게 닫혀 있다.' },
      { nar: '문 틈으로 낮은 베이스와 웃음소리가 새어 나온다.' },
      { nar: '초대받지 못한 밤은 언제나 조금 아쉽다.' },
      { nar: '— 다음 업데이트에서 이 문이 열립니다.' },
    ],
  },
  {
    id: 'vinyl', icon: 'record', color: '#c39bff',
    x: 604, y: 556, radius: 32, title: '바이닐 바 VINYL',
    label: '골목 바이닐 바 살펴보기',
    dialogue: [
      { nar: '골목 안쪽, 계단 아래로 이어지는 작은 문. 간판엔 VINYL.' },
      { nar: '문 손잡이에 손을 얹자, 낮은 음악 소리가 손끝으로 전해진다.' },
    ],
    cutscene: 'vinyl_teaser',
  },
  {
    id: 'pocha', icon: 'lantern', color: '#ff9a4d',
    x: 830, y: 764, radius: 34, title: '길거리 포차',
    label: '포장마차 살펴보기',
    dialogue: [
      { nar: '붉은 등 아래에서 김이 모락모락. 국물 냄새가 발목을 붙든다.' },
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
    ],
  },
  {
    id: 'bench', icon: 'bench', color: '#ffd9a0',
    x: 768, y: 228, radius: 32, title: '남산 전망 벤치',
    label: '벤치에 앉아 보기',
    dialogue: [
      { nar: '남산 자락이 도시의 불빛을 등에 업고 어둡게 솟아 있다.' },
      { nar: '벤치에 앉아 잠깐 숨을 고른다.' },
      { nar: '멀리 이태원로의 차 소리가 잦아들고, 골목의 음악만 남는다.' },
    ],
  },
];

/* 광원 (이미지 px → 월드 px, r 은 월드 px) */
const LIGHTS = [
  // 가로등 (북측 보도)
  [205, 778, '#ffcf8e', 92, 0.95],
  [430, 772, '#ffcf8e', 88, 0.9],
  [800, 776, '#ffcf8e', 90, 0.92],
  [1080, 772, '#ffcf8e', 86, 0.9],
  // 테라스 랜턴
  [487, 172, '#ffd9a0', 72, 0.85],
  [625, 170, '#ffd9a0', 68, 0.8],
  [752, 172, '#ffd9a0', 70, 0.82],
  [862, 168, '#ffd9a0', 62, 0.75],
  // 골목 네온
  [640, 300, '#b98cff', 58, 0.6],
  [668, 352, '#ff4fa8', 54, 0.55],
  [600, 430, '#c39bff', 64, 0.8],
  [672, 500, '#ff5ea8', 56, 0.65],
  [612, 560, '#3fe6ff', 52, 0.6],
  [668, 620, '#b98cff', 56, 0.62],
  [632, 700, '#ffb35c', 54, 0.6],
  // 상점 · 시설
  [520, 744, '#e8fff4', 74, 0.95],   // 편의점
  [830, 748, '#ff8a4d', 88, 0.95],   // 포차 등불
  [676, 470, '#6ea8ff', 58, 0.7],    // 루프탑 바 입구
  [640, 960, '#9fe8ff', 96, 0.85],   // 역 출구
  [520, 1035, '#7fe3ff', 76, 0.7],   // 계단 안쪽
  [640, 1090, '#3fe6ff', 80, 0.5],
];

/* ------------------------------------------------------------ */
export function createWorld() {
  const solid = new Uint8Array(MAP_W * MAP_H).fill(1);

  // 타일 중심이 사각형 안에 있으면 그 타일을 해당 상태로
  const setRect = (rect, value) => {
    const x0 = w(rect.x), y0 = w(rect.y);
    const x1 = x0 + w(rect.w), y1 = y0 + w(rect.h);
    const tx0 = Math.floor(x0 / TILE), tx1 = Math.ceil(x1 / TILE);
    const ty0 = Math.floor(y0 / TILE), ty1 = Math.ceil(y1 / TILE);
    for (let ty = ty0; ty <= ty1; ty++) {
      for (let tx = tx0; tx <= tx1; tx++) {
        if (tx < 0 || ty < 0 || tx >= MAP_W || ty >= MAP_H) continue;
        const cx = tx * TILE + TILE / 2, cy = ty * TILE + TILE / 2;
        if (cx < x0 || cx > x1 || cy < y0 || cy > y1) continue;
        solid[ty * MAP_W + tx] = value;
      }
    }
  };

  WALK_IMG.forEach((r) => setRect(r, 0));
  SOLID_IMG.forEach((r) => setRect(r, 1));

  const spots = SPOT_DEFS.map((s) => ({
    ...s,
    x: w(s.x), y: w(s.y), radius: s.radius, visited: false,
  }));

  const lights = LIGHTS.map(([ix, iy, color, r, a], i) => ({
    x: w(ix), y: w(iy), r, a, color,
    flick: (i % 4 === 2) ? { spd: 2.1 + (i % 3) * 0.4, amp: 0.12, ph: i } : null,
  }));

  const zones = ZONES_IMG.map((z) => ({
    x: w(z.x), y: w(z.y), w: w(z.w), h: w(z.h), name: z.name,
  }));

  const world = {
    solid, lights, spots, zones,
    npcs: [],
    photo: null,
    // 출발 : 골목 초입 보도 — 역에서 건너와 네온 골목을 마주보는 지점
    spawn: { x: w(640), y: w(812) },
    skyHeight: 0,
    W: WORLD_W, H: WORLD_H,
    isSolidAt(pxX, pxY) {
      const tx = Math.floor(pxX / TILE), ty = Math.floor(pxY / TILE);
      if (tx < 0 || ty < 0 || tx >= MAP_W || ty >= MAP_H) return true;
      return solid[ty * MAP_W + tx] === 1;
    },
    zoneAt(pxX, pxY) {
      for (const z of zones)
        if (pxX >= z.x && pxX < z.x + z.w && pxY >= z.y && pxY < z.y + z.h) return z.name;
      return '이태원';
    },
    /** 배경 사진 로드 */
    load() {
      return new Promise((resolve) => {
        const img = new Image();
        img.decoding = 'async';
        img.onload = () => { world.photo = img; resolve(img); };
        img.onerror = () => { world.photo = null; resolve(null); };
        img.src = 'assets/itaewon-map.jpg?v=r25';
      });
    },
    /** 정적 오버레이 (바닥 마커 · 젖은 노면 하이라이트) */
    paint(ctx) {
      paintOverlay(ctx, spots);
    },
  };

  return world;
}

/* ============================================================
   정적 오버레이 — 사진 위에 얹는 것만
   ============================================================ */
function paintOverlay(ctx, spots) {
  // ── 사진 가장자리를 살짝 눌러 주는 그라데이션 (원경 어둡게)
  const topG = ctx.createLinearGradient(0, 0, 0, w(200));
  topG.addColorStop(0, 'rgba(4,6,14,.55)');
  topG.addColorStop(1, 'rgba(4,6,14,0)');
  ctx.fillStyle = topG;
  ctx.fillRect(0, 0, WORLD_W, w(200));

  const botG = ctx.createLinearGradient(0, w(1150), 0, WORLD_H);
  botG.addColorStop(0, 'rgba(3,5,12,0)');
  botG.addColorStop(1, 'rgba(3,5,12,.42)');
  ctx.fillStyle = botG;
  ctx.fillRect(0, w(1150), WORLD_W, WORLD_H - w(1150));

  // ── 스팟 바닥 마커
  spots.forEach((s) => floorMarker(ctx, s));

  // ── 골목 초입 · 횡단보도에 아주 옅은 네온 번짐 (사진 위 가산)
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const bloom = (x, y, r, color, a) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, hexA(color, a));
    g.addColorStop(1, hexA(color, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
  };
  bloom(w(640), w(330), w(90), '#b98cff', 0.10);
  bloom(w(640), w(760), w(140), '#ff5ea8', 0.06);
  bloom(w(640), w(1000), w(120), '#7fe3ff', 0.06);
  ctx.restore();
}

function floorMarker(ctx, s) {
  const col = s.color || '#ffb35c';
  const r = 15;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // 부드러운 바닥 광
  const g = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, r * 1.5);
  g.addColorStop(0, hexA(col, 0.26));
  g.addColorStop(0.55, hexA(col, 0.10));
  g.addColorStop(1, hexA(col, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(s.x, s.y, r * 1.5, r * 1.05, 0, 0, Math.PI * 2);
  ctx.fill();

  // 링
  ctx.strokeStyle = hexA(col, 0.55);
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.ellipse(s.x, s.y, r, r * 0.68, 0, 0, Math.PI * 2);
  ctx.stroke();

  // 안쪽 다이아몬드
  ctx.strokeStyle = hexA(col, 0.75);
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(s.x, s.y - 4.4);
  ctx.lineTo(s.x + 4.4, s.y);
  ctx.lineTo(s.x, s.y + 4.4);
  ctx.lineTo(s.x - 4.4, s.y);
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
}
