// Skin care: nose strip, blackheads, sebum threads and spots, then a clean wipe. The camera never moves.
import * as THREE from './lib/three.js';
import { H, beard, lips, setFace, sitter } from './shave.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t;
const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, ease = (r, dt) => 1 - Math.exp(-r * dt);
const pick = a => a[Math.random() * a.length | 0];

const SITES = () => { const f = sitter(); return { nose: { cx: 0, cy: f.noseY - .12, S: 2.45 }, cheek: { cx: 1.05, cy: f.noseY - .35, S: 2.5 }, chin: { cx: 0, cy: Math.min(-.35, f.chin + .55), S: 2.1 } }; };
// { nose: { cx: 0, cy: 1.50, S: 2.45 }, cheek: { cx: 1.10, cy: 1.25, S: 2.5 }, chin: { cx: 0, cy: -.40, S: 2.1 } };
const JOBS = { strip: ['seb', 'seb', 'black', 'black', 'white'], pores: ['black', 'black', 'black', 'black', 'seb', 'seb', 'seb'], acne: ['white', 'white', 'white', 'white', 'black', 'black'], mixed: ['white', 'white', 'black', 'black', 'seb', 'seb'] };
// w: width of the bump, a: its height, r: thread radius, len: thread length, k: how fast it comes out
const KIND = {
  black: { w: .16, a: .055, r: .062, len: [.38, .62], k: 1.25, red: .30, head: -1 },
  seb:   { w: .14, a: .045, r: .046, len: [1.15, 1.95], k: .62, red: .22, head: -.45 },
  white: { w: .26, a: .185, r: .100, len: [.52, .80], k: .85, red: 1, head: 1 },
};
const N = 12, RINGS = 40, SEG = 8, HW = 1.36, HH = .50, SX = 64, SY = 16;
let lastJob = '';

