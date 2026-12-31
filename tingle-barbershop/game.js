import * as THREE from './lib/three.js';
import { shapeEar, earMaterial, touch, wall, wallNormal, radiusAt } from './ear.js';
import { loadBank, Sound } from './audio.js';
import { GUESTS, SITUATIONS, FINDS, rollVisit } from './guests.js';
import { face, figure, preload } from './portrait.js';
import { match } from './chair.js';
import { Cut, Wash } from './scalp.js';
import { Wax as BodyWax } from './wax.js';
import { Room, SHOP } from './room.js';
import { hearts, panels, outfit, remember, looks, bookings, grown, JOBICON, STORY, icon } from './regulars.js';
import { platform } from './platform.js';
import { Shave } from './shave.js';
import { Skin } from './skin.js';

const $ = id => document.getElementById(id), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t, rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const ease = (r, dt) => 1 - Math.exp(-r * dt);

/* ---------- save ---------- */
let save = { total: 0, met: {}, finds: {}, tool: 'bamboo', mute: false, coins: 0, own: {}, use: {}, jobs: {} };
try { save = { ...save, ...(typeof platform.saved === 'string' ? JSON.parse(platform.saved || '{}') : platform.saved) }; } catch { /* unreadable: start fresh */ }
const store = () => platform.store(JSON.stringify(save));
const TOOLS = {
  bamboo: { need: 0, grain: 'skin', color: '#d9a857', rough: .55, metal: 0, svg: '#d9a857' },
  steel: { need: 4, grain: 'steel', color: '#dfe6ea', rough: .22, metal: .25, svg: '#cfd8de' },
  jade: { need: 10, grain: 'jade', color: '#5fc79b', rough: .16, metal: 0, svg: '#5fc79b' },
};

/* ---------- scene ---------- */
const handheld = matchMedia('(pointer: coarse)').matches; // phones and tablets run cooler with a little less work
const renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true, powerPreference: handheld ? 'default' : 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
const scene = new THREE.Scene(); scene.background = new THREE.Color('#1b1016');
const cam = new THREE.PerspectiveCamera(46, 1, .1, 60);
const hemi = new THREE.HemisphereLight('#ffe2c4', '#5a2f3c', 1.15), key = new THREE.DirectionalLight('#ffd9b0', 2.6), rim = new THREE.DirectionalLight('#b58ad8', .5);
key.position.set(-5, 6, 7); rim.position.set(7, -3, 3);
const lamp = new THREE.PointLight('#ffe3bd', 34, 0, 2), glow = new THREE.PointLight('#ffc98f', 1.3, 3.4, 1.6);
scene.add(hemi, key, rim, lamp, glow);

const uniforms = { uTip: { value: new THREE.Vector4(0, 0, 9, 0) }, uPull: { value: V() }, uWax: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, 99, 0)) }, uFlush: { value: 0 } };
const ear = new THREE.Mesh(shapeEar({}), earMaterial(uniforms)); ear.frustumCulled = false; scene.add(ear);

/* ---------- tools ---------- */
const pickTool = new THREE.Group(), pickMat = new THREE.MeshStandardMaterial({ roughness: .55 });
{
  // local z runs up the handle, local y points away from the skin
  const path = new THREE.CatmullRomCurve3([V(0, .015, -.03), V(0, .03, .05), V(0, .12, .16), V(0, .17, .4), V(0, .15, 1.2), V(0, .12, 9)]);
  const rod = new THREE.TubeGeometry(path, 90, .052, 12), p = rod.attributes.position;
  for (let i = 0; i < p.count; i++) { const z = p.getZ(i), f = z < .22 ? 1 + 1.35 * (1 - z / .22) : 1 + Math.min(.55, (z - .22) * .10); p.setX(i, p.getX(i) * f); if (z < .1) p.setY(i, mix(.03, p.getY(i), .5)); }
  rod.computeVertexNormals(); pickTool.add(new THREE.Mesh(rod, pickMat));
  const tip = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 12), pickMat); tip.scale.set(.125, .03, .1); tip.position.set(0, .032, .0); pickTool.add(tip);
  for (const z of [1.5, 2.6]) { const n = new THREE.Mesh(new THREE.TorusGeometry(.066, .013, 8, 20), pickMat); n.position.set(0, .15, z); pickTool.add(n); }
}
const fluffTool = new THREE.Group();
{
  const n = 1500, q = new THREE.Quaternion(), m = new THREE.Matrix4(), up = V(0, 1, 0), d = V();
  const hairs = new THREE.InstancedMesh(new THREE.ConeGeometry(.012, .30, 3, 1).translate(0, .15, 0), new THREE.MeshStandardMaterial({ color: '#fff6ea', roughness: 1, emissive: '#6b4a3c', emissiveIntensity: .35 }), n);
  for (let i = 0; i < n; i++) { const y = 1 - 2 * (i + .5) / n, r = Math.sqrt(1 - y * y), a = i * 2.39996; d.set(r * Math.cos(a) + rnd(-.16, .16), y + rnd(-.16, .16), r * Math.sin(a) + rnd(-.16, .16)).normalize(); q.setFromUnitVectors(up, d); m.compose(d.clone().multiplyScalar(.20), q, V(1, rnd(.75, 1.15), 1)); hairs.setMatrixAt(i, m); }
  const core = new THREE.Mesh(new THREE.SphereGeometry(.27, 20, 14), new THREE.MeshStandardMaterial({ color: '#f6dfcb', roughness: 1 }));
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(.05, .06, 8, 10).rotateX(Math.PI / 2).translate(0, 0, 4.2), pickMat);
  hairs.frustumCulled = false; fluffTool.add(hairs, core, stick);
}
scene.add(pickTool, fluffTool); fluffTool.visible = false;
// hands are always in front of the skin, so draw them last on a clean depth buffer
for (const t of [pickTool, fluffTool]) t.children.forEach((m, i) => { m.renderOrder = 10 + i; if (!i) m.onBeforeRender = r => r.clearDepth(); });

