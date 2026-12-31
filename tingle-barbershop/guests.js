// Who comes in, what is going on tonight, and what may be hiding in there.
const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const pick = a => a[Math.random() * a.length | 0];
function weighted(list, w) { let t = 0; for (const x of list) t += w(x); let r = Math.random() * t; for (const x of list) if ((r -= w(x)) <= 0) return x; return list[0]; }

const S = { // skin: base, blush, inside, deep
  light: ['#f4bb9e', '#ea8d72', '#c85a44', '#5c1c16'], tan: ['#dc9a72', '#cf7452', '#a94634', '#481610'], brown: ['#a9694a', '#a45540', '#8a3a2e', '#38100d'],
  deep: ['#7a4a38', '#84433a', '#742f2a', '#2c0d0d'], green: ['#9ccf7a', '#6fb56b', '#3f8f63', '#123a33'], blue: ['#9fb8e6', '#8a8fdc', '#6459b8', '#231a55'], stone: ['#b9b3a6', '#a08f86', '#7d6462', '#2f2224'],
};
// wax: how often each kind appears. rare: chance weight of the guest walking in
export const GUESTS = [
  { id: 'clerk',  wax2: [], skin: 'light', hair: ['#1b2530', '#3b5260'], style: 'short', point: 0, lobe: 1,    rare: 10, shave: { len: .055 }, wax: { dry: 4, sticky: 3, big: 1 }, likes: ['nod', 'calm', 'hiccup'] },
  { id: 'grandpa',skin: 'tan',   hair: ['#8d9298', '#e6e6e2'], style: 'none', bald: true, point: 0, lobe: 1.45, rare: 10, shave: { len: .10, patchy: true }, wax: { dry: 6, sticky: 1, big: 2 }, tufts: 34, likes: ['calm', 'nod'] },
  { id: 'viking', skin: 'light', hair: ['#8a3512', '#e08a3c'], style: 'long',  long: true, wax2: ['back', 'arm'], point: 0, lobe: 1.1,  rare: 8,  shave: { len: .24, jaw: 1.06 }, wax: { dry: 1, sticky: 2, big: 5 }, tufts: 12, likes: ['calm', 'ticklish'] },
  { id: 'swimmer',skin: 'brown', hair: ['#14181f', '#2b3a4d'], style: 'none',  wax2: ['leg'], buzz: true, point: 0, lobe: .9,   rare: 8,  wax: { dry: 0, sticky: 6, big: 1 }, likes: ['water'] },
  { id: 'dj',     skin: 'deep',  hair: ['#3b1747', '#b04bc0'], style: 'short', style2: 'curl', point: 0, lobe: 1,    rare: 8,  shave: { len: .07, patchy: true }, wax: { dry: 3, sticky: 3, big: 1 }, likes: ['bop'] },
  { id: 'kid',    skin: 'light', hair: ['#7a4a1c', '#d59a4a'], style: 'short', kid: true, point: 0, lobe: .75,  rare: 8,  wax: { dry: 3, sticky: 4, big: 0 }, likes: ['ticklish', 'hiccup'] },
  { id: 'miner',  skin: 'tan',   hair: ['#241a16', '#5c4436'], style: 'short', wax2: ['back', 'arm'], point: 0, lobe: 1.1,  rare: 7,  shave: { len: .13 }, wax: { dry: 3, sticky: 0, big: 3, crystal: 1 }, likes: ['blackout'] },
  { id: 'elf',    skin: 'light', hair: ['#b99a52', '#fff0b8'], style: 'long',  long: true, fair: true, point: 1, lobe: .7,   rare: 4,  wax: { dry: 1, sticky: 1, big: 0, crystal: 5 }, likes: ['calm', 'ticklish'] },
  { id: 'alien',  skin: 'green', hair: ['#000000', '#000000'], style: 'none',  bald: true, point: .45, lobe: .6, rare: 3,  wax: { slime: 5, crystal: 1 }, likes: ['bop', 'hiccup', 'blackout'] },
  { id: 'golem',  skin: 'stone', hair: ['#3f5a34', '#8fae58'], style: 'short', style2: 'curl', point: 0, lobe: 1.2,  rare: 2,  shave: { len: .11, jaw: 1.08 }, wax: { big: 3, crystal: 3 }, likes: ['calm', 'blackout'] },
  { id: 'surfer', skin: 'tan', hair: ['#8f5a26', '#f6d794'], style: 'long', long: true, fair: true, wax2: ['leg', 'under'], point: 0, lobe: .85, rare: 9, wax: { dry: 1, sticky: 5, big: 1 }, likes: ['water', 'calm'] },
  { id: 'dancer', skin: 'light', hair: ['#24120d', '#6b3a26'], style: 'long', long: true, wax2: ['leg', 'under'], point: 0, lobe: .75, rare: 9, wax: { dry: 5, sticky: 2, big: 0 }, likes: ['nod', 'ticklish'] },
  { id: 'witch',  skin: 'light', hair: ['#2f154c', '#b277e6'], style: 'long', long: true, wax2: ['leg', 'arm'], point: .3, lobe: .85, rare: 6, wax: { dry: 1, sticky: 2, big: 1, crystal: 3 }, likes: ['blackout', 'hiccup'] },
  { id: 'chef',   skin: 'brown', hair: ['#23110b', '#8a4a26'], style: 'short', style2: 'curl', trim: true, wax2: ['arm', 'under'], point: 0, lobe: 1, rare: 9, wax: { dry: 3, sticky: 4, big: 2 }, likes: ['calm', 'bop'] },
];
export const SITUATIONS = {
  calm:     { icon: '<path d="M32 12a18 18 0 1 0 20 24A15 15 0 0 1 32 12z"/>' },
  nod:      { icon: '<path d="M10 22h16L10 42h16M34 14h20L34 36h20" fill="none" stroke="currentColor" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"/>' },
  hiccup:   { icon: '<path d="M32 6l6 14 15-3-9 13 11 10-15 2 1 15-11-11-12 9 3-15-14-5 13-7-6-14 14 6z"/>' },
  ticklish: { icon: '<path d="M50 8C28 8 14 24 14 44l-4 12 5 1 4-9c20 2 32-14 31-40zM20 44c4-12 12-20 22-27" stroke="var(--ink)" stroke-width="3"/>' },
  water:    { icon: '<path d="M32 6c10 14 17 22 17 33a17 17 0 0 1-34 0C15 28 22 20 32 6z"/>' },
  bop:      { icon: '<path d="M24 48V14l28-6v32" fill="none" stroke="currentColor" stroke-width="6"/><ellipse cx="17" cy="48" rx="9" ry="7"/><ellipse cx="45" cy="41" rx="9" ry="7"/>' },
  blackout: { icon: '<path d="M36 4L14 36h14l-4 24 24-34H33z"/>' },
};

