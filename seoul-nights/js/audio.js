/* ============================================================
   audio.js — 밤거리 앰비언스 · 발소리 · UI 블립 (WebAudio 합성)
   외부 음원 파일 없이 실시간 합성. 첫 터치/클릭 후 시작.
   ============================================================ */
export class Audio {
  constructor() {
    this.ctx = null;
    this.ready = false;
    this.muted = localStorage.getItem('sn_muted') === '1';
    this.ambience = null;
  }

  init() {
    if (this.ready) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      this.ctx = new AC();
    } catch (e) { return; }
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.55;
    this.master.connect(this.ctx.destination);
    this.startAmbience();
    this.ready = true;
  }

  resume() {
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }

  setMuted(m) {
    this.muted = m;
    localStorage.setItem('sn_muted', m ? '1' : '0');
    if (this.master) this.master.gain.value = m ? 0 : 0.55;
  }

  startAmbience() {
    const ctx = this.ctx;
    // 도시 저음 (브라운 노이즈)
    const len = ctx.sampleRate * 4;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      d[i] = last * 3.2;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 320;

    const g = ctx.createGain();
    g.gain.value = 0.16;

    // 아주 느린 숨쉬기
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.06;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.05;
    lfo.connect(lfoGain).connect(g.gain);

    src.connect(lp).connect(g).connect(this.master);
    src.start();
    lfo.start();
    this.ambience = { src, g };

    // 멀리서 들리는 골목 음악 (아주 옅은 화음)
    this.pad();
  }

  pad() {
    const ctx = this.ctx;
    const g = ctx.createGain();
    g.gain.value = 0.020;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 900;
    g.connect(f).connect(this.master);
    [110, 164.81, 220, 277.18].forEach((freq, i) => {
      const o = ctx.createOscillator();
      o.type = i % 2 ? 'triangle' : 'sine';
      o.frequency.value = freq;
      const og = ctx.createGain();
      og.gain.value = 0.5;
      const l = ctx.createOscillator();
      l.frequency.value = 0.05 + i * 0.017;
      const lg = ctx.createGain();
      lg.gain.value = 0.35;
      l.connect(lg).connect(og.gain);
      o.connect(og).connect(g);
      o.start(); l.start();
    });
  }

  step() {
    if (!this.ready || this.muted) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const len = 0.09;
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * len), ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) {
      d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3);
    }
    const s = ctx.createBufferSource();
    s.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 1400 + Math.random() * 600;
    f.Q.value = 1.2;
    const g = ctx.createGain();
    g.gain.value = 0.16;
    s.connect(f).connect(g).connect(this.master);
    s.start(t);
  }

  blip(freq = 620, dur = 0.06, vol = 0.05) {
    if (!this.ready || this.muted) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master);
    o.start(t); o.stop(t + dur + 0.02);
  }

  /** 스팟 상호작용 시 */
  confirm() { this.blip(880, 0.12, 0.06); setTimeout(() => this.blip(1180, 0.14, 0.045), 70); }
}