/* ---------- wax ---------- */
const KIND = {
  dry:     { color: '#f2b25c', rough: .88, flat: true,  thr: .030, gap: .050, gain: .036, need: .50, grain: 'crisp',  vol: .62, wet: false },
  sticky:  { color: '#d9851f', rough: .16, flat: false, thr: .045, gap: .070, gain: .042, need: .95, grain: 'sticky', vol: .60, wet: true },
  slime:   { color: '#7ae04f', rough: .08, flat: false, thr: .040, gap: .065, gain: .042, need: 1.1, grain: 'sticky', vol: .62, wet: true, glow: '#2f8f1c' },
  big:     { color: '#c98a3a', rough: .62, flat: true,  thr: .060, gap: .085, gain: .021, need: .85, grain: 'crack',  vol: .80, wet: false },
  crystal: { color: '#b9f1ff', rough: .05, flat: true,  thr: .040, gap: .080, gain: .036, need: .55, grain: 'crisp',  vol: .45, wet: false, glow: '#2f8fb8' },
};
const RINGS = 9, SEGS = 24, noise = (s, a, b) => { const x = Math.sin(a * 127.1 + b * 311.7 + s * 74.7) * 43758.5453; return x - Math.floor(x); };
let waxes = [];
class Wax {
  constructor(d) {
    Object.assign(this, d); this.k = KIND[d.kind]; this.seed = rnd(100); this.R = radiusAt(d.z, d.th);
    this.base = wall(d.z, d.th); this.n = wallNormal(d.z, d.th); this.state = 'on'; this.peel = 0; this.dir = [1, 0]; this.jolt = 0; this.stretch = 0; this.off = V();
    const pts = this.pts = [], idx = [];
    for (let side = 0; side < 2; side++) for (let r = 0; r <= RINGS; r++) for (let s = 0; s < SEGS; s++) {
      const a = s / SEGS * Math.PI * 2, e = 1 + .13 * Math.sin(a * 2 + this.seed) + .09 * Math.sin(a * 3 + this.seed * 2) + (this.k.flat ? .10 * (noise(this.seed, s, 1) - .5) : .03 * Math.sin(a * 5 + this.seed)), q = r / RINGS;
      const lump = 1 + (this.k.flat ? .75 : .22) * (noise(this.seed, s >> 1, r + side * 20) - .5) + .25 * Math.sin(q * 5 + a * 2 + this.seed);
      pts.push({ u: q * e * Math.cos(a), v: q * e * Math.sin(a), prof: Math.sqrt(Math.max(0, 1 - q * q)) * lump, side });
    }
    const id = (side, r, s) => side * (RINGS + 1) * SEGS + r * SEGS + s % SEGS;
    for (let side = 0; side < 2; side++) for (let r = 0; r < RINGS; r++) for (let s = 0; s < SEGS; s++) { const a = id(side, r, s), b = id(side, r + 1, s), c = id(side, r + 1, s + 1), e = id(side, r, s + 1); side ? idx.push(a, c, b, a, e, c) : idx.push(a, b, c, a, c, e); }
    for (let s = 0; s < SEGS; s++) idx.push(id(0, RINGS, s), id(1, RINGS, s), id(1, RINGS, s + 1), id(0, RINGS, s), id(1, RINGS, s + 1), id(0, RINGS, s + 1));
    for (const p of pts) { p.w = V(); p.n = V(); }
    const g = this.g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pts.length * 3), 3)); g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: this.k.color, roughness: this.k.rough, flatShading: this.k.flat, side: THREE.DoubleSide, emissive: this.k.glow || (this.k.wet ? '#5a2600' : '#5a2a08'), emissiveIntensity: this.k.glow ? .55 : .35 }));
    this.mesh.frustumCulled = false; scene.add(this.mesh); this.place(); this.build(); this.slot = -1;
  }
  place() { for (const p of this.pts) { const z = this.z + p.u * this.a, th = this.th + p.v * this.b / this.R; wall(z, th, p.w); wallNormal(z, th, p.n); } }
  local(z, th) { return [(z - this.z) / this.a, wrap(th - this.th) * this.R / this.b]; }
  build(free = 0) {
    const pos = this.g.attributes.position, [dx, dy] = this.dir, hook = this.state === 'hook' || this.state === 'hold', o = this.off, wall0 = this.base;
    const tx = V(0, 0, 1), ty = V().crossVectors(this.n, tx).normalize();
    this.pts.forEach((p, i) => {
      const t = ((p.u * dx + p.v * dy) + 1) / 2, l = Math.max(0, this.peel * 1.05 - t * .9), up = l * l * 1.0 * Math.min(.5, this.a) + this.jolt * (1 - t) * .05;
      const h = p.side ? .012 - free * this.h * .55 * p.prof : .02 + this.h * p.prof;
      let x = p.w.x + p.n.x * (h + up), y = p.w.y + p.n.y * (h + up), z = p.w.z + p.n.z * (h + up);
      const cu = l * .3 * this.a; x += (tx.x * dx - ty.x * dy) * cu; y += (tx.y * dx - ty.y * dy) * cu; z += (tx.z * dx - ty.z * dy) * cu;
      if (hook) { const w = this.k.wet ? mix(.25, 1.05, smooth(1, 0, t)) * (p.side ? .8 : 1) : mix(.75, 1.05, 1 - t); x += o.x * w; y += o.y * w; z += o.z * w; }
      pos.setXYZ(i, x, y, z);
    });
    pos.needsUpdate = true; this.g.computeVertexNormals();
  }
  free() { // becomes a loose object with its own centre
    this.build(1); const pos = this.g.attributes.position, c = V(); for (let i = 0; i < pos.count; i++) c.add(V(pos.getX(i), pos.getY(i), pos.getZ(i))); c.divideScalar(pos.count);
    for (let i = 0; i < pos.count; i++) pos.setXYZ(i, pos.getX(i) - c.x, pos.getY(i) - c.y, pos.getZ(i) - c.z);
    pos.needsUpdate = true; this.g.computeVertexNormals(); this.mesh.position.copy(c); this.from = c.clone(); this.t = 0; this.state = 'fly'; this.mesh.renderOrder = 30; this.spin = V(rnd(-1, 1), rnd(-1, 1), rnd(-.5, .5)).normalize();
  }
  dispose() { scene.remove(this.mesh); this.g.dispose(); this.mesh.material.dispose(); }
}

const room = new Room(); room.furnish(save.use, save.own);
const shave = new Shave(), skin = new Skin(shave), JOB = { shave, skin, cut: new Cut(shave), wash: new Wash(), wax: new BodyWax() }; let job = shave; for (const k in JOB) scene.add(JOB[k].group); const stopJobs = () => { for (const k in JOB) JOB[k].stop(); snd?.still(); };

/* ---------- strands, crumbs, hairs ---------- */
const strandMat = new THREE.MeshStandardMaterial({ color: '#e09a35', roughness: .12, transparent: true, opacity: .85 });
const strands = Array.from({ length: 7 }, () => { const m = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 7, 6, true), strandMat); { const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const f = .35 + 2.6 * p.getY(i) ** 2; p.setX(i, p.getX(i) * f); p.setZ(i, p.getZ(i) * f); } } m.visible = false; m.frustumCulled = false; scene.add(m); return m; });
const DUST = 190, dustMesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ roughness: .9, flatShading: true }), DUST); dustMesh.frustumCulled = false; scene.add(dustMesh);
const dust = Array.from({ length: DUST }, () => ({ s: 0, p: V(), v: V(), r: 0, a: rnd(6) }));
const HAIRS = 40, hairMesh = new THREE.InstancedMesh(new THREE.ConeGeometry(.013, 1, 5, 4).translate(0, .5, 0), new THREE.MeshStandardMaterial({ color: '#d9d9d4', roughness: .7 }), HAIRS); hairMesh.frustumCulled = false; hairMesh.count = 0; scene.add(hairMesh);
{ const p = hairMesh.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + .16 * p.getY(i) ** 2); }
let tufts = [];
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = V(0, 1, 0), T1 = V(), T2 = V(), T3 = V(), COL = new THREE.Color();
function addDust(p, n, color, fly) {
  for (let i = 0; i < n; i++) {
    const d = dust.find(d => !d.s); if (!d) return; d.r = rnd(.012, .036); d.s = fly ? 2 : 1; d.life = 1.6;
    if (fly) { d.p.copy(p); d.v.set(rnd(-1, 1), rnd(-1, 1), rnd(.4, 1.8)).multiplyScalar(rnd(.5, 1.5)); }
    else { const z = clamp(p.z + rnd(-.45, .45), -2.5, -.75), th = p.th + rnd(-.45, .45); wall(z, th, d.p); d.p.addScaledVector(wallNormal(z, th), .015); }
    dustMesh.setColorAt(dust.indexOf(d), COL.set(color).multiplyScalar(rnd(.75, 1.1)));
  }
  if (dustMesh.instanceColor) dustMesh.instanceColor.needsUpdate = true;
}

/* ---------- state ---------- */
let snd = null, bank = null, visit = null, last = null, phase = 'title', time = 0, phaseT = 0, right = false;
let sleep = 0, flinches = 0, shake = 0, hurt = 0, idle = 0, gone = 0, swept = 0, sweepNeed = 0, lift = 1, evT = 6, warn = 0, lights = 1, view = 0, humT = 0, calmT = 0, calmN = 7, vibT = 0, slipT = 0, dist = 0, pull = 0, holdT = 0, hinted = false, got = [], si = 0;
const f = { x: .3, y: -.4 }, c = { x: .3, y: -.4 }, pc = { x: .3, y: -.4 }; let down = false, held = null, hoverMouse = false, speed = 0;
const hit = { p: V(), n: V(0, 0, 1), z: 0, th: 0, depth: 0, inside: false }, tipPos = V(.6, -.8, 2.5), tipN = V(0, 0, 1);
const buzz = p => { try { navigator.vibrate?.(p); } catch { /* unsupported */ } };
const show = id => { for (const e of document.querySelectorAll('.screen')) e.classList.toggle('on', e.id === id); };
let sayT = 0; const say = (t, s = 1.4) => { $('say').textContent = t; $('say').style.opacity = 1; sayT = s; };
let moodKey = '', ouchT = 0, blinkT = 3;
// what has been done to this guest so far. Only what is on today's list looks untidy, so the makeover always ends perfect; a wash tames long hair
const tidy = n => { const st = visit.stages, l = looks(visit.grow, ['shave', 'skin', 'cut', 'wax'].filter(j => !st.includes(j)).concat(st.slice(0, n))), w = st.indexOf('wash'); if (w >= 0 && visit.guest.long && !st.includes('cut')) l.cut = n > w; return { ...l, alt: visit.alt }; };
const mood = (shock = false) => { if (shock) ouchT = .9; const blink = blinkT < .13 && sleep < .8, o = ouchT > 0, k = visit.guest.id + si + (o ? 's' : Math.round(sleep * 24) + (blink ? 'b' : '')); if (k !== moodKey) { moodKey = k; face($('mood'), visit.guest, sleep, o, { blink, ...tidy(si) }); } $('mood').style.setProperty('--s', sleep * 100 + '%'); };
const go = p => { phase = p; phaseT = 0; };

