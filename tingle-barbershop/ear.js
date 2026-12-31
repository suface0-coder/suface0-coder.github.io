// The ear: one continuous surface from the eardrum, up the canal, over the lip and across the head.
// Units: canal opening radius is about 1. The canal is much wider than life so a finger can play in it.
import * as THREE from './lib/three.js';

export const L = 3.3, R0 = 1.42, LIP = .45;
const TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;

// what makes one customer's ear different from the next
const E = { point: 0, lobe: 1, bx: .42, by: .30, hair: 'short', skin: '#f2b394', rosy: '#e88468', deep: '#c4553f', dark: '#5a1a14', hairA: '#1d2a33', hairB: '#3d5661' };

/* ---- outer ear as a height field ---- */
const curve = (pts, n = 46) => new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], 0))).getPoints(n);
const helix = curve([[.55, 1.75], [-.7, 1.95], [-1.75, 2.9], [-1.75, 4.7], [-.3, 6.15], [1.9, 6.2], [3.7, 4.7], [4.35, 2.3], [4.0, -.3], [3.0, -2.4], [1.9, -3.7]], 70);
const anti = curve([[.2, 4.4], [1.6, 3.9], [2.7, 2.4], [2.95, .6], [2.45, -1.1], [1.35, -2.25]]);
const anti2 = curve([[-.6, 3.1], [.9, 3.1], [2.5, 2.7]], 24);
const outline = curve([[-1.7, .6], [-2.45, 2.6], [-2.45, 5], [-.6, 6.95], [2.2, 7], [4.5, 5.2], [5.2, 2.4], [4.8, -.6], [3.6, -3], [2.3, -4.9], [.7, -5.9], [-.8, -5.2], [-1.4, -3.4], [-1.6, -1.4], [-1.7, .6]], 110);
const distTo = (c, x, y) => {
  let m = 1e9;
  for (let i = 1; i < c.length; i++) {
    const a = c[i - 1], b = c[i], dx = b.x - a.x, dy = b.y - a.y;
    const t = clamp(((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1)), ex = a.x + dx * t - x, ey = a.y + dy * t - y;
    m = Math.min(m, ex * ex + ey * ey);
  }
  return Math.sqrt(m);
};
const insideOutline = (x, y) => {
  let c = false;
  for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
    const a = outline[i], b = outline[j];
    if ((a.y > y) !== (b.y > y) && x < (b.x - a.x) * (y - a.y) / (b.y - a.y) + a.x) c = !c;
  }
  return c;
};
const G2 = (d, w) => Math.exp(-d * d / (w * w));
const bump = (x, y, px, py, wx, wy) => Math.exp(-(((x - px) / wx) ** 2) - (((y - py) / wy) ** 2));
function rawHeight(x, y) {
  const x0 = x, y0 = y;
  if (E.point && y > 2.5) { const u = (y - 2.5) / 4.5; y = 2.5 + (y - 2.5) * (1 - .22 * E.point); x -= u * u * 1.1 * E.point; x = 1.2 + (x - 1.2) * (1 + u * .75 * E.point); }
  if (y < -2.8) y = -2.8 + (y + 2.8) / E.lobe;
  const head = -.012 * (x0 * x0 + y0 * y0) - .35;
  const sd = distTo(outline, x, y) * (insideOutline(x, y) ? 1 : -1);
  const front = smooth(.2, -2.2, x);                    // blends into the cheek at the front
  const k = smooth(mix(-.05, -1.3, front), mix(.5, .9, front), sd);
  let h = head + k;
  h += G2(distTo(helix, x, y), .5) * (.35 + .65 * k);
  h += .62 * G2(distTo(anti, x, y), .58) + .34 * G2(distTo(anti2, x, y), .5);
  h += bump(x, y, -2.25, -.15, .62, .95);               // tragus
  h += .55 * bump(x, y, .95, -2.35, .7, .5);            // antitragus
  h += .55 * E.lobe * bump(x, y, .5, -4.3, 1.35, 1.2);  // lobe
  h -= .75 * bump(x, y, .75, .1, 1.95, 1.85);            // bowl
  return h;
}
const N = 260, S = 8.5, grid = new Float32Array(N * N), soft = new Float32Array(N * N);
const at = (g, x, y) => {
  const u = clamp((x + S) / (2 * S)) * (N - 1.001), v = clamp((y + S) / (2 * S)) * (N - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * N + i;
  return (g[k] * (1 - a) + g[k + 1] * a) * (1 - b) + (g[k + N] * (1 - a) + g[k + N + 1] * a) * b;
};
const lipH = new Float32Array(361);

/* ---- the canal ---- */
const lipAt = th => { const a = ((th / TAU) % 1 + 1) % 1 * 360, i = a | 0; return mix(lipH[i], lipH[i + 1], a - i); };
const depthK = z => clamp((-z - .5) / (L - .5));
const cx = z => E.bx * depthK(z) ** 2, cy = z => E.by * depthK(z) ** 2;
export const radiusAt = (z, th) => {
  const k = depthK(z), f = smooth(0, .15, k);
  return mix(R0, .46, Math.pow(k, .92)) + f * (.045 * Math.sin(3 * th + 2.1 * z) + .04 * Math.sin(2 * th - 3.1 * z + 1) + .02 * Math.sin(5 * th + 4 * z));
};
export function wall(z, th, out = new THREE.Vector3()) { const r = radiusAt(z, th); return out.set(cx(z) + r * Math.cos(th), cy(z) + r * Math.sin(th), z); }
export function wallNormal(z, th, out = new THREE.Vector3()) {
  const e = .03, a = wall(z + e, th), b = wall(z - e, th), c = wall(z, th + e), d = wall(z, th - e);
  return out.crossVectors(a.sub(b), c.sub(d)).normalize();
}

function solid(x, y, z) {
  const r = Math.hypot(x, y);
  if (r >= R0 + LIP) return z < at(grid, x, y);
  const top = lipAt(Math.atan2(y, x));
  if (z > top) return false;
  if (z > top - LIP) {
    if (r < R0) return false;
    const c = 1 - (r - R0) / LIP; return z < top - LIP + LIP * Math.sqrt(1 - c * c);
  }
  if (z < -L) return true;
  const dx = x - cx(z), dy = y - cy(z); return Math.hypot(dx, dy) > radiusAt(z, Math.atan2(dy, dx));
}
// first point where a ray meets skin
const P = new THREE.Vector3();
export function touch(o, d, out) {
  let t = Math.max(0, (o.z - 2.2) / -d.z), prev = t;
  for (let i = 0; i < 190; i++) { P.copy(o).addScaledVector(d, t); if (solid(P.x, P.y, P.z)) break; prev = t; t += .05; }
  for (let i = 0; i < 8; i++) { const m = (prev + t) / 2; P.copy(o).addScaledVector(d, m); if (solid(P.x, P.y, P.z)) t = m; else prev = m; }
  P.copy(o).addScaledVector(d, prev); out.p.copy(P);
  const th = Math.atan2(P.y - cy(P.z), P.x - cx(P.z)), lipZ = lipAt(th) - LIP;
  out.inside = P.z < lipZ; out.z = P.z; out.th = th; out.depth = clamp((lipZ - P.z) / (L + lipZ));
  out.drum = P.z < -L + .06;
  if (out.drum) out.n.set(0, 0, 1);
  else if (out.inside) wallNormal(P.z, th, out.n);
  else { const e = .06; out.n.set(at(grid, P.x - e, P.y) - at(grid, P.x + e, P.y), at(grid, P.x, P.y - e) - at(grid, P.x, P.y + e), 2 * e).normalize(); }
  return out;
}

const hairMask = (x, y) => {
  if (E.hair === 'none') return 0;
  if (E.hair === 'long') { const w = .25 * Math.sin(x * 4.1 + y * 1.5); return Math.max(smooth(5.3, 6.1, y + w - .12 * x), smooth(4.3, 5.0, x + w * .6 - .04 * y), smooth(-2.9, -3.3, x + w) * smooth(-4.6, -4.2, x + w) * smooth(-7, -5, y)); }
  const w = .22 * Math.sin(x * 5.1 + y * 2) + .12 * Math.sin(x * 11 - y * 7);
  const top = smooth(6.9, 7.5, y + w - .05 * x);
  const burn = smooth(-2.75, -3.15, x + w * .6) * smooth(-6.0, -5.6, x + w) * smooth(-1.7, -.9, y + w);
  const crown = smooth(3.6, 4.4, y + w + (x + 3) * .5) * smooth(-2.7, -3.2, x + w);
  const back = smooth(5.5, 6.1, x + w + .05 * y) * smooth(-6.8, -5.6, y + w + .2 * x);
  return Math.max(top, burn, crown, back);
};

export function shapeEar(look) {
  Object.assign(E, look);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) grid[j * N + i] = rawHeight(-S + 2 * S * i / (N - 1), -S + 2 * S * j / (N - 1));
  for (let i = 0; i <= 360; i++) { const a = i / 360 * TAU; lipH[i] = at(grid, (R0 + LIP) * Math.cos(a), (R0 + LIP) * Math.sin(a)); }
  // blurred copy: where the surface sits below its surroundings it gets shade
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    let s = 0, n = 0;
    for (let b = -12; b <= 12; b += 4) for (let a = -12; a <= 12; a += 4) { const ii = i + a, jj = j + b; if (ii >= 0 && jj >= 0 && ii < N && jj < N) { s += grid[jj * N + ii]; n++; } }
    soft[j * N + i] = s / n;
  }

  const SEG = 232, rows = [], edge = R0 + LIP;
  for (const f of [0, .4, .8]) rows.push({ drum: f });
  for (let i = 0; i <= 74; i++) rows.push({ tube: i / 74 });
  for (let i = 1; i <= 12; i++) rows.push({ lip: i / 12 });
  for (let i = 1; i <= 112; i++) rows.push({ r: edge + i * .056 });
  for (let i = 1; i <= 34; i++) rows.push({ r: edge + 112 * .056 + i * .11 + i * i * .012 });
  const W = SEG + 1, pos = new Float32Array(rows.length * W * 3), col = new Float32Array(pos.length), uv = new Float32Array(rows.length * W * 2), idx = [];
  const C = h => new THREE.Color(h), skin = C(E.skin), rosy = C(E.rosy), deep = C(E.deep), dark = C(E.dark), hair = C(E.hairA), hair2 = C(E.hairB), c = C(), hc = C();
  rows.forEach((q, j) => {
    for (let i = 0; i <= SEG; i++) {
      const th = i / SEG * TAU, co = Math.cos(th), si = Math.sin(th), top = lipAt(th) - LIP, k = j * W + i;
      if (q.drum !== undefined) {
        const r = radiusAt(-L, th) * q.drum;
        P.set(cx(-L) + r * co, cy(-L) + r * si, -L - .22 * (1 - q.drum * q.drum)); c.copy(dark).lerp(deep, .35).multiplyScalar(1 - .4 * q.drum);
      } else if (q.tube !== undefined) {
        const z = mix(-L, top, q.tube), d = depthK(z); wall(z, th, P);
        c.copy(rosy).lerp(deep, smooth(.02, .4, d)).lerp(dark, smooth(.35, 1, d) * .85);
      } else {
        let r;
        if (q.lip !== undefined) { const a = q.lip * Math.PI / 2; r = R0 + LIP * (1 - Math.cos(a)); P.set(r * co, r * si, top + LIP * Math.sin(a)); }
        else {
          r = q.r; P.set(r * co, r * si, at(grid, r * co, r * si));
          if (Math.max(Math.abs(P.x), Math.abs(P.y)) > S - .2) P.z = -.35 - .012 * r * r;
        }
        const cav = at(soft, P.x, P.y) - at(grid, P.x, P.y);
        c.copy(skin).lerp(rosy, clamp(.12 + smooth(3.2, 1.2, r) * .75 + cav * .9));
        c.multiplyScalar(clamp(1.02 - Math.max(0, cav) * .95 + Math.max(0, -cav) * .16, .32, 1.12));
        const hm = hairMask(P.x, P.y);
        if (hm > 0) {
          const flow = P.x * 3.2 + Math.sin(P.y * .8 + P.x * .3) * 1.3, s1 = .5 + .5 * Math.sin(flow * 4.2 + Math.sin(P.y * 1.7) * .8), s2 = .5 + .5 * Math.sin(flow * 11 + P.y);
          P.z += hm * (.22 + .20 * s1 + .05 * s2);
          c.lerp(hc.copy(hair).lerp(hair2, s1 * .6 + s2 * .25), smooth(.1, .6, hm));
        }
      }
      pos.set([P.x, P.y, P.z], k * 3); col.set([c.r, c.g, c.b], k * 3);
      uv.set([i / SEG * 12, (q.tube ?? 1) * 6 + (q.r ? (q.r - R0) * 1.1 : 0)], k * 2);
      if (j && i) idx.push(k - W - 1, k - 1, k, k - W - 1, k, k - W);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  const nn = g.attributes.normal, v = new THREE.Vector3(); // hide the seam
  for (let j = 0; j < rows.length; j++) {
    const a = j * W, b = a + SEG;
    v.set(nn.getX(a) + nn.getX(b), nn.getY(a) + nn.getY(b), nn.getZ(a) + nn.getZ(b)).normalize();
    nn.setXYZ(a, v.x, v.y, v.z); nn.setXYZ(b, v.x, v.y, v.z);
  }
  return g;
}

export function earMaterial(uniforms) {
  // fine pores
  const cv = document.createElement('canvas'); cv.width = cv.height = 256; const x = cv.getContext('2d'); x.fillStyle = '#888'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2600; i++) { const s = Math.random() < .5 ? 60 : 200; x.fillStyle = `rgba(${s},${s},${s},.16)`; x.beginPath(); x.arc(Math.random() * 256, Math.random() * 256, .6 + Math.random() * 2.2, 0, 7); x.fill(); }
  const tex = new THREE.CanvasTexture(cv); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.anisotropy = 4;

  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .56, bumpMap: tex, bumpScale: .9 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      uniform vec4 uTip; uniform vec3 uPull; varying vec3 vP;`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
      vec3 dt = position - uTip.xyz; float gg = exp(-dot(dt,dt)/.085), ww = exp(-dot(dt,dt)/.30);
      vec3 n0 = objectNormal; objectNormal = normalize(n0 - dt * (uTip.w * (gg*2.6 - ww*.55)));`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      transformed += n0 * uTip.w * (ww*.055 - gg*.15) + uPull * ww; vP = position;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform vec4 uTip; uniform vec4 uWax[8]; uniform float uFlush; varying vec3 vP;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      { float d = distance(vP, uTip.xyz); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*vec3(1.06,.68,.62), exp(-d*d/.22)*clamp(uTip.w,0.,1.)*.75);
        for (int i=0;i<8;i++) { float r = abs(uWax[i].w), q = distance(vP, uWax[i].xyz)/max(r,.01);
          if (uWax[i].w > 0.) diffuseColor.rgb *= 1. - .62*smoothstep(1.35,.75,q);
          else if (uWax[i].w < 0.) diffuseColor.rgb = mix(diffuseColor.rgb, diffuse*vec3(1.05,.62,.55), .5*smoothstep(1.1,.2,q)); }
        diffuseColor.rgb *= mix(vec3(1.), vec3(1.07,.86,.82), uFlush); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { float f = 1. - clamp(dot(normalize(vViewPosition), normal), 0., 1.); // light bleeding through thin skin
        totalEmissiveRadiance += diffuseColor.rgb * vec3(.55,.16,.09) * (pow(f,2.2)*.75 + .10); }`);
  };
  return m;
}
