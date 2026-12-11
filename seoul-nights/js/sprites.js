/* ============================================================
   sprites.js — 픽셀 캐릭터 스프라이트 생성 (외부 이미지 없음)
   주인공 + 주변 인물(팔레트 변형) 4방향 × 4프레임
   ============================================================ */
import { makeCanvas, px } from './util.js?v=r30';

export const HERO_W = 16;
export const HERO_H = 24;

export const PALS = {
  hero: {
    hair: '#241d33', hairHi: '#3d3355', skin: '#f1c9a5', skinSh: '#cf9f7c', eye: '#181322',
    jacket: '#2c3a58', jacketHi: '#44597f', jacketDk: '#1b2338', pants: '#232b40', pantsDk: '#171d2c',
    shoe: '#0e1017', shoeHi: '#2a2f3d', scarf: '#d94a40', scarfDk: '#ac332c',
  },
  npcA: { // 긴 머리 · 베이지 코트
    hair: '#3a2a22', hairHi: '#5c4433', skin: '#f4cfae', skinSh: '#d6a884', eye: '#1a1420',
    jacket: '#b9a58a', jacketHi: '#d6c4a8', jacketDk: '#8f7d63', pants: '#2f3448', pantsDk: '#232738',
    shoe: '#191a22', shoeHi: '#2f3140', scarf: '#c85a72', scarfDk: '#9c3f55', longHair: true,
  },
  npcB: { // 후드 · 청바지
    hair: '#1e1c24', hairHi: '#33303c', skin: '#e7bd9a', skinSh: '#c69a76', eye: '#141018',
    jacket: '#3e4a5c', jacketHi: '#556478', jacketDk: '#2a3341', pants: '#2b3550', pantsDk: '#1f2740',
    shoe: '#101218', shoeHi: '#282c38', scarf: '#6b7d92', scarfDk: '#4e5c6e',
  },
};

// 0: 서기 · 1: 왼발 · 2: 서기 · 3: 오른발
const FRAMES = [
  { bob: 0, legL: 0, legR: 0, armL: 0, armR: 0 },
  { bob: 1, legL: 1, legR: 0, armL: -1, armR: 1 },
  { bob: 0, legL: 0, legR: 0, armL: 0, armR: 0 },
  { bob: 1, legL: 0, legR: 1, armL: 1, armR: -1 },
];

/* ---------------- 아래(정면) ---------------- */
function drawDown(ctx, f, P) {
  ctx.save();
  ctx.translate(0, -f.bob);

  const lf = 21 + f.legL, rf = 21 + f.legR;
  px(ctx, P.pants, 5, 18, 3, lf - 18);
  px(ctx, P.pantsDk, 5, lf - 1, 3, 1);
  px(ctx, P.pants, 8, 18, 3, rf - 18);
  px(ctx, P.pantsDk, 8, rf - 1, 3, 1);
  px(ctx, P.shoe, 4, lf, 4, 2);
  px(ctx, P.shoeHi, 4, lf, 4, 1);
  px(ctx, P.shoe, 8, rf, 4, 2);
  px(ctx, P.shoeHi, 8, rf, 4, 1);

  px(ctx, P.jacketDk, 3, 17, 10, 1);
  px(ctx, P.jacket, 3, 12, 10, 5);
  px(ctx, P.jacketHi, 3, 11, 10, 1);
  px(ctx, P.jacketHi, 4, 12, 1, 4);
  px(ctx, P.jacketDk, 7, 13, 1, 4);
  px(ctx, P.jacketDk, 11, 14, 1, 3);

  const ax1 = 1 + f.armL, ax2 = 13 + f.armR;
  px(ctx, P.jacketDk, ax1, 12, 2, 5);
  px(ctx, P.jacketDk, ax2, 12, 2, 5);
  px(ctx, P.skin, ax1, 17, 2, 2);
  px(ctx, P.skin, ax2, 17, 2, 2);

  px(ctx, P.scarf, 4, 10, 8, 2);
  px(ctx, P.scarfDk, 4, 11, 8, 1);
  px(ctx, P.scarf, 7, 12, 2, 2);

  px(ctx, P.skinSh, 7, 9, 2, 1);

  px(ctx, P.skin, 4, 4, 8, 6);
  px(ctx, P.skin, 3, 6, 1, 3);
  px(ctx, P.skin, 12, 6, 1, 3);
  px(ctx, P.skinSh, 4, 9, 8, 1);

  px(ctx, P.eye, 5, 6, 2, 2);
  px(ctx, P.eye, 9, 6, 2, 2);
  px(ctx, '#ffffff', 5, 6, 1, 1);
  px(ctx, '#ffffff', 9, 6, 1, 1);
  px(ctx, P.hair, 5, 5, 2, 1);
  px(ctx, P.hair, 9, 5, 2, 1);
  px(ctx, P.skinSh, 7, 8, 2, 1);

  px(ctx, P.hair, 5, 0, 6, 1);
  px(ctx, P.hair, 4, 1, 8, 2);
  px(ctx, P.hair, 3, 3, 10, 2);
  px(ctx, P.hair, 4, 5, 2, 1);
  px(ctx, P.hair, 10, 5, 2, 1);
  px(ctx, P.hair, 3, 4, 1, 5);
  px(ctx, P.hair, 12, 4, 1, 5);
  px(ctx, P.hairHi, 5, 1, 3, 1);
  px(ctx, P.hairHi, 8, 2, 2, 1);

  if (P.longHair) {
    px(ctx, P.hair, 2, 5, 2, 9);
    px(ctx, P.hair, 12, 5, 2, 9);
    px(ctx, P.hair, 3, 13, 10, 2);
    px(ctx, P.hairHi, 2, 6, 1, 4);
  }
  ctx.restore();
}