/* ---------- input: everything is measured in half screens from the centre ---------- */
let W = 1, H = 1, half = 1;
function resize() {
  W = innerWidth; H = innerHeight; half = Math.min(W, H) / 2; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, handheld ? 1.5 : 2)); renderer.setSize(W, H, false);
  fitted = '';
}
// what must be in view, as slopes from the camera axis: half width, above, below. Each job always fits whole, under the portrait, in any window
const NEED = { title: [.424, .424, .424], shave: [.424, .285, .455], skin: [.40, .26, .36], ear: [.424, .36, .40], cut: [.40, .36, .42], wash: [.40, .36, .36], wax: [.36, .33, .40] }, coarse = matchMedia('(pointer: coarse)').matches;
let fitted = '', scale = 1;
function fit(k) {
  if (fitted === k) return; fitted = k; const [w, up, dn] = NEED[k], play = k !== 'title', top = play ? (H <= 480 ? 104 : 146) : 0, low = play ? (coarse ? half * .2 + 10 : 14) : 0; // a finger points from below
  scale = Math.min(W / 2 / w, (H - top - low) / (up + dn)); const cy = Math.max(top + up * scale, Math.min(H / 2, H - low - dn * scale));
  cam.aspect = W / H; cam.fov = 2 * Math.atan(H / 2 / scale) * 180 / Math.PI; cam.setViewOffset(W, H, 0, H / 2 - cy, W, H);
}
addEventListener('resize', resize); resize();
function point(e) { let x = (e.clientX - W / 2) / half; if (right) x = -x; f.x = x; f.y = -(e.clientY - H / 2) / half + (e.pointerType === 'touch' ? .20 : 0); }
const cv = $('c');
cv.addEventListener('pointerdown', e => { if (phase !== 'play' && phase !== 'fluff' && phase !== 'shave') return; e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch { /* synthetic */ } point(e); c.x = pc.x = f.x; c.y = pc.y = f.y; down = true; idle = 0; });
cv.addEventListener('pointermove', e => { if (down || e.pointerType === 'mouse') { hoverMouse = e.pointerType === 'mouse'; point(e); } });
const release = () => { down = false; }; addEventListener('pointerup', release); addEventListener('pointercancel', release); addEventListener('blur', release);
// silence whenever the page is hidden, an ad is up, or the portal asks for it
let host = { paused: false, muted: false }; const breathe = () => { if (!snd) return; document.hidden || host.paused || host.muted ? snd.c.suspend() : snd.c.resume(); };
document.addEventListener('visibilitychange', breathe); platform.watch(s => { host = s; if (s.paused) down = false; breathe(); });
document.addEventListener('contextmenu', e => e.preventDefault());

