/* ============================================================
   cutscene.js — 이벤트 영상 슬롯 & 컷신 플레이어
   ------------------------------------------------------------
   Day 2+ 에서 19금/시네마틱 .mp4 를 바로 꽂을 수 있도록
   EventVideoSlot(src) 만 채우면 영상이 재생되고,
   src 가 없으면 절차적(프로그래매틱) 컷신이 재생된다.
   ============================================================ */

/** 영상 파일 슬롯 — Day 2에 src만 넣으면 즉시 재생 */
export class EventVideoSlot {
  constructor({ id, src = null, poster = null, loop = false } = {}) {
    this.id = id;
    this.src = src;
    this.poster = poster;
    this.loop = loop;
  }
  get hasVideo() { return !!this.src; }
  resolve(base = '') {
    if (!this.src) return null;
    const v = document.createElement('video');
    v.src = /^https?:|^\//.test(this.src) ? this.src : base + this.src;
    if (this.poster) v.poster = this.poster;
    v.loop = this.loop;
    v.playsInline = true;
    v.muted = false;
    v.preload = 'auto';
    return v;
  }
}

/* ------------------------------------------------------------
   컷신 정의
   ------------------------------------------------------------ */
export const CUTSCENES = {
  vinyl_teaser: {
    id: 'vinyl_teaser',
    title: 'VINYL — 첫 번째 밤',
    // Day 2: video: new EventVideoSlot({ id:'vinyl', src:'media/vinyl_day2.mp4' })
    video: new EventVideoSlot({ id: 'vinyl_teaser', src: null }),
    captions: [
      { t: 0.4, text: '골목 안쪽, 계단을 내려가면…' },
      { t: 3.4, text: '낮은 음악 소리와 함께 문이 열린다.' },
      { t: 6.8, text: '『VINYL』 — Day 2에서 계속' },
    ],
    shots: [
      { dur: 3.4, draw: shotDoor },
      { dur: 3.4, draw: shotTurntable },
      { dur: 3.4, draw: shotTable },
    ],
    total: 10.2,
  },
};

/* ------------------------------------------------------------
   플레이어
   ------------------------------------------------------------ */
export class CutscenePlayer {
  constructor({ container, canvas, captionEl, skipBtn }) {
    this.container = container;
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.captionEl = captionEl;
    this.skipBtn = skipBtn;
    this.active = false;
    this.t = 0;
    this.cs = null;
    this.shotIndex = 0;
    this.video = null;
    this.onEnd = null;
    this.fadeIn = 0;

    if (skipBtn) skipBtn.addEventListener('click', () => this.finish());
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(window.innerWidth * dpr);
    this.canvas.height = Math.round(window.innerHeight * dpr);
    this.dpr = dpr;
  }

  play(cutscene, onEnd) {
    preloadCutsceneAssets();
    this.cs = cutscene;
    this.onEnd = onEnd || null;
    this.t = 0;
    this.shotIndex = 0;
    this.active = true;
    this.container.hidden = false;
    this.resize();
    this.captionEl.textContent = '';

    if (cutscene.video && cutscene.video.hasVideo) {
      const v = cutscene.video.resolve();
      if (v) {
        v.className = 'cs-video';
        v.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:contain;background:#000;z-index:1';
        this.container.appendChild(v);
        this.video = v;
        v.addEventListener('ended', () => this.finish());
        v.play().catch(() => {});
      }
    }
  }

  update(dt) {
    if (!this.active) return;
    this.t += dt;
    this.fadeIn = Math.min(1, this.fadeIn + dt * 1.6);

    if (this.video) return;

    // 캡션
    let cap = '';
    for (const c of this.cs.captions) if (this.t >= c.t) cap = c.text;
    if (this.captionEl.textContent !== cap) this.captionEl.textContent = cap;

    if (this.t >= this.cs.total) { this.finish(); return; }
    this.render();

    if (this.cs.shots) {
      let acc = 0, idx = 0;
      for (let i = 0; i < this.cs.shots.length; i++) {
        if (this.t < acc + this.cs.shots[i].dur) { idx = i; break; }
        acc += this.cs.shots[i].dur;
        idx = i;
      }
      this.shotIndex = idx;
    }
  }

  render() {
    const ctx = this.ctx;
    const W = this.canvas.width, H = this.canvas.height;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);

    const shot = this.cs.shots[this.shotIndex] || this.cs.shots[0];
    let local = this.t;
    for (let i = 0; i < this.shotIndex; i++) local -= this.cs.shots[i].dur;

