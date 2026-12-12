// Procedural ruin/wall sprite baking and tiled ground canvas.
import { seeded } from '../../shared/sim.js';
import { SHADOW } from './weird.js';

// what the Night of Two Suns left on the city's roofs and walls (LORE.md), drawn over a wall's own picture:
// a second, colder light on the right edge; on roofs, the shapes of the people who stood there when the light came,
// patches fused to glass, skylights still lit, dishes all turned the same way (toward where the dead ship passes),
// the crews' painted eyes and tallies, pale flowers in the cracks; on walls, fines pasted up by the kerb machines;
// in a wreck's windows, its passengers' shadows. q: canvas px to an art px
const DISH = [Math.cos(-0.7), Math.sin(-0.7)];   // (every dish in the city faces the same way)
function strange(g, r, W, H, F, k, q) {
  const ri = (a, b) => Math.floor(a + r() * (b - a)), px = (x, y, col, a = 1, w = 1, h = 1) => { g.globalAlpha = a; g.fillStyle = col; g.fillRect(x, y, w, h); };
  g.save(); g.globalCompositeOperation = 'source-atop';
  px(W - 2, 1, '#b8d8f0', 0.32, 1, H - 2);                                                  // the second sun's cold edge
  for (let i = 0; i < 6; i++) px(W - 2 - i * 2, 1, '#c8e0f0', 0.035 * (6 - i), 2, H - 2);
  const flower = (x, y) => { px(x, y + 1, '#4e6a30', 1, 1, 2); px(x, y, ['#f4f0e8', '#e0dcf4', '#fff8d8'][ri(0, 3)]); };
  const glass = (x, y, w, h) => {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const e = ((i - w / 2) / (w / 2)) ** 2 + ((j - h / 2) / (h / 2)) ** 2; if (e > 1) continue;
      px(x + i, y + j, (i + j * 3) % 7 === 0 || (i * 2 - j) % 9 === 0 ? '#0c1410' : e < 0.25 ? '#3a5a48' : '#22342c');
      if (i - j > w / 3 && e < 0.6 && (i + j) % 4 === 0) px(x + i, y + j, '#9ac8b0', 0.55);
    }
  };
  const roof = H - 2 * q > 12;
  if (k === 'b' && roof) {
    if (r() < 0.4) {   // a flash shadow on the roof
      const keys = Object.keys(SHADOW), sh = SHADOW[keys[ri(0, keys.length)]], w = sh[0].length, h = sh.length;
      if (w + 10 < W && h + 8 < H) {
        const X = ri(4, W - w - 4), Y = ri(3, H - h - 3);
        for (let y = -4; y < h + 4; y++) for (let x = -5; x < w + 5; x++) { const e = ((x - w / 2) / (w / 2 + 5)) ** 2 + ((y - h / 2) / (h / 2 + 4)) ** 2; if (e < 1) px(X + x, Y + y, '#e8e0cc', 0.22 * (1 - e)); }
        sh.forEach((row, y) => [...row].forEach((ch, x) => { if (ch === '#') px(X + x, Y + y, '#1a1410', 0.6); }));
      }
    }
    if (r() < 0.3 && W > 24 && H > 18) glass(ri(3, W - 20), ri(3, H - 14), ri(10, 18), ri(7, 12));
    for (let n = ri(0, 3), i = 0; i < n; i++) {   // dishes, all facing the same way
      const x = ri(6, W - 8), y = ri(6, H - 8), R = ri(3, 5);
      px(x - 1, y + R - 1, '#000', 0.35, 3, 2); px(x, y, '#2a2622', 1, 1, R + 1);
      for (let j = -R; j <= R; j++) for (let i2 = -R; i2 <= R; i2++) if (i2 * i2 + j * j <= R * R) { const lit = i2 * DISH[0] + j * DISH[1] > 0; px(x + i2, y + j, lit ? '#d8d4c8' : '#8a8478'); }
      px(x + Math.round(DISH[0] * R * 0.4), y + Math.round(DISH[1] * R * 0.4), '#2a2622'); px(x + Math.round(DISH[0] * (R + 2)), y + Math.round(DISH[1] * (R + 2)), '#ff3a2a');
    }
    if (r() < 0.35) {   // a skylight, still lit
      const w = ri(4, 8), h = ri(3, 6), x = ri(3, W - w - 3), y = ri(3, H - h - 3);
      px(x - 2, y - 2, '#ffe0a0', 0.18, w + 4, h + 4); px(x - 1, y - 1, '#1a1410', 1, w + 2, h + 2); px(x, y, '#ffb030', 1, w, h); px(x, y, '#fff0b0', 1, w, 1); px(x + (w >> 1), y, '#1a1410', 1, 1, h);
    }
    if (r() < 0.3 && W > 30 && H > 22) {   // a crew's painted eye, sun-faded
      const cx = ri(12, W - 12), cy = ri(9, H - 9), R = ri(6, 9);
      for (let a = 0; a < 6.283; a += 0.05) { const x = Math.round(cx + Math.cos(a) * R), y = Math.round(cy + Math.sin(a) * R * 0.55); px(x, y, '#e8dcc0', 0.5); }
      for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (i * i + j * j <= 5) px(cx + i, cy + j, '#e8dcc0', 0.5);
      px(cx, cy, '#9a2a1a', 0.7);
    } else if (r() < 0.35) {   // a crew's tally: four strokes and a bar through
      const x0 = ri(3, W - 14), y0 = ri(3, H - 8);
      for (let t = 0, n = ri(1, 3); t < n; t++) { for (let i = 0; i < 4; i++) px(x0 + t * 7 + i, y0, '#e8dcc0', 0.45, 1, 5); for (let i = 0; i < 6; i++) px(x0 + t * 7 + i - 1, y0 + 4 - Math.round(i * 0.7), '#e8dcc0', 0.45); }
    }
    for (let i = 0, n = ri(2, 6); i < n; i++) { const x = ri(2, W - 4), y = ri(2, H - 4); for (let f = 0; f < ri(2, 5); f++) flower(x + ri(-2, 3), y + ri(-1, 2)); }
    for (let x = 3; x < W - 3; x += ri(4, 8)) if (r() < 0.25) { px(x, H + 1, '#ffb030', 1, 2, 2); px(x - 1, H, '#ffe0a0', 0.3, 4, 4); }   // windows on its face, one or two still lit
  } else if (k === 'w') {
    for (let i = 0, n = Math.floor(W * H / 400) + (r() < 0.5); i < n; i++) {   // the fines, pasted up
      const x = ri(1, W - 5), y = ri(1, H - 5); px(x, y, '#e8e0cc', 0.9, 3, 4); px(x, y + 1, '#9a2a1a', 0.8, 3, 1); px(x, y + 3, '#8a8070', 0.8, 2, 1);
    }
    if (r() < 0.25 && W > 16) { const x = ri(4, W - 8); for (let i = 0; i < 6; i++) px(x + i, H + Math.round(Math.sin(i) * 1), '#e8dcc0', 0.55); px(x + 2, H, '#9a2a1a', 0.8, 2, 2); }   // an eye on its face
    if (r() < 0.3) glass(ri(1, W - 6), ri(1, Math.max(2, H - 5)), 6, Math.min(5, H - 2));
  } else if (k === 's') {
    if (r() < 0.4) for (let i = 0; i < 4; i++) flower(ri(1, W - 2), ri(0, H - 2));
  } else if (k === 't') {
    for (let i = 0, n = ri(1, 4); i < n; i++) { const x = ri(2, W - 4), y = ri(2, H - 4); px(x, y, '#e8e0cc', 0.9, 2, 3); px(x, y + 1, '#9a2a1a', 0.8, 2, 1); }   // its own fines, tucked in its seams
    for (let i = 0; i < 3; i++) flower(ri(1, W - 2), ri(1, H - 3));
  } else if (k === 'f') {
    const L = Math.max(W, H);
    for (let i = ri(2, 6); i < L - 2; i += ri(5, 12)) { const [x, y] = W >= H ? [i, ri(0, H)] : [ri(0, W), i]; px(x, y, r() < 0.5 ? '#e8e0cc' : '#c8302a', 1, 2, 2); }   // tickets and red ribbon tied on
  } else if (k !== 'b') {
    const horiz = W > H, L = horiz ? W : H, T = horiz ? H : W;   // a wreck: its passengers' shadows in the windows
    for (let i = Math.round(L * 0.25); i < L * 0.8; i += ri(4, 7)) if (r() < 0.6) { const a = Math.max(1, (T >> 1) - 1); horiz ? px(i, a, '#120e0c', 0.75, 2, 2) : px(a, i, '#120e0c', 0.75, 2, 2); }
    if (r() < 0.5) for (let i = 0; i < 4; i++) flower(ri(1, W - 2), ri(0, H - 2));
  }
  g.restore(); g.globalAlpha = 1;
}