/* ---------- flow ---------- */
function flinch() {
  if (phase !== 'play' && phase !== 'fluff' && phase !== 'shave') return;
  flinches++; sleep = clamp(sleep - .16); shake = 1; calmT = 0; humT = 0; hurt = 0; snd.rub(0); snd.voice('ouch', .34); snd.strain(0); buzz([30, 40, 30]); mood(true); moodKey = ''; say(['Ouch!', 'Easy…', 'Softer…'][Math.random() * 3 | 0]);
  if (held) { if (held.state === 'hook') { held.state = 'on'; held.peel = .8; held.off.set(0, 0, 0); held.build(); } held = null; } strands.forEach(s => s.visible = false); down = false;
}
function dress(v) {
  waxes.forEach(w => w.dispose()); got = [];
  ear.geometry.dispose(); ear.geometry = shapeEar(v.look);
  uniforms.uWax.value.forEach(u => u.set(0, 0, 99, 0));
  waxes = v.wax.map((d, i) => { const w = new Wax(d); w.slot = i; uniforms.uWax.value[i].set(w.base.x, w.base.y, w.base.z, (w.a + w.b) / 2); return w; });
  dust.forEach(d => d.s = 0); waxes.forEach(w => { if (!w.k.wet) addDust(w, 5, w.k.color); });
  tufts = Array.from({ length: v.guest.tufts || 0 }, () => { const z = rnd(-1.5, -.65), th = rnd(6.28), p = wall(z, th), n = wallNormal(z, th); return { p, d: n.multiplyScalar(.6).add(V(rnd(-.35, .35), rnd(-.35, .35), rnd(.5, 1.1))).normalize(), l: rnd(.35, .7), b: V() }; });
  hairMesh.count = Math.min(HAIRS, tufts.length); hairMesh.material.color.set(v.guest.hair[1]);
}
const wait = ms => new Promise(r => setTimeout(r, ms)), fadeTo = async f => { $('fade').classList.add('x'); await wait(360); await f(); $('fade').classList.remove('x'); };
let looksNow = [{}], wipe = 0, wiped = false, dragW = false, booked = null, hostess = null;
async function nextGuest(id) {
  if (phase === 'wait') return; go('wait'); await fadeTo(async () => {
    visit = rollVisit(save, last, window.tingle.next, id); last = visit.guest.id; await preload(visit.guest); match(visit); snd.guest(visit.guest.id); looksNow = [{ before: true, ...tidy(0) }]; go('card'); show('card');
    $('jobs').innerHTML = visit.stages.map(j => `<i><svg viewBox="0 0 64 64">${JOBICON[j]}</svg></i>`).join('') + `<i class="sit"><svg viewBox="0 0 64 64">${SITUATIONS[visit.situation].icon}</svg></i>`; $('love').innerHTML = heartRow(visit.guest.id); room.render(renderer, 0, W, H, scene2());
  });
  snd.bell(); snd.ambience(save.use.sound || 'auto'); snd.tune(); $('begin').disabled = true; await wait(60); if (phase !== 'card') return; dress(visit); $('begin').disabled = false;
}
$('begin').onclick = () => { if (phase !== 'card') return; go('wait'); fadeTo(async () => { view = 1; si = 0; platform.event('level_started'); sleep = visit.situation === 'nod' ? .4 : .08; flinches = 0; gone = 0; swept = 0; evT = rnd(5, 8); warn = 0; held = null; down = false; hurt = 0; pickLook(); beginStage(); moodKey = ''; mood(); show('hud'); go(JOB[visit.stages[0]] ? 'shave' : 'enter'); if (phase === 'shave') say(job.label, 1.6); }); };
const heartRow = id => { const n = hearts(save.met[id]); return [0, 1, 2, 3, 4].map(i => `<svg viewBox="0 0 64 64" class="${i < n ? 'x' : ''}"><path d="M32 56C10 40 8 28 12 20c5-9 16-8 20 2 4-10 15-11 20-2 4 8 2 20-20 36z"/></svg>`).join(''); };
// what the shop scene shows right now, and how much room the interface needs above and below
const scene2 = () => phase === 'title' ? { guest: hostess, looks: [{ cut: true, shaved: true, clear: true, waxed: true, alt: hostess && outfit(save.met[hostess.id]) }], top: Math.min(H * .26, 230), bot: H <= 480 ? 96 : 206 } : { guest: visit?.guest, looks: looksNow, wipe, top: H <= 480 ? 66 : 104, bot: H <= 480 ? 84 : phase === 'end' ? 176 : 118 };
const pips = n => { $('pips').innerHTML = '<i></i>'.repeat(n); };
function beginStage() {
  const s = JOB[visit.stages[si]], e = !s; down = false; hinted = false; idle = 0;
  ear.visible = dustMesh.visible = hairMesh.visible = e; waxes.forEach(w => w.mesh.visible = e); strands.forEach(m => m.visible = false); tool(e ? 'pick' : ''); stopJobs();
  right = e && visit.right; cv.style.transform = right ? 'scaleX(-1)' : ''; snd.side(right);
  if (s) { job = s; job.start(visit); snd.place(.25, .5); snd.pan(0); pips(job.count || 3); if (job === skin && !save.skin) { save.skin = 1; store(); } } else pips(waxes.length);
}
const stopTool = () => snd.still();
function nextStage() {
  if (++si >= visit.stages.length) { const w = waxes.find(w => w.find); if (w) got.push(w.find); if (JOB[visit.stages[si - 1]]) stopTool(); go('rest'); return; }
  go('wait'); $('fade').classList.add('x'); setTimeout(() => { if (phase !== 'wait') return; beginStage(); $('fade').classList.remove('x'); go(JOB[visit.stages[si]] ? 'shave' : 'enter'); if (phase === 'shave') say(job.label, 1.6); }, 420);
}
const shaveApi = { get snd() { return snd; }, cam, get span() { return 4.1 * half / scale; }, ndc: c => ({ x: c.x * half / (W / 2), y: c.y * half / (H / 2) }), f, get down() { return down; }, get hover() { return hoverMouse; }, get ticklish() { return visit.situation === 'ticklish'; }, flinch: () => flinch(), sleep: v => { sleep = clamp(sleep + v); }, buzz: p => { if (vibT <= 0) { buzz(p); vibT = .05; } }, say: t => say(t, 1.4), pip: i => { $('pips').children[i]?.classList.add('x'); humT = .5; }, sting: (g = .24) => { snd.voice('sting', g); shake = Math.max(shake, .35); humT = 1.7; calmT = 0; }, done: () => nextStage() };
function tool(t) { pickTool.visible = t === 'pick'; fluffTool.visible = t === 'fluff'; lift = 1; }
function pickLook() { const t = TOOLS[save.tool]; pickMat.color.set(t.color); pickMat.roughness = t.rough; pickMat.metalness = t.metal; }
function pop(w) {
  const big = w.kind === 'big'; w.free(); held = null; strands.forEach(s => s.visible = false); snd.release(big); if (w.kind === 'crystal') for (let i = 0; i < 5; i++) snd.grain('chime', .16, { delay: .05 + i * .07, jitter: 0 });
  buzz(big ? [18, 30, 45] : 22); shake = Math.max(shake, big ? .3 : .15); sleep = clamp(sleep + (big ? .17 : .11)); humT = .75; uniforms.uWax.value[w.slot].w *= -1; uniforms.uPull.value.set(0, 0, 0);
  addDust(w.base, big ? 16 : 8, w.k.color, true); if (!w.k.wet) addDust(w, big ? 14 : 7, w.k.color);
}
function finish() {
  if (phase === 'wait') return; go('wait'); platform.event('level_completed'); const g = visit.guest, moons = flinches === 0 ? 3 : flinches < 3 ? 2 : 1, was = hearts(save.met[g.id]), open = panels(save.met[g.id]); save.total++; const m = remember(save, g.id, visit.stages); m.n++; m.best = Math.max(m.best, moons); visit.stages.forEach(j => save.jobs[j] = 1); got.forEach(x => save.finds[x] = (save.finds[x] || 0) + 1);
  const day = bookings(save), dbl = visit.booked && !day.done.includes(g.id) ? 2 : 1; if (dbl === 2) day.done.push(g.id); const tip = visit.tip = (visit.stages.length * 10 + moons * 5) * dbl; save.coins += tip; const nt = Object.entries(TOOLS).find(([, t]) => t.need === save.total); if (nt) save.tool = nt[0]; store();
  fadeTo(async () => {
    stopJobs(); view = 0; looksNow = [{ before: true, ...tidy(0) }, tidy(9)]; wipe = 1; wiped = false; go('end'); show('end'); $('wipe').style.opacity = 0; $('love2').innerHTML = heartRow(g.id); if (hearts(m) > was) $('love2').children[hearts(m) - 1].classList.add('new');
    $('moons').innerHTML = [0, 1, 2].map(i => `<svg viewBox="0 0 64 64" class="${i < moons ? 'x' : ''}" style="animation-delay:${2.3 + i * .2}s"><path d="M40 6a27 27 0 1 0 18 38A24 24 0 0 1 40 6z"/></svg>`).join('');
    $('got').innerHTML = `<span class="coin" id="tip">+0</span>` + got.map(x => `<svg viewBox="0 0 64 64">${FINDS[x]}</svg>`).join('') + (nt ? toolIcon(nt[1]) : '') + (panels(m) > open ? `<span class="pic">${icon(STORY[g.id][panels(m) - 1][1])}</span>` : ''); adDue = true; offer(); purse();
  });
}
const purse = () => { document.querySelectorAll('.purse').forEach(e => e.textContent = save.coins); };
// ads: one per finished guest, on the way out of the makeover, whichever button leaves it. A failed ad never blocks the game
let adDue = false;
async function adBreak() {
  if (!adDue) return; adDue = false; if (save.noAds) return; const b = [$('next'), $('home'), $('shop2'), $('alb2')]; b.forEach(e => e.disabled = true); snd?.duckAll(true);
  try { await platform.breakAd(); } catch { /* nothing to show */ } finally { snd?.duckAll(false); b.forEach(e => e.disabled = false); }
}
// the one thing for sale
const noAds = [...document.querySelectorAll('.noads')], offer = () => noAds.forEach(e => { e.hidden = !platform.canBuy || !!save.noAds; e.lastChild.textContent = platform.price; });
noAds.forEach(e => e.onclick = async () => { noAds.forEach(x => x.disabled = true); let ok = false; try { ok = await platform.buyNoAds(); } catch { /* cancelled */ } noAds.forEach(x => x.disabled = false); if (ok === true) { save.noAds = 1; store(); if (snd) for (let i = 0; i < 5; i++) snd.grain('chime', .2, { delay: i * .06, jitter: 0, to: snd.roomIn }); } offer(); });
const restore = async () => { try { const o = await platform.ownsNoAds(); if (o === true) save.noAds = 1; else if (o === false) delete save.noAds; if (o !== null) store(); } catch { /* offline: keep what is saved */ } offer(); };
// the makeover: hold on the tired guest, sweep the line across, then let the player compare
function makeover(dt) {
  if (phaseT > 1 && !wiped) { const a = smooth(1, 2.5, phaseT); wipe = 1 - a; $('wipe').style.opacity = 1; if (Math.random() < dt * 16) snd.grain('chime', .10, { jitter: 0, to: snd.roomIn }); $('tip').textContent = '+' + Math.round(visit.tip * a); if (a >= 1) { wiped = true; snd.said = 0; snd.voice(Math.random() < .35 ? 'laugh' : 'good', .30); wipe = .5 * 0; for (let i = 0; i < 4; i++) snd.grain('chime', .2, { delay: i * .09, jitter: 0, to: snd.roomIn }); snd.said = 0; snd.voice(flinches > 2 ? 'good' : 'laugh', .34); $('tip').textContent = '+' + visit.tip; } }
  $('wipe').style.transform = `translateX(${clamp(wipe * W, 26, W - 26)}px)`; $('lab0').style.opacity = wipe > .22 ? 1 : 0; $('lab1').style.opacity = wipe < .78 ? 1 : 0;
}
const wx = e => { if (phase === 'end' && wiped) wipe = clamp(e.clientX / W); };
$('end').addEventListener('pointerdown', e => { if (e.target.closest('button')) return; dragW = true; wx(e); }); addEventListener('pointermove', e => { if (dragW) wx(e); }); addEventListener('pointerup', () => { dragW = false; }); addEventListener('pointercancel', () => { dragW = false; });