    // 레터박스 16:9
    const aspect = 16 / 9;
    let vw = W, vh = W / aspect;
    if (vh > H) { vh = H; vw = H * aspect; }
    const ox = (W - vw) / 2, oy = (H - vh) / 2;

    ctx.save();
    ctx.beginPath(); ctx.rect(ox, oy, vw, vh); ctx.clip();
    ctx.translate(ox, oy);
    shot.draw(ctx, vw, vh, local, this.t);
    // 필름 그레인
    grain(ctx, vw, vh, this.t);
    // 페이드 인/아웃
    const fade = Math.min(1, this.fadeIn) * Math.min(1, Math.max(0, (this.cs.total - this.t) / 0.8));
    ctx.fillStyle = `rgba(0,0,0,${1 - fade})`;
    ctx.fillRect(0, 0, vw, vh);
    ctx.restore();
  }

  skip() { this.finish(); }

  finish() {
    if (!this.active) return;
    this.active = false;
    this.container.hidden = true;
    if (this.video) {
      try { this.video.pause(); } catch (e) { /* noop */ }
      this.video.remove();
      this.video = null;
    }
    this.captionEl.textContent = '';
    const cb = this.onEnd;
    this.onEnd = null;
    if (cb) cb();
  }
}

/* ============================================================
   실사 배경 (assets/vinyl-bar-bg.jpg)
   — 준비되어 있으면 사진 컷, 없으면 절차적 컷신으로 폴백
   ============================================================ */
const BG = { vinyl: null, loading: false };

/** 컷신 배경은 필요할 때(또는 게임 시작 직후) 불러온다 */
export function preloadCutsceneAssets() {
  if (BG.vinyl || BG.loading) return;
  BG.loading = true;
  const img = new Image();
  img.decoding = 'async';
  img.onload = () => { BG.vinyl = img; BG.loading = false; };
  img.onerror = () => { BG.loading = false; };
  img.src = 'assets/vinyl-bar-bg.png?v=r31';
}

function drawVinyl(ctx, W, H, t, o) {
  const img = BG.vinyl;
  if (!img) return false;
  const k = Math.min(1, t / 3.4);
  const z = o.z0 + (o.z1 - o.z0) * k;
  const ar = img.width / img.height, arV = W / H;
  let sw = img.width, sh = img.height;
  if (ar > arV) sw = img.height * arV; else sh = img.width / arV;
  sw /= z; sh /= z;
  const sx = (img.width - sw) * o.fx;
  const sy = (img.height - sh) * o.fy;
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, W, H);
  ctx.restore();
  ctx.fillStyle = `rgba(5,4,12,${o.dark || 0.25})`;
  ctx.fillRect(0, 0, W, H);
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, 'rgba(8,6,18,.5)');
  g.addColorStop(0.45, 'rgba(8,6,18,0)');
  g.addColorStop(1, 'rgba(4,3,10,.6)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  return true;
}

/* ============================================================
   절차적 컷신 샷들 (영상 파일이 없을 때의 티저 연출)
   ============================================================ */
function grain(ctx, w, h, t) {
  ctx.save();
  ctx.globalAlpha = 0.045;
  for (let i = 0; i < 130; i++) {
    const x = (Math.sin(i * 12.9898 + t * 3.1) * 43758.5453) % 1;
    const y = (Math.sin(i * 78.233 + t * 1.7) * 24634.6345) % 1;
    ctx.fillStyle = Math.random() > 0.5 ? '#ffffff' : '#000000';
    ctx.fillRect(Math.abs(x) * w, Math.abs(y) * h, 2, 2);
  }
  ctx.restore();
}