export const FINDS = {
  pearl:  '<circle cx="32" cy="32" r="19" fill="#f7ecef"/><circle cx="25" cy="25" r="6" fill="#fff"/><path d="M18 40a19 19 0 0 0 30 3 24 24 0 0 1-30-3z" fill="#d7b7c8"/>',
  coin:   '<circle cx="32" cy="32" r="21" fill="#e9a92e"/><circle cx="32" cy="32" r="15" fill="#ffd668"/><path d="M29 22h6v20h-6z" fill="#c07d12"/>',
  button: '<circle cx="32" cy="32" r="21" fill="#3f8fb0"/><circle cx="32" cy="32" r="15" fill="#5bb3d3"/><g fill="#1e4d63"><circle cx="27" cy="27" r="3"/><circle cx="37" cy="27" r="3"/><circle cx="27" cy="37" r="3"/><circle cx="37" cy="37" r="3"/></g>',
  seed:   '<path d="M20 44c-6-12 4-24 14-22 10 3 10 22-2 27-5 1-9-1-12-5z" fill="#8a5a33"/><path d="M34 24c0-10 6-16 16-16 0 10-6 16-16 16z" fill="#7bbf4c"/>',
  key:    '<g fill="none" stroke="#d9b04a" stroke-width="7"><circle cx="22" cy="24" r="11"/><path d="M30 32l22 22M44 46l7-7"/></g>',
  note:   '<path d="M24 46V14l26-6v30" fill="none" stroke="#e5516a" stroke-width="6"/><ellipse cx="17" cy="46" rx="9" ry="7" fill="#e5516a"/><ellipse cx="43" cy="38" rx="9" ry="7" fill="#e5516a"/>',
  fish:   '<path d="M8 32c10-16 28-16 38 0-10 16-28 16-38 0z" fill="#f08a4b"/><path d="M42 32l15-12v24z" fill="#d9662a"/><circle cx="19" cy="29" r="3" fill="#222"/>',
  star:   '<path d="M32 6l8 17 18 2-13 13 3 19-16-9-16 9 3-19L6 25l18-2z" fill="#ffd34d"/>',
  gem:    '<path d="M14 24l10-12h16l10 12-18 30z" fill="#58c7c1"/><path d="M14 24h36L32 54zM24 12l8 12 8-12" fill="#a9efe8" opacity=".6"/>',
  ring:   '<circle cx="32" cy="38" r="16" fill="none" stroke="#e3b34a" stroke-width="6"/><path d="M24 14l4-6h8l4 6-8 10z" fill="#f2637e"/>',
  planet: '<circle cx="32" cy="32" r="15" fill="#a07be0"/><ellipse cx="32" cy="32" rx="28" ry="8" fill="none" stroke="#f4c76b" stroke-width="4" transform="rotate(-20 32 32)"/>',
  ghost:  '<path d="M14 56V30a18 18 0 0 1 36 0v26l-6-6-6 6-6-6-6 6-6-6z" fill="#eef3ff"/><circle cx="26" cy="29" r="3.5" fill="#333"/><circle cx="38" cy="29" r="3.5" fill="#333"/>',
};
const OWN = { swimmer: ['fish', 'pearl'], dj: ['note'], elf: ['seed', 'star'], miner: ['gem', 'coin'], alien: ['planet', 'star'], viking: ['ring', 'coin'], golem: ['gem', 'ghost'], clerk: ['button', 'key'], kid: ['button', 'star'], grandpa: ['ring', 'key'], surfer: ['pearl', 'fish'], dancer: ['ring', 'star'], witch: ['ghost', 'gem'], chef: ['seed', 'coin'] };

