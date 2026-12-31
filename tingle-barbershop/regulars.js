// People come back: hair grows, friendship grows, and each one tells a small story without words.
import { GUESTS, FINDS } from './guests.js';
const HOURS = 20, ROUNDS = 8;                         // a full regrowth: about a day, or eight other guests
export const LEVEL = [1, 2, 4, 6, 9];                  // visits for each heart
export const hearts = m => LEVEL.filter(n => (m?.n || 0) >= n).length;
export const panels = m => [2, 4, 6].filter(n => (m?.n || 0) >= n).length; // story pictures opened
export const outfit = m => (m?.n || 0) >= 4;           // the second outfit
export const can = g => ['cut', 'wash', 'wax', 'shave', 'skin', 'ear'].filter(j => ({ cut: !g.bald && !g.buzz, wash: true, wax: !!g.wax2?.length, shave: !!g.shave, skin: !g.kid, ear: true })[j]);
// 0 freshly done, 1 fully grown back
export function grown(save, id, job, now = Date.now()) { const d = save.met[id]?.j?.[job]; return d ? Math.min(1, Math.max(0, now - d[0]) / 36e5 / HOURS + (save.total - d[1]) / ROUNDS) : 1; }
export function remember(save, id, jobs, now = Date.now()) { const m = save.met[id] || (save.met[id] = { n: 0, best: 0 }); m.j = m.j || {}; for (const j of jobs) m.j[j] = [now, save.total]; return m; }
// one, two or three jobs that have grown back, in the order a barber would do them
export function plan(save, g, rng = Math.random) {
  const all = can(g).filter(j => grown(save, g.id, j) > .4), done = save.jobs || {}; if (!all.length) return ['ear']; const n = Math.min(all.length, rng() < .30 ? 3 : 2), left = all.slice(), out = [];
  while (out.length < n) { const w = left.map(j => done[j] ? 1 : 3), t = w.reduce((a, b) => a + b, 0); let r = rng() * t, i = 0; while (i < left.length - 1 && (r -= w[i]) > 0) i++; out.push(left.splice(i, 1)[0]); }
  return can(g).filter(j => out.includes(j));
}
// how the guest looks, given what has been done before and during this visit
export const looks = (grow, done) => { const off = j => done.includes(j) || grow[j] < .4; return { shaved: off('shave'), clear: off('skin'), cut: off('cut'), waxed: off('wax') }; };
// three bookings a day, the same all day long
export function bookings(save, day = new Date().toLocaleDateString('en-CA')) {
  if (save.day?.d !== day) { let s = [...day].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7); const r = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296, pool = GUESTS.filter(g => g.rare > 3 || save.met[g.id]), ids = []; while (ids.length < 3) { const g = pool[r() * pool.length | 0]; if (!ids.includes(g.id)) ids.push(g.id); } save.day = { d: day, ids, done: [] }; } return save.day;
}
export const JOBICON = {
  cut: '<path d="M20 8l14 26M44 8L30 34" stroke="currentColor" stroke-width="6" stroke-linecap="round"/><g fill="none" stroke="currentColor" stroke-width="6"><circle cx="21" cy="47" r="9"/><circle cx="43" cy="47" r="9"/></g>',
  wash: '<circle cx="24" cy="38" r="16"/><circle cx="45" cy="24" r="10"/><circle cx="47" cy="47" r="7"/><circle cx="26" cy="13" r="6"/>',
  wax: '<path d="M12 14h40v20c0 5-6 5-6 0s-6-4-6 2v12c0 6-8 6-8 0V38c0-6-7-5-7 0v4c0 5-7 5-7 0V34c0-5-6-4-6 0z"/><path d="M10 6h44v7H10z" opacity=".6"/>',
  shave: '<path d="M8 12h48v14H8z"/><path d="M28 26h8v32h-8z"/><path d="M8 18h48" stroke="var(--ink)" stroke-width="3"/>',
  skin: '<path d="M32 6a24 26 0 1 0 .1 0z" fill="none" stroke="currentColor" stroke-width="6"/><circle cx="24" cy="28" r="4"/><circle cx="40" cy="28" r="4"/><path d="M22 42q10 8 20 0" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round"/>',
  ear: '<path d="M18 28a16 16 0 1 1 30 8c-4 6-8 7-8 14a8 8 0 0 1-15 3" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round"/><path d="M27 28a7 7 0 1 1 11 6c-4 3-5 5-5 8" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round"/>',
};
const I = {
  paper: '<path d="M12 18h30v38H12z" fill="#fff"/><path d="M20 8h32v40H20z" fill="#f2e9da"/><path d="M26 18h20M26 27h20M26 36h13" stroke="#8fa0b5" stroke-width="3"/>', moon: '<path d="M32 8a24 24 0 1 0 24 32A20 20 0 0 1 32 8z" fill="#ffd66b"/>', sun: '<circle cx="32" cy="32" r="13" fill="#ffc53d"/><g stroke="#ffc53d" stroke-width="5" stroke-linecap="round"><path d="M32 6v6M32 52v6M6 32h6M52 32h6M14 14l4 4M46 46l4 4M50 14l-4 4M18 46l-4 4"/></g>',
  heart: '<path d="M32 56C10 40 8 28 12 20c5-9 16-8 20 2 4-10 15-11 20-2 4 8 2 20-20 36z" fill="#ff5b7a"/>', cup: '<path d="M18 8h28v16a14 14 0 0 1-28 0zM28 38h8v10h-8zM20 48h24v8H20z" fill="#ffc53d"/><path d="M18 12H8c0 12 4 16 11 16M46 12h10c0 12-4 16-11 16" fill="none" stroke="#ffc53d" stroke-width="4"/>', house: '<path d="M8 32L32 10l24 22" fill="none" stroke="#d8404f" stroke-width="6"/><path d="M15 32h34v24H15z" fill="#ffe2b8"/><path d="M27 40h10v16H27z" fill="#8a5433"/>',
  ship: '<path d="M6 40h52l-8 16H14z" fill="#8a4f2c"/><path d="M31 6v34" stroke="#5a3320" stroke-width="4"/><path d="M34 9c14 4 18 14 16 25H34zM29 13C16 17 13 26 13 34h16z" fill="#fff1dc"/>', wave: '<path d="M4 44c8-26 28-36 44-24-10-2-16 4-14 12 2 9 14 12 26 8v18H4z" fill="#3fa9d0"/><path d="M48 20c-10-2-16 4-14 12" fill="none" stroke="#fff" stroke-width="4"/>', cake: '<path d="M10 34h44v20H10z" fill="#ffd9e0"/><path d="M10 34c0-8 6-10 22-10s22 2 22 10c-4 6-8 0-11 4s-7-2-11 1-7-3-11-1-8 0-11-4z" fill="#ff7d96"/><path d="M32 10v14" stroke="#ffc53d" stroke-width="4"/><circle cx="32" cy="8" r="4" fill="#ff9a3c"/>',
  crowd: '<g fill="#ffb3c4"><circle cx="16" cy="28" r="8"/><circle cx="48" cy="28" r="8"/><path d="M4 56c0-20 24-20 24 0zM36 56c0-20 24-20 24 0z"/></g><g fill="#ff7d96"><circle cx="32" cy="22" r="9"/><path d="M18 58c0-26 28-26 28 0z"/></g>', bike: '<g fill="none" stroke="#2f8f9c" stroke-width="5"><circle cx="16" cy="44" r="11"/><circle cx="48" cy="44" r="11"/><path d="M16 44l12-22h14l6 22M28 22l8 22H16M24 20h9M42 22l-2-9h8"/></g>', shoe: '<path d="M8 24c10 8 16 2 22-2 4 12 16 14 26 18v10H8z" fill="#ff9db2"/><path d="M30 22c-6-8-14-8-20-14" fill="none" stroke="#ff9db2" stroke-width="4"/>',
  pot: '<path d="M10 26h44c2 18-6 30-22 30S8 44 10 26z" fill="#3a2f45"/><path d="M6 22h52v7H6z" fill="#57466a"/><g fill="#8ee05a"><circle cx="24" cy="16" r="6"/><circle cx="38" cy="12" r="8"/><circle cx="46" cy="20" r="4"/></g>', pan: '<path d="M8 40h40a20 14 0 0 1-40 0z" fill="#3b3b47"/><path d="M48 40h14" stroke="#3b3b47" stroke-width="6"/><path d="M14 38c2-10 8-8 10-14 2 8 8 4 9 14z" fill="#ff8a3c"/>', fire: '<path d="M32 4c4 14 18 18 18 34a18 18 0 0 1-36 0c0-8 5-11 7-18 5 3 6 6 6 9 5-6 6-14 5-25z" fill="#ff7a2f"/><path d="M32 34c3 6 8 8 8 14a8 8 0 0 1-16 0c0-6 5-8 8-14z" fill="#ffd34d"/>',
  rocket: '<path d="M32 4c12 10 14 24 10 40H22C18 28 20 14 32 4z" fill="#eef3ff"/><circle cx="32" cy="24" r="6" fill="#4fb0d8"/><path d="M22 34l-10 12 10 1M42 34l10 12-10 1" fill="#d8404f"/><path d="M26 47h12l-6 13z" fill="#ffb02e"/>', flower: '<path d="M32 34v26" stroke="#5fa04e" stroke-width="5"/><g fill="#ff9dc0"><circle cx="32" cy="14" r="9"/><circle cx="20" cy="24" r="9"/><circle cx="44" cy="24" r="9"/><circle cx="25" cy="37" r="9"/><circle cx="39" cy="37" r="9"/></g><circle cx="32" cy="27" r="7" fill="#ffd34d"/>', lamp: '<path d="M20 20h24l6 26H14z" fill="#ffe08a"/><path d="M24 8h16v12H24zM12 46h40v9H12z" fill="#8a5a33"/>', tree: '<path d="M27 38h10v20H27z" fill="#8a5a33"/><circle cx="32" cy="22" r="18" fill="#5fae58"/><circle cx="18" cy="32" r="11" fill="#5fae58"/><circle cx="46" cy="32" r="11" fill="#5fae58"/>',
};
// three pictures each: [background, icon, face: 0 awake .. 1 asleep, or 'o' for surprise]
export const STORY = {
  clerk: [['#3a4a6b', 'paper', .75], ['#6b5a8a', 'key', 'o'], ['#e59a5c', 'bike', 0]], grandpa: [['#7a6a58', 'ring', .5], ['#5f8a6a', 'bike', 'o'], ['#d8708a', 'heart', 0]], viking: [['#3f6f8f', 'ship', .3], ['#56708a', 'crowd', 'o'], ['#d97a52', 'cake', 0]], swimmer: [['#2f7fa8', 'fish', .5], ['#3f9fb8', 'wave', 'o'], ['#e0a83c', 'cup', 0]],
  dj: [['#4b2f86', 'moon', .7], ['#8a3f8f', 'note', 0], ['#d8508a', 'crowd', 'o']], kid: [['#6fa85a', 'seed', 0], ['#5f9ac8', 'tree', 'o'], ['#f0b04c', 'house', 0]], miner: [['#4a3a34', 'lamp', .5], ['#3f6f7a', 'gem', 'o'], ['#d8708a', 'ring', 0]], elf: [['#3f6f4f', 'seed', .2], ['#4a5a9a', 'star', 0], ['#7fb85a', 'tree', 'o']],
  alien: [['#2a2f5a', 'planet', .4], ['#7a5a9a', 'heart', 'o'], ['#3f6f9a', 'rocket', 0]], golem: [['#6a6458', 'moon', .8], ['#7a9a5a', 'flower', 'o'], ['#e59a5c', 'house', 0]], surfer: [['#3f8fb0', 'wave', 'o'], ['#5fb0a0', 'pearl', 0], ['#f0a04c', 'sun', 0]], dancer: [['#7a5a7a', 'shoe', .7], ['#a85a7a', 'flower', 'o'], ['#e0a83c', 'cup', 0]],
  witch: [['#3a2a55', 'pot', 0], ['#4a7a4a', 'ghost', 'o'], ['#c86a9a', 'cake', 0]], chef: [['#8a4a34', 'fire', 'o'], ['#6a5a4a', 'pan', .3], ['#e0a83c', 'star', 0]],
};
export const icon = k => `<svg viewBox="0 0 64 64">${I[k] || FINDS[k]}</svg>`;
