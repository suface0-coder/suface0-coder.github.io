// Waxing: spread it warm, let it set, pull it off in one go, pluck what stayed, cool the skin.
import { THREE, V, clamp, mix, rnd, smooth, ease, bump, noise, std, mesh, rod, cloth, Field, UP, OUT } from './field.js';
import { tone } from './shave.js';
import { PERSONA } from './persona.js';

// R: half width at a height, k: how round, d: relief, zones: [x, y, half width, half height]
const PART = {
  leg:  { R: y => mix(.64, 1.02, smooth(-2.1, .1, y)) + .12 * smooth(.9, 1.7, y), cx: () => 0, k: .80, d: (x, y) => .10 * bump(x, y, 0, 1.75, .6, .4) + .05 * Math.exp(-(((x + .12) / .16) ** 2)), zones: [[0, -.84, .60, .40], [0, -.02, .72, .40], [0, .80, .76, .40]], len: .20, n: 330 },
  arm:  { R: y => mix(.80, .50, smooth(-1.7, 1.5, y)) + .07 * bump(0, y, 0, -.75, 1, .6), cx: y => .10 * y, k: .80, d: (x, y) => .04 * bump(x, y, .25, -.8, .3, .6), zones: [[-.07, -.78, .56, .42], [.01, .08, .50, .42], [.09, .86, .40, .36]], len: .17, n: 260 },
  under:{ R: y => mix(1.62, .86, smooth(-1.5, 1.5, y)), cx: () => 0, k: .42, d: (x, y) => -.40 * bump(x, y, 0, -.02, .50, .74) + .15 * bump(Math.abs(x), y, .86, -.35, .22, .8) - .025 * Math.exp(-(((x - .10 * Math.sin(y * 3)) / .035) ** 2)) * bump(0, y, 0, 0, 1, .55), zones: [[0, -.42, .56, .43], [0, .42, .50, .41]], len: .24, n: 380 },
  back: { R: y => mix(2.7, .80, smooth(.95, 1.75, y)), cx: () => 0, k: .30, d: (x, y) => -.13 * Math.exp(-((x / .15) ** 2)) * smooth(1.6, .8, y) + .15 * bump(Math.abs(x), y, .82, .45, .42, .5) + .05 * bump(Math.abs(x), y, .35, -.8, .22, .8), zones: [[-.62, -.62, .56, .50], [.62, -.62, .56, .50], [-.62, .42, .56, .50], [.62, .42, .56, .50]], len: .32, n: 330 },
};
// the same part on this guest's own body: slim and smooth, or thick and muscled
function shape(part, B) {
  const P = PART[part], f = B.sex === 'f', m = B.mus; let R = P.R, d = P.d, k = P.k;
  if (part === 'leg') { const s = .40 + .60 * B.leg; R = y => s * (mix(f ? .50 : .60, f ? .92 : .98, smooth(-2.2, .25, y)) - (f ? .12 : .05) * smooth(.45, 1.45, y) + .13 * smooth(1.25, 2.1, y) + (f ? 0 : .06 * m) * Math.exp(-(((y - .1) / .7) ** 2))); d = (x, y) => (f ? .05 : .10) * bump(x, y, 0, 1.6, .5 * s, .4) + (f ? .015 : .05) * Math.exp(-(((x + .12) / .16) ** 2)) + (f ? 0 : .05 * m) * bump(Math.abs(x), y, .52, .1, .16, .7); }
  if (part === 'arm') { const s = .32 + .68 * B.arm; R = y => s * (P.R(y) - (f ? .06 * smooth(-.2, 1.5, y) : 0)); d = (x, y) => P.d(x, y) * (f ? .4 : 1) + (f ? 0 : .06 * m) * Math.exp(-(((x - .18 + .1 * y) / .10) ** 2)) * smooth(.8, -.4, y) * -1; }
  if (part === 'under') { const s = clamp(B.sh / .165, .9, 1.3); R = y => P.R(y) * s; }
  if (part === 'back') { const s = clamp(B.sh / .235, .9, 1.15); R = y => P.R(y) * s; d = (x, y) => P.d(x, y) * (.55 + .6 * m); k = P.k * (.9 + .2 * m); }
  return { ...P, R, d, k, zones: P.zones.map(([x, y, w, h]) => [x, y, part === 'back' ? w : Math.min(w * 1.1, .80 * Math.min(R(y - h * .9), R(y + h * .9))), h]) };
}
const NU = 38, NV = 34, MAXH = 1500, KINK = 2.35, ROLL = .15;

