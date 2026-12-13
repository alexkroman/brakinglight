// Procedural ruin/wall sprite baking and tiled ground canvas.
import { seeded } from '../../shared/sim.js';

function vines(g, r, W, H) {
  for (let x = 1; x < W - 1; x++) {
    if (r() < 0.25) { g.fillStyle = r() < 0.5 ? '#4e6a30' : '#5e7a38'; g.fillRect(x, 0, 1, 1); }
    if (r() < 0.06) {
      const len = 2 + Math.floor(r() * Math.min(10, H - 2));
      for (let y = 0; y < len; y++) { g.fillStyle = y % 3 ? '#4a6430' : '#6a8a40'; g.fillRect(x + (y % 4 === 3 ? 1 : 0), y, 1, 1); }
    }
  }
}

// something on a building's roof, so no two blocks read alike: solar panels, a water tank, AC units, a roof garden
// gone wild, a painted helipad, or a skylight; most downtown, fewer in the ruins (where the roofs fell in)
function roof(px, r, ri, W, H, d) {
  if (W < 14 || H < 12 || r() > (d === 'ruins' ? 0.45 : 0.85)) return;
  const k = Math.floor(r() * 6), x = ri(3, Math.max(4, W - 14)), y = ri(3, Math.max(4, H - 11));
  if (k === 0) {   // solar panels, a few cracked
    const cols = Math.min(4, Math.floor((W - x - 2) / 4)), rows = Math.min(3, Math.floor((H - y - 2) / 3));
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      px(x + i * 4, y + j * 3, '#1a2230', 3, 2); px(x + i * 4, y + j * 3, '#3a5a8a', 2, 1);
      if (r() < 0.2) px(x + i * 4 + 1, y + j * 3 + 1, '#8a9aa8');
    }
  } else if (k === 1) {   // a water tank on legs, round from above
    px(x + 1, y + 6, '#00000044', 7, 2);
    px(x + 1, y, '#3a2a1c', 6, 7); px(x, y + 1, '#3a2a1c', 8, 5);
    px(x + 1, y + 1, '#7a5a3a', 6, 5); px(x + 2, y + 1, '#9a7a52', 4, 1); px(x + 3, y + 3, '#2a1e14', 2, 1);
  } else if (k === 2) {   // AC units with a duct between them
    const n = 2 + Math.floor(r() * 2);
    px(x + 2, y + 2, '#4a4640', n * 5 - 2, 1);
    for (let i = 0; i < n; i++) { px(x + i * 5, y, '#1c1916', 4, 4); px(x + i * 5, y, '#a8a49a', 3, 3); px(x + i * 5 + 1, y + 1, '#4a4640'); }
  } else if (k === 3) {   // a roof garden, long gone to seed
    const w = Math.min(10, W - x - 2), h = Math.min(7, H - y - 2);
    px(x, y, '#2e4220', w, h);
    for (let i = 0; i < w * h; i++) px(x + ri(0, w), y + ri(0, h), ['#4e6a30', '#5e7a38', '#6a8a40', '#e8e0f0'][ri(0, 4)]);
  } else if (k === 4 && W > 20 && H > 16) {   // a painted helipad
    const s = 9, cx = Math.floor(W / 2) - 4, cy = Math.floor(H / 2) - 4;
    px(cx, cy, '#4a4a46', s, s); px(cx + 1, cy + 1, '#5a5a54', s - 2, s - 2);
    px(cx + 2, cy + 2, '#d8c890', 1, 5); px(cx + 6, cy + 2, '#d8c890', 1, 5); px(cx + 3, cy + 4, '#d8c890', 3, 1);
  } else {   // a skylight, its glass mostly out
    px(x, y, '#1c1916', 8, 6); px(x + 1, y + 1, '#2a3440', 6, 4);
    for (let i = 0; i < 4; i++) if (r() < 0.6) px(x + 1 + ri(0, 6), y + 1 + ri(0, 4), '#6a8aa0');
    px(x + 4, y, '#1c1916', 1, 6);
  }
}

