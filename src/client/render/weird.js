// The strangeness of the dead city (LORE.md): what the Night of Two Suns left, and what is still going on in it.
// - hotspots: craters where the cores cracked, their floors fused to green glass, crazed and ringed, still glowing
//   (it pulses, motes rise off it, a rig's feed crackles near one), and the pale flowers coming up round their rims
// - flash shadows: where a person (a dog, a bicycle) stood when the light came, the ground round them bleached and
//   their shape left on it, darker
// - the rustfall's ash, drifted in rippled dunes; fused-glass streaks; birch splitting the paving
// - the machines at their posts: kerb terminals still printing fines in dead money (the street drifted with tickets),
//   traffic lights still cycling for no one
// - the crows, who know the wall's schedule better than most crews, and lift off when a rig comes near
// - two suns: every wall throws a second, colder shadow; and every few minutes the dead ship Ember crosses over,
//   its shadow sliding across the whole city
// All of it is the client's: placed from the city's own seed, the same for everyone, and never in the way of play.
import { HI, lightPool } from './sprites.js';

const F = 1 / HI;
const hexRgb = n => [(n >> 16) & 255, (n >> 8) & 255, n & 255];

// flash shadows, hand-drawn at the fine grid ('#' the shape)
export const SHADOW = {
  walker: [
    '....###.....', '...#####....', '...#####....', '....###.....', '.....#......', '...#####....', '..#######...', '.##.###.##..',
    '.#..###..#..', '.#..###..#..', '#...###...#.', '....###.....', '....###.....', '...##.##....', '...##.##....', '..##...##...',
    '..##...##...', '.##.....##..', '.##.....##..', '##.......##.',
  ],
  pair: [   // a grown-up and a child, holding hands
    '...###..............', '..#####.............', '..#####.............', '...###..............', '....#.........##....', '..#####......####...',
    '.#######.....####...', '##.###.##.....##....', '#..###..##.....#....', '#..###...##..####...', '...###....######.#..', '...###.......###..#.',
    '..##.##......###....', '..##.##......#.#....', '.##...##.....#.#....', '.##...##....##.##...', '##.....##...#...#...', '##.....##...........',
  ],
  sitter: [   // someone sitting on a step
    '...###........', '..#####.......', '..#####.......', '...###........', '...####.......', '..######......', '..#######.....', '..###..##.....',
    '..###...#.....', '..########....', '..#########...', '.........##...', '.........##...', '.........##...', '########.###..', '..............',
  ],
  dog: ['..........##..', '.........####.', '#........###..', '.#########....', '.#########....', '.##.....##....', '.#.......#....', '.#.......#....'],
  bike: [
    '..........##..........', '.......#..#...........', '.......####...........', '..####.#..#.#..####...', '.#....#....###.#....#.', '#....##.....#.#.....#',
    '#...#.#....#..#.....#.', '#..#..#####...#.....#.', '.#....#.......#....#..', '..####.........####...',
  ].map(r => r.padEnd(22, '.').slice(0, 22)),
};
const SHADOW_KEYS = Object.keys(SHADOW);
const CROW = {
  sit: ['..##....', '.####...', '######..', '.#####..', '..#.#...'],
  up: ['#.....#...', '##...##...', '.##.##....', '..###.....', '..##......'],
  down: ['..###.....', '.#####....', '##.#.##...', '#.....#...', '..........'],
};

