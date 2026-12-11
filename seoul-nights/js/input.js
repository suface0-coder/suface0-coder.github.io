/* ============================================================
   input.js — 키보드 + 모바일 가상 스틱 / A 버튼
   ============================================================ */
export class Input {
  constructor({ stick, knob, btnA, onFirstInput }) {
    this.keys = new Set();
    this.axisX = 0;
    this.axisY = 0;
    this.actionQueued = false;
    this.anyQueued = false;
    this.stickActive = false;
    const forced = new URLSearchParams(location.search).get('touch') === '1';
    this.isTouch = forced || matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;

    this._bindKeys(onFirstInput);
    if (stick) this._bindStick(stick, knob, onFirstInput);
    if (btnA) this._bindButton(btnA, onFirstInput);
  }

  _bindKeys(onFirstInput) {
    const BLOCK = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'];
    window.addEventListener('keydown', (e) => {
      if (BLOCK.includes(e.code)) e.preventDefault();
      if (onFirstInput) onFirstInput();
      if (!this.keys.has(e.code)) {
        if (e.code === 'Space' || e.code === 'Enter') this.actionQueued = true;
        this.anyQueued = true;
      }
      this.keys.add(e.code);
    }, { passive: false });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());
  }

  _bindStick(stick, knob, onFirstInput) {
    let pid = null;
    const R = 46;
    const setKnob = (dx, dy) => {
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
    };
    const move = (e) => {
      const t = [...e.touches].find((x) => x.identifier === pid) || e;
      const r = stick.getBoundingClientRect();
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      let dx = t.clientX - cx, dy = t.clientY - cy;
      const len = Math.hypot(dx, dy);
      const lim = r.width * 0.34;
      if (len > lim) { dx = (dx / len) * lim; dy = (dy / len) * lim; }
      setKnob(dx, dy);
      this.axisX = dx / lim;
      this.axisY = dy / lim;
    };
    const end = () => {
      pid = null;
      this.stickActive = false;
      setKnob(0, 0);
      this.axisX = 0; this.axisY = 0;
    };
    stick.addEventListener('touchstart', (e) => {
      if (onFirstInput) onFirstInput();
      e.preventDefault();
      pid = e.changedTouches[0].identifier;
      this.stickActive = true;
      move(e);
    }, { passive: false });
    stick.addEventListener('touchmove', (e) => { e.preventDefault(); if (pid !== null) move(e); }, { passive: false });
    stick.addEventListener('touchend', (e) => { e.preventDefault(); end(); }, { passive: false });
    stick.addEventListener('touchcancel', end);
    // 마우스(데스크톱 테스트용)
    stick.addEventListener('mousedown', (e) => { if (onFirstInput) onFirstInput(); e.preventDefault(); this.stickActive = true; pid = 'mouse'; move(e); });
    window.addEventListener('mousemove', (e) => { if (pid === 'mouse') move(e); });
    window.addEventListener('mouseup', () => { if (pid === 'mouse') end(); });
  }

  _bindButton(btn, onFirstInput) {
    const fire = (e) => {
      if (onFirstInput) onFirstInput();
      e.preventDefault();
      this.actionQueued = true;
      this.anyQueued = true;
      btn.classList.add('hit');
      setTimeout(() => btn.classList.remove('hit'), 110);
      if (navigator.vibrate) navigator.vibrate(8);
    };
    btn.addEventListener('touchstart', fire, { passive: false });
    btn.addEventListener('mousedown', fire);
  }

  axis() {
    let x = 0, y = 0;
    const k = this.keys;
    if (k.has('ArrowLeft') || k.has('KeyA')) x -= 1;
    if (k.has('ArrowRight') || k.has('KeyD')) x += 1;
    if (k.has('ArrowUp') || k.has('KeyW')) y -= 1;
    if (k.has('ArrowDown') || k.has('KeyS')) y += 1;
    if (x === 0 && y === 0 && (this.axisX || this.axisY)) return { x: this.axisX, y: this.axisY };
    return { x, y };
  }

  slow() { return this.keys.has('ShiftLeft') || this.keys.has('ShiftRight'); }

  takeAction() { const a = this.actionQueued; this.actionQueued = false; return a; }
  takeAny() { const a = this.anyQueued; this.anyQueued = false; return a; }
  peekAny() { return this.anyQueued; }
  clearQueue() { this.actionQueued = false; this.anyQueued = false; }
}
