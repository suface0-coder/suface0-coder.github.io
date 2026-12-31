// The shave: lather, razor, warm towel. The camera never moves.
import * as THREE from './lib/three.js';
import { cloth as drapeCloth } from './field.js';
import { seat } from './chair.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t;
const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, ease = (r, dt) => 1 - Math.exp(-r * dt);
const bump = (x, y, px, py, wx, wy) => Math.exp(-(((x - px) / wx) ** 2) - (((y - py) / wy) ** 2));

const hash = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };
const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = smooth(0, 1, x - i), v = smooth(0, 1, y - j); return mix(mix(hash(i, j), hash(i + 1, j), u), mix(hash(i, j + 1), hash(i + 1, j + 1), u), v); };

// who is lying here: a guest's own head (chair.js), read as a surface
let G = null; export const setFace = g => { G = seat(g); return G; }; export const sitter = () => G;
export const H = (x, y) => G ? G.h(x, y) : 0;
const normalAt = (x, y, out) => { const e = .03; return out.set(H(x - e, y) - H(x + e, y), H(x, y - e) - H(x, y + e), 2 * e).normalize(); };
export const lips = (x, y) => smooth(.18, .55, G.lip(x, y));
export function beard(x, y) { // 0..1, where hair grows
  const a = Math.abs(x) + .10 * noise(y * 3.5, 2) + .04 * noise(y * 11, 7), k = (G.noseY - .5) / 1.12, my = (G.lipLo + G.lipHi) / 2, mh = (G.lipHi - G.lipLo) / 2, top = .5 + (mix(.56, .50, smooth(.3, 1.0, a)) + .07 * noise(a * 6, 4)) * k, side = Math.min(1.86, G.edge[clamp(Math.round((y + 3.4) / .04), 0, 195)] - .10);
  return smooth(top, top - .12, y) * smooth(-1.92, -1.66, y) * smooth(side, side - .30, a) * (1 - smooth(1.16, .94, Math.hypot(x / (G.mouth * 1.04), (y - my) / (mh * 1.12)))) * (1 - bump(a, y, .1, .5 + .82 * k, .42, .10));
}

// skin colour at a point of the face
export const tone = {};
tone.palette = L => { const C = h => new THREE.Color(h); return { skin: C(L.skin), rosy: C(L.rosy), dark: C(L.dark), lip: L.lip ? C(L.lip) : C(L.rosy).lerp(C(L.deep), .5), ink: C('#1b1016') }; };
// can this point be seen from the chair-side camera, upright or landscape, and is it above the neck strip
function reach(x, y) {
  if (y < -2.10 + .16 * x * x) return false; if (y > -.9) return true; const z = H(x, y) + .02;
  for (const cy of [0, .3]) for (let t = .6; t < .985; t += .025) if (mix(4.1, z, t) < H(x * t, mix(cy, y, t))) return false; return true;
}