/* ---------------- 위(뒷모습) ---------------- */
function drawUp(ctx, f, P) {
  ctx.save();
  ctx.translate(0, -f.bob);

  const lf = 21 + f.legL, rf = 21 + f.legR;
  px(ctx, P.pants, 5, 18, 3, lf - 18);
  px(ctx, P.pants, 8, 18, 3, rf - 18);
  px(ctx, P.shoe, 4, lf, 4, 2);
  px(ctx, P.shoeHi, 4, lf, 4, 1);
  px(ctx, P.shoe, 8, rf, 4, 2);
  px(ctx, P.shoeHi, 8, rf, 4, 1);

  px(ctx, P.jacketDk, 3, 17, 10, 1);
  px(ctx, P.jacket, 3, 12, 10, 5);
  px(ctx, P.jacketHi, 3, 11, 10, 1);
  px(ctx, P.jacketDk, 4, 13, 8, 1);
  px(ctx, P.jacketDk, 7, 14, 1, 3);
  px(ctx, P.jacketHi, 5, 15, 6, 1);

  const ax1 = 1 + f.armL, ax2 = 13 + f.armR;
  px(ctx, P.jacketDk, ax1, 12, 2, 5);
  px(ctx, P.jacketDk, ax2, 12, 2, 5);
  px(ctx, P.skin, ax1, 17, 2, 2);
  px(ctx, P.skin, ax2, 17, 2, 2);

  px(ctx, P.skinSh, 6, 9, 4, 2);

  px(ctx, P.hair, 4, 0, 8, 1);
  px(ctx, P.hair, 3, 1, 10, 2);
  px(ctx, P.hair, 3, 3, 10, 4);
  px(ctx, P.hair, 4, 7, 8, 1);
  px(ctx, P.hair, 3, 7, 1, 2);
  px(ctx, P.hair, 12, 7, 1, 2);
  px(ctx, P.hairHi, 5, 1, 4, 1);
  px(ctx, P.hairHi, 9, 3, 2, 1);

  px(ctx, P.scarf, 4, 9, 8, 2);
  px(ctx, P.scarfDk, 4, 10, 8, 1);

  if (P.longHair) {
    px(ctx, P.hair, 2, 4, 2, 12);
    px(ctx, P.hair, 12, 4, 2, 12);
    px(ctx, P.hair, 3, 15, 10, 2);
    px(ctx, P.hairHi, 2, 6, 1, 5);
  }
  ctx.restore();
}

