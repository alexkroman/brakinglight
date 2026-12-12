// Drawing on the fine grid (a fine pixel is 1 / HI of an art px): the effects, bars, rings and markers that are drawn
// every frame rather than baked into sprites. Everything here snaps to fine pixels, so it sits on the same grid as the
// hand-drawn art: no half-covered blurry edges, no art-px-sized blocks next to the sprites' finer detail.
import { HI } from './sprites.js';

export const F = 1 / HI;
export const snap = v => Math.round(v * HI) / HI;

const mixCache = new Map();
// a colour taken t of the way toward another (hex in, hex out), cached: these are asked for every frame
export function mixHex(a, b, t) {
  const k = a + b + t;
  let v = mixCache.get(k);
  if (v) return v;
  const p = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16));
  const A = p(a), B = p(b);
  v = '#' + A.map((x, i) => Math.round(x + (B[i] - x) * t).toString(16).padStart(2, '0')).join('');
  if (mixCache.size > 1024) mixCache.clear();
  mixCache.set(k, v);
  return v;
}
const lite = (c, t) => mixHex(c, '#fff4dc', t), dark = (c, t) => mixHex(c, '#120c08', t);

// one fine pixel (or w x h of them) at an art-px position
export function fp(c, x, y, col, a = 1, w = 1, h = 1) {
  c.globalAlpha = a; c.fillStyle = col; c.fillRect(snap(x), snap(y), w * F, h * F);
}

// a ring of fine pixels: frac of it from the top, clockwise; dash: [on, off] in pixels
export function ring(c, X, Y, r, col, a = 1, frac = 1, dash = null, rot = 0) {
  const n = Math.max(8, Math.ceil(Math.PI * 2 * r * HI)), m = Math.round(n * frac);
  c.globalAlpha = a; c.fillStyle = col;
  for (let i = 0; i < m; i++) {
    if (dash && (i % (dash[0] + dash[1])) >= dash[0]) continue;
    const t = -Math.PI / 2 + rot + (i / n) * Math.PI * 2;
    c.fillRect(snap(X + Math.cos(t) * r), snap(Y + Math.sin(t) * r), F, F);
  }
}

// a dotted line out from (X, Y) along ang, from..to art px, a pixel every gap art px
export function dots(c, X, Y, ang, from, to, gap, col, a = 1) {
  const ca = Math.cos(ang), sa = Math.sin(ang);
  c.globalAlpha = a; c.fillStyle = col;
  for (let i = from; i < to; i += gap) c.fillRect(snap(X + ca * i), snap(Y + sa * i), F, F);
}

// a bar, 16-bit style: a dark frame, a sunken track in the fill's own colour, the fill lit along its top and shaded
// along its foot. x, y, w, h in art px (h 2 or more); ticks: fractions to mark (the Warden's phases)
export function bar(c, x, y, w, h, frac, col, ticks = null) {
  c.globalAlpha = 1;
  c.fillStyle = '#120c08'; c.fillRect(x, y, w, h);
  c.fillStyle = dark(col, 0.78); c.fillRect(x + F, y + F, w - 2 * F, h - 2 * F);
  const fw = Math.max(F, snap((w - 2 * F) * Math.max(0, Math.min(1, frac))));
  if (frac > 0) {
    c.fillStyle = col; c.fillRect(x + F, y + F, fw, h - 2 * F);
    c.fillStyle = lite(col, 0.55); c.fillRect(x + F, y + F, fw, F);
    if (h >= 2.5) { c.fillStyle = dark(col, 0.35); c.fillRect(x + F, y + h - 2 * F, fw, F); }
    c.fillStyle = lite(col, 0.8); c.fillRect(x + F + fw - F, y + F, F, F);   // (a bright pixel at the fill's end)
  }
  if (ticks) { c.fillStyle = '#120c08'; for (const t of ticks) c.fillRect(snap(x + F + (w - 2 * F) * t), y, F, h); }
}

// a label's plate: dark, with a lit top edge and a one-pixel line of the label's colour along its foot
export function panel(c, x, y, w, h, col, a = 0.8) {
  c.globalAlpha = a; c.fillStyle = '#120c08'; c.fillRect(x, y, w, h);
  c.globalAlpha = a * 0.6; c.fillStyle = '#4a3e30'; c.fillRect(x + F, y, w - 2 * F, F);
  c.globalAlpha = a * 0.7; c.fillStyle = dark(col, 0.45); c.fillRect(x + F, y + h - F, w - 2 * F, F);
  c.globalAlpha = 1;
}

