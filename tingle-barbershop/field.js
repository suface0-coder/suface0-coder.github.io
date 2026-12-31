// What the newer jobs share: a surface z = h(x, y) seen from the front, a hand that follows the finger, loose bits, cloth.
import * as THREE from './lib/three.js';
export { THREE };
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t;
export const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, ease = (r, dt) => 1 - Math.exp(-r * dt);
export const bump = (x, y, px, py, wx, wy) => Math.exp(-(((x - px) / wx) ** 2) - (((y - py) / wy) ** 2));
const hash = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };
export const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = smooth(0, 1, x - i), v = smooth(0, 1, y - j); return mix(mix(hash(i, j), hash(i + 1, j), u), mix(hash(i, j + 1), hash(i + 1, j + 1), u), v); };
export const std = o => new THREE.MeshStandardMaterial(o), mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); return o; };
export const rod = (a, b, r1, r2, m, n = 14) => { const d = b.clone().sub(a), c = new THREE.Mesh(new THREE.CylinderGeometry(r2, r1, d.length(), n), m); c.position.copy(a).add(b).multiplyScalar(.5); c.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); return c; };
export const UP = V(0, 1, 0), OUT = V(0, 0, 1);

// the cloth everybody sits under. The shop sells other patterns
export const cloth = std({ color: '#ffffff', roughness: .95, side: THREE.DoubleSide });
export function setCloth(p) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.fillStyle = p.base; x.fillRect(0, 0, 256, 256); x.fillStyle = p.ink || p.base;
  if (p.kind === 'stripe') for (let i = 0; i < 4; i++) x.fillRect(i * 64, 0, 26, 256);
  if (p.kind === 'dot') for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { x.beginPath(); x.arc(i * 64 + 32 * (j % 2) + 16, j * 64 + 32, 13, 0, 7); x.fill(); }
  if (p.kind === 'star') for (let i = 0; i < 9; i++) { const a = (i * 97) % 256, b = (i * 151) % 256; x.beginPath(); for (let k = 0; k < 10; k++) { const t = k * .6283 - 1.57, r = k % 2 ? 7 : 17; x.lineTo(a + Math.cos(t) * r, b + Math.sin(t) * r); } x.fill(); }
  if (p.kind === 'leopard') for (let i = 0; i < 46; i++) { const a = (i * 73) % 256, b = (i * 131) % 256; x.fillStyle = p.ink; x.beginPath(); x.ellipse(a, b, 14, 11, i, 0, 5); x.fill(); x.fillStyle = p.mid; x.beginPath(); x.ellipse(a, b, 7, 5, i, 0, 7); x.fill(); }
  for (let i = 0; i < 2600; i++) { x.fillStyle = `rgba(${Math.random() < .5 ? '0,0,0' : '255,255,255'},${rnd(.07)})`; x.fillRect(rnd(256), rnd(256), 1, 3); }
  cloth.map?.dispose(); const t = cloth.map = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4, 2); cloth.needsUpdate = true;
}