/* ---------- title: today's bookings, and the shop ---------- */
function front() { const d = bookings(save); store(); hostess = GUESTS.find(g => g.id === (d.ids.find(i => !d.done.includes(i)) || last || d.ids[0])); preload(hostess); purse(); $('book').innerHTML = d.ids.map(id => `<button class="bk ${d.done.includes(id) ? 'ok' : ''}" data-g="${id}" aria-label="Booked guest"><b>x2</b></button>`).join(''); [...$('book').children].forEach((el, i) => face(el, GUESTS.find(g => g.id === d.ids[i]), 0)); }
const SW = { cape: v => `background:${v.kind === 'stripe' ? `repeating-linear-gradient(90deg,${v.ink} 0 9px,${v.base} 9px 24px)` : v.kind === 'dot' ? `radial-gradient(${v.ink} 32%,transparent 34%) 0 0/20px 20px ${v.base}` : v.kind === 'star' ? `radial-gradient(${v.ink} 22%,transparent 24%) 0 0/24px 24px ${v.base}` : `radial-gradient(${v.mid} 20%,${v.ink} 22% 40%,transparent 42%) 0 0/22px 20px ${v.base}`}`, light: v => `background:radial-gradient(circle at 50% 40%,#fff,${v[1]} 45%,#3b2229 85%)`, wall: v => `background:linear-gradient(${v[0]} 62%,${v[1]} 62%)`, chair: v => `background:radial-gradient(circle,${v[0]} 56%,${v[1]} 58%)` };
const GLYPH = { auto: '<path d="M24 46V14l28-6v32" fill="none" stroke="currentColor" stroke-width="5"/><ellipse cx="17" cy="47" rx="9" ry="7"/><ellipse cx="45" cy="41" rx="9" ry="7"/>', purr: '<path d="M14 26L16 8l12 9h8l12-9 2 18c2 20-6 30-18 30S12 46 14 26z"/><path d="M22 32h6M36 32h6M28 42q4 4 8 0" stroke="var(--ink)" stroke-width="3" fill="none"/>', fire: '<path d="M32 4c4 14 18 18 18 34a18 18 0 0 1-36 0c0-8 5-11 7-18 5 3 6 6 6 9 5-6 6-14 5-25z"/>', waves: '<path d="M4 24q9-10 18 0t18 0 20 0M4 40q9-10 18 0t18 0 20 0" fill="none" stroke="currentColor" stroke-width="6"/>', crickets: '<path d="M8 44c10-16 34-20 44-10-8 10-28 14-44 10zM36 32L24 10M46 32l12-14M22 46l-6 12M40 42l8 14" fill="none" stroke="currentColor" stroke-width="5"/>', rain: '<path d="M18 30a11 11 0 1 1 3-21 14 14 0 0 1 26 5 9 9 0 0 1-1 16zM20 40l-4 12M32 40l-4 12M44 40l-4 12" stroke="currentColor" stroke-width="4"/>', rug: '<ellipse cx="32" cy="36" rx="27" ry="14"/><ellipse cx="32" cy="36" rx="18" ry="8" fill="none" stroke="var(--ink)" stroke-width="3"/>', plant: '<path d="M20 40h24l-4 18H24zM32 40C14 34 14 16 14 10c14 2 18 16 18 30zM32 40c18-6 18-20 18-26-14 2-18 14-18 26z"/>', records: '<circle cx="32" cy="32" r="25"/><circle cx="32" cy="32" r="9" fill="var(--gold)"/>', neon: '<path d="M20 8l14 26M44 8L30 34" stroke="#ff8fb4" stroke-width="5"/><g fill="none" stroke="#7ff0ff" stroke-width="5"><circle cx="21" cy="47" r="9"/><circle cx="43" cy="47" r="9"/></g>', tank: '<path d="M8 14h48v36H8z" fill="#4fb6d8"/><path d="M18 32c6-8 16-8 22 0-6 8-16 8-22 0zM38 32l9-7v14z" fill="#ff8a3c"/>', cat: '<path d="M12 26L15 6l13 10h8L49 6l3 20c2 20-6 32-20 32S10 46 12 26z" fill="#e9a35a"/><path d="M21 33h7M36 33h7M28 43q4 4 8 0" stroke="#5a3320" stroke-width="3" fill="none"/>' };
const using = k => save.use[k] || SHOP[k][0].id;
function shop() { purse(); $('shelf').innerHTML = Object.entries(SHOP).map(([k, l]) => '<div class="grid">' + l.map(i => { const id = k + '.' + i.id, own = !i.cost || save.own[id], on = k === 'decor' ? own && !save.use['hide.' + i.id] : using(k) === i.id; return `<button class="it ${on ? 'sel' : ''} ${own ? '' : save.coins >= i.cost ? 'buy' : 'poor'}" data-k="${k}" data-i="${i.id}" aria-label="${k} ${i.id}" style="${SW[k] ? SW[k](i.v) : ''}">${SW[k] ? '' : `<svg viewBox="0 0 64 64" fill="currentColor">${GLYPH[i.id]}</svg>`}${own ? '' : `<b class="coin">${i.cost}</b>`}</button>`; }).join('') + '</div>').join(''); }
$('shelf').onclick = e => { const b = e.target.closest('.it'); if (!b) return; const { k, i } = b.dataset, it = SHOP[k].find(x => x.id === i), id = k + '.' + i; if (it.cost && !save.own[id]) { if (save.coins < it.cost) { b.classList.remove('no2'); void b.offsetWidth; b.classList.add('no2'); return; } save.coins -= it.cost; save.own[id] = 1; if (snd) for (let n = 0; n < 5; n++) snd.grain('chime', .2, { delay: n * .06, jitter: 0, to: snd.roomIn }); if (k !== 'decor') save.use[k] = i; } else if (k === 'decor') { const h = 'hide.' + i; if (save.use[h]) delete save.use[h]; else save.use[h] = 1; } else save.use[k] = i; if (k === 'sound' && snd) snd.ambience(save.use.sound); room.furnish(save.use, save.own); store(); shop(); };
$('shop1').onclick = $('shop2').onclick = e => { back = e.currentTarget.id === 'shop1' ? 'title' : 'end'; shop(); show('shop'); }; $('close2').onclick = () => { show(back); purse(); }; $('close3').onclick = () => show('album');
$('book').onclick = e => { const b = e.target.closest('.bk'); if (b && !$('start').disabled) open2(b.classList.contains('ok') ? undefined : b.dataset.g); };
async function sheet(g) { const m = save.met[g.id]; show('sheet'); $('love3').innerHTML = heartRow(g.id); const n = panels(m); $('story').innerHTML = STORY[g.id].map((p, i) => `<div class="pan ${i < n ? '' : 'no'}" style="background:${p[0]}"><div class="pf"></div>${icon(p[1])}</div>`).join(''); STORY[g.id].forEach((p, i) => face($('story').children[i].firstChild, g, p[2] === 'o' ? 0 : p[2], p[2] === 'o', { alt: outfit(m) && i === 2 })); await preload(g); if ($('sheet').classList.contains('on')) { const q = j => (m.j?.[j] ? grown(save, g.id, j) < .4 : false); figure($('fig'), g, { shaved: q('shave'), cut: q('cut'), waxed: q('wax'), clear: q('skin'), alt: outfit(m) }); } }
$('gGuests').onclick = e => { const i = [...$('gGuests').children].indexOf(e.target.closest('#gGuests>div')); if (i >= 0 && save.met[GUESTS[i].id]) sheet(GUESTS[i]); };
const toolIcon = t => `<svg viewBox="0 0 64 64"><path d="M12 54L46 18" stroke="${t.svg}" stroke-width="6" stroke-linecap="round"/><ellipse cx="49" cy="14" rx="9" ry="5" transform="rotate(-48 49 14)" fill="${t.svg}"/></svg>`;
function albumGuests() {
  $('gGuests').innerHTML = GUESTS.map(g => { const m = save.met[g.id]; return `<div class="${m ? '' : 'no'}">${m ? `<b>${m.best}/3</b>` : ''}</div>`; }).join('');
  let i = 0; const el = [...$('gGuests').children], one = () => { if (!GUESTS[i] || !el[i].isConnected) return; face(el[i], GUESTS[i], 0); i++; setTimeout(one, 0); }; setTimeout(one, 0); // one at a time, so opening stays quick
}
function album() {
  $('gFinds').innerHTML = Object.entries(FINDS).map(([k, s]) => `<div class="${save.finds[k] ? '' : 'no'}"><svg viewBox="0 0 64 64">${s}</svg>${save.finds[k] > 1 ? `<b>${save.finds[k]}</b>` : ''}</div>`).join('');
  $('gTools').innerHTML = Object.entries(TOOLS).map(([k, t]) => { const ok = save.total >= t.need; return `<div class="tool ${ok ? '' : 'no'} ${save.tool === k ? 'sel' : ''}"><button data-tool="${k}" ${ok ? '' : 'disabled'} aria-label="${k} pick" style="width:100%;height:100%">${toolIcon(t)}</button>${ok ? '' : `<b>${save.total}/${t.need}</b>`}</div>`; }).join('');
}
let back = 'title';
const openAlbum = from => () => { back = from; albumGuests(); album(); show('album'); };
$('alb1').onclick = openAlbum('title'); $('alb2').onclick = openAlbum('end'); $('close').onclick = () => show(back);
$('gTools').onclick = e => { const k = e.target.closest('[data-tool]')?.dataset.tool; if (k) { save.tool = k; store(); album(); pickLook(); if (snd) for (let i = 0; i < 4; i++) snd.grain(TOOLS[k].grain, .4, { delay: i * .08 }); } };
/* settings: music on or off, and how loud */
const bgm = () => { const v = save.bgmOff ? 0 : save.bgm ?? .35; $('bgm').classList.toggle('off', !v); $('bgmOn').setAttribute('aria-pressed', !!v); $('bgmV').value = Math.round((save.bgm ?? .35) * 100); $('bgmV').style.setProperty('--p', $('bgmV').value + '%'); snd?.music(v); };
$('bgmV').oninput = e => { save.bgm = e.target.value / 100; save.bgmOff = save.bgm ? 0 : 1; bgm(); }; $('bgmV').onchange = store; $('bgmOn').onclick = () => { save.bgmOff = save.bgmOff ? 0 : 1; if (!save.bgmOff && !save.bgm && save.bgm !== undefined) save.bgm = .35; bgm(); store(); };
$('set').onclick = $('set2').onclick = e => { e.stopPropagation(); $('pop').hidden = !$('pop').hidden; bgm(); }; document.addEventListener('pointerdown', e => { if (!$('pop').hidden && !e.target.closest('#pop,#set,#set2')) $('pop').hidden = true; }, true);
$('mute').onclick = () => { save.mute = !save.mute; store(); snd.mute(save.mute); $('wave').style.opacity = save.mute ? 0 : 1; };
$('quit').onclick = () => { snd.rub(0); snd.strain(0); snd.to(snd.hush.gain, 1); snd.to(snd.duck.gain, 1); held = null; strands.forEach(s => s.visible = false); down = false; go('title'); $('fade').classList.remove('x'); stopJobs(); front(); ear.visible = false; right = false; cv.style.transform = ''; pickTool.visible = fluffTool.visible = false; waxes.forEach(w => w.mesh.visible = false); view = 0; show('title'); };
const open2 = id => { if (!snd) { snd = new Sound(bank, actx); snd.mute(save.mute); bgm(); } snd.start(); breathe(); $('pop').hidden = true; $('wave').style.opacity = save.mute ? 0 : 1; nextGuest(id); };
$('start').onclick = () => open2();
$('next').onclick = async () => { await adBreak(); nextGuest(); };
$('home').onclick = async () => { await adBreak(); fadeTo(async () => { go('title'); front(); show('title'); }); };

