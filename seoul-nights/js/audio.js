/* ============================================================
   audio.js — BGM(city-night/date-sweet) · UI 블립 (WebAudio 합성)
   외부 음원 파일 없이 실시간 합성. 첫 터치/클릭 후 시작.
   ============================================================ */
export class Audio {
  constructor() {
    this.ctx = null;
    this.ready = false;
    this.muted = localStorage.getItem('sn_muted') === '1';
    this.ambience = null;
    this.bgmMode='city'; this.bgmStarted=false; this._fade=null;
    this.bgm={city:new window.Audio('assets/bgm/city-night.mp3'),date:new window.Audio('assets/bgm/date-sweet.mp3')};
    Object.values(this.bgm).forEach(a=>{a.loop=true;a.preload='auto';a.volume=a===this.bgm.city?0.40:0.42;try{a.load();}catch(_){}}); // r47: 입장 즉시 프리로드, 볼륨 선설정
  }

  init() {
    if (this.ready) { this.resume(); if (!this.muted && this.bgm[this.bgmMode].paused) this.startBgm(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      this.ctx = new AC();
    } catch (e) { return; }
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.55;
    this.master.connect(this.ctx.destination);
    this.ready = true;
    this.startBgm();
  }

  resume() {
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(()=>{});
  }
  // 첫 제스처(터치/클릭/키/조이스틱/버튼)에서 호출 — 자동재생 거부 시 다음 제스처에서 재시도
  unlock() {
    this.init();
    this.resume();
    if (!this.muted) this.startBgm();
  }

  setMuted(m) {
    this.muted = m;
    localStorage.setItem('sn_muted', m ? '1' : '0');
    if (this.master) this.master.gain.value = m ? 0 : 0.55;
    if(m){Object.values(this.bgm).forEach(a=>a.pause());} else if(this.ready){this.startBgm();}
  }
  startBgm(){ if(this.muted) return; this.bgmStarted=true; this.setBgm(this.bgmMode,true); }
  setBgm(mode,force=false){
    if(!this.bgm[mode])return;
    const prev=this.bgmMode; this.bgmMode=mode;
    if(this.muted) return;
    const target=mode==='date'?0.42:0.40;
    const cur=this.bgm[mode], old=this.bgm[prev];
    if(prev===mode&&!cur.paused&&cur.volume>=target*0.9)return;
    // r47: 페이드 지연 제거 — 첫 입력 즉시 목표 볼륨으로 재생(프리로드된 스트림)
    if(this._fade){clearInterval(this._fade);this._fade=null;}
    cur.volume=target;
    const pr=cur.play();
    if(pr&&pr.catch)pr.catch(()=>{this.bgmStarted=false;});
    if(old&&old!==cur){
      // 전환 시에만 짧은 250ms 크로스페이드
      const t0=Date.now(), ov=old.volume;
      this._fade=setInterval(()=>{const k=Math.min(1,(Date.now()-t0)/250);old.volume=ov*(1-k);if(k>=1){clearInterval(this._fade);this._fade=null;old.pause();old.volume=prev==='date'?0.42:0.40;}},25);
    }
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