const X0 = -1.95, X1 = 1.95, Y0 = -2.1, Y1 = 1.45, NX = 104, NY = 96, dx = (X1 - X0) / (NX - 1), dy = (Y1 - Y0) / (NY - 1);
export class Shave {
  constructor() {
    const g = this.group = new THREE.Group(); g.visible = false; this.hit = { p: V(), n: V(0, 0, 1) };
    this.u = { uP: { value: new THREE.Vector4(0, 0, 9, 0) }, uFlush: { value: 0 }, uStub: { value: null }, uTint: { value: new THREE.Vector4(1, 1, 1, .5) } };
    this.S = new Uint8Array(NX * NY); const st = this.stub = new THREE.DataTexture(this.S, NX, NY, THREE.RedFormat); st.magFilter = st.minFilter = THREE.LinearFilter; st.unpackAlignment = 1; this.u.uStub.value = st;
    /* skin */
    this.skinMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5 });
    this.skinMat.onBeforeCompile = s => {
      Object.assign(s.uniforms, this.u);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec4 uP; varying vec3 vP;')
        .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvec3 q = position - uP.xyz; float gg = exp(-dot(q,q)/.10); vec3 n0 = objectNormal; objectNormal = normalize(n0 - q*uP.w*gg*1.5);')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed -= n0*uP.w*gg*.06; vP = position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uFlush; uniform sampler2D uStub; uniform vec4 uTint; varying vec3 vP;`)
        .replace('#include <color_fragment>', `#include <color_fragment>\ndiffuseColor.rgb *= mix(vec3(1.), vec3(1.08,.74,.68), uFlush);\n{ vec2 q = (vP.xy - vec2(${X0}, ${Y0})) / vec2(${X1 - X0}, ${(Y1 - Y0).toFixed(3)}); float s = q.x>0.&&q.x<1.&&q.y>0.&&q.y<1. ? texture2D(uStub, q).r : 0.; diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*.45 + uTint.rgb*.30, s*uTint.a); }`)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{ float f = 1.-clamp(dot(normalize(vViewPosition),normal),0.,1.); totalEmissiveRadiance += diffuseColor.rgb*vec3(.45,.15,.10)*(pow(f,2.2)*.45+.07); }');
    };
    this.face = new THREE.Mesh(new THREE.BufferGeometry(), this.skinMat); this.face.frustumCulled = false; g.add(this.face); this.neckMat = this.skinMat.clone(); this.neckMat.onBeforeCompile = this.skinMat.onBeforeCompile; this.neckMesh = new THREE.Mesh(new THREE.BufferGeometry(), this.neckMat); this.neckMesh.frustumCulled = false; g.add(this.neckMesh); this.hairMat = new THREE.MeshStandardMaterial({ roughness: .55, side: THREE.DoubleSide, alphaTest: .45, vertexColors: true }); this.locks = new THREE.Group(); g.add(this.locks);
    /* foam: its own surface whose thickness is painted on and scraped off */
    this.F = new Float32Array(NX * NY); this.M = new Float32Array(NX * NY); this.lump = new Float32Array(NX * NY); this.base = new Float32Array(NX * NY); this.zz = new Float32Array(NX * NY);
    const fg = this.foamGeo = new THREE.BufferGeometry(), pos = new Float32Array(NX * NY * 3), idx = [];
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const k = j * NX + i; pos[k * 3] = X0 + i * dx; pos[k * 3 + 1] = Y0 + j * dy; if (i && j) idx.push(k - NX - 1, k - NX, k, k - NX - 1, k, k - 1); }
    fg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); fg.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(pos.length), 3)); fg.setAttribute('th', new THREE.BufferAttribute(this.F, 1)); fg.setIndex(idx);
    const fm = new THREE.MeshStandardMaterial({ color: '#fffaf2', roughness: .8, emissive: '#8a6f68', emissiveIntensity: .30 }); this.foamMat = fm.clone(); fm.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float th; varying float vT;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvT = th;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vT;').replace('#include <color_fragment>', '#include <color_fragment>\nif (vT < .004) discard;'); }; this.foam = new THREE.Mesh(fg, fm); this.foam.frustumCulled = false; g.add(this.foam);
    /* whiskers */
    this.max = 4600; const hg = new THREE.ConeGeometry(.0075, 1, 3, 1).translate(0, .5, 0);
    this.hairs = new THREE.InstancedMesh(hg, new THREE.MeshStandardMaterial({ roughness: .75 }), this.max); this.hairs.frustumCulled = false; g.add(this.hairs);
    this.bits = Array.from({ length: 90 }, () => ({ l: 0, p: V(), v: V(), foam: false }));
    this.bitMesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ roughness: .85 }), 90); this.bitMesh.frustumCulled = false; g.add(this.bitMesh);
    /* cape, neck strip and the towel resting on the eyes */
    const cloth = c => new THREE.MeshStandardMaterial({ color: c, roughness: .95, side: THREE.DoubleSide });
    this.capeGeo = new THREE.PlaneGeometry(9, 3.4, 120, 40); this.cape = new THREE.Mesh(this.capeGeo, drapeCloth); this.stripGeo = new THREE.PlaneGeometry(4.2, .34, 90, 10); this.strip = new THREE.Mesh(this.stripGeo, cloth('#fff4e4'));
    this.restGeo = new THREE.PlaneGeometry(6.4, 2.6, 110, 50); this.rest = new THREE.Mesh(this.restGeo, cloth('#fff4e6')); g.add(this.cape, this.strip, this.rest);
    this.tools();
  }
  drape() {
    const dz = clamp(H(0, -2.3) + 1.02, -1.4, .7), ey = G.eyeY - .36, soft = (x, y) => { let m = -3; for (const [a, b] of [[0, 0], [.3, 0], [-.3, 0], [0, .3], [0, -.3], [.2, .2], [-.2, .2], [.2, -.2], [-.2, -.2]]) m = Math.max(m, H(x + a, y + b) - (a || b ? .05 : 0)); return m; };
    let p = this.capeGeo.attributes.position; for (let j = 0; j <= 40; j++) for (let i = 0; i <= 120; i++) { const x = -4.5 + i * .075, t = j / 40, y = -2.42 + .16 * x * x * smooth(2.2, 0, Math.abs(x)) + .52 * smooth(.8, 1.7, Math.abs(x)) - .25 * smooth(2.2, 4, Math.abs(x)) - t * 3.4; p.setXYZ(j * 121 + i, x, y, dz - .80 + .35 * smooth(.8, 1.5, Math.abs(x)) - .24 * x * x * smooth(3.5, 0, Math.abs(x)) - .5 * smooth(1.6, 4, Math.abs(x)) + .50 * Math.sqrt(t) + .045 * Math.sin(x * 5 + t * 3) * t * 2 + .03 * Math.sin(x * 11 - t * 5) * t); }
    this.capeGeo.computeVertexNormals(); p.needsUpdate = true;
    p = this.stripGeo.attributes.position; let nw = 2; for (let j = 30; j < 52; j++) if (G.edge[j]) nw = Math.min(nw, G.edge[j]); nw += .06; for (let j = 0; j <= 10; j++) for (let i = 0; i <= 90; i++) { const x = nw * (i / 45 - 1), t = j / 10, y = -2.20 + .16 * x * x - t * .36; p.setXYZ(j * 91 + i, x, y, Math.max(H(x, y), -2.6) + .05 + .06 * Math.sin(t * Math.PI)); }
    this.stripGeo.computeVertexNormals(); p.needsUpdate = true;
    p = this.restGeo.attributes.position; for (let j = 0; j <= 50; j++) for (let i = 0; i <= 110; i++) { const x = -2.05 + i * 4.1 / 110, t = j / 50, y = ey + 2.6 - t * 2.6 + .05 * Math.sin(x * 2.1 + 1) + .02 * x * x, e = smooth(0, .09, 1 - t); p.setXYZ(j * 111 + i, x, y, Math.max(soft(x, Math.min(y, 4.2)), -1.2 - .55 * Math.max(0, Math.abs(x) - 1.6)) + .06 + .12 * e + .03 * Math.sin(y * 9 + x * 1.3) + .02 * Math.sin(y * 17 - x * 2)); }
    this.restGeo.computeVertexNormals(); p.needsUpdate = true;
  }
  tools() {
    const wood = new THREE.MeshStandardMaterial({ color: '#8c2f33', roughness: .3 }), steel = new THREE.MeshStandardMaterial({ color: '#e6edf1', roughness: .18, metalness: .3 }), ivory = new THREE.MeshStandardMaterial({ color: '#f3dfb8', roughness: .4 }), gold = new THREE.MeshStandardMaterial({ color: '#e0a83c', roughness: .3, metalness: .3 });
    const cyl = (a, b, r1, r2, m) => { const d = b.clone().sub(a), c = new THREE.Mesh(new THREE.CylinderGeometry(r2, r1, d.length(), 16), m); c.position.copy(a).add(b).multiplyScalar(.5); c.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); return c; };
    /* brush: local z is the handle, bristles end at the origin */
    const br = this.brush = new THREE.Group(), n = 900, m = new THREE.Matrix4(), q = new THREE.Quaternion();
    const bris = new THREE.InstancedMesh(new THREE.CylinderGeometry(.006, .012, 1, 3).translate(0, .5, 0), new THREE.MeshStandardMaterial({ color: '#ecd9bd', roughness: 1 }), n);
    for (let i = 0; i < n; i++) { const r = Math.sqrt(i / n), a = i * 2.39996, root = V(Math.cos(a) * r * .17, Math.sin(a) * r * .17, .72), end = V(Math.cos(a) * r * .37, Math.sin(a) * r * .37, .02 + r * r * .20 + rnd(.03)), d = end.sub(root), l = d.length(); q.setFromUnitVectors(V(0, 1, 0), d.normalize()); m.compose(root, q, V(1, l, 1)); bris.setMatrixAt(i, m); bris.setColorAt(i, new THREE.Color('#f7ead6').lerp(new THREE.Color('#8d7462'), smooth(.25, .65, Math.random()) * .55)); }
    bris.frustumCulled = false; this.dab = new THREE.Mesh(new THREE.SphereGeometry(.36, 20, 12), this.foamMat); this.dab.scale.set(1, 1, .4); this.dab.position.z = .13;
    br.add(bris, this.dab, cyl(V(0, 0, .68), V(0, 0, .84), .21, .20, gold), cyl(V(0, 0, .84), V(0, 0, 1.5), .19, .13, wood), cyl(V(0, 0, 1.5), V(0, 0, 2.1), .13, .23, wood));
    /* razor: the edge is on local x, it travels down */
    const rz = this.razor = new THREE.Group(), shape = new THREE.Shape(); shape.moveTo(-.42, 0); shape.lineTo(.40, 0); shape.lineTo(.46, .27); shape.lineTo(-.36, .30); shape.quadraticCurveTo(-.45, .2, -.42, 0);
    const blade = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: .012, bevelEnabled: true, bevelSize: .008, bevelThickness: .008, bevelSegments: 2 }), steel), head = new THREE.Group(); head.add(blade, cyl(V(-.38, .30, .01), V(.62, .27, .01), .026, .030, steel));
    this.load = new THREE.Mesh(new THREE.SphereGeometry(.36, 20, 12), this.foamMat); this.load.position.set(0, .05, .07); head.add(this.load); head.rotation.x = .62; rz.add(head, cyl(V(.56, .24, .19), V(.80, .16, .28), .03, .045, gold), cyl(V(.78, .17, .27), V(2.3, -1.4, 1.2), .065, .085, ivory));
    /* towel */
    const c = document.createElement('canvas'); c.width = 64; c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#fff6e8'; x.fillRect(0, 0, 64, 64); x.fillStyle = '#e5405a'; x.fillRect(0, 12, 64, 6); x.fillStyle = '#1f8a96'; x.fillRect(0, 22, 64, 3); for (let i = 0; i < 700; i++) { x.fillStyle = `rgba(120,80,60,${rnd(.10)})`; x.fillRect(rnd(64), rnd(64), 1, 2); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const tg = new THREE.BoxGeometry(1.25, .85, .20, 24, 18, 4), p = tg.attributes.position;
    for (let i = 0; i < p.count; i++) { const a = p.getX(i) / .625, b = p.getY(i) / .425, e = Math.max(0, a ** 6 + b ** 6 - .5); p.setZ(i, p.getZ(i) * (1 - .5 * clamp(e)) - .10 * a * a + .02 * Math.sin(a * 7 + b * 3)); p.setX(i, p.getX(i) * (1 - .05 * b * b)); p.setY(i, p.getY(i) * (1 - .07 * a * a)); }
    tg.computeVertexNormals(); this.towel = new THREE.Group(); const tm = new THREE.Mesh(tg, new THREE.MeshStandardMaterial({ map: t, roughness: 1 })); tm.position.z = .12; this.towel.add(tm);
    for (const o of [br, rz, this.towel]) { o.visible = false; this.group.add(o); }
  }
  // a new customer sits down
  start(v) {
    const g = v.guest, C = h => new THREE.Color(h), c = C('#fff'), W = g.whisk || g.hair, F = setFace(g);
    this.face.geometry = F.geo; this.skinMat.map = F.map; this.neckMat.roughness = this.skinMat.roughness = .56; this.skinMat.needsUpdate = true; this.neckMesh.visible = !!F.neck; if (F.neck) { this.neckMesh.geometry = F.neck; this.neckMat.map = F.neckMap; this.neckMat.needsUpdate = true; } this.locks.clear(); for (const l of F.near || (F.near = F.around())) { const m = this.hairMat.clone(); m.map = l.map; m.color.copy(l.col); const o = new THREE.Mesh(l.g, m); o.frustumCulled = false; this.locks.add(o); }
    this.drape(); const hc = new THREE.Color(W[0]); this.u.uTint.value.set(hc.r, hc.g, hc.b, .62);
    this.total = 0; for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const k = j * NX + i, x = X0 + i * dx, y = Y0 + j * dy; this.base[k] = H(x, y); this.F[k] = 0; let m = 0; for (const [a, b] of [[0, 0], [.09, 0], [-.09, 0], [0, .09], [0, -.09]]) m = Math.max(m, beard(x + a, y + b)); this.M[k] = m > .02 && reach(x, y) ? m * (1 - lips(x, y)) : 0; if (this.M[k] > .6) this.total++; this.S[k] = (this.M[k] > 0) * 255 * beard(x, y) * (.75 + rnd(.25)); this.lump[k] = .42 + .62 * noise(x * 2.6, y * 2.6) + .38 * noise(x * 6.5 + 9, y * 6.5) + .10 * noise(x * 15, y * 15 + 5); }
    const len = g.shave.len, d = V(), n = V(), q = new THREE.Quaternion(), m = new THREE.Matrix4(); this.wh = []; this.len = len;
    for (let t = 0; t < 40000 && this.wh.length < this.max; t++) {
      const x = rnd(-1.7, 1.7), y = rnd(-1.9, 1.15), b = beard(x, y); if (b < .05 || Math.random() > b * (g.shave.patchy ? .35 + .65 * (Math.sin(x * 4 + 1) * Math.sin(y * 5) > 0) : 1)) continue; if (!reach(x, y)) continue;
      normalAt(x, y, n); d.copy(n).multiplyScalar(.55).add(V(x * .12 + rnd(-.25, .25), -.75 + rnd(-.25, .25), 0)).normalize(); q.setFromUnitVectors(V(0, 1, 0), d); const l = len * rnd(.65, 1.25); m.compose(V(x, y, H(x, y) - .01), q, V(1, l, 1)); const i = this.wh.length; this.hairs.setMatrixAt(i, m); this.wh.push({ x, y, l, on: true }); this.hairs.setColorAt(i, c.set(W[0]).lerp(C(W[1]), rnd(.75)));
    }
    this.hairs.count = this.left = this.wh.length; this.hairs.instanceMatrix.needsUpdate = true; this.hairs.instanceColor.needsUpdate = true; this.hairCol = W[0]; this.stub.needsUpdate = true;
    this.bits.forEach(b => b.l = 0); this.step = 'lather'; this.c = { x: .3, y: -1.2 }; this.pos = V(2.6, -4, 2); this.speed = 0; this.acc = 0; this.travel = 0; this.lift = 1; this.loaded = 0; this.fast = 0; this.cover = 0; this.wipe = 0; this.wait = 0; this.wasDown = false;
    this.show('brush'); this.group.visible = true; this.paint();
  }
  // where work is left, so the ring can point at it
  todo() {
    if (this.wait > 0) return null; let x, y;
    if (this.tool === 'razor') { if (this.left > this.wh.length * .25) return null; const w = this.wh.find(w => w.on); if (w) { x = w.x; y = w.y; } else { const k = this.F.findIndex((f, k) => this.M[k] > .6 && f > .012); if (k < 0) return null; x = X0 + k % NX * dx; y = Y0 + (k / NX | 0) * dy; } }
    else if (this.tool === 'brush') { if (this.cover < .7) return null; const k = this.F.findIndex((f, k) => this.M[k] > .6 && f <= .06); if (k < 0) return null; x = X0 + k % NX * dx; y = Y0 + (k / NX | 0) * dy; }
    else { const k = this.F.findIndex(f => f > .02); if (this.wipe < 3 || k < 0) return null; x = X0 + k % NX * dx; y = Y0 + (k / NX | 0) * dy; }
    return V(x, y, H(x, y));
  }
  get label() { return { brush: 'Lather', razor: 'Shave', towel: 'Wipe' }[this.tool]; }
  zAt(x, y) { return H(x, y); }
  stop() { this.group.visible = false; }
  show(t) { this.tool = t; for (const k of ['brush', 'razor', 'towel']) this[k].visible = k === t; this.lift = 1; }
  paint() {
    const { F, base, lump, zz } = this, pos = this.foamGeo.attributes.position, nor = this.foamGeo.attributes.normal;
    for (let k = 0; k < F.length; k++) zz[k] = base[k] + (F[k] < .012 ? -.05 : F[k] * lump[k]);
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const k = j * NX + i, a = i ? k - 1 : k, b = i < NX - 1 ? k + 1 : k, c = j ? k - NX : k, d = j < NY - 1 ? k + NX : k, nx = (zz[a] - zz[b]) / (2 * dx), ny = (zz[c] - zz[d]) / (2 * dy), l = Math.hypot(nx, ny, 1); pos.array[k * 3 + 2] = zz[k]; nor.array[k * 3] = nx / l; nor.array[k * 3 + 1] = ny / l; nor.array[k * 3 + 2] = 1 / l; }
    pos.needsUpdate = nor.needsUpdate = this.foamGeo.attributes.th.needsUpdate = true;
  }
  each(x, y, rx, ry, f) { const i0 = clamp(Math.floor((x - rx - X0) / dx), 0, NX - 1), i1 = clamp(Math.ceil((x + rx - X0) / dx), 0, NX - 1), j0 = clamp(Math.floor((y - ry - Y0) / dy), 0, NY - 1), j1 = clamp(Math.ceil((y + ry - Y0) / dy), 0, NY - 1); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) f(j * NX + i, X0 + i * dx - x, Y0 + j * dy - y); }
  fling(n, foam, v) { for (let i = 0; i < n; i++) { const b = this.bits.find(b => b.l <= 0); if (!b) return; b.l = 1.1; b.r = foam ? rnd(.02, .05) : rnd(.008, .016); b.foam = foam; b.p.copy(this.hit.p).add(V(rnd(-.35, .35), 0, .06)); b.v.set(rnd(-.4, .4) + v.x * .1, rnd(-.3, .3) + v.y * .1, rnd(.3, .9)); this.bitMesh.setColorAt(this.bits.indexOf(b), new THREE.Color(foam ? '#fffaf2' : this.hairCol)); } this.bitMesh.instanceColor && (this.bitMesh.instanceColor.needsUpdate = true); }
  aim(cam, ndc) { const d = V(ndc.x, ndc.y, .5).unproject(cam).sub(cam.position).normalize(), o = cam.position; const under = t => o.z + d.z * t < H(o.x + d.x * t, o.y + d.y * t); let t = (o.z - 1.1) / -d.z, a = t; for (let i = 0; i < 60 && !under(t); i++) { a = t; t += .08; } for (let i = 0; i < 7; i++) { const m = (a + t) / 2; under(m) ? t = m : a = m; } this.hit.p.copy(o).addScaledVector(d, t); normalAt(this.hit.p.x, this.hit.p.y, this.hit.n); }

  // api: { snd, cam, ndc(cur), f, down, hover, ticklish, dry, flinch(), sleep(v), buzz(p), say(t), pip(i), done() }
  update(dt, a) {
    const { snd } = a, c = this.c, px = this.hit.p.x, py = this.hit.p.y, heavy = this.tool === 'razor' ? 17 : 13;
    if (a.down && !this.wasDown) { c.x = a.f.x; c.y = a.f.y; this.speed = 0; }
    if (a.down || a.hover) { c.x += (a.f.x - c.x) * ease(heavy, dt); c.y += (a.f.y - c.y) * ease(heavy, dt); }
    this.aim(a.cam, a.ndc(c)); const h = this.hit, fresh = a.down && !this.wasDown, vx = fresh ? 0 : (h.p.x - px) / dt, vy = fresh ? 0 : (h.p.y - py) / dt, v = Math.hypot(vx, vy); this.speed += ((a.down ? v : 0) - this.speed) * ease(26, dt); const s = this.speed, move = a.down ? v * dt : 0; this.acc += move; this.travel += move;
    if (snd) snd.pan(clamp(h.p.x / 1.5, -1, 1)); let press = 0;
    if (this.wait > 0) { this.wait -= dt; if (this.wait <= 0) this.advance(a); }

    if (a.down && this.wait <= 0) {
      const steps = fresh ? 1 : Math.max(1, Math.ceil(v * dt / .05)), trail = f => { for (let i = 1; i <= steps; i++) f(fresh ? h.p.x : mix(px, h.p.x, i / steps), fresh ? h.p.y : mix(py, h.p.y, i / steps)); }; // everything the tool passed over since the last frame counts, at once
      if (this.tool === 'brush') {
        press = .5; trail((X, Y) => this.each(X, Y, .5, .5, (k, x, y) => { const t = .15 * this.M[k]; if (t > this.F[k] && x * x + y * y < .137) this.F[k] = t; }));
        snd.rub(s * .8, 'foam'); while (this.acc > .16) { this.acc -= .16 * rnd(.6, 1.4); snd.grain('lather', .22 + .13 * clamp(s / 3), { rate: rnd(.85, 1.2) }); if (Math.random() < .4) snd.grain('fluff', .12, { rate: 1.4 }); }
        let n = 0; for (let k = 0; k < this.F.length; k++) if (this.M[k] > .6 && this.F[k] > .06) n++; this.cover = n / this.total; a.sleep(move * .0032);
        if (n >= this.total - 4) { for (let k = 0; k < this.F.length; k++) this.F[k] = Math.max(this.F[k], .13 * this.M[k]); this.finish(a, 0, .7); }
      } else if (this.tool === 'razor') {
        press = .85; let cut = 0, foam = 0; const up = vy > .3, few = this.left < this.wh.length * .06, bw = few ? .47 : .41, bh = few ? .10 : .065;
        if (!fresh && s > .12) {
          for (let i = 1; i <= steps; i++) { const x = mix(px, h.p.x, i / steps), y = mix(py, h.p.y, i / steps); this.each(x, y, .48, .11, (k, ex, ey) => { if (Math.abs(ex) < bw && Math.abs(ey) < bh && this.F[k] > .012) { foam += this.F[k]; this.F[k] = 0; } if (Math.abs(ex) < bw && Math.abs(ey) < bh) this.S[k] = 0; }); }
          const m = new THREE.Matrix4().makeScale(0, 0, 0), x0 = Math.min(px, h.p.x) - bw, x1 = Math.max(px, h.p.x) + bw, y0 = Math.min(py, h.p.y) - bh, y1 = Math.max(py, h.p.y) + bh;
          this.wh.forEach((w, i) => { if (w.on && w.x > x0 && w.x < x1 && w.y > y0 && w.y < y1) { w.on = false; this.left--; cut++; this.hairs.setMatrixAt(i, m); } }); if (cut) this.hairs.instanceMatrix.needsUpdate = true; this.stub.needsUpdate = true; cut *= 1700 / this.wh.length;
        }
        this.loaded = clamp(this.loaded + foam * .012, 0, 1); if (foam && Math.random() < .2) this.fling(1, true, { x: vx, y: vy }); if (cut > 2) this.fling(1, false, { x: vx, y: vy });
        snd.rub(s, up ? 'razorUp' : 'razor'); const crisp = clamp(cut / 5);
        if (cut) { for (let i = 0; i < Math.min(3, 1 + cut / 4 | 0); i++) snd.grain('razor', (.16 + .19 * crisp) * (up ? 1.2 : 1), { delay: rnd(.016), rate: (up ? .8 : 1) * (this.len > .15 ? .85 : 1.05) }); if (Math.random() < .2) a.buzz(4); }
        while (this.acc > .11) { this.acc -= .11 * rnd(.6, 1.4); snd.grain('steel', .07 + .06 * clamp(s / 3), { rate: rnd(.9, 1.1) }); if (foam) snd.grain('lather', .13, { rate: 1.3 }); }
        a.sleep(cut * .00012); this.fast = s > (a.ticklish ? 5.2 : 8.5) ? this.fast + dt : 0; if (this.fast > .16) { this.fast = 0; a.flinch(); }
        if (!this.left) { let n = 0; for (let k = 0; k < this.F.length; k++) n += this.M[k] > .6 && this.F[k] > .012; if (n < 5) { this.S.fill(0); this.stub.needsUpdate = true; this.finish(a, 1, 1.1); } }
      } else {
        press = .6; trail((X, Y) => this.each(X, Y, .68, .5, (k, x, y) => { if (Math.abs(x) < .6 && Math.abs(y) < .42) this.F[k] = 0; }));
        snd.rub(s, 'fluff'); while (this.acc > .24) { this.acc -= .24 * rnd(.6, 1.4); snd.grain('fluff', .30, { rate: rnd(.6, .85) }); if (Math.random() < .3) snd.grain('water', .10, { rate: .7 }); }
        this.wipe += move; a.sleep(move * .007); this.neckMat.roughness = this.skinMat.roughness = mix(.5, .30, clamp(this.wipe / 7)); let n = 0; for (const f of this.F) n += f > .02; if (n < 4) { this.F.fill(0); this.finish(a, 2, 1.5); }
      }
      this.paint();
    } else { snd.rub(0); this.acc = 0; }
    if (!a.down && this.wasDown && this.tool === 'razor' && this.loaded > .12) { snd.tap(.35); snd.grain('water', .2, { to: snd.roomIn, delay: .12 }); this.loaded = 0; }
    this.wasDown = a.down;

    /* tool pose */
    const T = this[this.tool], rest = !a.down; this.lift += ((rest ? 1 : 0) - this.lift) * ease(rest ? 8 : 28, dt); const goal = h.p.clone().addScaledVector(h.n, this.lift * .35 + (this.tool === 'brush' ? .05 : 0)); if (this.wait > 0) goal.set(2.6, -4.2, 2); this.pos.lerp(goal, ease(this.wait > 0 ? 5 : rest ? 13 : 45, dt)); T.position.copy(this.pos);
    const X = V(), Y = V(), Z = V();
    if (this.tool === 'brush') { Z.set(1.5, -2.6, 3.2).normalize().lerp(h.n, .35).normalize(); X.set(1, 0, 0).addScaledVector(Z, -Z.x).normalize(); Y.crossVectors(Z, X); const k = 1 - this.lift; T.scale.set(1 + .22 * k * press, 1 + .22 * k * press, 1 - .22 * k * press); }
    else { Z.copy(h.n).lerp(V(0, 0, 1), .25).normalize(); Y.set(0, 1, 0).addScaledVector(Z, -Z.y).normalize(); X.crossVectors(Y, Z); }
    T.quaternion.slerp(new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z)), ease(16, dt));
    this.load.visible = this.loaded > .03; this.load.scale.set(mix(.01, 1.05, Math.sqrt(this.loaded)), mix(.01, .34, this.loaded), mix(.01, .36, this.loaded)); const u = this.u.uP.value; u.set(h.p.x, h.p.y, h.p.z, u.w + (press - u.w) * ease(20, dt));
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(); this.bits.forEach((b, i) => { if (b.l > 0) { b.l -= dt; b.v.y -= 4.5 * dt; b.p.addScaledVector(b.v, dt); } const r = b.l > 0 ? b.r : 0; M.compose(b.p, Q, V(r, r * (b.foam ? 1 : 2.2), r)); this.bitMesh.setMatrixAt(i, M); }); this.bitMesh.instanceMatrix.needsUpdate = true;
  }
  finish(a, i, wait) { this.wait = wait; a.pip(i); a.snd.rub(0); a.snd.grain('chime', .16, { to: a.snd.roomIn, jitter: 0 }); a.buzz(18); if (i === 1) { this.loaded = 0; a.snd.tap(.35); } }
  advance(a) { if (this.tool === 'brush') { this.show('razor'); a.say('Shave'); a.snd.grain('steel', .5, { to: a.snd.roomIn, rate: .7 }); } else if (this.tool === 'razor') { this.show('towel'); for (let k = 0; k < this.F.length; k++) if (this.M[k] > .6 && this.lump[k] > 1.19) this.F[k] = .026; this.paint(); a.say('Wipe'); a.snd.grain('water', .4, { to: a.snd.roomIn }); } else { this[this.tool].visible = false; a.done(); return; } this.pos.set(2.6, -4, 2); }
}
