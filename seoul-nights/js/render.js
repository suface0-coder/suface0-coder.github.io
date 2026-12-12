/* ============================================================
   render.js — 카메라 · 실사 맵 배경 · 정적 오버레이 · 밤 조명
   ------------------------------------------------------------
   조명은 도시가 바뀔 때 한 번 프리렌더한다 (월드 좌표 0.5배).
   매 프레임은 그 두 장(어둠 · 빛웅덩이)을 그리기만 하므로
   광원이 40개를 넘어도 모바일에서 프레임이 유지된다.
   ============================================================ */
import { WORLD_W, WORLD_H, TILE, MAP_W, MAP_H } from './config.js?v=r54';
import { clamp, lerp, makeCanvas } from './util.js?v=r54';
import { heroFrame, drawShadow } from './sprites.js?v=r54';

const OVER_PR = 2;              // 정적 오버레이 프리렌더 배율 (마커를 선명하게)
const LIGHT_SCALE = 0.5;        // 조명 레이어 해상도 배율
/* r54 쿼터뷰(2.5D 아이소메트릭) 투영:
   월드(x,y) → 화면평면 ((x-y)·C, (x+y)·S). 충돌/스팟은 월드 좌표 그대로,
   렌더링과 입력 방향만 이 투영을 거친다. 캐릭터는 투영된 발밑에 세워 그린다. */