function vines(g, r, W, H) {
  for (let x = 1; x < W - 1; x++) {
    if (r() < 0.25) { g.fillStyle = r() < 0.5 ? '#4e6a30' : '#5e7a38'; g.fillRect(x, 0, 1, 1); }
    if (r() < 0.06) {
      const len = 2 + Math.floor(r() * Math.min(10, H - 2));
      for (let y = 0; y < len; y++) { g.fillStyle = y % 3 ? '#4a6430' : '#6a8a40'; g.fillRect(x + (y % 4 === 3 ? 1 : 0), y, 1, 1); }
    }
  }
}

// the 16-bit pass: light from the upper left on every wall, a lit rim on the top and its left side, a shaded right side
// and lower edge, the front face lit at its top and darkening to the ground. Drawn over what's there (source-atop), so
// broken corners stay broken
function bevel(g, W, H, F) {
  g.save(); g.globalCompositeOperation = 'source-atop';
  const band = (x, y, w, h, col, a) => { g.globalAlpha = a; g.fillStyle = col; g.fillRect(x, y, w, h); };
  band(1, 1, W - 2, 1, '#fff6e0', 0.28); band(1, 2, 1, H - 3, '#fff6e0', 0.16);
  band(W - 2, 2, 1, H - 3, '#1c1208', 0.3); band(2, H - 2, W - 3, 1, '#1c1208', 0.34);
  band(1, H, W - 2, 1, '#fff6e0', 0.14);
  for (let i = 1; i < F; i++) band(1, H + i, W - 2, 1, '#1c1208', 0.12 * i);
  g.restore();
}

