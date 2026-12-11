/* ============================================================
   world.js — 전국 10개 도시 · 1024×1024 월드
   ------------------------------------------------------------
   · 배경  : assets/maps/*.webp (도시별 실사 3D 탑다운 맵)
   · 충돌  : 도시별 보행 영역(도로·보도·광장·백사장) / 블록
   · 조명  : 보행 영역 가장자리를 따라 자동 생성되는 가로등·네온
   · 스팟  : 도시별 캐릭터 만남 지점 3곳 (+ 이태원 랜드마크)
   ============================================================ */
import { TILE, MAP_W, MAP_H, WORLD_W, WORLD_H } from './config.js?v=r35';
import { hexA, rng } from './util.js?v=r35';
import { CITIES, cityById } from './cities.js?v=r35';

const PX = WORLD_W / 100;          // 퍼센트 → 월드 픽셀
const px = (v) => v * PX;

/* 광원 색 팔레트 — 도시 액센트 + 기본 네온 */
const NEON = ['#ff3d8b', '#3fe6ff', '#ffb35c', '#b98cff', '#63e8a0', '#ff5a4d'];

export function createWorld() {
  const solid = new Uint8Array(MAP_W * MAP_H).fill(1);

  const world = {
    solid,
    cityId: null,
    city: null,
    photo: null,
    lights: [],
    spots: [],
    npcs: [],
    spawn: { x: WORLD_W / 2, y: WORLD_H / 2 },
    W: WORLD_W,
    H: WORLD_H,

    isSolidAt(pxX, pxY) {
      const tx = Math.floor(pxX / TILE), ty = Math.floor(pxY / TILE);
      if (tx < 0 || ty < 0 || tx >= MAP_W || ty >= MAP_H) return true;
      return solid[ty * MAP_W + tx] === 1;
    },

    zoneAt() { return world.city ? world.city.name : ''; },

    /** 도시 전환 — 충돌·스팟·조명 재구성 후 맵 이미지를 로드 */
    async setCity(id) {
      const city = cityById(id);
      buildSolid(city);

      world.city = city;
      world.cityId = city.id;
      world.spawn = { x: px(city.spawn[0]), y: px(city.spawn[1]) };
      world.spots = city.spots.map((s) => ({
        ...s,
        x: px(s.at[0]),
        y: px(s.at[1]),
        radius: s.radius || 34,
        visited: false,
      }));
      world.lights = buildLights(city, world.spots);
      world.npcs = buildNpcs(world);
      world.photo = await loadPhoto(city.map);
      return city;
    },

    /** 정적 오버레이 (바닥 마커 · 가장자리 어둡게) */
    paint(ctx) {
      paintOverlay(ctx, world.spots, world.city);
    },
  };

  /* ---------------- 충돌 그리드 ---------------- */
  function setRect(rect, value) {
    const x0 = px(rect[0]), y0 = px(rect[1]);
    const x1 = x0 + px(rect[2]), y1 = y0 + px(rect[3]);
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
  }

  function buildSolid(city) {
    solid.fill(1);
    city.walk.forEach((r) => setRect(r, 0));
    (city.blocks || []).forEach((r) => setRect(r, 1));
  }

  return world;
}

/* ------------------------------------------------------------
   광원 자동 배치 — 보행 영역 가장자리를 따라
   ------------------------------------------------------------ */
function buildLights(city, spots) {
  const rand = rng(1000 + city.id.length * 97 + city.spawn[0] * 13 + city.spawn[1]);
  const rects = city.walk.slice();

  // 전체 둘레 → 광원 개수 상한(≈34개) 안으로 간격 조정
  let perim = 0;
  rects.forEach((r) => { perim += (px(r[2]) + px(r[3])) * 2; });
  const spacing = Math.max(120, perim / 34);

  const lights = [];
  rects.forEach((r) => {
    const x = px(r[0]), y = px(r[1]), w = px(r[2]), h = px(r[3]);
    const horizontal = w >= h;

    if (horizontal) {
      // 위·아래 가장자리 중 안쪽으로 조금 들어간 줄
      const n = Math.max(1, Math.round(w / spacing));
      for (let i = 0; i <= n; i++) {
        const lx = x + (w * i) / n;
        const side = i % 2 === 0 ? y + 5 : y + h - 5;
        lights.push(lamp(lx, side, rand));
      }
    } else {
      const n = Math.max(1, Math.round(h / spacing));
      for (let i = 0; i <= n; i++) {
        const ly = y + (h * i) / n;
        const side = i % 2 === 0 ? x + 5 : x + w - 5;
        lights.push(lamp(side, ly, rand));
      }
    }
  });

  // 캐릭터 스팟은 자기 색으로 밝게
  spots.forEach((s) => {
    lights.push({ x: s.x, y: s.y, r: 68, a: 0.88, color: s.color || city.accent, flick: null });
  });

  return lights.slice(0, 46);
}