export const ISO_C = 0.866;     // cos30°
export const ISO_S = 0.5;       // sin30°
export const ISO_MIN_X = -WORLD_H * ISO_C;
export const ISO_MAX_X = WORLD_W * ISO_C;
export const ISO_MAX_Y = (WORLD_W + WORLD_H) * ISO_S;
export function project(wx, wy) { return { x: (wx - wy) * ISO_C, y: (wx + wy) * ISO_S }; }
export function unproject(px, py) {
  return { x: px / (2 * ISO_C) + py / (2 * ISO_S), y: py / (2 * ISO_S) - px / (2 * ISO_C) };
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    this.scale = 3;
    this.viewW = 400;
    this.viewH = 260;
    this.cam = { x: 0, y: 0 };
    this.photo = null;
    this.static = null;
    this.dark = null;
    this.glow = null;
    this.time = 0;
    this.particles = [];
    this.charImgs = new Map();
    this.ready = false;
    this.debug = /[?&]debug=1/.test(location.search);
    this.resize();
  }

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    const portrait = h > w;
    const tw = portrait ? 250 : 560;
    const th = portrait ? 400 : 340;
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
    this.dirty = true;
  }

  /** 도시가 바뀔 때마다 1회 — 오버레이 · 조명 · 입자 재생성 */
  prerender(world) {
    const { canvas, ctx } = makeCanvas(WORLD_W * OVER_PR, WORLD_H * OVER_PR);
    ctx.scale(OVER_PR, OVER_PR);
    ctx.imageSmoothingEnabled = true;
    world.paint(ctx);
    this.static = canvas;

    this.photo = world.photo;
    // 깊이감: 맵 실루엣을 아래로 밀어 그리는 슬래브 그림자 (프리렌더 1회)
    this.silhouette = null;
    if (this.photo && this.photo.naturalWidth) {
      const sil = makeCanvas(512, 512);
      sil.ctx.drawImage(this.photo, 0, 0, 512, 512);
      sil.ctx.globalCompositeOperation = 'source-in';
      sil.ctx.fillStyle = '#0a0c1c'; sil.ctx.fillRect(0, 0, 512, 512);
      this.silhouette = sil.canvas;
    }
    if (world.charPhotos) world.charPhotos.forEach((img, k) => this.charImgs.set(k, img));
    this.ready = !!world.ready;
    this.buildLights(world);
    this.buildParticles(world);
    this.dirty = true;
  }

  /** 어둠 레이어 + 빛웅덩이 레이어 (월드 좌표계, 0.5배 해상도) */
  buildLights(world) {
    const w = Math.ceil(WORLD_W * LIGHT_SCALE);
    const h = Math.ceil(WORLD_H * LIGHT_SCALE);
    const k = LIGHT_SCALE;

    const dark = makeCanvas(w, h);
    const dctx = dark.ctx;
    dctx.fillStyle = 'rgba(6,9,26,0.34)';
    dctx.fillRect(0, 0, w, h);
    dctx.globalCompositeOperation = 'destination-out';
    for (const l of world.lights) {
      const g = dctx.createRadialGradient(l.x * k, l.y * k, 0, l.x * k, l.y * k, l.r * k);
      g.addColorStop(0, `rgba(0,0,0,${clamp(l.a, 0, 1) * 0.92})`);
      g.addColorStop(0.45, `rgba(0,0,0,${clamp(l.a, 0, 1) * 0.55})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      dctx.fillStyle = g;
      dctx.beginPath();
      dctx.arc(l.x * k, l.y * k, l.r * k, 0, Math.PI * 2);
      dctx.fill();
    }

    const glow = makeCanvas(w, h);
    const gctx = glow.ctx;
    gctx.globalCompositeOperation = 'lighter';
    for (const l of world.lights) {
      const a = 0.048 * clamp(l.a, 0, 1.2);
      const g = gctx.createRadialGradient(l.x * k, l.y * k, 0, l.x * k, l.y * k, l.r * k * 0.95);
      g.addColorStop(0, hexA(l.color, a));
      g.addColorStop(0.5, hexA(l.color, a * 0.4));
      g.addColorStop(1, hexA(l.color, 0));
      gctx.fillStyle = g;
      gctx.beginPath();
      gctx.arc(l.x * k, l.y * k, l.r * k * 0.95, 0, Math.PI * 2);
      gctx.fill();
    }

    this.dark = dark.canvas;
    this.glow = glow.canvas;
  }

  buildParticles(world) {
    this.particles = [];
    world.lights.forEach((l) => {
      const n = l.r > 70 ? 3 : 2;
      for (let i = 0; i < n; i++) {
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
    world.spots.forEach((s) => {
      for (let i = 0; i < 2; i++) {
        this.particles.push({
          x: s.x - 8 + Math.random() * 16, y: s.y - 2,
          vx: (Math.random() - 0.5) * 2, vy: -3.5 - Math.random() * 2,
          life: Math.random() * 2, max: 2.6, r: 0.5, color: s.color || '#ffb35c',
        });
      }
    });
  }

  clampCam(x, y) {
    // cam = 투영 평면 좌표계에서 화면 좌상단
    const minX = ISO_MIN_X - 40, maxX = ISO_MAX_X + 40 - this.viewW;
    const minY = -60, maxY = ISO_MAX_Y + 40 - this.viewH;
    return {
      x: maxX < minX ? (minX + maxX) / 2 : clamp(x, minX, maxX),
      y: maxY < minY ? (minY + maxY) / 2 : clamp(y, minY, maxY),
    };
  }

  follow(target, dt) {
    const p = project(target.x, target.y);
    const want = this.clampCam(p.x - this.viewW / 2, p.y - this.viewH / 2 - 14);
    const k = 1 - Math.exp(-dt * 7.5);
    this.cam.x = lerp(this.cam.x, want.x, k);
    this.cam.y = lerp(this.cam.y, want.y, k);
    if (this.dirty) {
      this.cam.x = want.x; this.cam.y = want.y; this.dirty = false;
    }
  }

  worldToScreen(wx, wy) {
    const p = project(wx, wy);
    return { x: (p.x - this.cam.x) * this.scale, y: (p.y - this.cam.y) * this.scale };
  }
  screenToWorld(sx, sy) {
    return unproject(sx / this.scale + this.cam.x, sy / this.scale + this.cam.y);
  }
  /** 화면(조이스틱/키보드) 방향 → 월드 방향. 크기는 입력 크기 그대로 유지 */
  screenAxisToWorld(axis) {
    const mag = Math.hypot(axis.x, axis.y);
    if (!mag) return { x: 0, y: 0 };
    const w = unproject(axis.x, axis.y);
    const wm = Math.hypot(w.x, w.y) || 1;
    return { x: (w.x / wm) * mag, y: (w.y / wm) * mag };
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

    if (!this.ready) { // 로딩 완료 전: 검은 화면/점 대신 밤 그라데이션+안내
      const lg = ctx.createLinearGradient(0, 0, 0, this.canvas.height);
      lg.addColorStop(0, '#141126'); lg.addColorStop(1, '#07070f');
      ctx.fillStyle = lg; ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
      ctx.fillStyle = 'rgba(220,228,255,.85)';
      ctx.font = `600 ${Math.round(15 * this.dpr)}px sans-serif`; ctx.textAlign = 'center';
      ctx.fillText('🌙 도시로 이동 중…', this.canvas.width / 2, this.canvas.height / 2);
      return;
    }
    // ── 쿼터뷰 지면: 월드 평면을 아이소메트릭으로 기울여 투영
    const ground = () => ctx.setTransform(S * ISO_C, S * ISO_S, -S * ISO_C, S * ISO_S, -camX * S, -camY * S);
    const upright = () => ctx.setTransform(S, 0, 0, S, -camX * S, -camY * S);
    ground();
    // 슬래브 그림자 (맵이 떠 있는 깊이감) — 화면 아래쪽으로 밀어 그림
    if (this.silhouette) {
      ctx.save();
      ctx.globalAlpha = 0.55;
      ctx.setTransform(S * ISO_C, S * ISO_S, -S * ISO_C, S * ISO_S, -camX * S, (-camY + 14) * S);
      ctx.drawImage(this.silhouette, 0, 0, WORLD_W, WORLD_H);
      ctx.restore();
      ground();
    }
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

    // 밤 조명 (지면과 같은 투영)
    if (this.dark) {
      ctx.drawImage(this.dark, 0, 0, WORLD_W, WORLD_H);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.drawImage(this.glow, 0, 0, WORLD_W, WORLD_H);
      ctx.restore();
    }

    // 인물 — 투영된 발밑에 세워서, 깊이(x+y) 정렬
    upright();
    const actors = [];
    npcs.forEach((n) => actors.push({ d: n.x + n.y, draw: () => this.drawActor(n, false) }));
    (world.spots || []).filter((s) => s.char).forEach((s) => {
      actors.push({ d: s.x + s.y, draw: () => this.drawPhotoChar(s) });
    });
    actors.push({ d: player.x + player.y, draw: () => this.drawPlayer(player) });
    actors.sort((a, b) => a.d - b.d);
    actors.forEach((a) => a.draw());

    // 스팟 네온 호흡 (가까운 곳만)
    this.drawSpotGlow(ctx, world);
    this.drawParticles(ctx, dt);
    this.drawVignette(ctx);

    if (this.debug) this.drawDebug(world);
  }

  drawActor(a, isPlayer) {
    const ctx = this.ctx;
    const q = project(a.x, a.y);
    drawShadow(ctx, Math.round(q.x), Math.round(q.y) - 1, 13);
    const spr = heroFrame(a.dir, a.frame, a.set || 'hero');
    const sw = 15, sh = 23;
    const dx = Math.round(q.x) - sw / 2;
    const dy = Math.round(q.y) - sh;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(spr, dx, dy, sw, sh);
    ctx.imageSmoothingEnabled = true;
    if (isPlayer) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(q.x, q.y - 2, 0, q.x, q.y - 2, 18);
      g.addColorStop(0, 'rgba(150,195,255,.16)');
      g.addColorStop(1, 'rgba(150,195,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.ellipse(q.x, q.y - 2, 18, 9, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }

  /** 주인공 실사 전신 — 그림자 + Y 원근 + 이동 방향 반전/보행 바운스 */
  drawPlayer(player) {
    const ctx = this.ctx;
    const q = project(player.x, player.y);
    const persp = 0.8 + ((player.x + player.y) / (WORLD_W + WORLD_H)) * 0.4;
    const h = 72 * persp;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,.55)';
    ctx.beginPath(); ctx.ellipse(q.x, q.y + 1, 12 * persp, 5 * persp, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(110,205,255,.85)';
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.ellipse(q.x, q.y + 1, 14 * persp, 6 * persp, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(q.x, q.y - 2, 0, q.x, q.y - 2, 18);
    g.addColorStop(0, 'rgba(130,205,255,.24)'); g.addColorStop(1, 'rgba(130,205,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(q.x, q.y - 2, 18, 9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    const img = this.charImg('00-protagonist');
    if (img.complete && img.naturalWidth) {
      const w = h * (img.naturalWidth / img.naturalHeight);
      const bob = player.moving ? Math.abs(Math.sin(this.time * 9)) * 1.6 : Math.sin(this.time * 1.8) * 0.5;
      ctx.save();
      ctx.translate(q.x, q.y - bob);
      if (player.dir === 'left') ctx.scale(-1, 1);
      if (player.moving && (player.dir === 'left' || player.dir === 'right')) ctx.rotate(Math.sin(this.time * 9) * 0.02);
      ctx.drawImage(img, -w / 2, -h, w, h);
      ctx.restore();
    } else {
      this.drawActor(player, true);
    }
  }

  charImg(char) {
    if (!this.charImgs.has(char)) {
      const img = new Image(); img.decoding = 'async';
      img.src = `assets/characters/${char}.webp`;
      this.charImgs.set(char, img);
    }
    return this.charImgs.get(char);
  }

  drawPhotoChar(s) {
    const ctx = this.ctx;
    const q = project(s.x, s.y);
    const persp = 0.8 + ((s.x + s.y) / (WORLD_W + WORLD_H)) * 0.4; // 앞쪽일수록 크게
    const h = 70 * persp;
    // 발밑 그림자
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,.45)';
    ctx.beginPath(); ctx.ellipse(q.x, q.y + 1, 12 * persp, 5 * persp, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    const img = this.charImg(s.char);
    if (img.complete && img.naturalWidth) {
      const w = h * (img.naturalWidth / img.naturalHeight);
      const bob = Math.sin(this.time * 1.8 + s.x * 0.05) * 0.7;
      ctx.drawImage(img, q.x - w / 2, q.y - h + bob, w, h);
    } // 로딩 전 점 표시 금지 — 프리로드 완료 후에만 그려진다
    // 이름표
    ctx.save();
    ctx.font = `700 ${Math.max(6, 7.5 * persp)}px sans-serif`;
    ctx.textAlign = 'center';
    const label = s.name || '';
    const tw = ctx.measureText(label).width + 8;
    ctx.fillStyle = 'rgba(8,10,20,.72)';
    ctx.beginPath(); ctx.roundRect(q.x - tw / 2, q.y - h - 13 * persp, tw, 10 * persp, 5); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillText(label, q.x, q.y - h - 5.5 * persp);
    ctx.restore();
  }

  drawSpotGlow(ctx, world) {
    const t = this.time;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const s of world.spots) {
      const q = project(s.x, s.y);
      if (q.x < this.cam.x - 80 || q.x > this.cam.x + this.viewW + 80) continue;
      if (q.y < this.cam.y - 80 || q.y > this.cam.y + this.viewH + 80) continue;
      const a = 0.05 + 0.03 * (Math.sin(t * 1.6 + s.x * 0.01) * 0.5 + 0.5);
      const g = ctx.createRadialGradient(q.x, q.y - 4, 0, q.x, q.y - 4, 46);
      g.addColorStop(0, hexA(s.color || '#ffb35c', a));
      g.addColorStop(1, hexA(s.color || '#ffb35c', 0));
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.ellipse(q.x, q.y - 4, 46, 23, 0, 0, Math.PI * 2); ctx.fill();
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
      const q = project(p.x, p.y); ctx.fillRect(q.x, q.y, p.r, p.r);
    }
    ctx.restore();
  }

  drawVignette(ctx) {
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
    ctx.setTransform(S * ISO_C, S * ISO_S, -S * ISO_C, S * ISO_S, -this.cam.x * S, -this.cam.y * S);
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