const N = 96, AX0 = -2, AX1 = 2, AY0 = -2.2, AY1 = 1.8, BITS = 170;
export class Field {
  constructor() {
    this.group = new THREE.Group(); this.group.visible = false; this.hit = { p: V(), n: V(0, 0, 1) }; this.c = { x: 0, y: 0 }; this.pos = V(2.6, -4, 2); this.speed = this.acc = this.travel = this.wait = this.fast = 0; this.lift = 1; this.wasDown = false;
    this.px = new Uint8Array(N * N * 4); const t = this.map = new THREE.DataTexture(this.px, N, N, THREE.RGBAFormat); t.magFilter = t.minFilter = THREE.LinearFilter;
    this.u = { uP: { value: new THREE.Vector4(0, 0, 9, 0) }, uFlush: { value: 0 }, uMap: { value: t }, uTint: { value: new THREE.Color() } };
    this.skin = std({ vertexColors: true, roughness: .5 }); this.shade(this.skin);
    this.bits = Array.from({ length: BITS }, () => ({ l: 0, p: V(), v: V(), s: V(), a: 0, g: 4.5 })); this.bitMesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), std({ roughness: .8 }), BITS); this.bitMesh.frustumCulled = false; for (let i = 0; i < BITS; i++) this.bitMesh.setColorAt(i, new THREE.Color()); this.group.add(this.bitMesh); this.bi = 0; this.fly(0);
  }
  // skin that dents under the hand and remembers stubble (r), soreness (g) and water (b)
  shade(m) {
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, this.u);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec4 uP; varying vec3 vP;').replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvec3 q = position - uP.xyz; float gg = exp(-dot(q,q)/.10); vec3 n0 = objectNormal; objectNormal = normalize(n0 - q*uP.w*gg*1.5);').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed -= n0*uP.w*gg*.06; vP = position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uFlush; uniform sampler2D uMap; uniform vec3 uTint; varying vec3 vP; vec4 mk;')
        .replace('#include <color_fragment>', `#include <color_fragment>\nmk = texture2D(uMap, (vP.xy - vec2(${AX0}., ${AY0}))/vec2(${AX1 - AX0}., ${AY1 - AY0}.)); diffuseColor.rgb *= mix(vec3(1.), vec3(1.08,.74,.68), uFlush)*mix(vec3(1.), vec3(1.04,.56,.50), mk.g); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*.45 + uTint*.3, mk.r*.62); diffuseColor.rgb *= 1. - .25*mk.b;`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .16, mk.b);')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{ float f = 1.-clamp(dot(normalize(vViewPosition),normal),0.,1.); totalEmissiveRadiance += diffuseColor.rgb*vec3(.5,.15,.09)*(pow(f,2.2)*.7+.09); }');
    };
  }
  // f(x, y, old) gives the new 0..255 value of one channel, inside a box
  mark(ch, x0, x1, y0, y1, f) { const X = x => (x - AX0) / (AX1 - AX0) * N - .5, Y = y => (y - AY0) / (AY1 - AY0) * N - .5; for (let j = Math.max(0, Math.floor(Y(y0))); j <= Math.min(N - 1, Math.ceil(Y(y1))); j++) for (let i = Math.max(0, Math.floor(X(x0))); i <= Math.min(N - 1, Math.ceil(X(x1))); i++) { const k = (j * N + i) * 4 + ch; this.px[k] = f(AX0 + (i + .5) / N * (AX1 - AX0), AY0 + (j + .5) / N * (AY1 - AY0), this.px[k]); } this.map.needsUpdate = true; }
  worst(ch, min) { let b = -1, m = min; for (let k = 0; k < N * N; k++) if (this.px[k * 4 + ch] > m) { m = this.px[k * 4 + ch]; b = k; } return b < 0 ? null : V(AX0 + (b % N + .5) / N * (AX1 - AX0), AY0 + ((b / N | 0) + .5) / N * (AY1 - AY0)); }
  zAt(x, y) { return this.h(x, y); }
  nrm(x, y, out) { const e = .04; return out.set(this.h(x - e, y) - this.h(x + e, y), this.h(x, y - e) - this.h(x, y + e), 2 * e).normalize(); }
  reset() { this.px.fill(0); this.map.needsUpdate = true; this.bits.forEach(b => b.l = 0); this.c.x = .3; this.c.y = -.8; this.pos.set(2.6, -4, 2); this.speed = this.acc = this.travel = this.wait = this.fast = 0; this.lift = 1; this.wasDown = false; this.dots = 0; this.u.uP.value.w = 0; this.group.visible = true; }
  stop() { this.group.visible = false; }
  show(t) { this.tool = t; for (const k in this.kit) this.kit[k].visible = k === t; this.lift = 1; this.pos.set(2.6, -4, 2); this.travel = 0; this.acc = 0; }
  aim(cam, ndc) { const d = V(ndc.x, ndc.y, .5).unproject(cam).sub(cam.position).normalize(), o = cam.position, under = t => o.z + d.z * t < this.h(o.x + d.x * t, o.y + d.y * t); let t = (o.z - 1.3) / -d.z, a = t; for (let i = 0; i < 80 && !under(t); i++) { a = t; t += .06; } for (let i = 0; i < 7; i++) { const m = (a + t) / 2; under(m) ? t = m : a = m; } this.hit.p.copy(o).addScaledVector(d, t); this.nrm(this.hit.p.x, this.hit.p.y, this.hit.n); }
  // moves the hand; everything the steps need to know about this frame
  hand(dt, a, rate = 15) {
    const c = this.c, h = this.hit, px = h.p.x, py = h.p.y, fresh = a.down && !this.wasDown; if (fresh) { c.x = a.f.x; c.y = a.f.y; this.speed = 0; } if (a.down || a.hover) { c.x += (a.f.x - c.x) * ease(rate, dt); c.y += (a.f.y - c.y) * ease(rate, dt); }
    this.aim(a.cam, a.ndc(c)); const vx = fresh ? 0 : (h.p.x - px) / dt, vy = fresh ? 0 : (h.p.y - py) / dt, v = Math.hypot(vx, vy); this.speed += ((a.down ? v : 0) - this.speed) * ease(26, dt); const live = a.down && this.wait <= 0, move = live ? v * dt : 0; this.acc += move; this.travel += move; a.snd.pan(clamp(h.p.x / 1.5, -1, 1));
    const m = this.m = { fresh, live, vx, vy, v, s: this.speed, move, px, py, up: a.down === false && this.wasDown }; if (!live) this.acc = 0; this.wasDown = a.down; return m;
  }
  every(d, f) { while (this.acc > d) { this.acc -= d * rnd(.6, 1.4); f(); } }
  // throws one loose bit: s is its size on three axes
  bit(p, v, s, color, life = 1.1, g = 4.5) { const i = this.bi++ % BITS, b = this.bits[i]; b.l = life; b.p.copy(p); b.v.copy(v); b.s.copy(s); b.a = rnd(6.28); b.w = rnd(-5, 5); b.g = g; this.bitMesh.setColorAt(i, new THREE.Color(color)); this.bitMesh.instanceColor.needsUpdate = true; }
  fly(dt) { const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = V(); this.bits.forEach((b, i) => { if (b.l > 0) { b.l -= dt; b.v.y -= b.g * dt; b.p.addScaledVector(b.v, dt); b.a += b.w * dt; } Q.setFromAxisAngle(OUT, b.a); S.copy(b.s).multiplyScalar(b.l > 0 ? Math.min(1, b.l * 5) : 0); M.compose(b.p, Q, S); this.bitMesh.setMatrixAt(i, M); }); this.bitMesh.instanceMatrix.needsUpdate = true; }
  // with `view` the tool sits on the line of sight, so it covers on screen exactly what it touches
  // tools stand on the skin with local z along the handle; `tilt` leans the handle toward the hand
  pose(dt, a, { rise = .35, press = .5, tilt = null, at = null, follow = .35, off = 0, view = false } = {}) {
    const h = this.hit, rest = !a.down, T = this.kit[this.tool]; this.lift += ((rest ? 1 : 0) - this.lift) * ease(rest ? 8 : 28, dt); const eye = a.cam.position, to = view ? eye.clone().sub(h.p).normalize() : h.n, goal = (at || h.p).clone(); if (view && goal.z < -1.1) goal.addScaledVector(to, (-1.1 - goal.z) / to.z); goal.addScaledVector(to, this.lift * rise + off); if (this.wait > 0) goal.set(2.6, -4.6, 2); this.pos.lerp(goal, ease(this.wait > 0 ? 5 : rest ? 13 : 45, dt)); if (T) {
      T.position.copy(this.pos); const X = V(), Y = V(), Z = V(); if (tilt) { Z.copy(tilt).normalize().lerp(h.n, follow).normalize(); X.set(1, 0, 0).addScaledVector(Z, -Z.x).normalize(); Y.crossVectors(Z, X); } else { if (view) Z.copy(to); else Z.copy(h.n).lerp(OUT, .3).normalize(); Y.set(0, 1, 0).addScaledVector(Z, -Z.y).normalize(); X.crossVectors(Y, Z); } T.quaternion.slerp(new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z)), ease(16, dt)); }
    const u = this.u.uP.value; u.set(h.p.x, h.p.y, h.p.z, u.w + ((a.down && this.wait <= 0 ? press : 0) - u.w) * ease(20, dt)); this.fly(dt);
  }
  chime(a, n = 1) { for (let i = 0; i < n; i++) a.snd.grain('chime', .16, { to: a.snd.roomIn, jitter: 0, delay: i * .07 }); a.buzz(18); a.snd.rub(0); }
}
// a painted-on layer (foam, wax) as its own surface
export class Layer {
  constructor(nx, ny, x0, x1, y0, y1, mat) {
    Object.assign(this, { nx, ny, x0, y0, dx: (x1 - x0) / (nx - 1), dy: (y1 - y0) / (ny - 1), n: nx * ny }); for (const k of ['F', 'M', 'base', 'lump', 'zz']) this[k] = new Float32Array(this.n);
    const g = this.geo = new THREE.BufferGeometry(), pos = new Float32Array(this.n * 3), idx = []; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i; pos[k * 3] = x0 + i * this.dx; pos[k * 3 + 1] = y0 + j * this.dy; if (i && j) idx.push(k - nx - 1, k - nx, k, k - nx - 1, k, k - 1); } g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(this.n * 3), 3)); g.setIndex(idx); this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false;
  }
  xy(k) { return [this.x0 + k % this.nx * this.dx, this.y0 + (k / this.nx | 0) * this.dy]; }
  fill(h, mask) { this.total = 0; for (let k = 0; k < this.n; k++) { const [x, y] = this.xy(k); this.base[k] = h(x, y); this.F[k] = 0; this.M[k] = mask(x, y); if (this.M[k] > .6) this.total++; this.lump[k] = .42 + .62 * noise(x * 2.6, y * 2.6) + .38 * noise(x * 6.5 + 9, y * 6.5) + .10 * noise(x * 15, y * 15 + 5); } this.paint(); }
  each(x, y, r, f) { const i0 = clamp(Math.floor((x - r - this.x0) / this.dx), 0, this.nx - 1), i1 = clamp(Math.ceil((x + r - this.x0) / this.dx), 0, this.nx - 1), j0 = clamp(Math.floor((y - r - this.y0) / this.dy), 0, this.ny - 1), j1 = clamp(Math.ceil((y + r - this.y0) / this.dy), 0, this.ny - 1); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) f(j * this.nx + i, this.x0 + i * this.dx - x, this.y0 + j * this.dy - y); }
  paint() {
    const { F, base, lump, zz, nx, ny, dx, dy } = this, p = this.geo.attributes.position, q = this.geo.attributes.normal; for (let k = 0; k < this.n; k++) zz[k] = base[k] + (F[k] < .012 ? -.06 : F[k] * lump[k]);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i, a = i ? k - 1 : k, b = i < nx - 1 ? k + 1 : k, c = j ? k - nx : k, d = j < ny - 1 ? k + nx : k, X = (zz[a] - zz[b]) / (2 * dx), Y = (zz[c] - zz[d]) / (2 * dy), l = Math.hypot(X, Y, 1); p.array[k * 3 + 2] = zz[k]; q.array[k * 3] = X / l; q.array[k * 3 + 1] = Y / l; q.array[k * 3 + 2] = 1 / l; } p.needsUpdate = q.needsUpdate = true;
  }
}
