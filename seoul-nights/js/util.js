/* ============================================================
   util.js — 작은 도구들
   ============================================================ */

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const easeOut = (t) => 1 - Math.pow(1 - t, 3);

/** 결정론적 난수 (맵 장식이 매번 같게 나오도록) */
export function rng(seed) {
  let s = seed >>> 0;
  return function () {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  return { canvas: c, ctx };
}

/** ctx에 픽셀 단위 사각형 */
export function px(ctx, color, x, y, w, h) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

/** 알파가 있는 사각형 */
export function pxa(ctx, color, alpha, x, y, w, h) {
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  ctx.globalAlpha = 1;
}

/** 거리 */
export function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** 픽셀 폰트 느낌의 작은 글자 */
export function sign(ctx, text, x, y, opts = {}) {
  const {
    color = '#ffffff', size = 8, align = 'center', alpha = 1,
    font = '700', glow = null, spacing = 0,
  } = opts;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = `${font} ${size}px "Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR",sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  if (spacing && 'letterSpacing' in ctx) ctx.letterSpacing = spacing + 'px';
  if (glow) {
    ctx.shadowColor = glow;
    ctx.shadowBlur = size * 0.9;
  }
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.restore();
}

/** 세로쓰기 간판 */
export function vSign(ctx, text, x, y, opts = {}) {
  const { color = '#fff', size = 9, gap = 9, alpha = 1, glow = null } = opts;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = `800 ${size}px "Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR",sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (glow) { ctx.shadowColor = glow; ctx.shadowBlur = size; }
  ctx.fillStyle = color;
  [...text].forEach((ch, i) => ctx.fillText(ch, x, y + i * gap));
  ctx.restore();
}

export const pad2 = (n) => String(n).padStart(2, '0');

/** #rrggbb + alpha → rgba() */
export function hexA(hex, a) {
  const h = String(hex).replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  const n = parseInt(full, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