export function wallCanvas(w, U, districtOf) {
  const W = Math.max(3, Math.round(w.w / U)), H = Math.max(3, Math.round(w.h / U)), F = { b: 6, w: 4, t: 3, s: 2, f: 3, v: 4, k: 4, r: 2, x: 5, n: 2, p: 6, h: 3 }[w.k] || 2;
  const c = document.createElement('canvas'); c.width = W; c.height = H + F; c.F = F;
  const g = c.getContext('2d'), r = seeded(w.x * 7919 + w.y * 31), ri = (a, b) => Math.floor(a + r() * (b - a));
  const px = (x, y, col, ww = 1, hh = 1) => { g.fillStyle = col; g.fillRect(x, y, ww, hh); };
  const d = districtOf(w.x + w.w / 2, w.y + w.h / 2);
  if (w.k === 'b') {
    const pals = [['#77716a', '#68625b', '#6a645d', '#837d74', '#4c4741'], ['#8a7a62', '#7a6b55', '#7c6d58', '#9a8a70', '#5a4e3e'], ['#62646a', '#55575d', '#585a60', '#6e7076', '#3e4046']];
    const pick = r(), [base, seam, dk, lt, face] = pals[d === 'ruins' ? (pick < 0.6 ? 1 : 0) : d === 'downtown' ? (pick < 0.55 ? 0 : 2) : pick < 0.5 ? 0 : pick < 0.75 ? 1 : 2];
    px(0, 0, '#1c1916', W, H); px(1, 1, base, W - 2, H - 2);
    for (let x = ri(4, 9); x < W - 2; x += ri(8, 14)) px(x, 1, seam, 1, H - 2);
    // a parapet round the roof, lit on its top and left and in shade on its bottom and right, so the block stands up
    px(1, 1, lt, W - 2, 1); px(1, 1, lt, 1, H - 2); px(2, H - 2, face, W - 3, 1); px(W - 2, 2, face, 1, H - 3);
    px(2, 2, dk, W - 4, 1); px(2, 2, dk, 1, H - 4);
    for (let i = 0; i < (W * H) / 60; i++) px(ri(1, W - 4), ri(1, H - 4), r() < 0.5 ? dk : lt, ri(1, 4), ri(1, 3));
    for (let i = 0; i < (W * H) / 260; i++) { const x = ri(2, W - 6), y = ri(2, H - 6); if (r() < 0.6) { px(x, y, '#1c1916', 4, 3); px(x, y, lt, 3, 2); px(x + 1, y, '#9a948a', 1, 1); } else { px(x, y, '#2a3440', ri(3, 6), 2); px(x + 1, y, '#5a6a78'); } }
    for (let i = 0; i < 2; i++) if (r() < 0.6) { const x = ri(2, W - 6), y = ri(2, H - 5); for (let k = 0; k < 8; k++) px(x + ri(0, 5), y + ri(0, 3), r() < 0.5 ? '#4e6a30' : '#5e7a38'); }
    const holes = 1 + (W * H > 700 ? ri(1, 3) : 0);
    for (let i = 0; i < holes; i++) {
      const hw = ri(4, Math.max(5, W / 3)), hh = ri(3, Math.max(4, H / 3)), hx = ri(2, Math.max(3, W - hw - 2)), hy = ri(2, Math.max(3, H - hh - 2));
      px(hx - 1, hy - 1, '#4e4943', hw + 2, hh + 2); px(hx, hy, '#120f0d', hw, hh);
      for (let k = 0; k < 2; k++) px(hx - 1, hy + ri(0, hh), '#8a5434', hw + 2, 1);
    }
    roof(px, r, ri, W, H, d);
    for (let i = 0; i < 3; i++) { const cx = r() < 0.5 ? 0 : W - 3, cy = r() < 0.5 ? 0 : H - 3; g.clearRect(cx, cy, ri(2, 4), ri(1, 3)); }
    px(0, H, '#1c1916', W, F); px(1, H, face, W - 2, F - 1);
    vines(g, r, W, H + F);
    for (let x = 3; x < W - 4; x += 5) if (r() < 0.8) px(x, H + 1, r() < 0.15 ? '#6a4a30' : '#15120f', 2, 3);
    for (let i = 0; i < 2; i++) px(ri(1, W - 2), H, '#38342f', 1, ri(2, F));
  } else if (w.k === 'w') {
    const cinder = d === 'downtown' ? r() < 0.5 : r() < 0.15, [base, mortar, face, line] = cinder ? ['#6e6a62', '#58544d', '#4a4640', '#3a3631'] : ['#7d5c46', '#5e4433', '#553e2f', '#43301f'];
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
  } else if (w.k === 'v') {   // a dead bus: faded livery, a row of windows, roof vents, one end burnt out
    const horiz = W >= H, L = horiz ? W : H, T = horiz ? H : W, at = (i, j, col, a = 1, b = 1) => (horiz ? px(i, j, col, a, b) : px(j, i, col, b, a));
    const [body, stripe, dark] = [['#c8a040', '#7a3a22', '#7e6428'], ['#6a8a8e', '#e0d8c0', '#405a5e'], ['#b0aca0', '#3a5a8a', '#6e6a60']][Math.floor(r() * 3)];
    px(0, 0, '#0c0a08', W, H); at(1, 1, body, L - 2, T - 2);
    at(1, 1, dark, L - 2, 1); at(1, T - 2, dark, L - 2, 1);
    for (let i = 3; i < L - 3; i += 4) { at(i, 1, '#1e2830', 3, 1); at(i, T - 2, '#1e2830', 3, 1); }
    at(1, Math.floor(T / 2), stripe, L - 2, 1);
    for (let i = 0; i < 3; i++) at(Math.floor(L * (0.25 + i * 0.25)) - 1, Math.floor(T / 2) - 1, '#3a3631', 3, 3);
    const burnt = r() < 0.5, b0 = burnt ? 1 : L - Math.floor(L * 0.35) - 1, bl = Math.floor(L * 0.35);
    for (let i = 0; i < bl * T / 2; i++) at(b0 + ri(0, bl), ri(1, T - 1), r() < 0.6 ? '#1a1410' : '#5a2e18');
    at(burnt ? L - 2 : 1, 1, '#e8e0b0', 1, 1); at(burnt ? L - 2 : 1, T - 2, '#e8e0b0', 1, 1);
    px(0, H, '#0c0a08', W, F); px(1, H, '#2a221a', W - 2, F - 1);
    for (let x = 2; x < W - 2; x += 5) px(x, H + 1, '#3e4a54', 3, F - 2);
    vines(g, r, W, H + F);
  } else if (w.k === 'k') {   // a newsstand: a striped awning on a little cabin, posters peeling off its front
    const [a, b] = [['#7a2a22', '#d8ccb0'], ['#2a4a6a', '#d8ccb0'], ['#3a5a2a', '#c8b890']][Math.floor(r() * 3)];
    px(0, 0, '#0c0a08', W, H);
    for (let x = 1; x < W - 1; x++) px(x, 1, (Math.floor(x / 3) % 2) ? a : b, 1, H - 2);
    px(1, H - 2, '#1a1410', W - 2, 1); px(1, 1, '#ffffff22', W - 2, 1);
    if (r() < 0.6) { const hx = ri(2, W - 6), hy = ri(2, H - 5); px(hx, hy, '#120f0d', ri(2, 4), ri(2, 3)); }
    px(0, H, '#0c0a08', W, F); px(1, H, '#4a3a2c', W - 2, F - 1);
    for (let x = 2; x < W - 3; x += 4) px(x, H + 1, ['#c8b890', '#d86a3a', '#8ab0c8', '#e0d070'][ri(0, 4)], 3, F - 2);
  } else if (w.k === 'r') {   // a rubble heap: brick, concrete chunks and rebar, ragged at the edges
    px(0, 0, '#2a221c', W, H + F);
    for (let i = 0; i < (W * (H + F)) / 2.2; i++) px(ri(0, W), ri(0, H + F), ['#7d5c46', '#5e4433', '#77716a', '#68625b', '#9a7a5e', '#4c4741'][ri(0, 6)], ri(1, 3), ri(1, 3));
    for (let i = 0; i < W / 6; i++) { const x = ri(1, W - 4), y = ri(1, H); px(x, y, '#8a5434', ri(2, 5), 1); }
    for (let i = 0; i < (W * H) / 90; i++) { const x = ri(1, W - 4), y = ri(1, H - 2); px(x, y, '#9a948a', 3, 2); px(x, y + 2, '#3a3631', 3, 1); }
    px(0, H + F - 1, '#1c1916', W, 1);
    for (let i = 0; i < W; i++) if (r() < 0.45) g.clearRect(i, 0, 1, ri(1, 3));
    for (let i = 0; i < H + F; i++) { if (r() < 0.5) g.clearRect(0, i, ri(1, 3), 1); if (r() < 0.5) g.clearRect(W - ri(1, 3), i, 3, 1); }
    vines(g, r, W, H + F);
  } else if (w.k === 'x') {   // a shipping container: ribbed steel in a faded colour, a stencilled number, rust
    const horiz = W >= H, L = horiz ? W : H, T = horiz ? H : W, at = (i, j, col, a = 1, b = 1) => (horiz ? px(i, j, col, a, b) : px(j, i, col, b, a));
    const [base, rib, rust] = [['#8a3a26', '#6a2a1c', '#a85a30'], ['#2e5a6a', '#204650', '#8a5a34'], ['#6a6a2e', '#50501e', '#8a5a30'], ['#9a8a6a', '#7a6a50', '#8a5434'], ['#4a5a74', '#38465a', '#8a5434']][Math.floor(r() * 5)];
    px(0, 0, '#0a0806', W, H); px(1, 1, base, W - 2, H - 2);
    for (let i = 2; i < L - 2; i += 2) at(i, 1, rib, 1, T - 2);
    at(1, 1, '#0a0806', 1, T - 2); at(L - 2, 1, '#0a0806', 1, T - 2);
    for (let i = 0; i < (W * H) / 25; i++) px(ri(1, W - 2), ri(1, H - 2), rust, ri(1, 3), 1);
    if (T > 6) { const sx = ri(3, Math.max(4, L - 10)); for (let i = 0; i < 6; i += 2) at(sx + i, Math.floor(T / 2) - 1, '#e8e0c8', 1, 2); }
    px(0, H, '#0a0806', W, F); px(1, H, rib, W - 2, F - 1);
    for (let x = 2; x < W - 2; x += 2) px(x, H + 1, base, 1, F - 2);
    if (horiz) { px(W - 5, H + 1, '#2a2420', 1, F - 2); px(W - 3, H + 1, '#2a2420', 1, F - 2); }
  } else if (w.k === 'n') {   // a dry fountain: a stone basin, black water in the bottom, a broken spout in the middle
    px(0, 0, '#1c1916', W, H); px(1, 1, '#9a9282', W - 2, H - 2); px(1, 1, '#b4ac9a', W - 2, 1);
    const rim = Math.max(2, Math.floor(Math.min(W, H) / 8));
    px(rim, rim, '#4a4440', W - 2 * rim, H - 2 * rim); px(rim + 1, rim + 1, '#2a2622', W - 2 * rim - 2, H - 2 * rim - 2);
    for (let i = 0; i < (W * H) / 30; i++) { const x = ri(rim + 1, W - rim - 2), y = ri(rim + 1, H - rim - 2); px(x, y, r() < 0.5 ? '#1e2a30' : '#2a3a2a', ri(1, 4), 1); }
    for (let i = 0; i < 3; i++) px(ri(rim + 2, W - rim - 4), ri(rim + 2, H - rim - 3), '#5a7a8a', 2, 1);
    const cx = Math.floor(W / 2), cy = Math.floor(H / 2);
    px(cx - 2, cy - 2, '#1c1916', 5, 5); px(cx - 1, cy - 1, '#9a9282', 3, 3); px(cx, cy - 1, '#c4bca8');
    for (let i = 0; i < (W + H) / 6; i++) px(ri(1, W - 1), r() < 0.5 ? ri(1, rim) : ri(H - rim, H - 1), r() < 0.5 ? '#7a7264' : '#5a6e34');
    px(0, H, '#1c1916', W, F); px(1, H, '#6a6458', W - 2, F - 1);
    vines(g, r, W, H + F);
  } else if (w.k === 'p') {   // a plinth: a stone block whose statue is gone, only its feet left, and a name nobody reads
    px(0, 0, '#1c1916', W, H); px(1, 1, '#a8a090', W - 2, H - 2); px(1, 1, '#c4bca8', W - 2, 1); px(1, H - 2, '#7a7264', W - 2, 1);
    const fx = Math.floor(W / 2) - 2, fy = Math.floor(H / 2) - 1;
    if (r() < 0.6) { px(fx, fy, '#3a5a4a', 2, 2); px(fx + 3, fy, '#3a5a4a', 2, 2); px(fx, fy, '#5a8a6a'); px(fx + 3, fy, '#5a8a6a'); }
    else { px(fx, fy - 1, '#2a2622', 5, 4); px(fx + 1, fy, '#4a4440', 3, 2); }
    for (let i = 0; i < 3; i++) px(ri(1, W - 2), ri(1, H - 2), '#6a6458');
    px(0, H, '#1c1916', W, F); px(1, H, '#8a8272', W - 2, F - 1);
    for (let x = 3; x < W - 3; x += 2) if (r() < 0.7) px(x, H + Math.floor(F / 2), '#4a4440');
    vines(g, r, W, H + F);
  } else if (w.k === 'h') {   // a planter gone wild: a concrete trough, its hedge long past shape
    px(0, 0, '#0e140a', W, H); px(1, 1, '#3e5a26', W - 2, H - 2);
    for (let i = 0; i < (W * H) / 1.6; i++) px(ri(1, W - 1), ri(1, H - 1), ['#4e6a30', '#5e7a38', '#2e4220', '#6a8a40'][ri(0, 4)]);
    for (let i = 0; i < (W * H) / 40; i++) px(ri(1, W - 1), ri(1, H - 1), ['#e8e0f0', '#f0d8a0', '#d86a6a'][ri(0, 3)]);
    for (let i = 0; i < W; i++) if (r() < 0.4) g.clearRect(i, 0, 1, 1);
    px(0, H, '#1c1916', W, F); px(1, H, '#8a8272', W - 2, F - 1); px(1, H, '#a8a090', W - 2, 1);
  } else {   // a dead car from above: boot, back window, roof, windscreen, bonnet; its near side shows windows and wheels
    const horiz = W > H, L = horiz ? W : H, T = horiz ? H : W, at = (i, j, col, a = 1, b = 1) => (horiz ? px(i, j, col, a, b) : px(j, i, col, b, a));
    const flip = r() < 0.5, x = i => (flip ? L - 1 - i : i), run = (i, n, j, m, col) => { for (let k = 0; k < n; k++) if (i + k > 0 && i + k < L - 1) at(x(i + k), j, col, 1, m); };
    const kind = r(), taxi = kind < 0.1, police = kind >= 0.1 && kind < 0.16, burnt = kind >= 0.16 && kind < 0.26;
    let [base, light, dark] = [['#9a5a30', '#b06e40', '#6a3a1e'], ['#963a2e', '#b04e3e', '#62241c'], ['#b8b4a6', '#d4d0c2', '#7e7a6e'], ['#74787e', '#8e9298', '#4c5056'],
      ['#3e6a6e', '#5a8a8a', '#284648'], ['#c8b88a', '#e0d4aa', '#8a7a58'], ['#3e5434', '#56704a', '#28361f'], ['#3a4a6e', '#52648a', '#262f48']][Math.floor(r() * 8)];
    if (taxi) [base, light, dark] = ['#d8a828', '#f0c848', '#8a6a18'];
    if (police) [base, light, dark] = ['#d8d4c8', '#f0ece0', '#8a867a'];
    if (burnt) [base, light, dark] = ['#3a2a20', '#54382a', '#1a1410'];
    const glass = burnt ? '#120f0d' : '#3e5666', glassLt = burnt ? '#1e1610' : '#8ab0c4', ink = '#0c0a08';
    // lengths, back to front: boot, back window, roof, windscreen, then the bonnet takes what's left
    const boot = Math.max(1, Math.round(L * 0.15)), bw = Math.max(1, Math.round(L * 0.09)), roofL = Math.max(2, Math.round(L * 0.28)), ws = Math.max(1, Math.round(L * 0.12));
    const iBW = 1 + boot, iRoof = iBW + bw, iWS = iRoof + roofL, iHood = iWS + ws, gj = T > 5 ? 2 : 1, gt = T - 2 * gj;
    px(0, 0, ink, W, H);
    run(1, L - 2, 1, T - 2, base); run(1, L - 2, 1, 1, light); if (T > 4) run(1, L - 2, T - 2, 1, dark);
    if (police) { run(1, boot, 1, T - 2, '#1e2024'); run(iHood + 1, L - iHood - 2, 1, T - 2, '#1e2024'); }
    run(iBW, bw, gj, gt, glass);
    run(iRoof, roofL, 1, T - 2, light); run(iRoof, roofL, T - 2, 1, base);
    run(iWS, ws, gj, gt, glassLt); if (!burnt) at(x(iWS), gj, '#e4f2f8');
    if (!burnt && T > 5 && r() < 0.45) for (let k = 0; k < 3; k++) at(x(iWS + ri(0, ws)), gj + ri(0, gt), '#1e2830');   // the windscreen cracked
    if (T > 6 && L - iHood > 4) run(iHood + 1, L - iHood - 3, Math.floor(T / 2), 1, police ? '#2e3034' : light);   // the bonnet's crease
    if (taxi && T > 4) run(iRoof + Math.floor(roofL / 2) - 1, 2, Math.floor(T / 2) - 1, 2, '#f0e6b0');
    if (police && T > 4) { const m = iRoof + Math.floor(roofL / 2) - 1; run(m, 2, gj, Math.ceil(gt / 2), '#d83a2a'); run(m, 2, gj + Math.ceil(gt / 2), Math.floor(gt / 2), '#3a6ad8'); }
    if (!burnt) { at(x(L - 2), 1, '#f0e6b0'); at(x(L - 2), T - 2, '#f0e6b0'); at(x(1), 1, '#c8302a'); at(x(1), T - 2, '#c8302a'); }
    if (!burnt && r() < 0.25) run(iRoof, Math.max(1, Math.floor(roofL / 2)), T - 2, 1, '#1a1410');   // a door gone
    for (let i = 0; i < (W * H) / (burnt ? 6 : 90); i++) px(ri(1, W - 1), ri(1, H - 1), burnt ? (r() < 0.6 ? '#120e0b' : '#6a3a1e') : r() < 0.7 ? '#6a3a1e' : '#5c3018');   // rust, or char
    if (W * H > 120 && r() < 0.5) px(ri(1, W - 1), ri(1, H - 1), '#4e6a30');   // moss
    for (const [cx, cy] of [[0, 0], [W - 1, 0], [0, H - 1], [W - 1, H - 1]]) g.clearRect(cx, cy, 1, 1);
    // the near side: on a car lying across, its windows and doors and two wheels; on one lying up and down, its nose or tail
    px(0, H, ink, W, F); px(1, H, dark, W - 2, F - 1); px(1, H, base, W - 2, 1);
    if (horiz) {
      for (let i = iBW; i < iHood; i++) if (i !== iRoof + Math.floor(roofL / 2)) px(x(i), H, glass, 1, 1);
      px(x(iRoof + Math.floor(roofL / 2)), H, ink, 1, F - 1);   // the door seam
      g.clearRect(2, H + F - 1, W - 4, 1);
      const tw = W < 16 ? 2 : 3, th = F > 2 ? 2 : 1;
      for (const t of [0.2, 0.78]) { const tx = Math.round(W * t) - 1; px(tx, H + F - th, ink, tw, th); if (tw > 2) px(tx + 1, H + F - th, '#6a6660'); }
    } else {
      const nose = !flip;   // the front of an up-and-down car is at its bottom unless flipped
      px(2, H + 1, nose ? '#2a2826' : dark, W - 4, 1);
      if (!burnt) { px(1, H, nose ? '#f0e6b0' : '#c8302a'); px(W - 2, H, nose ? '#f0e6b0' : '#c8302a'); }
      if (!nose && W > 6) px(Math.floor(W / 2) - 1, H + 1, '#d8d0b0', 3, 1);   // the plate
      g.clearRect(2, H + F - 1, W - 4, 1); px(1, H + F - 1, ink); px(W - 2, H + F - 1, ink);
    }
    if (burnt) for (let i = 0; i < W; i++) if (r() < 0.4) px(i, H + ri(0, F - 1), '#120e0b');
  }
  return c;
}