/* ---------------- 옆(오른쪽) ---------------- */
function drawSide(ctx, f, P) {
  ctx.save();
  ctx.translate(0, -f.bob);

  const ff = 21 + f.legR, bf = 21 + f.legL;
  px(ctx, P.pantsDk, 4, 18, 3, bf - 18);
  px(ctx, P.shoe, 3, bf, 4, 2);
  px(ctx, P.pants, 7, 18, 3, ff - 18);
  px(ctx, P.shoe, 7, ff, 4, 2);
  px(ctx, P.shoeHi, 7, ff, 4, 1);

  px(ctx, P.jacketDk, 4, 17, 7, 1);
  px(ctx, P.jacket, 4, 12, 7, 5);
  px(ctx, P.jacketHi, 4, 11, 7, 1);
  px(ctx, P.jacketHi, 4, 12, 1, 4);
  px(ctx, P.jacketDk, 5, 16, 5, 1);

  px(ctx, P.jacketDk, 5 - f.armL, 12, 2, 5);
  px(ctx, P.skin, 5 - f.armL, 17, 2, 2);
  px(ctx, P.jacket, 9 + f.armR, 12, 2, 4);
  px(ctx, P.skin, 9 + f.armR, 16, 2, 2);

  px(ctx, P.scarf, 4, 10, 7, 2);
  px(ctx, P.scarfDk, 4, 11, 7, 1);
  px(ctx, P.scarf, 10, 11, 1, 3);

  px(ctx, P.skin, 6, 4, 6, 6);
  px(ctx, P.skinSh, 6, 9, 6, 1);
  px(ctx, P.skinSh, 11, 8, 1, 1);
  px(ctx, P.skinSh, 10, 7, 1, 2);
  px(ctx, P.eye, 8, 6, 2, 2);
  px(ctx, '#ffffff', 8, 6, 1, 1);
  px(ctx, P.hair, 8, 5, 2, 1);
  px(ctx, P.hair, 6, 5, 1, 1);

  px(ctx, P.hair, 5, 0, 6, 1);
  px(ctx, P.hair, 4, 1, 7, 2);
  px(ctx, P.hair, 3, 3, 8, 3);
  px(ctx, P.hair, 3, 6, 3, 3);
  px(ctx, P.hair, 5, 5, 3, 1);
  px(ctx, P.hair, 9, 4, 2, 1);
  px(ctx, P.hairHi, 4, 1, 3, 1);
  px(ctx, P.hairHi, 5, 3, 2, 1);

  if (P.longHair) {
    px(ctx, P.hair, 3, 6, 2, 10);
    px(ctx, P.hair, 7, 9, 3, 1);
    px(ctx, P.hair, 4, 15, 5, 2);
  }
  ctx.restore();
}

export const DIRS = ['down', 'up', 'left', 'right'];
const sets = {};

export function buildSprites() {
  for (const id of Object.keys(PALS)) {
    const P = PALS[id];
    sets[id] = {};
    for (const dir of DIRS) {
      sets[id][dir] = FRAMES.map((f) => {
        const { canvas, ctx } = makeCanvas(HERO_W, HERO_H);
        if (dir === 'down') drawDown(ctx, f, P);
        else if (dir === 'up') drawUp(ctx, f, P);
        else if (dir === 'right') drawSide(ctx, f, P);
        else {
          ctx.save();
          ctx.translate(HERO_W, 0);
          ctx.scale(-1, 1);
          drawSide(ctx, f, P);
          ctx.restore();
        }
        return canvas;
      });
    }
  }
  return sets;
}

export function heroFrame(dir, frame, setId = 'hero') {
  const s = sets[setId] || sets.hero;
  return (s && s[dir] ? s[dir] : sets.hero.down)[frame & 3];
}

/** 발밑 그림자 */
export function drawShadow(ctx, x, y, w = 13) {
  ctx.save();
  ctx.globalAlpha = 0.45;
  ctx.fillStyle = '#000000';
  ctx.beginPath();
  ctx.ellipse(x, y, w / 2, 3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 0.18;
  ctx.beginPath();
  ctx.ellipse(x, y + 0.5, w / 2 + 2, 3.8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
