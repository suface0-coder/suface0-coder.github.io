// The guest from the portrait, lying in the chair: the same head, scaled up, read as a surface z = h(x, y) that tools can work on.
import * as THREE from './lib/three.js';
import { person } from './portrait.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const X0 = -3.3, Y0 = -3.4, ST = .04, NX = 166, NY = 196, FAR = -5, BACK = .22, SIZE = 1.80; // the seat leans back a little

export class Sitter {
  constructor(g) {
    const h = person(g), I = h.info, m = h.parts.face[0], geo = m.geometry, src = geo.attributes, n = src.position.count, sm = geo.morphAttributes.position?.[1]; this.map = m.userData.map; this.id = g.id;
    /* straighten the head: both eyes level and facing the light */
    const e = [...I.eyes].sort((a, b) => a[0] - b[0]).map(p => V(...p)), d = e[1].clone().sub(e[0]), eye = e[0].clone().add(e[1]).multiplyScalar(.5), R = new THREE.Matrix4().makeRotationX(-BACK).multiply(new THREE.Matrix4().makeRotationZ(-Math.atan2(d.y, d.x))).multiply(new THREE.Matrix4().makeRotationY(Math.atan2(d.z, d.x))), R3 = new THREE.Matrix3().setFromMatrix4(R);
    const P = this.P = new Float32Array(n * 3), N = this.N = new Float32Array(n * 3), v = V(), lp = src.lp, c = V(); let w = 0;
    for (let i = 0; i < n; i++) { v.fromBufferAttribute(src.position, i); if (sm) { v.x += sm.getX(i) * .3; v.y += sm.getY(i) * .3; v.z += sm.getZ(i) * .3; } v.sub(eye).applyMatrix4(R); P.set([v.x, v.y, v.z], i * 3); v.set(src.normal.getX(i), src.normal.getY(i), src.normal.getZ(i)).normalize().applyMatrix3(R3); N.set([v.x, v.y, v.z], i * 3); if (lp.getX(i) > .8 && N[i * 3 + 2] > .3) { c.x += P[i * 3]; c.y += P[i * 3 + 1]; w++; } }
    c.multiplyScalar(1 / Math.max(1, w)); const S = this.S = SIZE / -c.y; let tip = -1, tz = -9; for (let i = 0; i < n; i++) if (Math.abs(P[i * 3] - c.x) < .02 && P[i * 3 + 1] > c.y + .012 && P[i * 3 + 1] < 0 && P[i * 3 + 2] > tz) { tz = P[i * 3 + 2]; tip = i; }
    const oz = tz * S - .62; for (let i = 0; i < n; i++) { P[i * 3] = (P[i * 3] - c.x) * S; P[i * 3 + 1] = (P[i * 3 + 1] - c.y) * S + .5; P[i * 3 + 2] = P[i * 3 + 2] * S - oz; }
    this.noseY = P[tip * 3 + 1]; this.eyeY = .5 + SIZE; this.place = (x, y, z, o) => { o.set(x, y, z).sub(eye).applyMatrix4(R); return o.set((o.x - c.x) * S, (o.y - c.y) * S + .5, o.z * S - oz); }; this.R3 = R3;
    const b = h.parts.body?.[0], keep = []; if (b) { const s = b.geometry.attributes, k = s.position.count, BP = new Float32Array(k * 3), BN = new Float32Array(k * 3); for (let i = 0; i < k; i++) { this.place(s.position.getX(i), s.position.getY(i), s.position.getZ(i), v); BP.set([v.x, v.y, v.z], i * 3); v.set(s.normal.getX(i), s.normal.getY(i), s.normal.getZ(i)).normalize().applyMatrix3(R3); BN.set([v.x, v.y, v.z], i * 3); } const q = b.geometry.index.array; for (let t = 0; t < q.length; t += 3) if (Math.max(BP[q[t] * 3 + 1], BP[q[t + 1] * 3 + 1], BP[q[t + 2] * 3 + 1]) > -4.2 && Math.max(Math.abs(BP[q[t] * 3]), Math.abs(BP[q[t + 1] * 3]), Math.abs(BP[q[t + 2] * 3])) < 1.9) keep.push(q[t], q[t + 1], q[t + 2]); this.B = { P: BP, N: BN, ix: keep, src: s }; this.neckMap = b.userData.map; }
    this.raster(P, geo.index.array, src); this.soften(); this.marks(); this.geo = this.shell(P, N, geo.index, src); if (this.B) this.neck = this.shell(this.B.P, this.B.N, this.B.ix, this.B.src);
  }
  raster(P, ix, src) {
    const Z = this.Z = new Float32Array(NX * NY).fill(FAR * 2), A = this.A = Array.from({ length: 6 }, () => new Float32Array(NX * NY)), C = src.color, U = src.uv, L = src.lp, on = this.seen = new Uint8Array(NX * NY), at = i => [U.getX(i), U.getY(i), L.getX(i), C.getX(i), C.getY(i), C.getZ(i)];
    const paint = (P, ix, skin) => { for (let t = 0; t < ix.length; t += 3) {
      const [i, j, k] = [ix[t], ix[t + 1], ix[t + 2]], ax = P[i * 3], ay = P[i * 3 + 1], az = P[i * 3 + 2], bx = P[j * 3], by = P[j * 3 + 1], bz = P[j * 3 + 2], cx = P[k * 3], cy = P[k * 3 + 1], cz = P[k * 3 + 2], D = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay); if (D < 1e-7) continue; // faces away
      const x0 = Math.max(0, Math.ceil((Math.min(ax, bx, cx) - X0) / ST)), x1 = Math.min(NX - 1, Math.floor((Math.max(ax, bx, cx) - X0) / ST)), y0 = Math.max(0, Math.ceil((Math.min(ay, by, cy) - Y0) / ST)), y1 = Math.min(NY - 1, Math.floor((Math.max(ay, by, cy) - Y0) / ST)); let q = null;
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const X = X0 + x * ST, Y = Y0 + y * ST, b = ((X - ax) * (cy - ay) - (cx - ax) * (Y - ay)) / D, c = ((bx - ax) * (Y - ay) - (X - ax) * (by - ay)) / D, a = 1 - b - c; if (a < -1e-4 || b < -1e-4 || c < -1e-4) continue; const z = a * az + b * bz + c * cz, o = y * NX + x; if (z <= Z[o]) continue; Z[o] = z; on[o] = skin; if (skin > 1) continue; q = q || [at(i), at(j), at(k)]; for (let u = 0; u < 6; u++) A[u][o] = a * q[0][u] + b * q[1][u] + c * q[2][u]; }
    } }; paint(P, ix, 1); if (this.B) paint(this.B.P, this.B.ix, 2);
    for (let x = 0; x < NX; x++) for (let y = NY - 2; y >= 0; y--) { const o = y * NX + x; if (on[o] === 2) for (const a of A) a[o] = a[o + NX]; } // the neck continues the colours of the face
    /* what the chin hides becomes a slope down to the throat; past the outline the surface drops away */
    const grow = (k, all) => { const step = (o, p, l) => { const z = Z[p] - k * ST * l; if (z > Z[o] + 1e-6 && Z[p] > FAR && (all || on[o])) { Z[o] = z; for (const a of A) a[o] = a[p]; } }; for (let r = 0; r < 2; r++) { for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++) { const o = y * NX + x; if (x) step(o, o - 1, 1); if (y) { step(o, o - NX, 1); if (x) step(o, o - NX - 1, 1.414); if (x < NX - 1) step(o, o - NX + 1, 1.414); } } for (let y = NY - 1; y >= 0; y--) for (let x = NX - 1; x >= 0; x--) { const o = y * NX + x; if (x < NX - 1) step(o, o + 1, 1); if (y < NY - 1) { step(o, o + NX, 1); if (x) step(o, o + NX - 1, 1.414); if (x < NX - 1) step(o, o + NX + 1, 1.414); } } } };
    grow(2.2, false); grow(6, true); for (let o = 0; o < Z.length; o++) if (Z[o] < FAR) Z[o] = FAR;
    for (let r = 0; r < 2; r++) { const B = Z.slice(); for (let y = 1; y < NY - 1; y++) for (let x = 1; x < NX - 1; x++) { const o = y * NX + x; Z[o] = B[o] * .4 + (B[o - 1] + B[o + 1] + B[o - NX] + B[o + NX]) * .15; } }
  }
  soften() { for (const Z of this.A) for (let r = 0; r < 3; r++) { const B = Z.slice(); for (let y = 1; y < NY - 1; y++) for (let x = 1; x < NX - 1; x++) { const o = y * NX + x; if (B[o] && B[o - 1] && B[o + 1] && B[o - NX] && B[o + NX]) Z[o] = B[o] * .3 + (B[o - 1] + B[o + 1] + B[o - NX] + B[o + NX]) * .175; } } }
  get(a, x, y) { const u = clamp((x - X0) / ST, 0, NX - 1.001), v = clamp((y - Y0) / ST, 0, NY - 1.001), i = u | 0, j = v | 0, f = u - i, g = v - j, k = j * NX + i; return (a[k] * (1 - f) + a[k + 1] * f) * (1 - g) + (a[k + NX] * (1 - f) + a[k + NX + 1] * f) * g; }
  h(x, y) { return this.get(this.Z, x, y); }
  lip(x, y) { return this.get(this.A[2], x, y); }
  // where the mouth and the outline of the jaw are
  marks() {
    let lo = 9, hi = -9, w = 0; for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) if (this.A[2][j * NX + i] > .5) { const x = X0 + i * ST, y = Y0 + j * ST; if (Math.abs(y - .5) > .8) continue; w = Math.max(w, Math.abs(x)); lo = Math.min(lo, y); hi = Math.max(hi, y); } this.mouth = w || .7; this.lipLo = lo; this.lipHi = hi;
    this.edge = Array.from({ length: NY }, (_, j) => { let a = 0; for (let i = 0; i < NX; i++) if (this.seen[j * NX + i]) { const x = Math.abs(X0 + i * ST); if (x > a && x < 2.7) a = x; } return a; });
    let b = 9; for (let y = lo - .1; y > -2.2; y -= ST) { const s = this.h(0, y) - this.h(0, y - .2); if (s > .22) { b = y; break; } } this.chin = b === 9 ? -.95 : b;
  }
  // the head itself. Under the chin it follows the working surface, so foam and skin always meet
  shell(P0, N0, ix, src) {
    const g = new THREE.BufferGeometry(), P = P0.slice(), N = N0.slice(), n = P.length / 3, v = V(); for (let i = 0; i < n; i++) { const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]; if (Math.abs(x) > 3 || y < -3.2 || y > .4 || N[i * 3 + 2] < -.35) continue; const h = this.h(x, y); if (h - z > .03 && h - z < 2.4 && z > -3.2 && Math.abs(x) < 2.1) { P[i * 3 + 2] = h - .004; const e = .05; v.set(this.h(x - e, y) - this.h(x + e, y), this.h(x, y - e) - this.h(x, y + e), 2 * e).normalize(); N.set([v.x, v.y, v.z], i * 3); } }
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', src.uv); g.setAttribute('color', src.color); g.setIndex(ix); return g;
  }
  // short hair and brows around the face, from the portrait
  around() { // read right after loading, while the portrait still holds this guest
    if (['dj', 'golem'].includes(this.id)) return []; const h = person({ id: this.id }), out = []; const v = V(); for (const n of ['neat', 'both']) { const m = h.parts[n]?.[0]; if (!m) continue; const s = m.geometry.attributes, k = s.position.count, P = new Float32Array(k * 3), N = new Float32Array(k * 3); for (let i = 0; i < k; i++) { this.place(s.position.getX(i), s.position.getY(i), s.position.getZ(i), v); P.set([v.x, v.y, v.z], i * 3); v.set(s.normal.getX(i), s.normal.getY(i), s.normal.getZ(i)).applyMatrix3(this.R3); N.set([v.x, v.y, v.z], i * 3); } const q = m.geometry.index.array, ix = []; for (let t = 0; t < q.length; t += 3) { let ok = true; for (let u = 0; u < 3; u++) if (P[q[t + u] * 3 + 1] < 2.0) ok = false; if (ok) ix.push(q[t], q[t + 1], q[t + 2]); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', s.uv); if (s.color) g.setAttribute('color', s.color); g.setIndex(ix); out.push({ g, map: m.userData.map, col: m.userData.color }); } return out;
  }
}
let kept = null; export const seat = g => kept?.id === g.id ? kept : (kept = new Sitter(g));
// everything else in the shop uses this guest's real colours too
export function match(v) {
  const I = person(v.guest).info, L = v.look, C = h => new THREE.Color(h), t = C(['golem'].includes(v.guest.id) ? I.limb : I.tone), H = {}; t.getHSL(H); const s = c => '#' + c.getHexString();
  L.skin = s(t); const cool = { alien: '#4fae6c', golem: '#857d74' }[v.guest.id]; L.rosy = s(cool ? C(cool) : t.clone().multiply(C('#f2b8ab'))); L.limb = s(C(I.limb)); const dim = ([a, b]) => [a, s(C(b).lerp(C(a), .42))]; v.guest.hair = dim(I.hair); v.guest.whisk = dim(I.whisk); [L.hairA, L.hairB] = v.guest.hair;
}
export { smooth, mix };