import { PERSONA } from './persona.js';
import { plan, grown, can, outfit } from './regulars.js';
export function rollVisit(save, last, want, booked) {
  const g = weighted(GUESTS, x => x.id === last ? 0 : x.rare * (save.met[x.id] ? 1 : 1.8));
  const first = save.total === 0;
  const guest = booked ? GUESTS.find(x => x.id === booked) : want ? GUESTS.find(x => x.id === want[0]) : first ? GUESTS[0] : g;
  const situation = want ? want[1] : first ? 'calm' : Math.random() < .72 ? pick(guest.likes) : pick(Object.keys(SITUATIONS));
  const count = first ? 4 : 4 + (Math.random() * 3 | 0), kinds = Object.keys(guest.wax);
  const list = Array.from({ length: count }, () => weighted(kinds, k => guest.wax[k]));
  if (situation === 'water') list.forEach((k, i) => { if (k === 'dry') list[i] = 'sticky'; });
  // spread around the canal, never two on top of each other
  const wax = [], base = rnd(6.28);
  list.sort((a, b) => (b === 'big') - (a === 'big'));
  for (const kind of list) {
    for (let t = 0; t < 80; t++) {
      const big = kind === 'big', a = big ? rnd(.5, .66) : rnd(.27, .44), b = big ? rnd(.5, .68) : rnd(.25, .42);
      const z = big ? rnd(-1.95, -1.35) : rnd(-2.35, -.95), th = base + rnd(6.28);
      const clear = wax.every(w => { let d = Math.abs(w.th - th) % 6.283; d = Math.min(d, 6.283 - d) * (1.42 + (z + .5) * .34); return Math.hypot(d / (w.b + b), (z - w.z) / (w.a + a)) > 1.0; });
      if (clear) { wax.push({ kind, a, b, z, th, h: big ? rnd(.26, .36) : rnd(.11, .19) }); break; }
    }
  }
  let find = null;
  if (!first && Math.random() < .5) { const pool = Math.random() < .6 ? OWN[guest.id] : Object.keys(FINDS), fresh = pool.filter(f => !save.finds[f]); find = pick(fresh.length && Math.random() < .7 ? fresh : pool); }
  if (save.total === 1) find = 'button';
  if (find) wax[Math.random() * wax.length | 0].find = find;
  const s = S[guest.skin], who = PERSONA[guest.id], grow = Object.fromEntries(can(guest).map(j => [j, grown(save, guest.id, j)])); let stages = first ? ['shave', 'ear'] : plan(save, guest); if (want && want[2]) stages = want[2]; for (const j of stages) grow[j] = Math.max(.45, grow[j] ?? 1); const n = save.met[guest.id]?.n || 0;
  return {
    stages, grow, part: want?.[3]?.part || (guest.wax2?.length ? pick(guest.wax2) : ''), alt: outfit(save.met[guest.id]) && n % 2 === 0, booked: !!booked, job: want?.[3]?.job,
    guest, situation, wax, first, right: !first && Math.random() < .5,
    look: { id: guest.id, face: who.face, lip: who.lip, skin: who.skin, rosy: who.blush, deep: s[2], dark: s[3], hairA: guest.hair[0], hairB: guest.hair[1], hair: guest.style, point: guest.point, lobe: guest.lobe * rnd(.88, 1.12), bx: rnd(-.32, .32), by: rnd(-.26, .26) },
  };
}
