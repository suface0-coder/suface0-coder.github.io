// Tingle Barbershop sound engine.
// Every sound is a recording of the real thing, cut into short pieces and fired by the motion of the tool. See sounds/LICENSE.txt and voices/LICENSE.txt.

const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const pick = a => a[Math.random() * a.length | 0];
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

/* ---------- recordings ---------- */
// a sound file is packed in its module as text, or lies next to it as a plain mp3
const pcm = async (ctx, D) => ctx.decodeAudioData(D.url ? await (await fetch(new URL(D.url, import.meta.url))).arrayBuffer() : Uint8Array.from(atob(D.mp3), c => c.charCodeAt(0)).buffer);
// Browsers trim the start of an mp3 differently, so every file opens with a tick and all positions are counted from it
async function cut(ctx, name) {
  const D = (await import('./sounds/' + name + '.js')).default, b = await pcm(ctx, D), r = b.sampleRate, a = b.getChannelData(0), out = {};
  let t = 0; for (let i = 0; i < .19 * r; i++) if (Math.abs(a[i]) > Math.abs(a[t])) t = i;
  for (const k in D.map) out[k] = D.map[k].map(([at, sec, gain]) => {
    const s = Math.round(t + at * r), n = Math.round(sec * r), o = new AudioBuffer({ length: n, sampleRate: r, numberOfChannels: b.numberOfChannels });
    for (let c = 0; c < b.numberOfChannels; c++) { const d = b.getChannelData(c).slice(s, s + n); if (gain !== 1) for (let i = 0; i < d.length; i++) d[i] *= gain; o.copyToChannel(d, c); }
    return o;
  });
  return out;
}
export async function loadBank(ctx) {
  let bank = {}; for (let i = 0; i < 2; i++) try { bank = await cut(ctx, 'tools'); break; } catch { /* once more, then play without */ }
  bank.room = room(ctx.sampleRate); return bank;
}
// the echo of a small wooden room, laid over the recordings
function room(SR) {
  const b = new AudioBuffer({ length: 1.1 * SR | 0, sampleRate: SR, numberOfChannels: 2 });
  for (let c = 0; c < 2; c++) { const o = b.getChannelData(c); let lp = 0; for (let i = 0; i < o.length; i++) { const t = i / SR; lp += (.5 * Math.exp(-t * 3) + .05) * ((Math.random() * 2 - 1) - lp); o[i] = t < .006 ? 0 : lp * Math.exp(-t * 6.5); } }
  return b;
}

