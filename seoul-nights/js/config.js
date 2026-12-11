/* ============================================================
   config.js — 전역 상수 / 팔레트
   서울 나이트 · Day 1 : 이태원
   ============================================================ */

export const TILE = 16;          // 한 타일 = 16 world px
export const MAP_W = 64;         // 타일 단위 맵 크기
export const MAP_H = 64;
export const WORLD_W = MAP_W * TILE;
export const WORLD_H = MAP_H * TILE;

// 플레이어 이동
export const WALK_SPEED = 74;    // world px / sec
export const SLOW_SPEED = 34;
export const PLAYER_BOX = { w: 10, h: 8 };   // 발밑 충돌 박스

// 시간 (게임 내)
export const CLOCK_START_MIN = 21 * 60;       // 금요일 21:00
export const CLOCK_MIN_PER_SEC = 1 / 6;       // 6초에 1분

// 밤 팔레트
export const C = {
  void:        '#05060c',
  asphalt:     '#1a1b24',
  asphaltDark: '#15161e',
  asphaltHi:   '#23252f',
  lineWarm:    '#8a7a4a',
  curb:        '#3a3d4d',
  sidewalk:    '#2b2d3b',
  sidewalkHi:  '#343747',
  sidewalkDk:  '#212330',
  alley:       '#23232e',
  alleyHi:     '#2b2b38',
  deck:        '#2e2622',
  deckHi:      '#3a3029',
  wall:        '#1d1b26',
  wallHi:      '#2a2735',
  wallDk:      '#14121b',
  roof:        '#16151f',
  roofHi:      '#211f2b',
  winWarm:     '#ffcf8a',
  winCool:     '#9fd8ff',
  winDim:      '#5c647e',
  neonPink:    '#ff3d8b',
  neonCyan:    '#3fe6ff',
  neonAmber:   '#ffb35c',
  neonViolet:  '#b98cff',
  neonGreen:   '#63e8a0',
  neonRed:     '#ff5a4d',
  lamp:        '#ffd9a0',
  foliage:     '#1e3a2e',
  foliageHi:   '#2c5340',
  trunk:       '#2a2119',
  glass:       '#101a26',
};

// 밤 조명
export const AMBIENT = 'rgba(6,8,26,0.62)';   // 어둠 색
export const LIGHT_BLEND = 'rgba(6,8,26,1)';