function shotDoor(ctx, W, H, t) {
  const u = H / 720;

  /* 실사 배경이 있으면 사진 컷 + 네온 타이틀 */
  if (drawVinyl(ctx, W, H, t, { z0: 1.02, z1: 1.10, fx: 0.24, fy: 0.50, dark: 0.22 })) {
    const flick = 0.80 + Math.sin(t * 11) * 0.07 + (Math.random() > 0.985 ? -0.35 : 0);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.shadowColor = '#b98cff';
    ctx.shadowBlur = 44 * u;
    ctx.fillStyle = `rgba(212,178,255,${flick})`;
    ctx.font = `900 ${78 * u}px "Helvetica Neue",Arial,sans-serif`;
    ctx.fillText('VINYL', W * 0.5, H * 0.17);
    ctx.shadowBlur = 20 * u;
    ctx.font = `600 ${19 * u}px "Apple SD Gothic Neo","Malgun Gothic",sans-serif`;
    ctx.fillStyle = `rgba(255,140,200,${flick * 0.9})`;
    ctx.fillText('RECORD BAR · B1 · 이태원', W * 0.5, H * 0.243);
    ctx.restore();

    const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.22, W / 2, H / 2, H * 0.86);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,0.82)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    return;
  }

  // 벽
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#0a0710');
  g.addColorStop(1, '#150c1c');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

  // 벽돌
  ctx.save();
  ctx.globalAlpha = 0.35;
  for (let y = 0; y < H; y += 26 * u) {
    for (let x = -20 * u; x < W; x += 52 * u) {
      const off = (Math.floor(y / (26 * u)) % 2) * 26 * u;
      ctx.fillStyle = '#1d1420';
      ctx.fillRect(x + off, y, 48 * u, 22 * u);
    }
  }
  ctx.restore();

  // 벽 조명 (문 위)
  const lampG = ctx.createRadialGradient(W * 0.5, H * 0.18, 0, W * 0.5, H * 0.18, 220 * u);
  lampG.addColorStop(0, 'rgba(255,196,120,.55)');
  lampG.addColorStop(1, 'rgba(255,196,120,0)');
  ctx.fillStyle = lampG;
  ctx.beginPath(); ctx.arc(W * 0.5, H * 0.18, 220 * u, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffcf8a';
  ctx.beginPath(); ctx.arc(W * 0.5, H * 0.18, 7 * u, 0, Math.PI * 2); ctx.fill();

  // 계단 아래로 이어지는 문
  const dx = W * 0.5, dy = H * 0.62;
  // 계단
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = i % 2 ? '#151019' : '#1c1523';
    ctx.fillRect(dx - 150 * u + i * 6 * u, dy + (40 + i * 16) * u, 300 * u - i * 12 * u, 9 * u);
  }
  ctx.fillStyle = '#0a0a12';
  ctx.fillRect(dx - 120 * u, dy - 210 * u, 240 * u, 330 * u);
  ctx.fillStyle = '#141020';
  ctx.fillRect(dx - 112 * u, dy - 202 * u, 224 * u, 322 * u);
  // 문 손잡이
  ctx.fillStyle = '#c9a24a';
  ctx.beginPath(); ctx.arc(dx + 78 * u, dy - 40 * u, 7 * u, 0, Math.PI * 2); ctx.fill();
  // 화분
  ctx.fillStyle = '#131019';
  ctx.beginPath();
  ctx.moveTo(dx - 210 * u, dy + 40 * u);
  ctx.lineTo(dx - 160 * u, dy + 40 * u);
  ctx.lineTo(dx - 168 * u, dy + 90 * u);
  ctx.lineTo(dx - 202 * u, dy + 90 * u);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#1b2a22';
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    ctx.ellipse(dx - 185 * u + (i - 2) * 12 * u, dy + 20 * u - (i % 3) * 14 * u, 10 * u, 22 * u, (i - 2) * 0.25, 0, Math.PI * 2);
    ctx.fill();
  }

  // 네온 사인 VINYL (깜박임)
  const flick = 0.72 + Math.sin(t * 11) * 0.08 + (Math.random() > 0.985 ? -0.4 : 0);
  ctx.save();
  ctx.shadowColor = '#b98cff';
  ctx.shadowBlur = 40 * u;
  ctx.fillStyle = `rgba(185,140,255,${flick})`;
  ctx.font = `900 ${96 * u}px "Helvetica Neue",Arial,sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('VINYL', dx, dy - 250 * u);
  ctx.font = `600 ${22 * u}px "Apple SD Gothic Neo","Malgun Gothic",sans-serif`;
  ctx.fillStyle = `rgba(255,120,190,${flick * 0.9})`;
  ctx.fillText('RECORD BAR · B1', dx, dy - 208 * u);
  ctx.restore();

  // 벽 조명
  const lg = ctx.createRadialGradient(dx, dy - 300 * u, 10, dx, dy - 300 * u, 420 * u);
  lg.addColorStop(0, `rgba(185,140,255,${0.18 * flick})`);
  lg.addColorStop(1, 'rgba(185,140,255,0)');
  ctx.fillStyle = lg; ctx.fillRect(0, 0, W, H);

  // 비네트
  const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.2, W / 2, H / 2, H * 0.85);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.85)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
}

function shotTurntable(ctx, W, H, t) {
  const u = H / 720;

  /* 실사 배경 : 턴테이블 쪽으로 천천히 밀어 넣는다 */
  if (drawVinyl(ctx, W, H, t, { z0: 1.28, z1: 1.42, fx: 0.86, fy: 0.62, dark: 0.16 })) {
    // 판 위를 스치는 빛
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(W * 0.66, H * 0.62, 0, W * 0.66, H * 0.62, H * 0.30);
    g.addColorStop(0, `rgba(255,196,130,${0.10 + Math.sin(t * 2.2) * 0.03})`);
    g.addColorStop(1, 'rgba(255,196,130,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.restore();
    const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.20, W / 2, H / 2, H * 0.82);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,0.80)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    return;
  }

  // 어두운 방 + 따뜻한 조명
  ctx.fillStyle = '#0b0808';
  ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(W * 0.72, H * 0.18, 10, W * 0.72, H * 0.18, H * 1.0);
  glow.addColorStop(0, 'rgba(255,170,90,0.28)');
  glow.addColorStop(1, 'rgba(255,170,90,0)');
  ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);

  const cx = W * 0.5, cy = H * 0.56, R = H * 0.26;

  // 턴테이블 베이스
  ctx.fillStyle = '#1a1512';
  roundRect(ctx, cx - R * 1.5, cy - R * 1.35, R * 3, R * 2.7, R * 0.12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(190,150,110,.25)'; ctx.lineWidth = 2 * u;
  roundRect(ctx, cx - R * 1.5, cy - R * 1.35, R * 3, R * 2.7, R * 0.12);
  ctx.stroke();

  // 회전하는 LP
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(t * 1.7);
  ctx.fillStyle = '#0d0d10';
  ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.fill();
  // 홈
  for (let i = 1; i <= 9; i++) {
    ctx.strokeStyle = `rgba(90,86,110,${0.05 + (i % 3) * 0.03})`;
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(0, 0, (R * i) / 9.6, 0, Math.PI * 2); ctx.stroke();
  }
  // 반사 하이라이트 (회전)
  for (let i = 0; i < 3; i++) {
    ctx.strokeStyle = 'rgba(255,210,170,.10)';
    ctx.lineWidth = 6 * u;
    ctx.beginPath(); ctx.arc(0, 0, R * (0.55 + i * 0.12), 0.4 + i, 1.1 + i); ctx.stroke();
  }
  // 라벨
  ctx.fillStyle = '#c2563f';
  ctx.beginPath(); ctx.arc(0, 0, R * 0.34, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e8d9c0';
  ctx.beginPath(); ctx.arc(0, 0, R * 0.05, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // 톤암
  ctx.save();
  ctx.translate(cx + R * 1.05, cy - R * 0.9);
  ctx.rotate(0.62);
  ctx.fillStyle = '#b9b2a6';
  ctx.fillRect(0, 0, 6 * u, R * 1.25);
  ctx.beginPath(); ctx.arc(0, 0, 12 * u, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // 손가락 실루엣 (레코드에 닿는 순간)
  ctx.globalAlpha = 0.9;
  ctx.fillStyle = '#05050a';
  ctx.beginPath();
  ctx.ellipse(cx - R * 0.75, cy + R * 0.62, R * 0.5, R *
    0.16, -0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  // 먼지 입자
  for (let i = 0; i < 40; i++) {
    const x = (Math.sin(i * 7.7 + t * 0.6) * 0.5 + 0.5) * W;
    const y = (Math.cos(i * 3.3 + t * 0.4) * 0.5 + 0.5) * H;
    ctx.fillStyle = 'rgba(255,220,180,.18)';
    ctx.fillRect(x, y, 2 * u, 2 * u);
  }

  const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.18, W / 2, H / 2, H * 0.8);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.8)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
}

function shotTable(ctx, W, H, t) {
  const u = H / 720;

  /* 실사 배경 : 잔이 놓인 카운터로 */
  if (drawVinyl(ctx, W, H, t, { z0: 1.46, z1: 1.58, fx: 0.74, fy: 0.72, dark: 0.18 })) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 22; i++) {
      const x = (Math.sin(i * 3.1) * 0.5 + 0.5) * W;
      const y = (Math.cos(i * 5.7) * 0.5 + 0.5) * H * 0.66;
      const r = (5 + (i % 5) * 7) * u;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(${i % 3 ? '255,170,110' : '170,130,255'},.16)`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    const vg = ctx.createRadialGradient(W / 2, H * 0.52, H * 0.16, W / 2, H * 0.52, H * 0.80);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,0.86)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    return;
  }

  ctx.fillStyle = '#07060b';
  ctx.fillRect(0, 0, W, H);

  // 보케
  for (let i = 0; i < 30; i++) {
    const x = (Math.sin(i * 3.1) * 0.5 + 0.5) * W;
    const y = (Math.cos(i * 5.7) * 0.5 + 0.5) * H * 0.66;
    const r = (6 + (i % 5) * 8) * u;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${i % 3 ? '255,170,110' : '170,130,255'},.20)`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }

  // 벽 선반 · LP
  ctx.fillStyle = 'rgba(20,14,26,.9)';
  ctx.fillRect(0, H * 0.30, W, 6 * u);
  for (let i = 0; i < 14; i++) {
    ctx.fillStyle = ['#3a2436', '#243040', '#3a3020'][i % 3];
    ctx.fillRect(W * 0.05 + i * W * 0.028, H * 0.22, W * 0.024, H * 0.08);
  }

  // 테이블 (원근)
  ctx.fillStyle = '#20150f';
  ctx.beginPath();
  ctx.moveTo(W * 0.02, H);
  ctx.lineTo(W * 0.98, H);
  ctx.lineTo(W * 0.86, H * 0.66);
  ctx.lineTo(W * 0.14, H * 0.66);
  ctx.closePath();
  ctx.fill();
  const tg = ctx.createLinearGradient(0, H * 0.66, 0, H * 0.78);
  tg.addColorStop(0, 'rgba(255,190,120,.22)');
  tg.addColorStop(1, 'rgba(255,190,120,0)');
  ctx.fillStyle = tg;
  ctx.beginPath();
  ctx.moveTo(W * 0.02, H * 0.80);
  ctx.lineTo(W * 0.98, H * 0.80);
  ctx.lineTo(W * 0.86, H * 0.66);
  ctx.lineTo(W * 0.14, H * 0.66);
  ctx.closePath();
  ctx.fill();

  // 두 사람 (테이블 뒤)
  const sway = Math.sin(t * 0.9) * 6 * u;
  silhouette(ctx, W * 0.26 + sway, H * 0.40, u, 1.05);
  silhouette(ctx, W * 0.76 - sway, H * 0.42, u, 0.95);

  // 잔
  [[0.45, 0.70], [0.56, 0.685]].forEach(([px1, py1], i) => {
    const x = W * px1, y = H * py1, hgt = 44 * u * (i ? 0.9 : 1);
    ctx.fillStyle = 'rgba(190,215,255,.09)';
    ctx.beginPath();
    ctx.moveTo(x - 12 * u, y - hgt);
    ctx.lineTo(x + 12 * u, y - hgt);
    ctx.lineTo(x + 8 * u, y);
    ctx.lineTo(x - 8 * u, y);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(220,235,255,.3)'; ctx.lineWidth = 1.4 * u; ctx.stroke();
    ctx.fillStyle = 'rgba(255,150,90,.32)';
    ctx.fillRect(x - 8 * u, y - hgt * 0.35, 16 * u, hgt * 0.33);
    ctx.fillStyle = 'rgba(255,255,255,.18)';
    ctx.fillRect(x - 9 * u, y - hgt + 2 * u, 2 * u, hgt - 6 * u);
  });

  const vg = ctx.createRadialGradient(W / 2, H * 0.52, H * 0.15, W / 2, H * 0.52, H * 0.8);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.86)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
}

function silhouette(ctx, x, y, u, sc = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(sc, sc);
  const top = 0;          // 머리 중심
  ctx.fillStyle = '#05050a';
  // 머리
  ctx.beginPath(); ctx.arc(0, top, 40 * u, 0, Math.PI * 2); ctx.fill();
  // 목
  ctx.fillRect(-16 * u, top + 24 * u, 32 * u, 34 * u);
  // 어깨 · 몸통
  ctx.beginPath();
  ctx.moveTo(-34 * u, top + 50 * u);
  ctx.quadraticCurveTo(-150 * u, top + 80 * u, -150 * u, H_END(u));
  ctx.lineTo(150 * u, H_END(u));
  ctx.quadraticCurveTo(150 * u, top + 80 * u, 34 * u, top + 50 * u);
  ctx.closePath();
  ctx.fill();
  // 림 라이트
  ctx.strokeStyle = 'rgba(255,190,140,.30)';
  ctx.lineWidth = 3 * u;
  ctx.beginPath(); ctx.arc(0, top, 40 * u, Math.PI * 0.72, Math.PI * 1.34); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-34 * u, top + 50 * u);
  ctx.quadraticCurveTo(-150 * u, top + 80 * u, -150 * u, H_END(u));
  ctx.stroke();
  ctx.restore();
}

function H_END(u) { return 520 * u; }

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