/* ------------------------------------------------------------
   분위기용 행인 — 보행 가능한 타일 위에만
   ------------------------------------------------------------ */
function buildNpcs(world) {
  const rand = rng(7717 + world.city.id.length * 31 + Math.round(world.spawn.x));
  const dirs = ['left', 'down', 'right', 'up'];
  const out = [];
  for (let tries = 0; tries < 400 && out.length < 4; tries++) {
    const x = px(6 + rand() * 88);
    const y = px(8 + rand() * 80);
    if (world.isSolidAt(x, y)) continue;
    if (Math.hypot(x - world.spawn.x, y - world.spawn.y) < 140) continue;
    if (world.spots.some((s) => Math.hypot(x - s.x, y - s.y) < 80)) continue;
    if (out.some((n) => Math.hypot(x - n.x, y - n.y) < 120)) continue;
    out.push({
      x, y,
      dir: dirs[Math.floor(rand() * 4)],
      set: rand() < 0.5 ? 'npcA' : 'npcB',
      frame: 0, moving: false,
    });
  }
  return out;
}

function lamp(x, y, rand) {
  const neon = rand() < 0.22;
  const color = neon ? NEON[Math.floor(rand() * NEON.length)] : '#ffcf8e';
  return {
    x, y,
    r: 62 + rand() * 34,
    a: neon ? 0.5 + rand() * 0.22 : 0.72 + rand() * 0.24,
    color,
    flick: null,
  };
}

/* ------------------------------------------------------------
   배경 이미지 로드
   ------------------------------------------------------------ */
function loadPhoto(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/* ------------------------------------------------------------
   정적 오버레이 — 사진 위에 얹는 것만
   ------------------------------------------------------------ */
function paintOverlay(ctx, spots, city) {
  const accent = (city && city.accent) || '#ff3d8b';

  // 원경/근경 가장자리를 살짝 눌러 주는 그라데이션
  const topG = ctx.createLinearGradient(0, 0, 0, px(12));
  topG.addColorStop(0, 'rgba(4,6,14,.55)');
  topG.addColorStop(1, 'rgba(4,6,14,0)');
  ctx.fillStyle = topG;
  ctx.fillRect(0, 0, WORLD_W, px(12));

  const botG = ctx.createLinearGradient(0, px(88), 0, WORLD_H);
  botG.addColorStop(0, 'rgba(3,5,12,0)');
  botG.addColorStop(1, 'rgba(3,5,12,.45)');
  ctx.fillStyle = botG;
  ctx.fillRect(0, px(88), WORLD_W, WORLD_H - px(88));

  // 스팟 바닥 마커
  spots.forEach((s) => floorMarker(ctx, s));

  // 도착 지점 주변의 옅은 도시 액센트 번짐
  if (city) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(
      px(city.spawn[0]), px(city.spawn[1]), 0,
      px(city.spawn[0]), px(city.spawn[1]), px(16),
    );
    g.addColorStop(0, hexA(accent, 0.07));
    g.addColorStop(1, hexA(accent, 0));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);
    ctx.restore();
  }
}

function floorMarker(ctx, s) {
  const col = s.color || '#ffb35c';
  const r = 15;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  const g = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, r * 1.5);
  g.addColorStop(0, hexA(col, 0.26));
  g.addColorStop(0.55, hexA(col, 0.10));
  g.addColorStop(1, hexA(col, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(s.x, s.y, r * 1.5, r * 1.05, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = hexA(col, 0.55);
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.ellipse(s.x, s.y, r, r * 0.68, 0, 0, Math.PI * 2);
  ctx.stroke();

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

export { CITIES };