// more kinds of building: v picks one (0-1). A greenhouse, its panes part broken and grown through; a building gutted to
// its floor plan, rooms and doorways open to the sky; a tiled roof, ridge and slipped tiles; a round silo or dome
function altBuilding(g, r, W, H, F, v, px, ri, q) {
  const sq = Math.min(W, H) / Math.max(W, H) > 0.6;
  if (v < 0.25) {
    px(0, 0, '#141a16', W, H); px(1, 1, '#2a3a34', W - 2, H - 2);
    const pw = 6 * q / 2 + 3, ph = 5 * q / 2 + 2;
    for (let y = 1; y < H - 1; y += ph) for (let x = 1; x < W - 1; x += pw) {
      const broken = r() < 0.3, w2 = Math.min(pw - 1, W - 1 - x), h2 = Math.min(ph - 1, H - 1 - y);
      if (broken) { px(x, y, '#1a2a1a', w2, h2); for (let k = 0; k < w2 * h2 / 3; k++) px(x + ri(0, w2), y + ri(0, h2), ['#4e6a30', '#6a8a40', '#3a5228'][ri(0, 3)], 1, 1); if (r() < 0.5) px(x + ri(0, w2), y + ri(0, h2), '#f4f0e8'); }
      else { px(x, y, '#5a8070', w2, h2); px(x, y, '#9ac8b8', w2, 1); px(x + w2 - 2, y + 1, '#c8f0e0', 1, Math.max(1, h2 - 3)); }
    }
    for (let y = 0; y < H; y += ph) px(0, y, '#a8b4ac', W, 1);
    for (let x = 0; x < W; x += pw) px(x, 0, '#a8b4ac', 1, H);
    px(0, H, '#141a16', W, F); px(1, H, '#3a4a44', W - 2, F - 1);
    for (let x = 2; x < W - 2; x += pw) px(x, H, '#6a8a80', pw - 2, F - 2);
  } else if (v < 0.55) {
    const [floor, wall] = r() < 0.5 ? ['#5a5046', '#8a8070'] : ['#4e4a44', '#7a766c'];
    px(0, 0, '#1c1916', W, H); px(1, 1, floor, W - 2, H - 2);
    for (let i = 0; i < W * H / 40; i++) px(ri(2, W - 3), ri(2, H - 3), r() < 0.5 ? '#463e36' : '#6a6054', ri(1, 3), 1);   // rubble on the floors
    const T = Math.max(2, q + 1);
    px(1, 1, wall, W - 2, T); px(1, H - 1 - T, wall, W - 2, T); px(1, 1, wall, T, H - 2); px(W - 1 - T, 1, wall, T, H - 2);
    const cut = (horiz, at, from, to) => {   // an inner wall with a doorway
      const door = ri(from + 3, Math.max(from + 4, to - 6));
      for (let k = from; k < to; k++) if (k < door || k > door + 4) horiz ? px(k, at, wall, 1, T) : px(at, k, wall, T, 1);
    };
    for (let x = ri(10, 18); x < W - 10; x += ri(12, 22)) cut(false, x, 1, H - 1);
    if (H > 22) cut(true, Math.floor(H / 2), 1, W - 1);
    for (let i = 0; i < W * H / 300; i++) { const x = ri(4, W - 8), y = ri(4, H - 8), k = r(); if (k < 0.35) { px(x, y, '#6a4a30', 5, 3); px(x, y, '#8a6a48', 5, 1); } else if (k < 0.6) { px(x, y, '#c8c0b0', 4, 6); px(x, y, '#e8e0d0', 4, 2); } else if (k < 0.8) px(x, y, '#3a2a40', 6, 4); else { px(x, y, '#e8e0cc', 2, 1); px(x + 3, y + 1, '#e8e0cc', 2, 1); } }   // tables, beds, rugs, papers
    for (let i = 0; i < 5; i++) px(ri(2, W - 3), ri(2, H - 3), '#f4f0e8');
    px(0, H, '#1c1916', W, F); px(1, H, '#4a4640', W - 2, F - 1);
    for (let x = 3; x < W - 4; x += 6) if (r() < 0.6) px(x, H + 1, '#15120f', 3, F - 2);
  } else if (v < 0.8 || !sq) {
    const horiz = W >= H, [tile, dk, lt] = [['#8a4a30', '#5a2e1e', '#a86040'], ['#5a5a62', '#3a3a42', '#76767e'], ['#7a6a40', '#4e4228', '#9a8a58']][ri(0, 3)];
    px(0, 0, '#1c120c', W, H); px(1, 1, tile, W - 2, H - 2);
    const L = horiz ? H : W, mid = Math.floor(L / 2);
    for (let j = 1; j < L - 1; j++) {
      const side = j < mid ? lt : dk;
      for (let i = 1 + (j % 2) * 2; i < (horiz ? W : H) - 1; i += 4) horiz ? px(i, j, j % 2 ? side : tile, 3, 1) : px(j, i, j % 2 ? side : tile, 1, 3);
    }
    horiz ? px(1, mid, '#1c120c', W - 2, 1) : px(mid, 1, '#1c120c', 1, H - 2);
    horiz ? px(1, mid - 1, lt, W - 2, 1) : px(mid - 1, 1, lt, 1, H - 2);
    for (let i = 0; i < W * H / 160; i++) { const x = ri(2, W - 6), y = ri(2, H - 4); px(x, y, '#1c120c', 4, 2); px(x + 1, y, '#2a2018', 2, 1); }   // slipped tiles
    if (r() < 0.6) { const x = ri(3, W - 8), y = ri(2, H - 8); px(x, y, '#3a2a22', 5, 6); px(x, y, '#6a5a4a', 5, 1); px(x + 1, y + 1, '#120c08', 3, 2); }   // a chimney
    px(0, H, '#1c120c', W, F); px(1, H, '#7a6a58', W - 2, F - 1);
    for (let x = 3; x < W - 4; x += 7) if (r() < 0.8) { px(x, H + 1, '#1a1410', 3, F - 2); px(x + 1, H + 1, '#3a4a58', 1, F - 2); }
  } else {
    const cx = (W - 1) / 2, cy = (H - 1) / 2, R = Math.min(W, H) / 2 - 1, metal = r() < 0.5;
    px(0, 0, '#3a3228', W, H); px(1, 1, '#4a4036', W - 2, H - 2);   // (the yard it stands in)
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const dx = x - cx, dy = y - cy, d = Math.hypot(dx, dy) / R; if (d > 1) continue;
      const lit = (-dx - dy) / R, band = d > 0.93 ? 0 : lit > 0.35 ? 3 : lit > -0.1 ? 2 : 1;
      px(x, y, metal ? ['#1c1a18', '#5a6068', '#7a828a', '#a8b0b8'][band] : ['#1c1612', '#7a6a58', '#9a8a70', '#c0ae90'][band]);
      if (metal && Math.round(Math.atan2(dy, dx) * 6) % 2 === 0 && d > 0.2 && d < 0.9 && band) { g.globalAlpha = 0.12; px(x, y, '#000'); g.globalAlpha = 1; }
    }
    g.globalAlpha = 1;
    px(Math.round(cx) - 1, Math.round(cy) - 1, '#1c1a18', 3, 3); px(Math.round(cx), Math.round(cy), '#c8c0b0');
    if (!metal) for (let i = 0; i < 6; i++) { const a = r() * 6.28, d = R * (0.3 + r() * 0.5); px(Math.round(cx + Math.cos(a) * d), Math.round(cy + Math.sin(a) * d), '#3a2e24', 2, 1); }
    px(0, H, '#1c1612', W, F); px(1, H, metal ? '#4a5058' : '#6a5a48', W - 2, F - 1);
  }
  g.globalAlpha = 1;
  vines(g, r, W, H + F);
}

