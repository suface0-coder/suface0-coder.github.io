/* ============================================================
   player.js — 주인공 이동 · 충돌 · 애니메이션
   ============================================================ */
import { WALK_SPEED, SLOW_SPEED } from './config.js?v=r54';

export class Player {
  constructor(world) {
    this.x = world.spawn.x;
    this.y = world.spawn.y;
    this.dir = 'down';
    this.frame = 0;
    this.walkT = 0;
    this.moving = false;
    this.set = 'hero';
    this.stepT = 0;
    this.boxW = 7;
    this.boxH = 5;
  }

  canStand(x, y, world) {
    const hw = this.boxW / 2;
    const x0 = x - hw, x1 = x + hw;
    const y0 = y - this.boxH, y1 = y - 0.5;
    const tx0 = Math.floor(x0 / 16), tx1 = Math.floor((x1 - 0.01) / 16);
    const ty0 = Math.floor(y0 / 16), ty1 = Math.floor((y1 - 0.01) / 16);
    for (let ty = ty0; ty <= ty1; ty++)
      for (let tx = tx0; tx <= tx1; tx++)
        if (world.isSolidAt(tx * 16 + 8, ty * 16 + 8)) return false;
    return true;
  }

  /** 스폰/이동 후 충돌 안에 갇히면 가장 가까운 설 수 있는 자리로 탈출 */
  ensureStandable(world) {
    if (this.canStand(this.x, this.y, world)) return;
    for (let r = 4; r <= 160; r += 4) {
      for (let a = 0; a < Math.PI * 2; a += Math.PI / 12) {
        const nx = this.x + Math.cos(a) * r, ny = this.y + Math.sin(a) * r;
        if (this.canStand(nx, ny, world)) { this.x = nx; this.y = ny; return; }
      }
    }
  }

  update(dt, axis, world, opts = {}) {
    this.ensureStandable(world);
    const locked = !!opts.locked;
    let vx = axis.x, vy = axis.y;
    const mag = Math.hypot(vx, vy);
    if (mag > 1) { vx /= mag; vy /= mag; }

    this.moving = !locked && mag > 0.12;

    if (this.moving) {
      const spd = (opts.slow ? SLOW_SPEED : WALK_SPEED) * Math.min(1, mag);
      // 축 분리 + 모서리 슬라이딩: 막히면 수직 방향으로 살짝 비껴 미끄러진다
      const step = spd * dt;
      const tryMove = (dx, dy) => {
        if (this.canStand(this.x + dx, this.y + dy, world)) { this.x += dx; this.y += dy; return true; }
        return false;
      };
      if (!tryMove(vx * step, 0) && Math.abs(vx) > 0.01) {
        for (const off of [3, -3, 6, -6, 10, -10]) {
          if (tryMove(vx * step, off * Math.min(1, step / 2))) break;
          if (tryMove(0, off * dt * 2.2)) break;
        }
      }
      if (!tryMove(0, vy * step) && Math.abs(vy) > 0.01) {
        for (const off of [3, -3, 6, -6, 10, -10]) {
          if (tryMove(off * Math.min(1, step / 2), vy * step)) break;
          if (tryMove(off * dt * 2.2, 0)) break;
        }
      }

      // 방향: 화면 기준 (쿼터뷰에서 보이는 방향과 일치)
      const sa = opts.screenAxis || { x: vx, y: vy };
      if (Math.abs(sa.x) > Math.abs(sa.y) + 0.05) this.dir = sa.x > 0 ? 'right' : 'left';
      else if (Math.abs(sa.y) > 0.05) this.dir = sa.y > 0 ? 'down' : 'up';

      this.walkT += dt;
      const f = Math.floor(this.walkT * 7.5) % 4;
      this.frame = f === 2 ? 0 : f; // 0,1,0,3 리듬
      this.stepT -= dt;
      if (this.stepT <= 0) {
        this.stepT = opts.slow ? 0.52 : 0.34;
      }
    } else {
      this.walkT = 0;
      this.frame = 0;
    }
    this.x = Math.max(8, Math.min(world.W - 8, this.x));
    this.y = Math.max(8, Math.min(world.H - 4, this.y));
  }
}