// a shot in flight: a white-hot head with a halo of its colour, and a tail cooling back along its path.
// pal: [dark, mid, hot]; ux, uy: its heading (unit); long: a fast round's longer streak
export function bolt(c, X, Y, ux, uy, pal, long = false, crit = false) {
  const n = long ? 12 : 7, px = -uy, py = ux;
  c.globalCompositeOperation = 'lighter';
  for (let i = n; i >= 1; i--) {   // the tail: two pixels wide near the head, thinning and cooling behind
    const k = i / n, x = X - ux * i * F, y = Y - uy * i * F, col = k < 0.35 ? pal[2] : k < 0.7 ? pal[1] : pal[0];
    fp(c, x, y, col, 1 - k * 0.6);
    if (k < 0.45) fp(c, x + px * F, y + py * F, pal[1], 0.6 * (1 - k));
  }
  fp(c, X - F, Y - F, pal[1], 0.22, 4, 4);   // a soft glow round the head
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) fp(c, X + dx * F, Y + dy * F, pal[1], crit ? 0.9 : 0.55);   // the halo
  c.globalCompositeOperation = 'source-over';
  fp(c, X, Y, crit ? '#fffbe0' : pal[2], 1, 2, 2);
  fp(c, X, Y, '#ffffff', 1);
  if (crit) for (const [dx, dy] of [[-2, -2], [3, -2], [-2, 3], [3, 3]]) fp(c, X + dx * F, Y + dy * F, '#fff4a0', 0.8);   // a glint round a crit
  c.globalAlpha = 1;
}

// a frag in flight: a round shell, lit at the top left, with a fuse light blinking at its crown
export function frag(c, X, Y, now) {
  const R = ['.kkk.', 'kAhak', 'kaaak', 'kaaDk', '.kkk.'], P = { k: '#140f0a', h: '#a8a488', A: '#7a7860', a: '#55543e', D: '#33321f' };
  c.globalAlpha = 1;
  for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) { const ch = R[y][x]; if (ch !== '.') { c.fillStyle = P[ch]; c.fillRect(snap(X) + (x - 2) * F, snap(Y) + (y - 2) * F, F, F); } }
  const on = Math.floor(now / 80) % 2;
  fp(c, X, Y - 3 * F, on ? '#ff5a3a' : '#ffd27a', 1);
  if (on) { c.globalCompositeOperation = 'lighter'; fp(c, X - F, Y - 4 * F, '#ff5a3a', 0.5, 3, 3); c.globalCompositeOperation = 'source-over'; }
}

// a muzzle flash, two frames: a hot core, a long spike along the shot and two short ones off it, then a smaller star
export function flash(c, X, Y, ang, big, frame) {
  const ca = Math.cos(ang), sa = Math.sin(ang), L = (big ? 9 : 6) - frame * 3;
  c.globalCompositeOperation = 'lighter';
  for (let i = 1; i <= L; i++) fp(c, X + ca * i * F, Y + sa * i * F, i < L / 2 ? '#fff4c0' : '#ffb030', 1 - i / (L + 2));
  for (const j of [-0.9, 0.9]) { const l = Math.max(1, Math.round(L * 0.5)); for (let i = 1; i <= l; i++) fp(c, X + Math.cos(ang + j) * i * F, Y + Math.sin(ang + j) * i * F, '#ff9a3a', 0.9 - i / (l + 2)); }
  fp(c, X - F, Y - F, '#ffb030', 0.6, 3, 3);
  c.globalCompositeOperation = 'source-over';
  fp(c, X - (frame ? 0 : F) / 2, Y - (frame ? 0 : F) / 2, '#fffbe8', 1, frame ? 1 : 2, frame ? 1 : 2);
  c.globalAlpha = 1;
}

// an edge marker's badge: a square 2r + 1 art px across, framed in a fine dark line, bevelled lit top left and shaded
// bottom right, so it reads as a raised button rather than a flat block
export function badge(c, X, Y, r, col) {
  const x = X - r, y = Y - r, s = 2 * r + 1;
  c.globalAlpha = 1;
  c.fillStyle = '#120c08'; c.fillRect(x - F, y - F, s + 2 * F, s + 2 * F);
  c.fillStyle = col; c.fillRect(x, y, s, s);
  c.fillStyle = lite(col, 0.5); c.fillRect(x, y, s, F); c.fillRect(x, y, F, s);
  c.fillStyle = dark(col, 0.45); c.fillRect(x, y + s - F, s, F); c.fillRect(x + s - F, y + F, F, s - F);
}

// a sparkle: a bright pixel with four dimmer ones round it (loot's glint, a remnant not yet logged)
export function glint(c, X, Y, col, a = 1) {
  fp(c, X, Y, '#ffffff', a);
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) fp(c, X + dx * F, Y + dy * F, col, a * 0.7);
  c.globalAlpha = 1;
}