export class Wax {
  constructor() {
    const F = new Field(); Object.assign(this, { F, group: F.group, hit: F.hit, u: F.u }); this.job = F; F.h = (x, y) => this.h(x, y); const g = F.group;
    this.geo = new THREE.PlaneGeometry(1, 1, 110, 170); this.geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.geo.attributes.position.count * 3), 3)); this.body = new THREE.Mesh(this.geo, F.skin); this.body.frustumCulled = false; g.add(this.body);
    { const b = new THREE.PlaneGeometry(14, 10, 70, 50), p = b.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, .06 * Math.sin(x * 2.3 + y) + .05 * Math.sin(y * 3.1 - x * 1.2)); } b.computeVertexNormals(); this.bed = mesh(b, std({ color: '#f3e4d2', roughness: 1 }), 0, 0, -1.75); g.add(this.bed); }
    { const b = new THREE.PlaneGeometry(9, 3, 110, 30); this.towelGeo = b; this.towel = mesh(b, cloth); g.add(this.towel); }
    const hg = new THREE.ConeGeometry(.0105, 1, 4, 4).translate(0, .5, 0), hp = hg.attributes.position; for (let i = 0; i < hp.count; i++) { const y = hp.getY(i); hp.setZ(i, hp.getZ(i) - .16 * y * y); } hg.computeVertexNormals(); this.hairs = new THREE.InstancedMesh(hg, std({ roughness: .7 }), MAXH); this.hairs.frustumCulled = false; g.add(this.hairs);
    this.sheetGeo = new THREE.PlaneGeometry(1, 1, NU, NV); this.waxMat = std({ color: '#e9a13a', roughness: .14, side: THREE.DoubleSide, emissive: '#7a3a08', emissiveIntensity: .30 }); this.sheet = new THREE.Mesh(this.sheetGeo, this.waxMat); this.sheet.frustumCulled = false; g.add(this.sheet); this.T = new Float32Array((NU + 1) * (NV + 1));
    this.tools();
  }
  get wait() { return this.F.wait; }
  tools() {
    const wood = std({ color: '#d8a668', roughness: .6 }), steel = std({ color: '#dfe6ec', roughness: .2, metalness: .35 }), cotton = std({ color: '#fffaf3', roughness: 1, emissive: '#6b5a52', emissiveIntensity: .25 }), kit = this.F.kit = {};
    const sp = kit.spread = new THREE.Group(), sg = new THREE.CapsuleGeometry(.17, 4.4, 8, 18), sm = mesh(sg, wood); sm.scale.z = .17; sm.position.y = -2.2; const holder = new THREE.Group(); holder.add(sm, mesh(new THREE.SphereGeometry(.20, 20, 14).scale(1, 1.1, .42), this.waxMat, 0, -.05, .02)); holder.rotation.x = -.95; holder.rotation.order = 'ZXY'; holder.rotation.z = .5; sp.add(holder);
    const tw = kit.pluck = new THREE.Group(); this.jaws = [-1, 1].map(s => { const o = new THREE.Group(), pts = [V(0, 0, 0), V(s * .05, .03, .35), V(s * .10, .05, 1.2), V(s * .05, .05, 2.6), V(0, .05, 3.4)], t = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 30, .038, 8), steel); o.add(t); tw.add(o); return o; });
    const pd = kit.cool = new THREE.Group(), pm = mesh(new THREE.CylinderGeometry(.42, .42, .16, 36, 2), cotton, 0, 0, .10); pm.rotation.x = Math.PI / 2; const gel = mesh(new THREE.SphereGeometry(.30, 24, 12).scale(1, 1, .3), std({ color: '#8fe3c4', roughness: .08, transparent: true, opacity: .75 }), 0, 0, .02); pd.add(pm, gel);
    for (const k in kit) { kit[k].visible = false; this.group.add(kit[k]); }
  }
  h(x, y) { const P = this.P, R = P.R(y), t = (x - P.cx(y)) / R, c = clamp(1 - t * t, .012); return P.k * (R * Math.sqrt(c) - P.R(0)) + P.d(x, y) - (Math.abs(t) > .994 ? (Math.abs(t) - .994) * 30 : 0); }
  start(v) {
    const F = this.F, g = v.guest, L = v.look, part = this.part = v.part || g.wax2[0], P = this.P = shape(part, PERSONA[g.id].body), pal = tone.palette({ ...L, skin: L.limb || L.skin }), c = new THREE.Color(), p = this.geo.attributes.position, col = this.geo.attributes.color; F.reset(); this.k = v.grow?.wax ?? 1;
    for (let j = 0; j <= 170; j++) for (let i = 0; i <= 110; i++) {
      const n = j * 111 + i, y = 2.9 - j / 170 * 6.2, a = (i / 110 * 2 - 1) * 1.555, x = P.cx(y) + P.R(y) * Math.sin(a), z = this.h(x, y); p.setXYZ(n, x, y, z); const e = .16, av = (this.h(x + e, y) + this.h(x - e, y) + this.h(x, y + e) + this.h(x, y - e)) / 4 - z, edge = Math.abs(Math.sin(a));
      c.copy(pal.skin).lerp(pal.rosy, .10 + .16 * noise(x * 1.3 + 5, y * 1.1) + .20 * smooth(.7, 1, edge) + (part === 'leg' ? .30 * bump(x, y, 0, 1.7, .5, .35) : 0)); if (part === 'under') c.lerp(pal.dark, .20 * bump(x, y, 0, 0, .4, .6)); c.multiplyScalar(clamp(1 - Math.max(0, edge < .9 ? av : 0) * 1.2, .6, 1.05)); col.setXYZ(n, c.r, c.g, c.b); }
    p.needsUpdate = col.needsUpdate = true; this.geo.computeVertexNormals(); F.skin.roughness = .5; this.drape(part);
    /* hair, each one belongs to the patch that will take it */
    this.zones = P.zones.map(([x, y, w, h]) => ({ x, y, w, h, s: rnd(6) })); this.wh = []; const C1 = new THREE.Color(g.hair[0]), C2 = new THREE.Color(g.hair[1]), dark = new THREE.Color('#2a1a14'); if (g.fair) { C1.lerp(dark, .55); C2.lerp(dark, .35); }
    this.zones.forEach((z, zi) => { const list = []; for (let t = 0; list.length < P.n && t < 9000; t++) { const u = rnd(-.97, .97), w = rnd(-.97, .97); if (part === 'under' && Math.random() > 1.1 - .9 * Math.hypot((z.x + u * z.w) / .62, (z.y + w * z.h) / .9)) continue; const q = this.spot(z, u, w); list.push({ zi, u, w, x: q[0], y: q[1], l: P.len * mix(.45, 1, this.k) * rnd(.7, 1.3), d: V(rnd(-.35, .35) + q[0] * .15, -.95, 0), on: true, stay: false, k: 1 }); } for (let n = 2 + (Math.random() * 2 | 0), t = 0; n && t < 200; t++) { const w = list[Math.random() * list.length | 0]; if (w && !w.stay && Math.abs(w.u) < .8 && Math.abs(w.w) < .8 && !this.wh.some(o => o.stay && Math.hypot(o.x - w.x, o.y - w.y) < .25)) { w.stay = true; w.l = Math.max(.26, w.l * 1.3); w.k = 2.0; n--; } } this.wh.push(...list); });
    const n = V(); this.wh.forEach((w, i) => { w.i = i; F.nrm(w.x, w.y, n); w.d.addScaledVector(n, -w.d.dot(n)).normalize().addScaledVector(n, .55).normalize(); this.put(w); this.hairs.setColorAt(i, c.copy(C1).lerp(C2, rnd(.6))); }); this.hairs.count = this.wh.length; this.hairs.instanceMatrix.needsUpdate = this.hairs.instanceColor.needsUpdate = true;
    this.zi = 0; this.count = this.zones.length + 2; this.group.visible = true; this.begin(); this.q = 0; this.slipT = 0;
  }
  drape(part) { // a towel keeps the rest covered and warm
    const p = this.towelGeo.attributes.position, top = { leg: -9, arm: -9, under: -1.18, back: -1.42 }[part]; this.towel.visible = top > -5; if (!this.towel.visible) return; for (let j = 0; j <= 30; j++) for (let i = 0; i <= 110; i++) { const x = -4.5 + i / 110 * 9, t = j / 30, y = top + .05 * Math.sin(x * 2) + .10 * x * x * .3 - t * 3; const e = 1 - Math.exp(-t * 18); p.setXYZ(j * 111 + i, x, y, Math.max(this.h(clamp(x, -this.P.R(y) * .95, this.P.R(y) * .95), y), -1.6) - .35 * Math.max(0, Math.abs(x) - this.P.R(y)) + .02 + .13 * e + .035 * Math.sin(x * 6 + t * 4) * t); } p.needsUpdate = true; this.towelGeo.computeVertexNormals();
  }
  put(w, at, dir, s = 1) { const M = new THREE.Matrix4(), Q = new THREE.Quaternion(); if (!w.on) M.makeScale(0, 0, 0); else { Q.setFromUnitVectors(UP, dir || w.d); M.compose(at || V(w.x, w.y, this.h(w.x, w.y) - .01), Q, V(w.k, w.l * s, w.k)); } this.hairs.setMatrixAt(w.i, M); }
  spot(z, u, v) { return [z.x + u * z.w * (1 - .16 * v ** 4) * (1 + .04 * Math.sin(v * 7 + z.s)), z.y + v * z.h * (1 - .14 * u ** 4) * (1 + .04 * Math.sin(u * 6 + z.s * 2))]; }
  begin() { this.T.fill(0); this.sheet.visible = true; this.sheet.position.set(0, 0, 0); this.sheet.rotation.set(0, 0, 0); this.sheet.scale.setScalar(1); this.waxMat.roughness = .14; this.peel = -1.02; this.setT = 0; this.flyT = 0; this.grab = undefined; this.slow = 0; this.step = 'spread'; this.F.show('spread'); this.pts = []; const z = this.zones[this.zi]; for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) this.pts.push(this.spot(z, i / NU * 2 - 1, 1 - j / NV * 2)); this.shape(); this.cover = 0; }
  // the sheet: flat on the skin above the peel line, rolled toward the hand below it
  place(u, v, th, out, nor) {
    const z = this.zones[this.zi]; if (v >= this.peel) { const [x, y] = this.spot(z, u, v); out.set(x, y, this.h(x, y) + th); if (nor) this.F.nrm(x, y, nor).negate(); return; }
    const [x, y] = this.spot(z, u, Math.min(1, this.peel)), s = (this.peel - v) * z.h, A = mix(.9, KINK, clamp((this.peel + 1) * 1.2)), zq = this.h(x, y) + th, arc = ROLL * A, a = Math.min(s, arc) / ROLL, tail = Math.max(0, s - arc); out.set(x, y - ROLL * Math.sin(a) - tail * Math.cos(a), zq + ROLL * (1 - Math.cos(a)) + tail * Math.sin(a)); if (nor) nor.set(0, -Math.sin(a), -Math.cos(a));
  }
  shape() {
    const p = this.sheetGeo.attributes.position, o = V(); for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) { const k = j * (NU + 1) + i, u = i / NU * 2 - 1, v = 1 - j / NV * 2, t = this.T[k], e = Math.max(Math.abs(u), Math.abs(v)), rim = 1 - .75 * smooth(.86, 1, e), th = t < .02 ? -.05 : (t * (.8 + .35 * noise(u * 5 + 3, v * 3 + u) + .12 * Math.sin(u * 13 + v * 2))) * rim + .006; this.place(u, v, th, o); p.setXYZ(k, o.x, o.y, o.z); } p.needsUpdate = true; this.sheetGeo.computeVertexNormals();
  }
  get label() { return { spread: 'Spread', set: 'Wait…', pull: 'Pull up!', pluck: 'Pluck', cool: 'Cool' }[this.step]; }
  stop() { this.group.visible = false; }
  zAt(x, y) { return this.h(x, y); }
  todo() {
    if (this.F.wait > 0) return null; let q; const z = this.zones[this.zi];
    if (this.step === 'spread') { if (this.cover < .02) q = [z.x, z.y]; else if (this.cover < .75) return null; else { const k = this.T.findIndex(t => t < .055); if (k < 0) return null; q = this.pts[k]; } } else if (this.step === 'pull') { if (this.F.wasDown) return null; q = this.spot(z, 0, clamp(this.peel, -.95, .9)); }
    else if (this.step === 'pluck') { const w = this.wh.find(w => w.on); if (!w) return null; q = [w.x, w.y]; } else if (this.step === 'cool') { if (this.F.travel < 2) return null; const w = this.F.worst(1, 24); if (!w) return null; q = [w.x, w.y]; } else return null;
    return V(q[0], q[1], this.h(q[0], q[1]));
  }
  // how close the tool came to a spot since the last frame
  past(m, x, y) { const p = this.F.hit.p, ax = m.fresh ? p.x : m.px, ay = m.fresh ? p.y : m.py, bx = p.x - ax, by = p.y - ay, l = bx * bx + by * by, t = l ? clamp(((x - ax) * bx + (y - ay) * by) / l) : 0; return Math.hypot(x - ax - bx * t, y - ay - by * t); }
  update(dt, a) {
    const F = this.F, { snd } = a, m = F.hand(dt, a, this.step === 'spread' ? 11 : 17), h = F.hit; if (F.wait > 0 && (F.wait -= dt) <= 0) this.advance(a); const s = m.s;
    if (this.flyT > 0) { this.flyT += dt; const t = this.flyT, k = smooth(0, .5, t), d = smooth(.85, 1.3, t); this.sheet.position.set(mix(0, -this.zones[this.zi].x, k), .35 * k - d * 4, 1.3 * k); this.sheet.rotation.x = -.5 * k; if (t > 1.3) { this.flyT = 0; this.sheet.visible = false; this.wh.forEach(w => { if (w.zi === this.zi && w.off) { w.on = false; this.put(w); } }); this.hairs.instanceMatrix.needsUpdate = true; snd.tap(.3); } }
    if (this.flyT > 0) this.carry();
    if (m.live && this.step === 'spread') {
      let n = 0, got = 0; this.pts.forEach(([x, y], k) => { if (this.T[k] < .085 && this.past(m, x, y) < .32) { this.T[k] = .085; got = 1; } n += this.T[k] >= .055; }); this.cover = n / this.pts.length;
      snd.rub(s * .7, 'foam'); snd.strain(clamp(s * .12) * .4, true); F.every(.085, () => { snd.grain('sticky', .20 + .14 * clamp(s / 3), { rate: rnd(.55, .8) }); if (Math.random() < .3) snd.grain('ooze', .16, { rate: .6 }); a.buzz(3); }); a.sleep(m.move * .003);
      if (got) { const z = this.zones[this.zi]; for (const w of this.wh) if (w.zi === this.zi && !w.flat && this.past(m, w.x, w.y) < .32) { w.flat = true; this.put(w, null, null, w.stay ? .6 : .22); } this.hairs.instanceMatrix.needsUpdate = true; this.shape(); }
      if (n === this.pts.length) { this.T.fill(.085); this.wh.forEach(w => { if (w.zi === this.zi) this.put(w, null, null, .2); }); this.hairs.instanceMatrix.needsUpdate = true; this.shape(); snd.rub(0); snd.strain(0); this.step = 'set'; this.setT = 1.15; F.wait = 1.15; for (let i = 0; i < 9; i++) snd.grain('crisp', rnd(.05, .14), { delay: .15 + i * rnd(.08, .12), rate: rnd(1.2, 1.7), to: snd.tip }); }
    } else if (this.step === 'pull' && F.wait <= 0) this.pull(dt, a, m);
    else if (this.step === 'pluck' && F.wait <= 0) this.pluck(dt, a, m);
    else if (m.live && this.step === 'cool') {
      snd.rub(s, 'fluff'); F.every(.2, () => { snd.grain('fluff', .26, { rate: rnd(.8, 1.05) }); snd.grain('water', .10, { rate: rnd(1.1, 1.5) }); if (Math.random() < .5) snd.grain('ooze', .10, { rate: 1.2 }); }); const lx = m.fresh ? h.p.x : m.px, ly = m.fresh ? h.p.y : m.py; F.mark(1, Math.min(lx, h.p.x) - .5, Math.max(lx, h.p.x) + .5, Math.min(ly, h.p.y) - .5, Math.max(ly, h.p.y) + .5, (x, y, o) => this.past(m, x, y) < .46 ? 0 : o); F.mark(2, h.p.x - .4, h.p.x + .4, h.p.y - .4, h.p.y + .4, (x, y, o) => Math.hypot(x - h.p.x, y - h.p.y) < .4 ? Math.min(90, o + dt * 200) : o); a.sleep(m.move * .007); if (!F.worst(1, 24)) { a.pip(F.dots++); F.chime(a); F.wait = 1.3; this.step = 'end'; }
    } else if (!m.live && this.step !== 'pull') { snd.rub(0); snd.strain(0); }
    if (this.setT > 0) { this.setT -= dt; this.waxMat.roughness = mix(.42, .14, clamp(this.setT)); }
    const t = F.tool; if (t === 'pluck') { const g = this.grip ? 0 : .10; this.jaws.forEach((o, i) => o.rotation.y = (i ? 1 : -1) * g * .6); }
    F.pose(dt, a, t === 'spread' ? { rise: .3, press: .3, off: .07 } : t === 'pluck' ? { rise: .30, press: 0, tilt: V(1.3, -1.6, 1.6), follow: .1, off: this.grip ? .10 : .06 } : t === 'cool' ? { rise: .3, press: .6 } : {});
  }
  pull(dt, a, m) {
    const F = this.F, { snd } = a, z = this.zones[this.zi], fy = a.f.y * a.span; this.slipT -= dt;
    if (m.live) {
      if (m.fresh || this.grab === undefined) this.grab = fy - this.peel * z.h; const d = Math.max(0, fy - this.grab - this.peel * z.h); snd.strain(clamp(d * 1.8), false);
      if (d > .05 && this.slipT <= 0) { const st = d * rnd(.45, .8), l = clamp(st * 7, .3, 1); this.peel += st / z.h; this.slipT = rnd(.014, .035); snd.grain('waxrip', .42 * l, { rate: rnd(.85, 1.15) }); if (Math.random() < .6) snd.grain('rip', .30 * l, { rate: rnd(.8, 1.2) }); a.buzz(8); a.sleep(st * .012); this.shape(); this.carry(); const y1 = this.spot(z, 0, Math.min(1, this.peel))[1]; F.mark(1, z.x - z.w, z.x + z.w, z.y - z.h, y1, (x, y, o) => Math.max(o, ((x - z.x) / z.w) ** 4 + ((y - z.y) / z.h) ** 4 < .92 ? 165 + 60 * noise(x * 24, y * 24) : 0)); }
      this.slow = this.peel > -.8 ? this.slow + dt : 0; if (this.slow > (a.ticklish ? 1.6 : 2.6)) { this.slow = 0; a.flinch(); a.say('Faster!'); }
      if (this.peel >= 1) { snd.strain(0); for (let i = 0; i < 5; i++) snd.grain('waxrip', .5, { delay: i * .012, rate: .8 + i * .08 }); snd.release(true); a.buzz([20, 25, 40]); a.pip(F.dots++); a.sleep(.05); a.sting(.32); this.flyT = .001; this.step = 'off'; F.wait = 1.45; this.wh.forEach(w => { if (w.zi === this.zi && w.stay) { this.put(w); } }); this.hairs.instanceMatrix.needsUpdate = true; }
    } else { this.grab = undefined; snd.strain(0); if (this.peel > -1) this.slow += dt * .3; }
  }
  carry() { // hairs ride on the underside of the sheet
    const o = V(), n = V(), E = new THREE.Euler().copy(this.sheet.rotation); for (const w of this.wh) if (w.zi === this.zi && w.on) { if (w.w > this.peel) continue; if (w.stay) { if (!w.up) { w.up = true; this.put(w); } continue; } w.off = true; this.place(w.u, w.w, .01, o, n); if (this.flyT > 0) { o.applyEuler(E).add(this.sheet.position); n.applyEuler(E); } n.y -= .35; this.put(w, o, n.normalize(), 1.05); } this.hairs.instanceMatrix.needsUpdate = true;
  }
  pluck(dt, a, m) {
    const F = this.F, { snd } = a, h = F.hit; if (!m.live) { if (this.grip) { this.put(this.grip); this.hairs.instanceMatrix.needsUpdate = true; } this.grip = null; snd.strain(0); return; }
    if (!this.grip) { let b = .30; for (const w of this.wh) if (w.on) { const d = Math.hypot(w.x + w.d.x * w.l * .5 - h.p.x, w.y + w.d.y * w.l * .5 - h.p.y); if (d < b) { b = d; this.grip = w; } } if (this.grip) { this.t0 = 0; this.gx = h.p.x; this.gy = h.p.y; snd.grain('steel', .3, { rate: 1.3 }); } else return; }
    const w = this.grip; this.t0 += dt; const d = Math.max(Math.hypot(h.p.x - this.gx, h.p.y - this.gy), (this.t0 - .3) * .5); snd.strain(clamp(d * 3), false); const at = V(w.x, w.y, this.h(w.x, w.y) - .01), dir = h.p.clone().addScaledVector(h.n, .16).sub(at); this.put(w, at, dir.clone().normalize(), clamp(dir.length() / w.l, .8, 1.5));
    if (d > .17 && this.t0 > .08) { w.on = false; this.put(w); this.grip = null; snd.strain(0); snd.grain('pluck', .9); snd.grain('spop', .28, { rate: 1.6 }); a.buzz(16); a.sleep(.02); if (Math.random() < .45) a.sting(.20); F.bit(h.p.clone().addScaledVector(h.n, .1), V(rnd(-.4, .4), .9, 1), V(.010, w.l * .5, .010), '#2a1a14'); if (!this.wh.some(w => w.on)) { a.pip(F.dots++); F.chime(a); F.wait = .8; } }
    this.hairs.instanceMatrix.needsUpdate = true;
  }
  advance(a) {
    if (this.step === 'set') { this.step = 'pull'; this.F.show(''); a.say(this.label); } else if (this.step === 'off') { if (++this.zi < this.zones.length) this.begin(); else { this.zi = this.zones.length - 1; this.step = 'pluck'; this.grip = null; this.F.show('pluck'); a.say(this.label); } } else if (this.step === 'pluck') { this.step = 'cool'; this.F.show('cool'); a.say(this.label); a.snd.grain('water', .35, { to: a.snd.roomIn }); } else { this.F.show(''); a.done(); }
  }
}