export class Skin {
  constructor(shave) {
    this.shave = shave; const g = this.group = new THREE.Group(); g.visible = false; this.hit = { p: V(), n: V(0, 0, 1) };
    this.u = { uP: { value: new THREE.Vector4() }, uFlush: { value: 0 }, uB: { value: Array.from({ length: N }, () => new THREE.Vector4(0, 0, 0, 1)) }, uC: { value: Array.from({ length: N }, () => new THREE.Vector2()) }, uQ: { value: [new THREE.Vector4(), new THREE.Vector4()] } };
    this.geo = new THREE.PlaneGeometry(9, 10, 210, 230); this.geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.geo.attributes.position.count * 3), 3));
    this.mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .48, bumpMap: this.pores(), bumpScale: 1.6 });
    this.mat.onBeforeCompile = s => {
      Object.assign(s.uniforms, this.u);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform vec4 uB[${N}]; uniform vec4 uQ[2]; varying vec3 vP;`)
        .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
          float lift = 0.; vec2 gr = vec2(0.);
          for (int i = 0; i < ${N}; i++) { vec2 d = position.xy - uB[i].xy; float w2 = uB[i].w*uB[i].w, e = uB[i].z*exp(-dot(d,d)/w2); lift += e; gr -= 2.*d/w2*e; }
          for (int i = 0; i < 2; i++) { vec2 d = position.xy - uQ[i].xy; float e = uQ[i].z*exp(-dot(d,d)/.030); lift -= e; gr += 2.*d/.030*e; }
          objectNormal = normalize(objectNormal/max(.25,objectNormal.z) - vec3(gr, 0.));`)
        .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.z += lift; vP = position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uFlush; uniform vec4 uB[${N}]; uniform vec2 uC[${N}]; uniform vec4 uQ[2]; varying vec3 vP;`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          if (vColor.r < .03) discard; diffuseColor.rgb *= mix(vec3(1.), vec3(1.08,.74,.68), uFlush);
          for (int i = 0; i < ${N}; i++) { float d = length(vP.xy - uB[i].xy), w = uB[i].w;
            diffuseColor.rgb *= mix(vec3(1.), vec3(1.02,.52,.46), clamp(uC[i].x,0.,1.)*exp(-d*d/(w*w*2.2)));
            if (uC[i].y > 0.) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.,.93,.72), uC[i].y*smoothstep(w*.52, w*.26, d));
            else diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.10,.065,.05), -uC[i].y*smoothstep(.068, .036, d)); }
          for (int i = 0; i < 2; i++) { float d = length(vP.xy - uQ[i].xy); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*vec3(1.12,1.10,1.02), clamp(uQ[i].w,0.,1.)*exp(-d*d/.05)); }`)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{ float f = 1.-clamp(dot(normalize(vViewPosition),normal),0.,1.); totalEmissiveRadiance += diffuseColor.rgb*vec3(.45,.15,.10)*(pow(f,2.2)*.45+.07); }');
    };
    this.face = new THREE.Mesh(this.geo, this.mat); g.add(this.face);
    /* the rest of the head, borrowed from the shaving scene and enlarged */
    const s = shave, far = this.far = new THREE.Group(); far.add(new THREE.Mesh(s.capeGeo, s.cape.material), new THREE.Mesh(s.stripGeo, s.strip.material), new THREE.Mesh(s.restGeo, s.rest.material));
    this.hairs = new THREE.InstancedMesh(s.hairs.geometry, s.hairs.material, s.max); this.hairs.instanceMatrix = s.hairs.instanceMatrix; this.hairs.frustumCulled = false; far.add(this.hairs); g.add(far);
    /* threads that come out of the pores */
    this.threads = Array.from({ length: N }, () => {
      const t = new THREE.BufferGeometry(), idx = []; t.setAttribute('position', new THREE.BufferAttribute(new Float32Array(RINGS * SEG * 3), 3)); t.setAttribute('color', new THREE.BufferAttribute(new Float32Array(RINGS * SEG * 3), 3));
      for (let i = 0; i < RINGS - 1; i++) for (let j = 0; j < SEG; j++) { const a = i * SEG + j, b = i * SEG + (j + 1) % SEG; idx.push(a, b, a + SEG, b, b + SEG, a + SEG); } t.setIndex(idx);
      const m = new THREE.Mesh(t, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .34, side: THREE.DoubleSide, emissive: '#7a6038', emissiveIntensity: .25 })); m.frustumCulled = false; m.visible = false; g.add(m); return m;
    });
    /* what is left on the skin and has to be wiped off */
    this.smearMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshStandardMaterial({ roughness: .16, emissive: '#7a6038', emissiveIntensity: .2 }), 80); this.smearMesh.frustumCulled = false; g.add(this.smearMesh);
    this.makeStrip(); this.makeTools();
  }
  pores() {
    const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'); x.fillStyle = '#909090'; x.fillRect(0, 0, 512, 512);
    const at = (px, py, f) => { for (const a of [-512, 0, 512]) for (const b of [-512, 0, 512]) if (px + a > -30 && px + a < 542 && py + b > -30 && py + b < 542) f(px + a, py + b); };
    for (let i = 0; i < 420; i++) { const r = rnd(10, 26), l = Math.random() < .5; at(rnd(512), rnd(512), (a, b) => { const g = x.createRadialGradient(a, b, 0, a, b, r); g.addColorStop(0, l ? 'rgba(255,255,255,.16)' : 'rgba(0,0,0,.14)'); g.addColorStop(1, 'rgba(128,128,128,0)'); x.fillStyle = g; x.fillRect(a - r, b - r, r * 2, r * 2); }); }
    for (let i = 0; i < 620; i++) { const r = rnd(2.2, 5), k = rnd(.35, .8); at(rnd(512), rnd(512), (a, b) => { const g = x.createRadialGradient(a, b, 0, a, b, r); g.addColorStop(0, `rgba(0,0,0,${k})`); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(a - r, b - r, r * 2, r * 2); }); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4.5, 5); t.anisotropy = 4; return t;
  }
  makeStrip() {
    const c = document.createElement('canvas'); c.width = 256; c.height = 96; const x = c.getContext('2d'); x.fillStyle = '#f6f3ec'; x.fillRect(0, 0, 256, 96); for (let i = 0; i < 1500; i++) { x.strokeStyle = `rgba(${Math.random() < .5 ? '150,140,125' : '255,255,255'},${rnd(.22)})`; const a = rnd(256), b = rnd(96), t = rnd(6.28); x.beginPath(); x.moveTo(a, b); x.lineTo(a + Math.cos(t) * 9, b + Math.sin(t) * 9); x.stroke(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; this.sheetGeo = new THREE.PlaneGeometry(1, 1, SX, SY); this.sheet = new THREE.Mesh(this.sheetGeo, new THREE.MeshStandardMaterial({ map: t, roughness: .9, side: THREE.DoubleSide })); this.sheet.frustumCulled = false;
    this.plugs = new THREE.InstancedMesh(new THREE.ConeGeometry(.024, 1, 6).translate(0, .5, 0), new THREE.MeshStandardMaterial({ roughness: .5 }), 110); this.plugs.frustumCulled = false; this.sheet.add(this.plugs); this.group.add(this.sheet);
  }
  makeTools() {
    const cotton = new THREE.MeshStandardMaterial({ color: '#fffaf3', roughness: 1, emissive: '#6b5a52', emissiveIntensity: .25 }), stick = new THREE.MeshStandardMaterial({ color: '#8fd0cf', roughness: .5 });
    const swab = () => { const o = new THREE.Group(), p = new THREE.SphereGeometry(.105, 20, 16), a = p.attributes.position; for (let i = 0; i < a.count; i++) { const k = 1 + .05 * Math.sin(a.getX(i) * 60 + a.getZ(i) * 40) * Math.sin(a.getY(i) * 50); a.setXYZ(i, a.getX(i) * k, a.getY(i) * k, a.getZ(i) * 1.9 * k); } p.computeVertexNormals(); const tip = new THREE.Mesh(p, cotton); tip.position.z = .17; const st = new THREE.Mesh(new THREE.CylinderGeometry(.036, .036, 7, 12), stick); st.rotation.x = Math.PI / 2; st.position.z = 3.8; o.add(tip, st); return o; };
    this.swab = new THREE.Group(); this.sw = [swab(), swab()]; this.swab.add(...this.sw);
    this.pad = new THREE.Group(); const pg = new THREE.CylinderGeometry(.44, .44, .15, 40, 3), a = pg.attributes.position; for (let i = 0; i < a.count; i++) { const r = Math.hypot(a.getX(i), a.getZ(i)); a.setY(i, a.getY(i) * (r > .40 ? .55 : 1) + .010 * Math.sin(a.getX(i) * 30) * Math.sin(a.getZ(i) * 30)); } pg.computeVertexNormals(); const pm = new THREE.Mesh(pg, cotton); pm.rotation.x = Math.PI / 2; pm.position.z = .10;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(.33, .012, 6, 40), new THREE.MeshStandardMaterial({ color: '#cfe9e6', roughness: 1 })); rim.position.z = .175; this.pad.add(pm, rim); this.group.add(this.swab, this.pad);
  }
  h(x, y) { const s = this.site; return s.S * (H(s.cx + x / s.S, s.cy + y / s.S) - this.zc); }
  zAt(x, y) { return this.h(x, y); }
  nrm(x, y, out) { const e = .04; return out.set(this.h(x - e, y) - this.h(x + e, y), this.h(x, y - e) - this.h(x, y + e), 2 * e).normalize(); }
  seen(x, y) { const z = this.h(x, y) + .03; for (let t = .5; t < .98; t += .03) if (mix(4.1, z, t) < this.h(x * t, y * t)) return false; return true; }

  start(v) {
    const g = v.guest, L = v.look, shaved = v.stages.includes('shave'), bearded = !!g.shave && !shaved;
    if (bearded) { this.shave.start(v); this.shave.stop(); } else { setFace(g); this.shave.drape(); }
    const jobs = Object.keys(JOBS).filter(j => j !== lastJob); const job = this.job = v.job || pick(jobs); lastJob = job;
    this.site = SITES()[job === 'strip' ? 'nose' : bearded ? pick(['nose', 'cheek']) : pick(['nose', 'cheek', 'chin'])]; const { cx, cy, S } = this.site; this.zc = H(cx, cy);
    this.far.scale.setScalar(S); this.far.position.set(-cx * S, -cy * S, -this.zc * S); this.hairs.visible = bearded; this.hairs.count = this.shave.hairs.count; this.hairs.instanceColor = this.shave.hairs.instanceColor;
    /* face */
    const p = this.geo.attributes.position, col = this.geo.attributes.color, uv = this.geo.attributes.uv, f = sitter(), pal = f.A; this.mat.map = f.map; this.mat.needsUpdate = true;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), X = cx + x / S, Y = cy + y / S; p.setZ(i, S * (H(X, Y) - this.zc)); uv.setXY(i, f.get(pal[0], X, Y), f.get(pal[1], X, Y)); col.setXYZ(i, f.get(pal[3], X, Y), f.get(pal[4], X, Y), f.get(pal[5], X, Y)); } uv.needsUpdate = true;
    p.needsUpdate = col.needsUpdate = true; this.geo.computeVertexNormals(); this.mat.roughness = .48;
    /* blemishes */
    this.goo = new THREE.Color({ alien: '#b4f04e', golem: '#e3a94c' }[g.id] || '#f7e6ae'); this.b = [];
    for (const kind of JOBS[job]) for (let t = 0; t < 900; t++) {
      const x = rnd(-1.22, 1.22), y = rnd(-1.25, .92), X = cx + x / S, Y = cy + y / S, k = KIND[kind], gap = t < 600 ? .56 : .42;
      if (Y > sitter().eyeY - .50 || Y < -1.15 || lips(X, Y) > 0 || lips(X, Y + .07) > 0 || lips(X, Y - .07) > 0 || Math.hypot((Math.abs(X) - .22) / .26, (Y - sitter().noseY + .36) / .20) < 1 || (bearded && beard(X, Y) > .03)) continue;
      const n = this.nrm(x, y, V()); if (n.z < .62 || this.b.some(b => Math.hypot(b.x - x, b.y - y) < gap) || !this.seen(x, y)) continue;
      if (job === 'strip' && kind === 'white' && Math.abs(y - .12) < .72) continue;
      const big = rnd(.85, 1.2); this.b.push({ kind, k, x, y, n, w: k.w * big, amp: k.a * big, r: k.r * big, len: rnd(...k.len) * big, out: 0, state: 'on', red: k.red, head: k.head, ph: rnd(6.28), cv: rnd(2.2, 4.2) * (Math.random() < .5 ? -1 : 1), said: 0 }); break;
    }
    this.b.forEach((b, i) => { b.i = i; const m = this.threads[i]; m.visible = false; m.position.set(0, 0, 0); m.rotation.set(0, 0, 0); m.scale.setScalar(1); });
    this.threads.forEach((m, i) => { if (i >= this.b.length) m.visible = false; });
    for (let i = 0; i < N; i++) { const b = this.b[i]; this.u.uB.value[i].set(b ? b.x : 0, b ? b.y : 0, b ? b.amp : 0, b ? b.w : 1); this.u.uC.value[i].set(b ? b.red : 0, b ? b.head : 0); }
    this.smears = []; this.drawSmears();
    /* state */
    this.c = { x: .3, y: -1 }; this.pos = V(1.5, -4, 2); this.pr = 0; this.over = 0; this.speed = 0; this.acc = 0; this.travel = 0; this.lift = 1; this.tgt = null; this.beat = 0; this.wait = 0; this.wasDown = false; this.dots = 0; this.count = this.b.length + 1 + (job === 'strip');
    this.q = -HW - .02; this.stripT = 0; this.slipT = 0; this.sheet.visible = job === 'strip'; this.sheet.position.set(0, 0, 0); this.sheet.scale.setScalar(1);
    if (job === 'strip') { const cc = new THREE.Color(); this.spikes = Array.from({ length: 110 }, (_, i) => { this.plugs.setColorAt(i, cc.copy(this.goo).lerp(new THREE.Color('#5a4030'), Math.random() < .35 ? .6 : rnd(.15))); return { u: rnd(-.96, .96) * HW, v: rnd(-.88, .88) * HH, l: rnd(.04, .15) }; }); this.plugs.instanceColor.needsUpdate = true; this.shapeStrip(); }
    this.show(job === 'strip' ? 'strip' : 'swab'); this.group.visible = true;
  }
  get label() { return { strip: 'Peel', swab: 'Squeeze', pad: 'Wipe' }[this.step]; }
  stop() { this.group.visible = false; }
  show(s) { this.step = s; this.swab.visible = s === 'swab'; this.pad.visible = s === 'pad'; this.lift = 1; }
  left() { return this.b.filter(b => b.state === 'on').length; }
  todo() {
    if (this.wait > 0) return null; let x, y;
    if (this.step === 'strip') { if (this.wasDown) return null; x = Math.max(this.q, -HW + .05); y = .12; }
    else if (this.step === 'swab') { if (this.wasDown) return null; const b = this.b.filter(b => b.state === 'on').sort((a, b) => b.out - a.out)[0]; if (!b) return null; x = b.x; y = b.y; }
    else { const s = this.smears.find(s => s.r > 0) || this.b.find(b => b.red > .06); if (!s || this.travel < 1.5) return null; x = s.x; y = s.y; }
    return V(x, y, this.h(x, y));
  }
  aim(cam, ndc) { const d = V(ndc.x, ndc.y, .5).unproject(cam).sub(cam.position).normalize(), o = cam.position; const under = t => o.z + d.z * t < this.h(o.x + d.x * t, o.y + d.y * t); let t = (o.z - 1.7) / -d.z, a = t; for (let i = 0; i < 70 && !under(t); i++) { a = t; t += .08; } for (let i = 0; i < 7; i++) { const m = (a + t) / 2; under(m) ? t = m : a = m; } this.hit.p.copy(o).addScaledVector(d, t); this.nrm(this.hit.p.x, this.hit.p.y, this.hit.n); }

  /* sheet point (u, v): stuck to the skin ahead of the peel line q, rolled up behind it */
  sheetAt(u, v, out, nor) {
    const y0 = .12, y = y0 + v * (1 - .16 * Math.abs(u / HW) ** 5);
    if (u >= this.q) { const z = this.h(u, y); out.set(u, y, z + .075); if (nor) this.nrm(u, y, nor).negate(); return; }
    const d = this.q - u, a = Math.min(d / .24, 1.5 + d * 1.5), r = .24 + .02 * a, e = Math.max(0, d - a * .24) * .4, z = mix(this.h(this.q, y), this.h(this.q, y0), clamp(d * 2)); // unrolls a little less than a full coil
    out.set(this.q - r * Math.sin(a) - e * Math.cos(a) * .4, y, z + .075 + r * (1 - Math.cos(a)) + e * .3); if (nor) nor.set(-Math.sin(a), 0, -Math.cos(a));
  }
  shapeStrip() {
    const p = this.sheetGeo.attributes.position, o = V(), n = V(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), up = V(0, 1, 0);
    for (let j = 0; j <= SY; j++) for (let i = 0; i <= SX; i++) { this.sheetAt((i / SX * 2 - 1) * HW, (1 - j / SY * 2) * HH, o); p.setXYZ(j * (SX + 1) + i, o.x, o.y, o.z); }
    p.needsUpdate = true; this.sheetGeo.computeVertexNormals();
    this.spikes.forEach((s, i) => { this.sheetAt(s.u, s.v, o, n); const on = s.u < this.q - .03; Q.setFromUnitVectors(up, n); M.compose(o, Q, on ? V(1.25, s.l * 1.25, 1.25) : V()); this.plugs.setMatrixAt(i, M); }); this.plugs.instanceMatrix.needsUpdate = true;
  }
  /* the thread keeps its curl as it grows, because the curl belongs to the material and not to the pore */
  shapeThread(b) {
    const m = this.threads[b.i], cur = b.out * b.len; m.visible = cur > .01; if (!m.visible) return;
    const p = m.geometry.attributes.position, c = m.geometry.attributes.color, d = b.n.clone(), at = V(b.x, b.y, this.h(b.x, b.y) + this.u.uB.value[b.i].z * .8 - .02), T = V(), B = V(), o = V(), C = new THREE.Color(), dark = new THREE.Color(b.kind === 'black' ? '#33241c' : '#a88a55'), st = cur / (RINGS - 1);
    if (b.kind !== 'white') d.y += .25;
    for (let i = 0; i < RINGS; i++) {
      const mt = cur - i * st, end = Math.sqrt(clamp(mt / (b.r * 1.1))), r = Math.max(.001, b.r * (1 + .13 * Math.sin(mt * 31 + b.ph) + .10 * Math.sin(mt * 73)) * end);
      T.set(-d.y, d.x, 0); if (T.lengthSq() < .01) T.set(1, 0, 0); T.normalize(); B.crossVectors(d, T).normalize();
      for (let j = 0; j < SEG; j++) { const a = j / SEG * 6.283; o.copy(at).addScaledVector(T, Math.cos(a) * r).addScaledVector(B, Math.sin(a) * r); p.setXYZ(i * SEG + j, o.x, o.y, o.z); C.copy(this.goo).lerp(dark, b.kind === 'white' ? 0 : smooth(.12, .03, mt) * (b.kind === 'black' ? .95 : .55)).multiplyScalar(.92 + .10 * Math.sin(mt * 40 + j)); c.setXYZ(i * SEG + j, C.r, C.g, C.b); }
      const cv = b.cv * (b.kind === 'white' ? 1.5 : 1) * (1 + .7 * Math.sin(mt * 5 + b.ph)); d.addScaledVector(T, cv * st).addScaledVector(B, Math.sin(mt * 7 + b.ph) * 2 * st); d.y -= st * .9; d.normalize(); at.addScaledVector(d, st); const fl = this.h(at.x, at.y) + b.r; if (at.z < fl) { at.z = fl; if (d.z < 0) { d.z = .05; d.normalize(); } }
    }
    p.needsUpdate = c.needsUpdate = true; m.geometry.computeVertexNormals();
  }
  drawSmears() { const M = new THREE.Matrix4(), Q = new THREE.Quaternion(); for (let i = 0; i < 80; i++) { const s = this.smears[i], r = s ? s.r : 0; if (s) { Q.setFromUnitVectors(V(0, 0, 1), s.n); this.smearMesh.setColorAt(i, s.c); } M.compose(s ? V(s.x, s.y, this.h(s.x, s.y) + .004) : V(), Q, V(r * (s?.e || 1), r, r * .35)); this.smearMesh.setMatrixAt(i, M); } this.smearMesh.instanceMatrix.needsUpdate = true; if (this.smearMesh.instanceColor) this.smearMesh.instanceColor.needsUpdate = true; }
  smear(b) { const n = b.kind === 'white' ? 9 : 4; for (let i = 0; i < n; i++) { const a = rnd(6.28), d = Math.pow(Math.random(), .7) * (b.kind === 'white' ? .24 : .13), x = b.x + Math.cos(a) * d, y = b.y + Math.sin(a) * d; this.smears.push({ x, y, r: rnd(.018, b.kind === 'white' ? .062 : .036), e: rnd(.8, 1.5), n: this.nrm(x, y, V()), c: this.goo.clone().multiplyScalar(rnd(.9, 1.05)) }); } this.drawSmears(); }

  // same api object as the shave
  update(dt, a) {
    const { snd } = a, c = this.c, h = this.hit, px = h.p.x, py = h.p.y, fresh = a.down && !this.wasDown;
    if (fresh) { c.x = a.f.x; c.y = a.f.y; this.speed = 0; } if (a.down || a.hover) { c.x += (a.f.x - c.x) * ease(15, dt); c.y += (a.f.y - c.y) * ease(15, dt); }
    this.aim(a.cam, a.ndc(c)); const v = fresh ? 0 : Math.hypot(h.p.x - px, h.p.y - py) / dt; this.speed += ((a.down ? v : 0) - this.speed) * ease(26, dt); const s = this.speed, move = a.down ? v * dt : 0; this.acc += move;
    snd.pan(clamp((this.tgt ? this.tgt.x : h.p.x) / 1.5, -1, 1)); if (this.wait > 0 && (this.wait -= dt) <= 0) this.advance(a);
    const live = a.down && this.wait <= 0;
    if (this.step === 'strip') this.peel(dt, a, live, fresh); else if (this.step === 'swab') this.squeeze(dt, a, live, fresh, s); else this.wipe(dt, a, live, s, move);
    if (!live) this.acc = 0; this.wasDown = a.down; this.fly(dt, a); this.pose(dt, a, live);
  }
  peel(dt, a, live, fresh) {
    const { snd } = a; if (this.stripT > 0) return; const fx = a.f.x * a.span; this.slipT -= dt;
    if (live) {
      if (fresh || this.grab === undefined) this.grab = fx - this.q; const pull = Math.max(0, fx - this.grab - this.q); snd.strain(clamp(pull * 1.6), false);
      if (pull > .055 && this.slipT <= 0) { const st = pull * rnd(.35, .7); this.q += st; this.slipT = rnd(.02, .05); const l = clamp(st * 9, .25, 1); snd.grain('rip', .34 * l, { rate: rnd(.85, 1.15) }); snd.grain('crisp', .16 * l); if (Math.random() < .4) snd.grain('sticky', .14 * l, { rate: 1.3 }); a.buzz(6); a.sleep(st * .02); this.shapeStrip(); }
      this.over = pull > .75 ? this.over + dt : 0; if (this.over > .12) { this.over = 0; this.grab = undefined; a.flinch(); }
      if (this.q > HW + .04) { this.stripT = .001; snd.strain(0); snd.grain('peel', .5, { rate: .8 }); snd.release(false); for (let i = 0; i < 7; i++) snd.grain('spop', .16, { delay: .03 + i * .035, rate: rnd(1.1, 1.5) }); a.buzz([15, 20, 25]); this.score(a); a.sleep(.06); this.wait = 1.5; }
    } else { this.grab = undefined; this.over = 0; snd.strain(0); }
  }
  squeeze(dt, a, live, fresh, s) {
    const { snd } = a, h = this.hit;
    if (this.beat > 0) { if ((this.beat -= dt) <= 0) this.burst(a); return; }
    if (fresh || (live && !this.tgt && s > .2)) { let best = .46; this.tgt = null; for (const b of this.b) if (b.state === 'on') { const d = Math.hypot(b.x - h.p.x, b.y - h.p.y); if (d < best) { best = d; this.tgt = b; } } this.over = 0; }
    const b = live ? this.tgt : null; if (b && Math.hypot(b.x - h.p.x, b.y - h.p.y) > .85) { this.tgt = null; return; }
    if (!b) { this.pr = Math.max(0, this.pr - dt * 5); if (!live) this.tgt = null; snd.strain(0); this.over = 0; snd.rub(live ? s * .8 : 0, 'fluff'); while (live && this.acc > .2) { this.acc -= .2; snd.grain('fluff', .16, { rate: 1.2 }); } return; }
    snd.rub(s * .3, 'fluff'); this.pr = Math.min(1, this.pr + dt * (1.05 + .5 * clamp(s))); const f = Math.max(0, this.pr - .32) * b.k.k * (1 + .5 * clamp(s * .8)), was = b.out; b.out = Math.min(1, b.out + f * dt); this.beadAcc = (this.beadAcc || 0) + (b.out - was) * b.len;
    snd.strain(this.pr * .55, true); const every = b.kind === 'seb' ? .035 : .028;
    while (this.beadAcc > every) { this.beadAcc -= every * rnd(.6, 1.4); snd.grain('ooze', (b.kind === 'white' ? .42 : .34) * (.5 + .5 * this.pr), { rate: (b.kind === 'white' ? .75 : 1.05) + b.out * .35 }); if (Math.random() < .3) snd.grain('sticky', .12); a.buzz(3); }
    a.sleep((b.out - was) * .03); const u = this.u.uB.value[b.i]; u.z = b.amp * (1 + .5 * this.pr) * (1 - .55 * b.out); if (b.kind === 'white') this.u.uC.value[b.i].y = b.head * (1 - b.out * .6); this.shapeThread(b);
    if (b.out >= 1) { b.state = 'beat'; this.beat = b.kind === 'white' ? .26 : .15; snd.hold(); return; }
    this.over = this.pr >= 1 ? this.over + dt : 0; const lim = a.ticklish ? .65 : 1.0; if (this.over > lim * .45 && !b.said) { b.said = 1; a.say('Let go'); } if (this.over > lim) { this.over = 0; this.tgt = null; b.said = 0; b.red = Math.min(1.2, b.red + .25); a.flinch(); }
    if (this.pr < .5) b.said = 0; this.u.uC.value[b.i].x = b.red * (1 - .35 * this.pr);
  }
  burst(a) {
    const b = this.tgt || this.b.find(b => b.state === 'beat'), { snd } = a, big = b.kind === 'white'; if (!b) return; b.state = 'fly'; b.t = 0; b.red = Math.min(1.2, b.red + .15); b.head = -.35; b.amp *= .35; this.u.uB.value[b.i].z = b.amp; this.u.uC.value[b.i].set(b.red, b.head);
    snd.release(big); snd.grain('spop', big ? .75 : .5, { rate: big ? .8 : 1.1 }); if (big) snd.grain('sticky', .4, { delay: .04, rate: .7 }); a.buzz(big ? [18, 25, 35] : 20); a.sleep(big ? .055 : .04); this.smear(b); this.score(a); if (big && Math.random() < .6) a.sting(.20); this.pr = 0; this.tgt = null; this.over = 0;
    const m = this.threads[b.i], root = V(b.x, b.y, this.h(b.x, b.y)); m.geometry.translate(-root.x, -root.y, -root.z); m.position.copy(root); b.from = root; b.spin = V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize();
    if (!this.left()) { this.wait = 1.7; snd.strain(0); snd.rub(0); }
  }
  score(a) { a.pip(this.dots++); }
  wipe(dt, a, live, s, move) {
    const { snd } = a; if (!live) { snd.rub(0); return; } const h = this.hit; this.travel += move; snd.rub(s, 'fluff'); while (this.acc > .22) { this.acc -= .22 * rnd(.6, 1.4); snd.grain('fluff', .30, { rate: rnd(.75, 1) }); if (Math.random() < .4) snd.grain('water', .09, { rate: rnd(.8, 1.2) }); }
    let changed = false; for (const m of this.smears) if (m.r > 0 && Math.hypot(m.x - h.p.x, m.y - h.p.y) < .42) { m.r -= dt * (.02 + s * .05); m.e += dt * s * .4; changed = true; if (m.r <= .004) { m.r = 0; snd.grain('ooze', .10, { rate: 1.4 }); } } if (changed) this.drawSmears();
    for (const b of this.b) if (Math.hypot(b.x - h.p.x, b.y - h.p.y) < .5) { const k = Math.exp(-dt * (.15 + s * .9)); b.red *= k; b.head *= k; b.amp *= k; if (b.red < .06) b.red = b.head = b.amp = 0; this.u.uC.value[b.i].set(b.red, b.head); this.u.uB.value[b.i].z = b.amp; }
    a.sleep(move * .006); this.mat.roughness = mix(.48, .32, clamp(this.travel / 8));
    if (this.travel > 3 && !this.smears.some(m => m.r > 0) && !this.b.some(b => b.red > 0)) { snd.rub(0); this.score(a); snd.grain('chime', .16, { to: snd.roomIn, jitter: 0 }); a.buzz(18); this.wait = 1.4; }
  }
  // what came out is shown for a moment, then drops into the dish
  fly(dt, a) {
    const show = V(0, -.25, 2.1);
    for (const b of this.b) if (b.state === 'fly') { b.t += dt; const m = this.threads[b.i], t = smooth(0, .5, b.t), d = smooth(1.0, 1.4, b.t); m.position.lerpVectors(b.from, show, t); m.position.y -= d * 1.9; m.rotateOnAxis(b.spin, dt * mix(4, 1.2, t)); m.scale.setScalar(mix(1, .62, t)); if (b.t > 1.4) { b.state = 'gone'; m.visible = false; a.snd.dish(b.kind === 'white'); } }
    if (this.stripT > 0 && this.sheet.visible) { this.stripT += dt; const t = smooth(0, .6, this.stripT), d = smooth(1.0, 1.45, this.stripT); this.sheet.position.set(-.55 * t, -.3 * t - d * 2.8, .9 * t); if (this.stripT > 1.45) { this.sheet.visible = false; a.snd.tap(.3); } }
  }
  pose(dt, a, live) {
    const h = this.hit, b = this.tgt, rest = !live; this.lift += ((rest ? 1 : 0) - this.lift) * ease(rest ? 8 : 24, dt); const at = b ? V(b.x, b.y, this.h(b.x, b.y)) : h.p.clone(), n = b ? b.n : h.n; at.addScaledVector(n, this.lift * .4); if (this.wait > 0) at.set(1.2, -4.4, 2); this.pos.lerp(at, ease(this.wait > 0 ? 5 : b ? 22 : rest ? 13 : 40, dt));
    if (this.step === 'swab') {
      const X = V(1, 0, 0).addScaledVector(n, -n.x).normalize(), gap = b ? mix(b.w + .20, b.w * .55 + .085, this.pr) : .20, sink = this.lift < .5 && b ? this.pr * .06 : 0;
      this.sw.forEach((o, i) => { const sd = i ? 1 : -1; o.position.copy(this.pos).addScaledVector(X, sd * gap).addScaledVector(n, -sink + (b ? 0 : .02)); o.quaternion.setFromUnitVectors(V(0, 0, 1), V(sd * mix(.62, .78, this.pr), -.95, 1.05).normalize()); const u = this.u.uQ.value[i], on = b && this.lift < .5 ? this.pr : 0; u.set(o.position.x, o.position.y, on * .07, on); });
    } else for (const u of this.u.uQ.value) u.set(0, 0, 0, 0);
    if (this.step === 'pad') { const Z = h.n.clone().lerp(V(0, 0, 1), .25).normalize(); this.pad.position.copy(this.pos); this.pad.quaternion.slerp(new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), Z), ease(16, dt)); }
  }
  advance(a) {
    if (this.step === 'strip') { this.show('swab'); a.say('Squeeze'); } else if (this.step === 'swab') { this.show('pad'); this.travel = 0; a.say('Wipe'); a.snd.grain('water', .35, { to: a.snd.roomIn }); } else { this.pad.visible = false; a.done(); return; } this.pos.set(1.5, -4, 2);
  }
}