// the ground under everything: a 128 px tile with no straight lines in it, so its repeat doesn't show as a grid
export function groundCanvas() {
  const N = 128, c = document.createElement('canvas'); c.width = c.height = N;
  const g = c.getContext('2d'), r = seeded(1234), ri = (a, b) => Math.floor(a + r() * (b - a));
  const px = (x, y, col, w = 1, h = 1) => { g.fillStyle = col; for (const ox of [0, -N]) for (const oy of [0, -N]) g.fillRect((x & (N - 1)) + ox, (y & (N - 1)) + oy, w, h); };
  px(0, 0, '#3f3a34', N, N);
  for (let i = 0; i < 18; i++) { const x = ri(0, N), y = ri(0, N), R = ri(6, 16); for (let k = 0; k < R * R; k++) px(x + ri(-R, R), y + ri(-R, R) * 0.7 | 0, r() < 0.5 ? '#433d36' : '#3b3631'); }   // soft patches, lighter and darker
  for (let i = 0; i < 1200; i++) px(ri(0, N), ri(0, N), r() < 0.5 ? '#46403a' : '#37322d');
  for (let i = 0; i < 22; i++) { const x = ri(0, N), y = ri(0, N); for (let k = 0; k < 14; k++) px(x + ri(-4, 5), y + ri(-3, 4), r() < 0.5 ? '#5a4a38' : '#6a5640', ri(1, 3), 1); }
  for (let i = 0; i < 14; i++) {   // cracks that wander and sometimes fork
    let x = ri(0, N), y = ri(0, N), dx = r() < 0.5 ? 1 : -1;
    for (let k = 0, n = ri(6, 20); k < n; k++) { px(x, y, '#25211d'); if (r() < 0.5) x += dx; else y += 1; if (r() < 0.12) dx = -dx; if (r() < 0.06) px(x + dx * 2, y + 1, '#25211d'); }
  }
  for (let i = 0; i < 20; i++) { const x = ri(0, N), y = ri(0, N); px(x, y, '#5a6630'); px(x + 1, y - 1, '#6e7a38'); if (r() < 0.5) px(x - 1, y, '#4a5428'); }
  for (let i = 0; i < 40; i++) px(ri(0, N), ri(0, N), r() < 0.7 ? '#6e665c' : '#2a2622');
  return c;
}
