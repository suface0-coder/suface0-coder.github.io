/* ============================================================
   render.js — 카메라 · 실사 맵 배경 · 정적 오버레이 · 밤 조명
   ============================================================ */
import { WORLD_W, WORLD_H, TILE, MAP_W, MAP_H } from './config.js?v=r32';
import { clamp, lerp, makeCanvas } from './util.js?v=r32';
import { heroFrame, drawShadow } from './sprites.js?v=r32';

const OVER_PR = 2;              // 정적 오버레이 프리렌더 배율 (마커를 선명하게)

export class Renderer {
  constructor(canvas, lightCanvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    this.scale = 3;
    this.viewW = 400;
    this.viewH = 260;
    this.cam = { x: 0, y: 0 };
    this.photo = null;
    this.static = null;
    this.light = { canvas: lightCanvas, ctx: lightCanvas.getContext('2d') };
    this.time = 0;
    this.particles = [];
    this.debug = /[?&]debug=1/.test(location.search);
    this.resize();
  }

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    // 실사 맵에 맞춘 시야 (월드 px) — 사진 디테일과 캐릭터가 함께 읽히는 거리
    const portrait = h > w;
    const tw = portrait ? 280 : 640;
    const th = portrait ? 420 : 360;
    const raw = Math.min(w / tw, h / th);
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
    this.ctx.imageSmoothingEnabled = true;
    this.setScale(clamp(raw, 1.15, 4));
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

  /** 정적 오버레이 1회 렌더 (배경 사진은 매 프레임 직접 그린다) */
  prerender(world) {
    const { canvas, ctx } = makeCanvas(WORLD_W * OVER_PR, WORLD_H * OVER_PR);
    ctx.scale(OVER_PR, OVER_PR);
    ctx.imageSmoothingEnabled = true;
    world.paint(ctx);
    this.static = canvas;
    this.photo = world.photo;
    this.buildParticles(world);
  }

  buildParticles(world) {
    this.particles = [];
    world.lights.forEach((l) => {
      const n = l.r > 70 ? 4 : 2;
      for (let k = 0; k < n; k++) {
        this.particles.push({
          x: l.x - 14 + Math.random() * 28,
          y: l.y - 6 + Math.random() * 12,
          vx: (Math.random() - 0.5) * 3,
          vy: -3 - Math.random() * 5,
          life: Math.random() * 3,
          max: 2.4 + Math.random() * 2.8,
          r: Math.random() * 0.8 + 0.35,
          color: l.color,
        });
      }
    });
    // 스팟 위로 떠오르는 작은 빛
    world.spots.forEach((s) => {
      for (let k = 0; k < 2; k++) {
        this.particles.push({
          x: s.x - 8 + Math.random() * 16, y: s.y - 2,
          vx: (Math.random() - 0.5) * 2, vy: -3.5 - Math.random() * 2,
          life: Math.random() * 2, max: 2.6, r: 0.5, color: s.color || '#ffb35c',
        });
      }
    });
  }

  clampCam(x, y) {
    const maxX = Math.max(0, WORLD_W - this.viewW);
    const maxY = Math.max(0, WORLD_H - this.viewH);
    return { x: clamp(x, 0, maxX), y: clamp(y, 0, maxY) };
  }

  follow(target, dt, world) {
    const want = this.clampCam(target.x - this.viewW / 2, target.y - this.viewH / 2 - 6, world);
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
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    ctx.setTransform(S, 0, 0, S, -camX * S, -camY * S);

    // ── 실사 맵 배경
    if (this.photo) {
      ctx.drawImage(this.photo, 0, 0, WORLD_W, WORLD_H);
    } else {
      const g = ctx.createLinearGradient(0, 0, 0, WORLD_H);
      g.addColorStop(0, '#0a0c16');
      g.addColorStop(1, '#161320');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);
    }
    // ── 바닥 마커 · 번짐
    if (this.static) ctx.drawImage(this.static, 0, 0, WORLD_W, WORLD_H);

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