/* ---------- live engine ---------- */
export class Sound {
  constructor(bank, ctx) {
    this.bank = bank;
    const c = this.c = ctx || new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
    const G = (v, to) => { const g = c.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
    const F = (type, f, q = 1, gain = 0) => { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.gain.value = gain; return b; };
    this.voices = 0;

    this.volume = G(.95, c.destination);
    const limit = c.createDynamicsCompressor();
    limit.threshold.value = -9; limit.knee.value = 8; limit.ratio.value = 10; limit.attack.value = .002; limit.release.value = .12;
    limit.connect(this.volume);
    this.meter = c.createAnalyser(); this.meter.fftSize = 2048; limit.connect(this.meter);
    this.out = limit;
    this.duck = G(1, limit);       // everything that must hold its breath before a pop

    /* the ear: whatever happens at the tip passes through here */
    this.tip = G(1);
    this.angle = F('peaking', 5200, 2.2, -8);      // the ear's own notch, moves with up/down/front/back
    this.canal = F('peaking', 2800, 1.8, 5);       // resonance of the ear canal
    this.air = F('highshelf', 4800, .7, 6);
    this.body = F('lowshelf', 230, .7, 0);         // deeper = closer = fuller
    this.tip.connect(this.angle).connect(this.canal).connect(this.air).connect(this.body);
    this.hush = G(1); this.body.connect(this.hush); this.pops = G(1); this.pops.connect(this.body2 = F('lowshelf', 160, .7, 4));

    // near ear gets it all; far ear only a late, dull leak through the head
    const merge = c.createChannelMerger(2);
    this.near = [G(1), G(0)]; this.far = [G(0), G(.13)];
    const delay = c.createDelay(.01); delay.delayTime.value = .0007;
    const skull = F('lowpass', 750, .6);
    const ear = G(1); this.hush.connect(ear); this.body2.connect(ear);
    ear.connect(delay).connect(skull);
    [0, 1].forEach(i => { ear.connect(this.near[i]).connect(merge, 0, i); skull.connect(this.far[i]).connect(merge, 0, i); });
    merge.connect(limit);

    /* the room */
    this.roomIn = G(.5); const conv = c.createConvolver(); conv.buffer = bank.room; this.roomIn.connect(conv).connect(limit); this.dry = G(.6, limit);
    this.rainF = F('lowpass', 2200, .4); this.rainG = G(0, this.duck); this.ambV = G(1); this.rainF.connect(this.ambV).connect(this.rainG);
    this.amb = {}; this.ambNow = null;

    /* continuous bed under scraping */
    this.rubF = F('bandpass', 1300, .6); this.rubG = G(0, this.tip);
    this.rubSrc = this.loop(bank.rub?.[0], this.rubF); this.rubF.connect(this.rubG);

    /* tightening hum while something is about to come loose */
    this.strainF = F('bandpass', 300, 5); this.strainG = G(0, this.tip); this.loop(bank.creak?.[0], this.strainF); this.strainF.connect(this.strainG);

    /* clippers: a motor heard through the hand and the skull. Shower: hiss, body and drops */
    this.motG = G(0, this.tip); this.motF = F('lowpass', 900, .8); this.motF.connect(this.motG); this.motS = this.loop(bank.motor?.[0], this.motF);
    this.shG = G(0, this.tip); this.shF = F('bandpass', 2600, .45); this.shL = F('lowpass', 520, .6); const sl = G(.5); this.loop(bank.spray?.[0], this.shF); this.shF.connect(this.shG); this.loop(bank.spray?.[0], this.shL); this.shL.connect(sl).connect(this.shG);

    /* the shop's own music: an upright piano in the next room */
    this.musG = G(0, this.duck); this.musV = G(1); this.musF = F('lowpass', 1500, .4); this.musF.connect(this.musV).connect(this.musG); this.musS = G(.22, this.roomIn); this.musV.connect(this.musS); this.level = 0; this.song = null; this.beat = 0;
    this.timer = setInterval(() => this.play(), 250);
  }
  loop(buf, to) { const s = this.c.createBufferSource(); if (!buf) return s; s.buffer = buf; s.loop = true; s.connect(to); s.start(0, Math.random() * buf.duration); return s; }
  to(p, v, t = .015) { p.setTargetAtTime(v, this.c.currentTime, t); }

  start() { this.c.resume(); this.to(this.rainG.gain, .055, 1.2); this.to(this.musG.gain, .31, 1.5); this.music(); }
  // 'auto' is music alone; the sounds sold in the shop lie far behind it
  ambience(name) {
    if (this.ambNow === name) return; this.ambNow = name; if (name === 'auto') { for (const k in this.amb) this.to(this.amb[k].gain, 0, .6); return; }
    if (!this.amb[name]) { const g = this.amb[name] = this.c.createGain(); g.gain.value = 0; g.connect(this.rainF); cut(this.c, 'amb_' + name).then(b => this.loop(b[name][0], g)).catch(() => { delete this.amb[name]; }); }
    for (const k in this.amb) this.to(this.amb[k].gain, k === name ? { rain: 1, crickets: .42, wind: 1, fire: .8, waves: .9, purr: .85 }[k] : 0, 1);
  }
  duckAll(on) { this.to(this.volume.gain, on || this.muted ? 0 : .95, .05); }
  // the guest in the chair: a real person's recorded voice, a different one for every guest. Silent when the recording cannot be loaded
  guest(id) {
    this.said = 0; if (this.who === id) return; this.who = id; this.throat = null; this.lastLine = null; this.takes ||= {};
    (this.takes[id] ||= import('./voices/' + id + '.js').then(async m => { const D = m.default, b = await pcm(this.c, D), cut = ([at, n]) => ({ b, at: Math.max(0, at - .01), n: n + .08 }), T = {}; for (const k in D.map) T[k] = D.map[k].map(cut); T.hic = T.ouch.map(o => ({ ...o, at: o.at + .05, n: .17, rate: 1.3 })); T.sting = [...T.sting, ...T.ouch.filter(o => !T.sting.some(q => q.at === o.at))]; T.warn = T.good.map(o => ({ ...o, n: Math.min(o.n, .34), rate: 1.12 })); return T; }).catch(() => { delete this.takes[id]; return null; })).then(T => { if (this.who === id) this.throat = T; });
  }
  voice(kind, g = .30) {
    const l = this.throat?.[kind], t = this.c.currentTime; if (!l) return; const soft = kind === 'good' || kind === 'sleepy'; if (soft && t < this.said || (kind === 'ouch' || kind === 'sting') && t < this.hicT) return; if (kind === 'hic') this.hicT = t + .4;
    let o = pick(l); if (l.length > 1) while (o === this.lastLine) o = pick(l); this.lastLine = o; const rate = (o.rate || 1) * rnd(.975, 1.03), len = o.n / rate; this.said = t + len + (soft ? 4 + rnd(3) : kind === 'sting' ? .15 : .7); // never a chatterbox
    if (this.speaking) { this.to(this.speakG.gain, 0, .015); try { this.speaking.stop(t + .08); } catch { /* already over */ } }
    const s = this.speaking = this.c.createBufferSource(), a = this.speakG = this.c.createGain(); s.buffer = o.b; s.playbackRate.value = rate; a.gain.setValueAtTime(g, t); a.gain.setValueAtTime(g, t + Math.max(.02, len - .05)); a.gain.linearRampToValueAtTime(0, t + len); s.connect(a); a.connect(this.dry); a.connect(this.roomIn); s.start(0, o.at, o.n);
  }
  // the player's own volume for the background: 0 is off. The tools and the guests are not touched
  music(v = this.level) { this.level = v; this.to(this.musV.gain, v * v * 1.6, .08); this.to(this.ambV.gain, v * v * 1.6, .08); }
  // a slow tune, different for every visit: four chords, and a short melody that comes back a little changed
  tune() {
    const P = [[0, 9, 5, 7], [0, 4, 5, 5], [5, 7, 4, 9], [0, 5, 9, 7], [9, 5, 0, 7], [2, 7, 0, 9]], minor = [2, 4, 9], pent = [0, 2, 4, 7, 9, 12, 14, 16], line = () => { let k = 2 + rnd(4) | 0; return [0, 1, 1.5, 2, 3, 3.5].map(b => { k = clamp(k + (rnd(5) | 0) - 2, 0, 7); return Math.random() < (b % 1 ? .25 : .55) ? [b, pent[k]] : null; }).filter(Boolean); }, a = line(), b = line();
    this.song = { key: rnd(8) | 0, spb: 60 / rnd(58, 68), bars: pick(P).map(r => [r, minor.includes(r)]), mel: [a, b, a, line(), a, b, a, []], at: this.c.currentTime + .4, bar: 0 };
  }
  note(semi, at, g) { let k = 0, r = semi; while (r > 7 && k < 3) { r -= 12; k++; } const s = this.c.createBufferSource(), a = this.c.createGain(); if (!this.bank.felt) return; s.buffer = this.bank.felt[k]; s.playbackRate.value = 2 ** (r / 12); a.gain.value = g * rnd(.8, 1.1); s.connect(a).connect(this.musF); s.start(Math.max(at + rnd(.018), this.c.currentTime)); s.onended = () => a.disconnect(); }
  play() {
    const S = this.song, t = this.c.currentTime; if (!S || this.c.state !== 'running' || this.muted || !this.level) return; if (S.at < t - .5) S.at = t + .2; if (S.at > t + .8) return;
    const [root, min] = S.bars[S.bar % 4], q = S.key + root, low = q > 7 ? q - 12 : q; this.note(low, S.at, .42); [min ? 3 : 4, 7, min ? 10 : 11, 14].forEach((n, i) => this.note(low + 12 + n, S.at + S.spb * (.5 + i * .5), .20 - i * .02));
    if (S.bar > 1) for (const [b, n] of S.mel[S.bar % 8]) this.note(S.key + 24 + n, S.at + b * S.spb, .26); S.at += 4 * S.spb; S.bar++;
  }
  mute(m) { this.muted = m; this.to(this.volume.gain, m ? 0 : .95, .04); }
  side(right) { const a = right ? 1 : 0, b = 1 - a; this.to(this.near[a].gain, 1); this.to(this.near[b].gain, 0); this.to(this.far[a].gain, 0); this.to(this.far[b].gain, .13); }

  grain(name, gain, { rate = 1, delay = 0, to = this.tip, jitter = .14 } = {}) {
    if (this.voices > 44 || gain < .003 || !this.bank[name]) return;
    const c = this.c, s = c.createBufferSource(), g = c.createGain();
    s.buffer = pick(this.bank[name]); s.playbackRate.value = rate * rnd(1 - jitter, 1 + jitter); g.gain.value = gain;
    s.connect(g).connect(to); s.start(c.currentTime + delay);
    this.voices++; s.onended = () => { this.voices--; g.disconnect(); };
  }

  // where the tip is: depth 0 (outside) to 1 (deep), ang in radians
  place(depth, ang) {
    this.to(this.angle.frequency, 5600 + 2100 * Math.sin(ang) + 500 * Math.cos(ang), .03);
    this.to(this.canal.gain, 3 + depth * 6, .04); this.to(this.canal.frequency, 3000 - depth * 500, .04);
    this.to(this.body.gain, -6 + depth * 10, .04); this.to(this.air.gain, 8 - depth * 4, .04);
    this.to(this.tip.gain, .62 + depth * .5, .04);
    this.to(this.rainF.frequency, 2200 - depth * 1300, .15);  // the tool blocks the room out
  }
  // called every frame while touching: speed drives level, brightness and pitch together
  pan(p) { const a = (p + 1) * Math.PI / 4; this.to(this.near[0].gain, Math.cos(a) * 1.1 + .08, .03); this.to(this.near[1].gain, Math.sin(a) * 1.1 + .08, .03); this.to(this.far[0].gain, 0); this.to(this.far[1].gain, 0); }
  rub(speed, kind) {
    const s = clamp(speed / 3), on = s > .01; if (on !== this.busy) { this.busy = on; this.to(this.musG.gain, on ? .16 : .31, on ? .25 : 1.2); } // the tool always comes first
    this.to(this.rubG.gain, on ? Math.pow(s, .8) * ({ fluff: .5, foam: .13, razor: .20, razorUp: .27 }[kind] || (kind ? .16 : .24)) : 0, on ? .012 : .025);
    this.to(this.rubF.frequency, kind === 'fluff' ? 300 + s * 500 : kind === 'foam' ? 800 + s * 1100 : kind === 'razor' ? 3000 + s * 2800 : kind === 'razorUp' ? 1700 + s * 1500 : 1100 + s * 2600, .02);
    this.to(this.rubSrc.playbackRate, .65 + s * .7, .03);
  }
  motor(on, load = 0) { this.to(this.motG.gain, on * (.085 + .03 * load), on ? .04 : .06); this.to(this.motF.frequency, 1200 + 1600 * on + 1600 * load, .04); this.to(this.motS.playbackRate, .82 + .18 * on - .10 * load, .05); }
  shower(level, close = 0) { this.to(this.shG.gain, level * (.10 + .08 * close), .08); this.to(this.shF.frequency, 1900 + 1500 * close, .1); }
  still() { this.rub(0); this.strain(0); this.motor(0); this.shower(0); }
  strain(x, wet) {
    this.to(this.strainG.gain, x > .03 ? x * x * .5 : 0, .03);
    this.to(this.strainF.frequency, 240 + x * (wet ? 520 : 900), .03);
  }
  hold() { // the beat of silence before the pop
    this.to(this.hush.gain, 0, .012); this.to(this.duck.gain, .05, .03); this.strain(0); this.rub(0);
  }
  release(big) {
    this.to(this.hush.gain, 1, .05); this.to(this.duck.gain, 1, .5);
    this.grain(big ? 'bigpop' : 'pop', big ? 1 : .85, { to: this.pops, jitter: .06 });
  }
  dish(big) { const o = { rate: big ? .8 : 1.05, jitter: .05 }; this.grain('dish', .30, { ...o, to: this.dry }); this.grain('dish', .42, { ...o, to: this.roomIn }); }
  bell() { this.grain('bell', .10, { to: this.dry, jitter: 0 }); this.grain('bell', .22, { to: this.roomIn, jitter: 0 }); }
  tap(g = .3) { this.grain('tap', g * .5, { to: this.dry }); this.grain('tap', g, { to: this.roomIn }); }

  env(param, pts) { const t = this.c.currentTime; param.cancelScheduledValues(t); param.setValueAtTime(param.value, t); pts.forEach(([dt, v]) => param.linearRampToValueAtTime(v, t + dt)); }
  blow() { // a long soft breath straight into the ear
    const c = this.c, t = c.currentTime;
    for (const [type, f, q, a] of [['lowpass', 260, .7, 1.1], ['bandpass', 1100, .6, .42], ['bandpass', 4600, .5, .24]]) {
      const s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain();
      s.buffer = this.bank.breath?.[0] || null; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(0, t);
      for (let i = 1; i <= 26; i++) { // turbulence
        const x = i / 26, e = Math.pow(Math.sin(Math.PI * Math.pow(x, .6)), 1.3);
        g.gain.linearRampToValueAtTime(Math.max(0, e * a * rnd(.65, 1.15)), t + x * 2.4);
      }
      s.connect(b).connect(g).connect(this.pops); s.start(t, rnd(2)); s.stop(t + 2.5);
    }
  }
}