// where the strange things are: from the city's seed, kept off the walls. rng: a seeded () => [0, 1)
export function weirdSites(rng, size, open) {
  const half = size / 2, pick = (m, tries, ok) => {
    for (let i = 0; i < tries; i++) { const x = (rng() * 2 - 1) * (half - m), y = (rng() * 2 - 1) * (half - m); if (ok(x, y)) return { x, y }; }
    return null;
  };
  const hot = [], posts = [], crows = [];
  const nHot = Math.max(6, Math.round((size / 3000) ** 2 * 1.4));
  for (let i = 0; i < nHot * 3 && hot.length < nHot; i++) {
    const R = 260 + rng() * 260, at = pick(R + 100, 30, (x, y) => open(x, y, 120) && hot.every(h => Math.hypot(h.x - x, h.y - y) > h.R + R + 600));
    if (at) hot.push({ ...at, R, seed: (rng() * 1e9) | 0 });
  }
  const nPost = Math.round((size / 3000) ** 2 * 5);
  for (let i = 0; i < nPost; i++) { const at = pick(60, 20, (x, y) => open(x, y, 30)); if (at) posts.push({ ...at, k: rng() < 0.55 ? 'fine' : 'lights', ph: rng() * 9 }); }
  const nFlock = Math.round((size / 3000) ** 2 * 4);
  for (let i = 0; i < nFlock; i++) {
    const at = pick(80, 20, (x, y) => open(x, y, 40)); if (!at) continue;
    const n = 3 + Math.floor(rng() * 5);
    for (let k = 0; k < n; k++) crows.push({ x: at.x + (rng() - 0.5) * 140, y: at.y + (rng() - 0.5) * 90, ph: rng() * 6, flip: rng() < 0.5, gone: 0, t: 0 });
  }
  return { hot, posts, crows };
}

// a hotspot's crater, drawn once: R its radius (world units), U units to an art px. Returns a canvas at the fine grid
// with w, h (art px) and its centre's offset cx, cy
export function craterPic(h, U) {
  const Ra = h.R / U, P = Math.ceil((Ra * 1.2 + 20) * HI), S = P * 2 + 1;
  const c = document.createElement('canvas'); c.width = c.height = S; c.w = c.h = S / HI; c.cx = c.cy = S / 2 / HI;
  const g = c.getContext('2d'), img = g.createImageData(S, S), d = img.data;
  let seed = h.seed; const rnd = () => ((seed = (Math.imul(seed, 1103515245) + 12345) | 0) >>> 8) / 16777216;
  const wob = Array.from({ length: 7 }, () => [rnd() * 6.283, 0.04 + rnd() * 0.06]);
  const R = Ra * HI;
  const set = (i, col, a) => { const [r, gg, b] = hexRgb(col); const k = i * 4, t = a, u = d[k + 3] / 255; d[k] = r * t + d[k] * (1 - t); d[k + 1] = gg * t + d[k + 1] * (1 - t); d[k + 2] = b * t + d[k + 2] * (1 - t); d[k + 3] = Math.min(255, (t + u * (1 - t)) * 255); };
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const dx = x - P, dy = (y - P) * 1.35, a = Math.atan2(dy, dx);   // (squashed: it lies on the ground)
    let w = 1; for (const [p, s] of wob) w += Math.sin(a * 3 + p) * s * 0.5 + Math.sin(a * 7 + p * 2) * s * 0.3;
    const r = Math.hypot(dx, dy) / (R * w), i = y * S + x, e = (r - 1) * R * w;   // (e: fine px out from the rim)
    if (e > 34) continue;
    if (e > 5) { set(i, 0xb0a48a, 0.26 * (34 - e) / 29); continue; }                          // the bleached ground round it
    if (e > -7) {                                                                               // the thrown-up rim, lit on its far side
      const lit = dx + dy < 0, top = e > -2;
      set(i, top ? (lit ? 0x6a5e4a : 0x5a4e3e) : lit ? 0x2e261e : 0x8a7a62, 1);
      if (e > 3) set(i, 0x1e1812, 0.6);
      continue;
    }
    // the floor, fused to glass: rings where it cooled, crazed into cells, a sheen on the side toward the light
    const ring = Math.floor(r * 9) % 2, base = r < 0.18 ? 0x3a5a48 : ring ? 0x1c2a24 : 0x22342c;
    set(i, base, 1);
    const cell = (Math.floor((x + Math.floor(y / 6) * 3) / 6) + Math.floor(y / 6)) % 2;
    if ((x % 6 === 0 || y % 6 === 0) && rnd() < 0.6 && r > 0.2) set(i, 0x0c1410, 0.8 * (cell ? 1 : 0.6));
    if (dx + dy < -R * 0.3 && r > 0.4 && r < 0.8 && Math.abs((dx - dy) % 23) < 1 && ((x + y) & 4)) set(i, 0x8ac0a4, 0.3);
    if (r < 0.1) set(i, 0xd8ffe0, 1 - r * 8);                                                     // the core's scar, white-hot still
  }
  g.putImageData(img, 0, 0);
  // the flowers coming up round the rim
  for (let k = 0; k < 40 + Ra * 1.5; k++) {
    const a = rnd() * 6.283, rr = R * (1.02 + rnd() * 0.1), x = Math.round(P + Math.cos(a) * rr), y = Math.round(P + Math.sin(a) * rr / 1.35);
    g.fillStyle = '#4e6a30'; g.fillRect(x, y + 1, 1, 2);
    g.fillStyle = ['#f4f0e8', '#e0dcf4', '#fff8d8'][k % 3]; g.fillRect(x, y, 1, 1); if (k % 4 === 0) g.fillRect(x - 1, y, 3, 1);
  }
  return c;
}