/* ---------- play ---------- */
const ray = V(), O = V();
function aim(cur, out) { ray.set(cur.x * half / (W / 2), cur.y * half / (H / 2), .5).unproject(cam).sub(cam.position).normalize(); return touch(O.copy(cam.position), ray, out); }
const waxAt = h => { if (!h.inside) return null; for (const w of waxes) if (w.state === 'on') { const [u, v] = w.local(h.z, h.th); if (u * u + v * v < 1.35) return w; } return null; };
let under = null;

function slip(w, tension, dx, dy, i) {
  const k = w.k, s = clamp(tension / .2, .25, 1.3), [u, v] = w.local(hit.z, hit.th), l = Math.hypot(u, v) || 1;
  if (w.peel < .05) w.dir = [-(-u / l), -(-v / l)].map(x => -x); // starts to lift where the pick came in
  w.peel += (visit.situation === 'bop' && time * 1.5 % 1 < .25 ? 1.7 : 1) * k.gain * clamp(tension / .14, .45, 1.5) * rnd(.7, 1.3); w.jolt = 1; w.dirty = true; hinted = true;
  const d = i * .014 + rnd(.006);
  snd.grain(k.grain, k.vol * s * (.55 + .45 * w.peel), { delay: d, rate: mix(.88, 1.12, w.peel) * (w.kind === 'big' ? .9 : 1) });
  snd.grain(TOOLS[save.tool].grain, .20 * s, { delay: d });
  if (w.kind === 'crystal' && Math.random() < .55) snd.grain('chime', .07 * s, { delay: d, jitter: 0 });
  if (w.kind === 'big' && Math.random() < .5) snd.grain('crisp', .3 * s, { delay: d + .01, rate: .8 });
  if (k.wet && w.peel > .5 && Math.random() < .3) snd.grain('sticky', .25 * s, { delay: d + .04, rate: .7 });
  if (Math.random() < .35 && !k.wet) { addDust(w, 1, k.color); addDust(hit.p, 1, k.color, true); }
  if (vibT <= 0) { buzz(w.kind === 'big' ? 9 : 5); vibT = .045; } sleep = clamp(sleep + .0022);
}
function playPick(dt) {
  const amt = visit.situation === 'ticklish' ? .60 : 1; dist = Math.hypot(f.x - c.x, f.y - c.y);
  aim(c, hit); under = held ? null : waxAt(hit);
  if (held) { // hanging on by its last strands
    const w = held; c.x += (f.x - c.x) * ease(7, dt); c.y += (f.y - c.y) * ease(7, dt); aim(c, hit);
    T1.copy(hit.p).addScaledVector(hit.n, .10 + .16 * w.stretch).sub(w.anchor); w.off.lerp(T1, ease(16, dt)); { const m = w.mark || (w.mark = { x: c.x, y: c.y }), far = Math.hypot(c.x - m.x, c.y - m.y); w.stretch = Math.max(w.off.length() / w.k.need, far / (.20 + w.k.need * .14)); w.tired = (w.tired || 0) + (w.stretch > .25 ? dt * .28 : 0); w.stretch += w.tired; } w.dirty = true;
    snd.strain(clamp(w.stretch), w.k.wet); uniforms.uPull.value.copy(w.off).multiplyScalar(.10 * clamp(1 - w.stretch * .3));
    pull += Math.max(0, w.stretch - (w.last || 0)); w.last = w.stretch; if (pull > .055) { pull = 0; snd.grain(w.k.wet ? 'sticky' : 'crisp', .16 + .3 * clamp(w.stretch), { rate: .8 + .7 * clamp(w.stretch) }); buzz(4); }
    if (w.stretch >= 1) { w.state = 'hold'; holdT = w.kind === 'big' ? .34 : .22; snd.hold(); go('hold'); }
  } else if (under) { // stick, build tension, slip
    const k = under.k; slipT -= dt; c.x += (f.x - c.x) * dt * 1.1; c.y += (f.y - c.y) * dt * 1.1;
    if (dist > k.thr && slipT <= 0) {
      const s = rnd(.34, .58), dx = (f.x - c.x) * s, dy = (f.y - c.y) * s; c.x += dx; c.y += dy; slip(under, dist, dx, dy, 0); slipT = k.gap * rnd(.7, 1.3);
      if (under.peel >= 1) { const w = under; held = w; w.state = 'hook'; w.peel = 1; aim(c, hit); w.anchor = hit.p.clone().addScaledVector(hit.n, .10); w.off.set(0, 0, 0); w.stretch = 0; w.last = 0; w.mark = null; w.tired = 0; pull = 0; snd.grain('peel', w.k.wet ? .28 : .5, { rate: w.kind === 'big' ? .75 : 1 }); buzz(14); }
    }
    hurt = dist > .56 * amt ? hurt + dt : Math.max(0, hurt - dt * 2); if (hurt > .13) flinch();
  } else { c.x += (f.x - c.x) * ease(24, dt); c.y += (f.y - c.y) * ease(24, dt); hurt = Math.max(0, hurt - dt); }
}
function playFluff(dt) {
  c.x += (f.x - c.x) * ease(9, dt); c.y += (f.y - c.y) * ease(9, dt); aim(c, hit);
  for (const d of dust) if (d.s === 1 && d.p.distanceTo(hit.p) < .66 && Math.random() < speed * dt * 5) { d.s = 2; d.life = 1.5; d.v.copy(hit.n).multiplyScalar(rnd(.2, .6)).add(V(rnd(-.3, .3), rnd(-.3, .3), rnd(.8, 1.8))); if (Math.random() < .3) snd.grain('crisp', .05, { rate: 1.3 }); }
  swept += speed * dt; sleep = clamp(sleep + speed * dt * .016);
  const left = dust.reduce((n, d) => n + (d.s === 1), 0); if (!left && swept > 3) { snd.rub(0); go('blow'); snd.blow(); down = false; }
}
function events(dt) {
  const s = visit.situation; evT -= dt; // the view never moves: guests react with sound, colour and expression only
  if (s === 'bop') { if (evT < 0) { evT = 1 / 3; const k = Math.round(time * 3) % 2; if (snd) k ? snd.grain('hair', .05, { to: snd.dry, rate: 1.4, jitter: 0 }) : snd.grain('tap', .07, { to: snd.dry, rate: .32, jitter: 0 }); } }
  else if (s === 'water') { if (evT < 0) { evT = rnd(1.5, 4); snd.grain('water', .22, { rate: rnd(.6, 1) }); } }
  else if (s === 'hiccup') {
    if (warn > 0) { warn -= dt; if (warn <= 0) { snd.voice('hic', .34); shake = Math.max(shake, .8); evT = rnd(4.5, 8); if (down) flinch(); else say('Hic!', .7); } }
    else if (evT < 0) { warn = 1.0; say('Lift!', .9); snd.voice('warn', .26); mood(true); moodKey = ''; }
  }
}