    if (this.debug) this.drawDebug(world);
  }

  drawActor(a, isPlayer) {
    const ctx = this.ctx;
    drawShadow(ctx, Math.round(a.x), Math.round(a.y) - 1, 13);
    const spr = heroFrame(a.dir, a.frame, a.set || 'hero');
    const dx = Math.round(a.x) - 8;
    const dy = Math.round(a.y) - 24;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(spr, dx, dy);
    ctx.imageSmoothingEnabled = true;
    if (isPlayer) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(a.x, a.y - 2, 0, a.x, a.y - 2, 18);
      g.addColorStop(0, 'rgba(150,195,255,.16)');
      g.addColorStop(1, 'rgba(150,195,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.ellipse(a.x, a.y - 2, 18, 10, 0, 0, Math.PI * 2); ctx.fill();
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
    // 사진 자체가 밤이라 어둠은 얇게만
    lctx.fillStyle = 'rgba(6,9,26,0.34)';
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
      g.addColorStop(0, `rgba(0,0,0,${a * 0.92})`);
      g.addColorStop(0.45, `rgba(0,0,0,${a * 0.55})`);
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
      const alpha = 0.048 * clamp(a, 0, 1.2);
      const g = ctx.createRadialGradient(l.x, l.y, 0, l.x, l.y, l.r * 0.95);
      g.addColorStop(0, hexA(l.color, alpha));
      g.addColorStop(0.5, hexA(l.color, alpha * 0.4));
      g.addColorStop(1, hexA(l.color, 0));
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(l.x, l.y, l.r * 0.95, 0, Math.PI * 2); ctx.fill();
      const g2 = ctx.createRadialGradient(l.x, l.y, 0, l.x, l.y, l.r * 0.3);
      g2.addColorStop(0, hexA(l.color, 0.11 * clamp(a, 0, 1.2)));
      g2.addColorStop(1, hexA(l.color, 0));
      ctx.fillStyle = g2;
      ctx.beginPath(); ctx.arc(l.x, l.y, l.r * 0.3, 0, Math.PI * 2); ctx.fill();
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
      ctx.globalAlpha = 0.24 * k;
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x, p.y, p.r, p.r);
    }
    ctx.restore();
  }

  drawVignette(ctx, camX, camY) {
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const w = this.canvas.width, h = this.canvas.height;
    const g = ctx.createRadialGradient(w / 2, h * 0.48, Math.min(w, h) * 0.34, w / 2, h * 0.48, Math.max(w, h) * 0.74);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,0.46)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  /** ?debug=1 — 충돌 타일 / 스팟 좌표 확인용 */
  drawDebug(world) {
    const ctx = this.ctx;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const S = this.scale * this.dpr;
    ctx.scale(S, S);
    ctx.translate(-this.cam.x, -this.cam.y);
    for (let ty = 0; ty < MAP_H; ty++) {
      for (let tx = 0; tx < MAP_W; tx++) {
        if (world.solid[ty * MAP_W + tx] === 0) {
          ctx.fillStyle = 'rgba(60,255,180,.10)';
          ctx.fillRect(tx * TILE, ty * TILE, TILE - 1, TILE - 1);
        } else {
          ctx.fillStyle = 'rgba(255,60,110,.10)';
          ctx.fillRect(tx * TILE, ty * TILE, TILE - 1, TILE - 1);
        }
      }
    }
    ctx.strokeStyle = 'rgba(120,190,255,.8)';
    ctx.lineWidth = 1 / this.scale;
    world.spots.forEach((s) => {
      ctx.beginPath(); ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2); ctx.stroke();
    });
    ctx.restore();
  }

  /** 미니맵용 축소 이미지 */
  minimapImage(size) {
    const { canvas, ctx } = makeCanvas(size, size);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    if (this.photo) ctx.drawImage(this.photo, 0, 0, size, size);
    else { ctx.fillStyle = '#0c0e18'; ctx.fillRect(0, 0, size, size); }
    if (this.static) ctx.drawImage(this.static, 0, 0, size, size);
    return canvas;
  }
}

function hexA(hex, a) {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return `rgba(${r},${g},${b},${a})`;
}