// the small strange things in a decor chunk. cx: its context (fine grid); at(x, y): world to the chunk's canvas px;
// spots(per): random open places in the chunk; r: its rng; U: units to an art px
export function bakeWeird(cx, at, spots, r, U) {
  const px = (X, Y, col, a = 1, w = 1, h = 1) => { cx.globalAlpha = a; cx.fillStyle = col; cx.fillRect(X, Y, w, h); };
  for (const s of spots(500000)) {   // flash shadows: bleached ground, the shape left darker on it
    const [X, Y] = at(s.x, s.y), sh = SHADOW[SHADOW_KEYS[Math.floor(r() * SHADOW_KEYS.length)]], w = sh[0].length, h = sh.length;
    for (let y = -6; y < h + 6; y++) for (let x = -8; x < w + 8; x++) {
      const e = ((x - w / 2) / (w / 2 + 8)) ** 2 + ((y - h / 2) / (h / 2 + 6)) ** 2; if (e > 1) continue;
      px(X + x, Y + y, '#b8ac90', 0.16 * (1 - e) + (r() < 0.08 ? 0.05 : 0));
    }
    sh.forEach((row, y) => [...row].forEach((ch, x) => { if (ch === '#') px(X + x, Y + y, '#1e1812', 0.55); }));
  }
  for (const s of spots(260000)) {   // the rustfall's ash, drifted into rippled dunes
    const [X, Y] = at(s.x, s.y), w = 30 + Math.floor(r() * 50), h = 8 + Math.floor(r() * 10);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const e = ((x - w / 2) / (w / 2)) ** 2 + ((y - h / 2) / (h / 2)) ** 2; if (e > 1) continue;
      const rip = (x + y * 3 + Math.round(Math.sin(x * 0.3) * 2)) % 6;
      px(X + x, Y + y, rip === 0 ? '#5a4e40' : rip < 3 ? '#a89a82' : '#8e8270', 0.42 * (1 - e * e));
    }
  }
  for (const s of spots(400000)) {   // a streak of sand fused to glass, a glint along it
    const [X, Y] = at(s.x, s.y), L = 16 + Math.floor(r() * 26), sl = (r() - 0.5) * 0.6;
    for (let i = 0; i < L; i++) { const y = Y + Math.round(i * sl); px(X + i, y, '#1a2420', 0.8, 1, 3); if (i % 5 < 2) px(X + i, y, '#9ac8b0', 0.5); }
  }
  for (const s of spots(200000)) {   // birch, splitting the paving: a cracked slab, a pale sapling through it
    const [X, Y] = at(s.x, s.y), H = 14 + Math.floor(r() * 12);
    px(X - 8, Y - 2, '#4a4238', 0.7, 18, 6); px(X - 8, Y - 2, '#1a1612', 0.8, 18, 1); px(X - 1, Y - 2, '#1a1612', 0.9, 1, 6); px(X + 3, Y, '#1a1612', 0.9, 4, 1);
    px(X, Y - H, '#e8e4d8', 1, 2, H); px(X + 1, Y - H, '#a8a498', 1, 1, H);
    for (let k = 3; k < H - 2; k += 3 + Math.floor(r() * 3)) px(X, Y - k, '#1a1612', 1, 1 + (r() < 0.5), 1);   // the black marks on its bark
    for (let k = 0; k < 14; k++) px(X + Math.round((r() - 0.5) * 10), Y - H + Math.round((r() - 0.3) * 8), ['#c8c860', '#9aa848', '#e8d870'][k % 3], 1);
  }
  for (const s of spots(700000)) {   // a kerb terminal's tickets, blown along the street
    const [X, Y] = at(s.x, s.y);
    for (let k = 0; k < 26; k++) { const x = X + Math.round(r() * 60 - 10), y = Y + Math.round((r() - 0.5) * 14 + (x - X) * 0.1); px(x, y, '#e8e0cc', 0.9, 2, 1); if (k % 3 === 0) px(x, y + 1, '#8a8070', 0.6, 2, 1); }
  }
}