// more kinds of wall: corrugated sheet nailed up, a hedge gone wild, glass block (some lit from behind)
function altWall(g, r, W, H, F, v, px, ri, q) {
  const horiz = W >= H, L = horiz ? W : H, T = horiz ? H : W, at = (i, j, col, a = 1, b = 1) => (horiz ? px(i, j, col, a, b) : px(j, i, col, b, a));
  if (v < 0.4) {
    const [a, b, c2] = r() < 0.5 ? ['#7a7e84', '#5a5e64', '#9aa0a6'] : ['#8a5a3a', '#6a3e26', '#a87048'];
    px(0, 0, '#141210', W, H);
    for (let i = 1; i < L - 1; i++) at(i, 1, i % 3 === 0 ? b : i % 3 === 1 ? c2 : a, 1, T - 2);
    for (let i = ri(4, 12); i < L - 2; i += ri(10, 20)) at(i, 1, '#141210', 1, T - 2);   // sheet joins
    for (let i = 0; i < L / 5; i++) at(ri(1, L - 2), ri(1, T - 1), '#8a4a24', ri(1, 4), 1);   // rust
    px(0, H, '#141210', W, F); px(1, H, b, W - 2, F - 1); for (let x = 1; x < W - 1; x += 3) px(x, H, c2, 1, F - 1);
  } else if (v < 0.7) {
    px(0, 0, '#0e140a', W, H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { if ((x === 0 || y === 0 || x === W - 1 || y === H - 1) && r() < 0.5) continue; const k = r(); px(x, y, k < 0.3 ? '#2a3a1e' : k < 0.7 ? '#3e5228' : k < 0.95 ? '#5a7034' : '#8aa04a'); }
    for (let i = 0; i < L / 6; i++) px(ri(1, W - 1), ri(0, H - 1), ['#f4f0e8', '#e0dcf4', '#ffe8a0'][ri(0, 3)]);
    px(0, H, '#0e140a', W, F); for (let x = 1; x < W - 1; x++) px(x, H, r() < 0.5 ? '#24321a' : '#344a22', 1, F - 1 - (r() < 0.3));
  } else {
    px(0, 0, '#1a1c1e', W, H); px(1, 1, '#8a9aa0', W - 2, H - 2);
    const s2 = Math.max(3, q + 2), glow = r() < 0.4;
    for (let j = 1; j < H - 1; j += s2) for (let i = 1; i < W - 1; i += s2) {
      const lit = glow && r() < 0.35;
      px(i, j, lit ? '#ffc860' : '#a8bcc4', s2 - 1, s2 - 1); px(i, j, lit ? '#fff0b0' : '#d8e8ec', s2 - 1, 1);
    }
    px(0, H, '#1a1c1e', W, F); px(1, H, '#5a6a70', W - 2, F - 1);
  }
  vines(g, r, W, H + F);
}

// q: how many canvas px to an art px (the face's height is in art px)
export function wallCanvas(w, U, districtOf, q = 1) {
  const W = Math.max(3, Math.round(w.w / U)), H = Math.max(3, Math.round(w.h / U)), F = ({ b: 6, w: 4, t: 3, s: 2, f: 3 }[w.k] || 2) * q;
  const c = document.createElement('canvas'); c.width = W; c.height = H + F; c.F = F;
  const g = c.getContext('2d'), r = seeded(w.x * 7919 + w.y * 31), ri = (a, b) => Math.floor(a + r() * (b - a));
  const px = (x, y, col, ww = 1, hh = 1) => { g.fillStyle = col; g.fillRect(x, y, ww, hh); };
  const d = districtOf(w.x + w.w / 2, w.y + w.h / 2);
  const vr = r();   // which kind of building or wall it is
  if (w.k === 'b' && vr < 0.55) altBuilding(g, r, W, H, F, vr / 0.55, px, ri, q);
  else if (w.k === 'w' && vr < 0.45) altWall(g, r, W, H, F, vr / 0.45, px, ri, q);
  else if (w.k === 'b') {
    const pals = [['#77716a', '#68625b', '#6a645d', '#837d74', '#4c4741'], ['#8a7a62', '#7a6b55', '#7c6d58', '#9a8a70', '#5a4e3e'], ['#62646a', '#55575d', '#585a60', '#6e7076', '#3e4046']];   // grey stone, sandstone, concrete
    const pick = r(), [base, seam, dk, lt, face] = pals[d === 'ruins' ? (pick < 0.6 ? 1 : 0) : d === 'downtown' ? (pick < 0.55 ? 0 : 2) : pick < 0.5 ? 0 : pick < 0.75 ? 1 : 2];
    px(0, 0, '#1c1916', W, H); px(1, 1, base, W - 2, H - 2);
    for (let x = ri(4, 9); x < W - 2; x += ri(8, 14)) px(x, 1, seam, 1, H - 2);
    for (let i = 0; i < (W * H) / 60; i++) px(ri(1, W - 4), ri(1, H - 4), r() < 0.5 ? dk : lt, ri(1, 4), ri(1, 3));
    for (let i = 0; i < (W * H) / 260; i++) { const x = ri(2, W - 6), y = ri(2, H - 6); if (r() < 0.6) { px(x, y, '#1c1916', 4, 3); px(x, y, lt, 3, 2); px(x + 1, y, '#9a948a', 1, 1); } else { px(x, y, '#2a3440', ri(3, 6), 2); px(x + 1, y, '#5a6a78'); } }
    for (let i = 0; i < 2; i++) if (r() < 0.6) { const x = ri(2, W - 6), y = ri(2, H - 5); for (let k = 0; k < 8; k++) px(x + ri(0, 5), y + ri(0, 3), r() < 0.5 ? '#4e6a30' : '#5e7a38'); }
    const holes = 1 + (W * H > 700 ? ri(1, 3) : 0);
    for (let i = 0; i < holes; i++) {
      const hw = ri(4, Math.max(5, W / 3)), hh = ri(3, Math.max(4, H / 3)), hx = ri(2, Math.max(3, W - hw - 2)), hy = ri(2, Math.max(3, H - hh - 2));
      px(hx - 1, hy - 1, '#4e4943', hw + 2, hh + 2); px(hx, hy, '#120f0d', hw, hh);
      for (let k = 0; k < 2; k++) px(hx - 1, hy + ri(0, hh), '#8a5434', hw + 2, 1);
    }
    for (let i = 0; i < 3; i++) { const cx = r() < 0.5 ? 0 : W - 3, cy = r() < 0.5 ? 0 : H - 3; g.clearRect(cx, cy, ri(2, 4), ri(1, 3)); }
    px(0, H, '#1c1916', W, F); px(1, H, face, W - 2, F - 1);
    vines(g, r, W, H + F);
    for (let x = 3; x < W - 4; x += 5) if (r() < 0.8) px(x, H + 1, r() < 0.15 ? '#6a4a30' : '#15120f', 2, 3);
    for (let i = 0; i < 2; i++) px(ri(1, W - 2), H, '#38342f', 1, ri(2, F));
  } else if (w.k === 'w') {
    const cinder = d === 'downtown' ? r() < 0.5 : r() < 0.15, [base, mortar, face, line] = cinder ? ['#6e6a62', '#58544d', '#4a4640', '#3a3631'] : ['#7d5c46', '#5e4433', '#553e2f', '#43301f'];   // cinder block, brick
    px(0, 0, '#1c1410', W, H); px(1, 1, base, W - 2, H - 2);
    if (cinder) { for (let y = 3; y < H - 1; y += 3) px(1, y, mortar, W - 2, 1); for (let y = 1; y < H - 1; y += 3) for (let x = 1 + ((y / 3) % 2) * 3; x < W - 1; x += 6) px(x, y, mortar, 1, 2); }
    else for (let y = 2; y < H - 1; y += 2) for (let x = 1 + ((y / 2) % 2) * 2; x < W - 1; x += 4) px(x, y, mortar);
    for (let i = 0; i < Math.max(W, H) / 24; i++) px(ri(1, W - 3), ri(1, H - 2), r() < 0.5 ? '#2e2420' : '#8a6a50', ri(1, 3), 1);
    for (let i = 0; i < Math.max(W, H) / 8; i++) g.clearRect(r() < 0.5 ? 0 : W - 2, ri(0, H), 2, ri(1, 3));
    px(0, H, '#1c1410', W, F); px(1, H, face, W - 2, F - 1);
    vines(g, r, W, H + F);
    for (let x = 2; x < W - 2; x += 4) px(x, H + 1, line, 2, 1);
  } else if (w.k === 's') {
    px(0, 0, '#1c160e', W, H); px(1, 1, '#a89060', W - 2, H - 2);
    const horiz = W >= H, L = horiz ? W : H, T = horiz ? H : W;
    for (let i = 1; i < L - 1; i += 4) for (let j = 1; j < T - 1; j += 3) {
      const o = (j / 3) % 2 ? 2 : 0;
      horiz ? px(i + o, j, '#7a6440', 1, 2) : px(j, i + o, '#7a6440', 2, 1);
      horiz ? px(i + o + 1, j, '#c4ac78') : px(j, i + o + 1, '#c4ac78');
    }
    px(0, H, '#1c160e', W, F); px(1, H, '#6a5434', W - 2, F - 1);
  } else if (w.k === 't' && r() < 0.45) {
    const horiz = W > H, L = horiz ? W : H, T = horiz ? H : W, at = (i, j, col, a = 1, b = 1) => (horiz ? px(i, j, col, a, b) : px(j, i, col, b, a));
    px(0, 0, '#0b0f10', W, H); px(1, 1, '#34444a', W - 2, H - 2);
    for (let i = 3; i < L - 3; i += 6) at(i, 1, '#24303a', 1, T - 2);
    for (let i = 2; i < L - 2; i += 5) { at(i, 0, '#161c1e', 2, 2); at(i + 1, T - 2, '#161c1e', 2, 2); }
    const ex = Math.floor(L * 0.7), ey = Math.floor(T / 2) - 2;
    at(ex - 1, ey - 1, '#161c1e', 6, 6); at(ex, ey, '#3a5a5e', 4, 4); at(ex + 1, ey + 1, '#0b0f10', 2, 2);
    for (let i = 0; i < (W * H) / 40; i++) px(ri(1, W - 2), ri(1, H - 2), r() < 0.5 ? '#4a5a60' : '#1a2224', ri(1, 3), 1);
    px(0, H, '#0b0f10', W, F); px(1, H, '#24303a', W - 2, F - 1);
    vines(g, r, W, H + F);
  } else if (w.k === 't') {
    const horiz = W > H;
    px(0, 0, '#10140c', W, H); px(1, 1, '#4a5a34', W - 2, H - 2);
    if (horiz) { px(1, 1, '#2a2e22', W - 2, 3); px(1, H - 4, '#2a2e22', W - 2, 3); for (let x = 2; x < W - 2; x += 3) { px(x, 2, '#5a5e50'); px(x, H - 3, '#5a5e50'); } }
    else { px(1, 1, '#2a2e22', 3, H - 2); px(W - 4, 1, '#2a2e22', 3, H - 2); for (let y = 2; y < H - 2; y += 3) { px(2, y, '#5a5e50'); px(W - 3, y, '#5a5e50'); } }
    const cx = Math.floor(W / 2), cy = Math.floor(H / 2), tr = Math.max(3, Math.floor(Math.min(W, H) / 4));
    px(cx - tr, cy - tr, '#1a2012', tr * 2, tr * 2); px(cx - tr + 1, cy - tr + 1, '#5e6e44', tr * 2 - 2, tr * 2 - 2);
    const len = Math.floor(Math.max(W, H) * 0.45), ang = r() * Math.PI * 2;
    for (let i = tr - 1; i < len; i++) { const x = Math.round(cx + Math.cos(ang) * i), y = Math.round(cy + Math.sin(ang) * i); if (x > 0 && y > 0 && x < W - 1 && y < H - 1) px(x, y, '#2e3826'); }
    for (let i = 0; i < (W * H) / 30; i++) px(ri(1, W - 2), ri(1, H - 2), r() < 0.5 ? '#8a4a24' : '#3a4628', ri(1, 3), 1);
    px(0, H, '#10140c', W, F); px(1, H, '#2e3826', W - 2, F - 1);
    vines(g, r, W, H + F);
  } else if (w.k === 'f') {
    const horiz = W >= H, L = horiz ? W : H;
    for (let i = 0; i < L; i++) for (let j = 0; j < (horiz ? H : W); j++) if ((i + j) % 3 === 0 || (i - j + 99) % 3 === 0) { if (r() < 0.75) horiz ? px(i, j, '#8a96a0') : px(j, i, '#8a96a0'); }
    for (let i = 0; i < L; i += 7) horiz ? px(i, 0, '#3a4048', 1, H + F) : px(0, i, '#3a4048', W, 1);
    horiz ? px(0, 0, '#a8b4bc', W, 1) : px(0, 0, '#a8b4bc', 1, H);
    c.see = true;
  } else {
    const horiz = W > H, L = horiz ? W : H, T = horiz ? H : W, at = (i, j, col, a = 1, b = 1) => (horiz ? px(i, j, col, a, b) : px(j, i, col, b, a));
    const flip = r() < 0.5, x = i => (flip ? L - 1 - i : i), run = (i, n, j, m, col) => { for (let k = 0; k < n; k++) at(x(i + k), j, col, 1, m); };
    const [base, light, dark] = [['#9a5a30', '#b06e40', '#6a3a1e'], ['#9a5a30', '#b06e40', '#6a3a1e'], ['#963a2e', '#b04e3e', '#62241c'], ['#b8b4a6', '#d4d0c2', '#7e7a6e'], ['#74787e', '#8e9298', '#4c5056']][Math.floor(r() * 5)];
    const tl = Math.max(2, Math.round(L * 0.2));
    for (const i of [Math.round(L * 0.1), L - Math.round(L * 0.1) - tl]) { run(i, tl, 0, 1, '#0c0a08'); run(i, tl, T - 1, 1, '#0c0a08'); }
    run(0, L, 1, T - 2, base); run(0, L, 1, 1, light); if (T > 5) run(0, L, T - 2, 1, dark);
    for (let i = 0; i < (W * H) / 30; i++) at(ri(0, L), ri(1, T - 1), r() < 0.6 ? '#5c3018' : dark);
    const rw = Math.round(L * 0.22), ws = Math.round(L * 0.56), wsw = Math.max(1, Math.round(L * 0.12));
    run(rw, Math.max(1, Math.round(L * 0.1)), 1, T - 2, '#232a32');
    run(rw + Math.max(1, Math.round(L * 0.1)), ws - rw - Math.max(1, Math.round(L * 0.1)), 1, T - 2, light);
    run(ws, wsw, 1, T - 2, '#9cc0d0'); if (T > 4) run(ws, 1, 1, 1, '#e4f2f8');
    run(L - 1, 1, 1, 1, '#f0e6b0'); run(L - 1, 1, T - 2, 1, '#f0e6b0');
    px(0, H, '#0c0a08', W, F); px(1, H, '#2a1e16', W - 2, F - 1);
  }
  if (w.k !== 'f') bevel(g, W, H, F);
  strange(g, r, W, H, F, w.k, q);
  return c;
}

// the ground: earth in three tones, broad patches of light and shade, packed dirt, cracks with a lit lip, moss, pebbles
export function groundCanvas() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'), r = seeded(1234), ri = (a, b) => Math.floor(a + r() * (b - a));
  const px = (x, y, col, w = 1, h = 1) => { g.fillStyle = col; g.fillRect(x & 127, y & 127, w, h); };
  px(0, 0, '#3f3a34', 128, 128);
  for (let i = 0; i < 9; i++) { const x = ri(0, 128), y = ri(0, 128), rr = ri(10, 22); for (let k = 0; k < rr * rr * 2; k++) { const a = r() * 6.283, d = Math.sqrt(r()) * rr; px(Math.round(x + Math.cos(a) * d), Math.round(y + Math.sin(a) * d * 0.7), i % 3 ? '#39342e' : '#48423a'); } }   // broad patches of light and shade
  for (let i = 0; i < 1600; i++) px(ri(0, 128), ri(0, 128), r() < 0.5 ? '#46403a' : '#37322d');
  for (let i = 0; i < 26; i++) { const x = ri(0, 124), y = ri(0, 124); for (let k = 0; k < 14; k++) px(x + ri(-4, 5), y + ri(-3, 4), r() < 0.5 ? '#5a4a38' : '#6a5640', ri(1, 3), 1); }
  for (let i = 0; i < 18; i++) { let x = ri(0, 128), y = ri(0, 128); for (let k = 0; k < ri(5, 14); k++) { px(x, y, '#221d18'); px(x + 1, y, '#565046'); x += ri(-1, 2); y += r() < 0.5 ? 1 : 0; } }
  for (let i = 0; i < 30; i++) { const x = ri(0, 128), y = ri(0, 128); px(x, y, '#5a6630'); px(x + 1, y - 1, '#7a8a40'); if (r() < 0.5) px(x - 1, y, '#3e4a24'); }
  for (let i = 0; i < 40; i++) px(ri(0, 128), ri(0, 128), '#7a7266');
  for (let x = 8; x < 120; x += 24) px(x, 63, '#7a6c48', 12, 2);
  return c;
}