/* ---------- frame ---------- */
function orient(obj, at, n, spinExtra = 0) {
  T1.set(cam.position.x + 1.35, cam.position.y - 2.3, cam.position.z + .2).sub(at).normalize(); T2.copy(n).addScaledVector(T1, -n.dot(T1)); if (T2.lengthSq() < .001) T2.set(0, 1, 0); T2.normalize(); T3.crossVectors(T2, T1).normalize();
  M.makeBasis(T3, T2, T1); obj.quaternion.setFromRotationMatrix(M); obj.position.copy(at);
}
function frame(dt) {
  if (['title', 'card', 'end'].includes(phase) || phase === 'wait' && view === 0) { phaseT += dt; time += dt; if (phase === 'end') makeover(dt); $('ring').style.opacity = 0; if (!['album', 'shop', 'sheet'].some(i => $(i).classList.contains('on'))) room.render(renderer, dt, W, H, scene2()); return; }
  time += dt; phaseT += dt; idle += dt; vibT -= dt; ouchT -= dt; if ((blinkT -= dt) < 0) blinkT = rnd(2.2, 5); if ((sayT -= dt) < 0) $('say').style.opacity = 0;
  const active = phase === 'play' || phase === 'fluff', seated = visit && !['title', 'card', 'end'].includes(phase);
  /* camera */
  if (seated) events(dt);
  if (down && seated && !held && (calmT += dt) > calmN) { calmT = 0; calmN = rnd(8, 13); if (humT <= 0) humT = .01; } // steady, gentle hands: the guest melts a little
  shake *= Math.exp(-dt * 4); // only drives the blush
  const wide = W < H ? 11.2 : 14.5; cam.position.set(mix(1.0, 0, view), mix(W < H ? .5 : 1.1, 0, view), mix(wide, 4.1, view)); fit(view < .5 ? 'title' : JOB[visit?.stages[si]] ? visit.stages[si] : fitted && phase === 'rest' ? fitted : 'ear'); cam.updateMatrixWorld();
  /* light */
  const dark = seated && visit.situation === 'blackout' ? .10 : phase === 'end' ? .35 : phase === 'blow' ? .6 : 1; lights += (dark - lights) * ease(dark < .2 ? 9 : 2, dt); const flick = lights < .3 ? .85 + .15 * Math.sin(time * 13) * Math.sin(time * 7.3) : 1;
  hemi.color.set(room.mood[0]); key.color.set(room.mood[1]); hemi.intensity = 1.15 * lights; key.intensity = 2.6 * lights; rim.intensity = .5 * lights; lamp.position.set(cam.position.x - .8, cam.position.y + 1.1, cam.position.z + .1); lamp.intensity = mix(5, 25, view) * mix(.10, 1, lights);

  if (visit && JOB[visit.stages[si]] || phase === 'rest') {
    if (phase === 'shave') { job.update(dt, shaveApi); idle = down ? 0 : idle; if (down) hinted = true; }
    if (phase === 'rest') { sleep = clamp(sleep + dt * .4); if (phaseT > 1.8) finish(); }
    job.u.uFlush.value += (clamp(shake) - job.u.uFlush.value) * ease(8, dt); glow.position.copy(job.hit.p); glow.position.z += .8; glow.intensity = (phase === 'shave' ? 1.6 : 0) * mix(3.4, .6, lights) * flick;
    if (seated) { mood(); if (humT > 0 && (humT -= dt) <= 0) snd.voice(sleep > .6 ? 'sleepy' : 'good', sleep > .6 ? .18 : .24); }
    const r = $('ring'); if (phase === 'shave' && !hinted && job === shave) { const t = time * .6 % 1; r.style.transform = `translate(${W / 2 + (.5 - t) * half * .5}px,${H / 2 + half * .42}px)`; r.style.opacity = Math.sin(t * Math.PI); } else { const q = phase === 'shave' && job.todo(); if (q) { q.project(cam); r.style.transform = `translate(${(q.x + 1) / 2 * W}px,${(1 - q.y) / 2 * H}px)`; r.style.opacity = .55 + .35 * Math.sin(time * 4); } else r.style.opacity = 0; }
    renderer.render(scene, cam); return;
  }

  /* hands */
  const touching = active && down; if (active && !down && hoverMouse) { c.x += (f.x - c.x) * ease(16, dt); c.y += (f.y - c.y) * ease(16, dt); }
  if (phase === 'play' && down) playPick(dt); else if (phase === 'fluff' && down) playFluff(dt); else if (phase !== 'hold') { if (seated) aim(c, hit); under = null; }
  const v = Math.hypot(c.x - pc.x, c.y - pc.y) / Math.max(dt, .001); pc.x = c.x; pc.y = c.y; speed += (v - speed) * ease(28, dt); if (!touching) speed = 0;
  if (phase === 'play' && !down && held) { const w = held; w.state = 'on'; w.peel = .92; w.off.set(0, 0, 0); w.dirty = true; held = null; snd.strain(0); snd.grain('sticky', .3, { rate: .6 }); uniforms.uPull.value.set(0, 0, 0); }
  if (phase === 'hold') { holdT -= dt; if (holdT <= 0) { pop(held); go('play'); } }

  if (snd && active) {
    if (down) {
      snd.place(hit.inside ? hit.depth : 0, hit.th); const fl = phase === 'fluff'; snd.rub(held ? 0 : speed * (under ? .5 : 1), fl ? 'fluff' : under ? 'wax' : ''); const step = speed * dt; dist = 0;
      acc += step; const every = fl ? .20 : under || held ? 9 : .085; while (acc > every) { acc -= every * rnd(.6, 1.4); if (fl) snd.grain('fluff', .30 + .22 * clamp(speed / 2), { rate: rnd(.8, 1.15) }); else { snd.grain(TOOLS[save.tool].grain, .10 + .22 * clamp(speed / 2.5), { rate: mix(1.1, .85, hit.depth), delay: rnd(.014) }); if (visit.situation === 'water' && Math.random() < .25) snd.grain('water', .12); } }
      if (!fl && !held && hit.inside) for (const w of waxes) if (w.state === 'on' && w !== under) { const [a, b] = w.local(hit.z, hit.th), r = Math.hypot(a, b); if (r < 2.3 && Math.random() < speed * dt * 5 * (2.3 - r)) snd.grain(w.k.grain, .10 * (2.4 - r), { rate: 1.15 }); } // you hear it before you see it
      if (!fl && visit.situation === 'ticklish' && speed > 3.4 && !under && !held && Math.random() < dt * 4) { shake = .5; snd.voice('laugh', .28); say('Hehe!', .6); }
      idle = 0;
    } else { snd.rub(0); snd.strain(0); snd.place(0, 0); acc = 0; }
    if (sleep > .25) mood(); else mood();
  }
  if (snd && humT > 0 && (humT -= dt) <= 0 && seated) snd.voice(sleep > .6 ? 'sleepy' : 'good', sleep > .6 ? .18 : .24);

  /* tool pose */
  const wantLift = touching || phase === 'hold' ? 0 : 1; lift += (wantLift - lift) * ease(wantLift ? 7 : 26, dt); const out = active || phase === 'hold' ? 0 : 1;
  T1.copy(hit.p).addScaledVector(hit.n, lift * .22); T1.z += lift * .5; if (held) T1.addScaledVector(hit.n, .06); else if (under) { const [a, b] = under.local(hit.z, hit.th); T1.addScaledVector(hit.n, under.h * .6 * Math.sqrt(clamp(1 - (a * a + b * b)))); }
  if (out) T1.set(cam.position.x + 1.8, cam.position.y - 3.2, cam.position.z - 1.2);
  if (fluffTool.visible) T1.addScaledVector(hit.n, .30);
  tipPos.lerp(T1, ease(out ? 5 : lift > .5 ? 14 : 45, dt)); tipN.lerp(hit.n, ease(18, dt)).normalize();
  if (!out && !down && !hoverMouse) tipPos.y += Math.sin(time * 2) * .002;
  orient(pickTool.visible ? pickTool : fluffTool, tipPos, tipN); if (fluffTool.visible) { fluffTool.rotateZ(Math.sin(time * 9) * .05 * clamp(speed)); const sq = 1 - .10 * (1 - lift); fluffTool.scale.set(1, sq, 1); }
  glow.position.copy(tipPos).addScaledVector(tipN, .35); glow.position.z += .35; glow.intensity = (active || phase === 'hold' ? 1.3 : 0) * mix(3.2, 1, lights) * flick;
  const press = touching && !held ? (phase === 'fluff' ? .45 : under ? .55 + clamp(Math.hypot(f.x - c.x, f.y - c.y) * 2.4) * .6 : .7) : 0; uniforms.uTip.value.set(hit.p.x, hit.p.y, hit.p.z, uniforms.uTip.value.w + (press - uniforms.uTip.value.w) * ease(24, dt)); uniforms.uFlush.value += (clamp(shake) - uniforms.uFlush.value) * ease(6, dt);

  /* wax */
  for (const w of waxes) {
    if (w.state === 'on' || w.state === 'hook') { if (w.jolt > .02) { w.jolt *= Math.exp(-dt * 20); w.dirty = true; } if (w.dirty) { w.build(); w.dirty = false; } }
    else if (w.state === 'fly') {
      w.t += dt; const a = smooth(0, .55, w.t), b = smooth(1.35, 1.75, w.t); T1.set(cam.position.x, cam.position.y - .02, cam.position.z - 1.9); w.mesh.position.lerpVectors(w.from, T1, a); w.mesh.position.y -= b * 1.7; w.mesh.scale.setScalar(mix(1, .62 / Math.max(.45, (w.a + w.b) / 2) * .62, a)); w.mesh.rotateOnAxis(w.spin, dt * mix(5, 1.3, a));
      if (w.t > 1.05 && w.find) { got.push(w.find); $('found').innerHTML = `<svg viewBox="0 0 64 64">${FINDS[w.find]}</svg>`; $('found').classList.remove('pop'); void $('found').offsetWidth; $('found').classList.add('pop'); for (let i = 0; i < 6; i++) snd.grain('chime', .22, { delay: i * .06, jitter: 0, to: snd.roomIn }); w.find = null; }
      if (w.t > 1.72) { w.state = 'gone'; w.mesh.visible = false; snd.dish(w.kind === 'big'); $('pips').children[gone]?.classList.add('x'); gone++; if (gone === waxes.length && phase === 'play') { go('fluff'); tool('fluff'); swept = 0; down = false; for (const w of waxes) addDust(w, 5, w.k.color); say('✓', .8); } }
    }
  }
  if (held && held.k.wet) strands.forEach((m, i) => { const w = held, p = w.pts[(RINGS - 2) * SEGS + (i * 3.4 | 0)], a = p.w, s = clamp(w.stretch); T1.copy(p.w).addScaledVector(w.off, .8).addScaledVector(p.n, .05); T2.copy(T1).sub(a); const l = T2.length(); m.visible = l > .06; m.position.copy(a).add(T1).multiplyScalar(.5); m.quaternion.setFromUnitVectors(UP, T2.normalize()); const r = mix(.055, .012, s) * (1 + .3 * Math.sin(i * 9)); m.scale.set(r, l, r); strandMat.color.set(w.k.color); });

  /* crumbs */
  dust.forEach((d, i) => { if (d.s === 2) { d.life -= dt; d.v.y -= dt * (visit?.guest.id === 'alien' ? -.4 : 3.2); d.p.addScaledVector(d.v, dt); if (d.life <= 0) d.s = 0; } Q.setFromAxisAngle(UP, d.a + (d.s === 2 ? time * 7 : 0)); M.compose(d.p, Q, T1.setScalar(d.s ? d.r : 0)); dustMesh.setMatrixAt(i, M); }); dustMesh.instanceMatrix.needsUpdate = true;
  if (hairMesh.count) {
    let brushed = 0;
    tufts.forEach((h, i) => { T1.copy(h.p).addScaledVector(h.d, h.l * .5); const q = T1.sub(tipPos), r = q.length(), k = Math.exp(-r * r * 9) * (1 - lift); brushed += k; h.b.lerp(q.multiplyScalar(k * 2.6 / Math.max(r, .08)), ease(k > .1 ? 20 : 6, dt)); T2.copy(h.d).add(h.b).normalize(); Q.setFromUnitVectors(UP, T2); M.compose(h.p, Q, T1.set(1, h.l, 1)); hairMesh.setMatrixAt(i, M); }); hairMesh.instanceMatrix.needsUpdate = true;
    if (snd && down && brushed > .25 && Math.random() < speed * dt * 14) snd.grain('hair', .22 * clamp(brushed), {});
  }

  /* hint and phases */
  const ring = $('ring'); if (phase === 'play' && !hinted && !down) { const w = waxes[0], t = (time * .6) % 1; T1.copy(w.base).project(cam); const x = (T1.x * (right ? -1 : 1) + 1) / 2 * W, y = (1 - T1.y) / 2 * H; ring.style.transform = `translate(${x + (t - .5) * half * .34}px,${y}px) scale(${1.2 - .3 * Math.sin(t * Math.PI)})`; ring.style.opacity = Math.sin(t * Math.PI); if (idle > 1 && sayT < 0) say('Hold and rub', 2); } else if (phase === 'fluff' && swept > 3 && dust.some(d => d.s === 1)) { T1.copy(dust.find(d => d.s === 1).p).project(cam); ring.style.transform = `translate(${(T1.x * (right ? -1 : 1) + 1) / 2 * W}px,${(1 - T1.y) / 2 * H}px)`; ring.style.opacity = .55 + .35 * Math.sin(time * 4); } else ring.style.opacity = 0;
  if (phase === 'enter' && phaseT > .5) { go('play'); idle = 0; c.x = f.x = .45; c.y = f.y = -.55; }
  if (phase === 'blow') { sleep = clamp(sleep + dt * .12); mood(); if (phaseT > 1 && phaseT < 1 + dt) dust.forEach(d => { if (d.s === 1) { d.s = 2; d.life = 1.2; d.v.set(rnd(-.4, .4), rnd(-.2, .5), rnd(1.5, 3)); } }); if (phaseT > 3.4) finish(); }
  renderer.render(scene, cam);
}
let acc = 0, prev = 0, actx = null;
// fast screens do not need every frame, and a picture nobody is touching needs only half
let stir = 0; for (const e of ['pointerdown', 'pointermove', 'pointerup']) addEventListener(e, () => { stir = performance.now(); }, { passive: true, capture: true });
function loop(t) { requestAnimationFrame(loop); if (t - prev < (!down && performance.now() - stir > 2500 ? 30 : handheld ? 12 : 10)) return; const dt = Math.min(.05, (t - prev) / 1000 || .016); prev = t; if (!host.paused) frame(dt); }
requestAnimationFrame(loop);

/* ---------- boot ---------- */
pickLook(); $('fade').classList.add('x'); front(); platform.progress(40); const shown = Promise.resolve(preload(hostess)).catch(() => {}).then(() => platform.progress(80));
setTimeout(async () => { actx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' }); bank = await loadBank(actx); $('start').disabled = false; $('start').textContent = 'Open'; restore(); shown.then(() => { platform.progress(100); $('fade').classList.remove('x'); setTimeout(() => platform.ready(), 400); }); }, 60);
// for testing from the console
window.tingle = { frame, shave, skin, JOB, room, cam, get W() { return W; }, get H() { return H; }, dust, get s() { return { sleep, stage: visit?.stages[si], phase, sleep, flinches, gone, swept, visit, waxes, held, hit, got, speed, f, c, down, snd, renderer, save }; }, point: (x, y, d) => { f.x = x; f.y = y; if (d !== undefined) { if (d && !down) { c.x = pc.x = x; c.y = pc.y = y; } down = d; } }, toScreen: p => { const q = p.clone().project(cam); return [q.x * (W / 2) / half, q.y * (H / 2) / half]; }, force: v => { visit = v; } };