// the living layer, drawn over the decor each frame. c: the frame's context (art px, translated to the world);
// P: world to art px; view: [x0, y0, x1, y1] in world units; me: your rig ({x, y} or null)
export function drawWeird(c, sites, pics, U, P, view, now, me) {
  const [x0, y0, x1, y1] = view, t = now / 1000;
  const vis = (x, y, m) => x > x0 - m && x < x1 + m && y > y0 - m && y < y1 + m;
  let static_ = 0;
  for (const h of sites.hot) {
    if (!vis(h.x, h.y, h.R + 200)) continue;
    let pic = pics.get(h); if (!pic || pic.U !== U) { pic = craterPic(h, U); pic.U = U; pics.set(h, pic); }
    const X = P(h.x), Y = P(h.y);
    c.drawImage(pic, X - pic.cx, Y - pic.cy, pic.w, pic.h);
    // its glow, breathing; motes rising off it
    const pulse = 0.55 + 0.25 * Math.sin(t * 1.3 + h.seed) + 0.2 * Math.sin(t * 3.1 + h.seed * 2), lp = lightPool('#a8ffc8', Math.round(h.R / U * 0.7));
    c.globalCompositeOperation = 'lighter'; c.globalAlpha = pulse;
    c.drawImage(lp, X - lp.w / 2, Y - lp.h / 2, lp.w, lp.h);
    for (let i = 0; i < 14; i++) {
      const k = (t * (0.12 + (i % 5) * 0.03) + i * 0.137 + h.seed * 1e-3) % 1, a = i * 2.39 + h.seed;
      const mx = X + Math.cos(a) * h.R / U * 0.6 * (0.3 + (i % 3) * 0.3) + Math.sin(t + i) * 2, my = Y + Math.sin(a) * h.R / U * 0.4 * (0.3 + (i % 3) * 0.3) - k * 40;
      c.globalAlpha = Math.sin(k * Math.PI) * 0.9; c.fillStyle = i % 4 ? '#c8ffd8' : '#ffffff';
      c.fillRect(Math.round(mx * HI) / HI, Math.round(my * HI) / HI, F, F * (1 + (i % 2)));
    }
    c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
    if (me) { const dd = Math.hypot(me.x - h.x, me.y - h.y) / h.R; if (dd < 1.6) static_ = Math.max(static_, (1.6 - dd) / 1.6); }
  }
  for (const p of sites.posts) {
    if (!vis(p.x, p.y, 60)) continue;
    const X = P(p.x), Y = P(p.y);
    c.globalAlpha = 0.35; c.fillStyle = '#000'; c.fillRect(X - 1, Y + 1, 4, 1.5); c.globalAlpha = 1;
    if (p.k === 'fine') {   // a kerb terminal, still printing: its screen, its slot, a ticket inching out
      c.fillStyle = '#1a1612'; c.fillRect(X - 1.5, Y - 7, 4, 8.5);
      c.fillStyle = '#5a5448'; c.fillRect(X - 1, Y - 6.5, 3, 7.5); c.fillStyle = '#8a8070'; c.fillRect(X - 1, Y - 6.5, 3, 0.5);
      const on = Math.floor(t * 2 + p.ph) % 3 !== 0;
      c.fillStyle = on ? '#ffb030' : '#5a3a10'; c.fillRect(X - 0.5, Y - 5.5, 2, 1.5);
      const k = (t * 0.4 + p.ph) % 1; c.fillStyle = '#e8e0cc'; c.fillRect(X - 0.5, Y - 3, 2, 0.5 + k * 3);
    } else {   // a traffic light cycling for no one
      c.fillStyle = '#1a1612'; c.fillRect(X, Y - 12, 1, 13); c.fillRect(X - 1, Y - 15, 3, 6.5);
      const ph = Math.floor((t + p.ph) / 2.5) % 3;
      ['#ff3a2a', '#ffb030', '#6aff8a'].forEach((col, i) => { c.fillStyle = i === ph ? col : '#2a2420'; c.fillRect(X - 0.5, Y - 14.5 + i * 2, 2, 1.5); });
      const col = ['#ff3a2a', '#ffb030', '#6aff8a'][ph], lp = lightPool(col, 4);
      c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.6; c.drawImage(lp, X + 0.5 - lp.w / 2, Y - 13.5 + ph * 2 - lp.h / 2, lp.w, lp.h);
      c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
    }
  }
  for (const b of sites.crows) {   // the crows: pecking, and off and away when a rig comes near (back a while later)
    if (!vis(b.x, b.y, 300)) continue;
    if (!b.gone && me && Math.hypot(me.x - b.x, me.y - b.y) < 170) { b.gone = now; b.dir = b.x < me.x ? -1 : 1; }
    if (b.gone && now - b.gone > 25000) b.gone = 0;
    const X = P(b.x), Y = P(b.y);
    let rows = CROW.sit, fx = X, fy = Y;
    if (b.gone) {
      const k = (now - b.gone) / 1000; if (k > 4) continue;
      rows = Math.floor(k * 10 + b.ph) % 2 ? CROW.up : CROW.down;
      fx = X + b.dir * k * 30 * (1 + b.ph * 0.1); fy = Y - k * 22 - k * k * 4;
    } else if (Math.floor(t * 1.5 + b.ph * 3) % 7 === 0) fy += F;   // pecking
    const flip = b.gone ? b.dir < 0 : b.flip;
    c.fillStyle = '#0e0b0c';
    rows.forEach((row, y) => { for (let x = 0; x < row.length; x++) if (row[x] === '#') c.fillRect(fx + (flip ? row.length - 1 - x : x) * F - 2, fy + y * F - 2.5, F, F); });
    if (!b.gone) { c.globalAlpha = 0.3; c.fillStyle = '#000'; c.fillRect(fx - 1.5, fy + 0.5, 3, 0.5); c.globalAlpha = 1; }
  }
  return static_;
}

