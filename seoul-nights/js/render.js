/* ============================================================
   render.js — 카메라 · 정적 레이어 프리렌더 · 밤 조명
   ============================================================ */
import { WORLD_W, WORLD_H, TILE } from './config.js?v=r10';
import { clamp, lerp, makeCanvas, px } from './util.js?v=r10';
import { heroFrame, drawShadow } from './sprites.js?v=r10';

export class Renderer {
  constructor(canvas, lightCanvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    this.scale = 3;
    this.viewW = 400;
    this.viewH = 260;
    this.cam = { x: 0, y: 0 };
    this.static = null;
    this.light = { canvas: lightCanvas, ctx: lightCanvas.getContext('2d') };
    this.time = 0;
    this.particles = [];
    this.resize();
  }

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    const raw = Math.min(w / 300, h / 175);
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
    this.ctx.imageSmoothingEnabled = false;
    this.setScale(clamp(Math.round(raw), 3, 6));
  }

  /** 줌 단계 변경 (월드 px → 화면 px) */
  setScale(s) {
    this.scale = s;
    this.viewW = window.innerWidth / s;
    this.viewH = window.innerHeight / s;
    this.light.canvas.width = Math.ceil(this.viewW / 2) + 2;
    this.light.canvas.height = Math.ceil(this.viewH / 2) + 2;
    this.lightScale = this.light.canvas.width / this.viewW;
    this.dirty = true;
  }

  /** 정적 월드 1회 렌더 */
  prerender(world) {
    const { canvas, ctx } = makeCanvas(WORLD_W, WORLD_H);
    world.paint(ctx);
    this.static = canvas;
    this.buildParticles(world);
  }

  buildParticles(world) {
    this.particles = [];
    world.lights.forEach((l, i) => {
      const n = l.r > 70 ? 5 : 3;
      for (let k = 0; k < n; k++) {
        this.particles.push({
          x: l.x - 8 + Math.random() * 16,
          y: l.y - 4 + Math.random() * 8,
          vx: (Math.random() - 0.5) * 4,
          vy: -4 - Math.random() * 7,
          life: Math.random() * 3,
          max: 2.2 + Math.random() * 2.6,
          r: Math.random() * 0.9 + 0.45,
          color: l.color,
        });
      }
    });
  }

  clampCam(x, y, world) {
    const maxX = Math.max(0, WORLD_W - this.viewW);
    const maxY = Math.max(0, WORLD_H - this.viewH);
    return { x: clamp(x, 0, maxX), y: clamp(y, 0, maxY) };
  }

  follow(target, dt, world) {
    const want = this.clampCam(target.x - this.viewW / 2, target.y - this.viewH / 2 - 10, world);
    const k = 1 - Math.exp(-dt * 7.5);
    this.cam.x = lerp(this.cam.x, want.x, k);
    this.cam.y = lerp(this.cam.y, want.y, k);
    if (this.dirty) {
      this.cam.x = want.x; this.cam.y = want.y; this.dirty = false;
    }
  }

  worldToScreen(wx, wy) {
    return {
      x: (wx - this.cam.x) * this.scale,
      y: (wy - this.cam.y) * this.scale,
    };
  }
  screenToWorld(sx, sy) {
    return { x: sx / this.scale + this.cam.x, y: sy / this.scale + this.cam.y };
  }

  /* ---------------- 프레임 ---------------- */
  draw(world, player, npcs, dt) {
    this.time += dt;
    const ctx = this.ctx;
    const S = this.scale * this.dpr;
    const camX = Math.round(this.cam.x * S) / S;
    const camY = Math.round(this.cam.y * S) / S;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#05060c';
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.imageSmoothingEnabled = false;

    ctx.setTransform(S, 0, 0, S, -camX * S, -camY * S);
    if (this.static) ctx.drawImage(this.static, 0, 0);

    // 인물 (뒤 → 앞: y 정렬)
    const actors = [];
    npcs.forEach((n) => actors.push({ y: n.y, draw: () => this.drawActor(n, false) }));
    actors.push({ y: player.y, draw: () => this.drawActor(player, true) });
    actors.sort((a, b) => a.y - b.y);
    actors.forEach((a) => a.draw());

    // 밤 조명
    this.drawLighting(ctx, world, camX, camY);

    // 빛 입자
    this.drawParticles(ctx, dt);

    // 비네트
    this.drawVignette(ctx, camX, camY);
  }

  drawActor(a, isPlayer) {
    const ctx = this.ctx;
    const bob = a.moving ? (Math.floor(a.walkT * 7) % 2 === 0 ? 0 : 0) : 0;
    drawShadow(ctx, Math.round(a.x), Math.round(a.y) - 1, 13);
    const spr = heroFrame(a.dir, a.frame, a.set || 'hero');
    const dx = Math.round(a.x) - 8;
    const dy = Math.round(a.y) - 24 + (a.moving ? (a.walkT * 7 % 2 < 1 ? 0 : 0) : 0);
    ctx.drawImage(spr, dx, dy);
    if (isPlayer) {
      // 발밑 아주 옅은 시안 글로우 (플레이어 식별)
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(a.x, a.y - 2, 0, a.x, a.y - 2, 16);
      g.addColorStop(0, 'rgba(120,170,255,.10)');
      g.addColorStop(1, 'rgba(120,170,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.ellipse(a.x, a.y - 2, 16, 9, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }

  drawLighting(ctx, world, camX, camY) {
    const { canvas: lc, ctx: lctx } = this.light;
    const ls = this.lightScale;
    const w = lc.width, h = lc.height;

    lctx.setTransform(1, 0, 0, 1, 0, 0);
    lctx.globalCompositeOperation = 'source-over';
    lctx.clearRect(0, 0, w, h);
    lctx.fillStyle = 'rgba(8,10,30,0.46)';
    lctx.fillRect(0, 0, w, h);

    lctx.globalCompositeOperation = 'destination-out';
    const t = this.time;
    for (const l of world.lights) {
      let a = l.a;
      if (l.flick) {
        const f = Math.sin(t * l.flick.spd + l.flick.ph) * 0.5 + 0.5;
        a *= 1 - l.flick.amp + f * l.flick.amp * 1.6;
      }
      a = clamp(a, 0, 1);
      const sx = (l.x - camX) * ls;
      const sy = (l.y - camY) * ls;
      const r = l.r * ls;
      if (sx + r < 0 || sy + r < 0 || sx - r > w || sy - r > h) continue;
      const g = lctx.createRadialGradient(sx, sy, 0, sx, sy, r);
      g.addColorStop(0, `rgba(0,0,0,${a})`);
      g.addColorStop(0.45, `rgba(0,0,0,${a * 0.62})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      lctx.fillStyle = g;
      lctx.beginPath(); lctx.arc(sx, sy, r, 0, Math.PI * 2); lctx.fill();
    }

    // 어둠 레이어 합성
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = true;
    const dx = (-camX) * this.scale * this.dpr;
    const dy = (-camY) * this.scale * this.dpr;
    ctx.drawImage(lc, dx, dy, this.viewW * this.scale * this.dpr + 1, this.viewH * this.scale * this.dpr + 1);
    ctx.restore();

    // 컬러 빛 웅덩이 (가산)
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const l of world.lights) {
      let a = l.a;
      if (l.flick) {
        const f = Math.sin(t * l.flick.spd + l.flick.ph) * 0.5 + 0.5;
        a *= 1 - l.flick.amp + f * l.flick.amp * 1.6;
      }
      const alpha = 0.075 * clamp(a, 0, 1.2);
      const g = ctx.createRadialGradient(l.x, l.y, 0, l.x, l.y, l.r * 0.95);
      g.addColorStop(0, hexA(l.color, alpha));
      g.addColorStop(0.5, hexA(l.color, alpha * 0.4));
      g.addColorStop(1, hexA(l.color, 0));
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(l.x, l.y, l.r * 0.95, 0, Math.PI * 2); ctx.fill();
      // 또렸한 심지
      const g2 = ctx.createRadialGradient(l.x, l.y, 0, l.x, l.y, l.r * 0.34);
      g2.addColorStop(0, hexA(l.color, 0.16 * clamp(a, 0, 1.2)));
      g2.addColorStop(1, hexA(l.color, 0));
      ctx.fillStyle = g2;
      ctx.beginPath(); ctx.arc(l.x, l.y, l.r * 0.34, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  drawParticles(ctx, dt) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const p of this.particles) {
      p.life += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.life > p.max) {
        p.life = 0;
        p.x += (Math.random() - 0.5) * 8;
        p.y += (Math.random() - 0.5) * 4;
      }
      const k = Math.sin((p.life / p.max) * Math.PI);
      ctx.globalAlpha = 0.32 * k;
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x, p.y, p.r, p.r);
    }
    ctx.restore();
  }

  drawVignette(ctx, camX, camY) {
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const w = this.canvas.width, h = this.canvas.height;
    const g = ctx.createRadialGradient(w / 2, h * 0.48, Math.min(w, h) * 0.32, w / 2, h * 0.48, Math.max(w, h) * 0.72);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,0.5)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  /** 미니맵용 축소 이미지 */
  minimapImage(size) {
    const { canvas, ctx } = makeCanvas(size, size);
    if (this.static) {
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(this.static, 0, 0, size, size);
    }
    return canvas;
  }
}

function hexA(hex, a) {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return `rgba(${r},${g},${b},${a})`;
}