// the dead ship's shadow, sliding across the screen every few minutes (screen space, art px)
export function emberShadow(c, LW, LH, now) {
  const T = 200, len = 26, k = ((now / 1000) % T) / len; if (k >= 1) return;
  const sx = -LW * 0.8 + k * LW * 2.6, sy = LH * (0.15 + k * 0.5), L = LW * 0.9, Wd = LH * 0.2;
  c.save(); c.globalAlpha = 0.22 * Math.sin(k * Math.PI); c.fillStyle = '#140c06';
  c.translate(sx, sy); c.rotate(0.22);
  c.beginPath(); c.ellipse(0, 0, L / 2, Wd / 2, 0, 0, 6.283); c.fill();             // the hull
  c.fillRect(-L * 0.15, -Wd * 1.1, L * 0.08, Wd * 2.2); c.fillRect(L * 0.12, -Wd * 0.9, L * 0.05, Wd * 1.8);   // its vanes
  c.beginPath(); c.ellipse(L * 0.42, 0, L * 0.12, Wd * 0.3, 0, 0, 6.283); c.fill();
  c.restore();
}

// a rig's feed near a hotspot: snow and torn lines, stronger the nearer (screen space)
export function feedStatic(c, LW, LH, amt) {
  if (amt <= 0) return;
  for (let i = 0; i < amt * 160; i++) { const v = 90 + ((Math.random() * 150) | 0); c.globalAlpha = 0.15 + 0.35 * amt; c.fillStyle = `rgb(${v},${v + 20},${v})`; c.fillRect((Math.random() * LW) | 0, (Math.random() * LH) | 0, 1 + ((Math.random() * 3) | 0), F); }
  if (Math.random() < amt * 0.5) { c.globalAlpha = 0.12 * amt; c.fillStyle = '#c8ffd8'; c.fillRect(0, (Math.random() * LH) | 0, LW, 1); }
  c.globalAlpha = 1;
}
