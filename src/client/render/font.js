// Tiny 3x5 pixel font, canvas text renderer, color/array helpers.

const GLYPHS = {
  A: '.#. #.# ### #.# #.#', B: '##. #.# ##. #.# ##.', C: '.## #.. #.. #.. .##', D: '##. #.# #.# #.# ##.', E: '### #.. ##. #.. ###',
  F: '### #.. ##. #.. #..', G: '.## #.. #.# #.# .##', H: '#.# #.# ### #.# #.#', I: '### .#. .#. .#. ###', J: '..# ..# ..# #.# .#.',
  K: '#.# #.# ##. #.# #.#', L: '#.. #.. #.. #.. ###', M: '#.# ### ### #.# #.#', N: '##. #.# #.# #.# #.#', O: '.#. #.# #.# #.# .#.',
  P: '##. #.# ##. #.. #..', Q: '.#. #.# #.# ##. .##', R: '##. #.# ##. #.# #.#', S: '.## #.. .#. ..# ##.', T: '### .#. .#. .#. .#.',
  U: '#.# #.# #.# #.# ###', V: '#.# #.# #.# #.# .#.', W: '#.# #.# ### ### #.#', X: '#.# #.# .#. #.# #.#', Y: '#.# #.# .#. .#. .#.',
  Z: '### ..# .#. #.. ###', 0: '### #.# #.# #.# ###', 1: '.#. ##. .#. .#. ###', 2: '##. ..# .#. #.. ###', 3: '##. ..# .#. ..# ##.',
  4: '#.# #.# ### ..# ..#', 5: '### #.. ##. ..# ##.', 6: '.## #.. ### #.# ###', 7: '### ..# .#. .#. .#.', 8: '### #.# ### #.# ###',
  9: '### #.# ### ..# ##.', '/': '..# ..# .#. #.. #..', '.': '... ... ... ... .#.', ',': '... ... ... .#. #..', '!': '.#. .#. .#. ... .#.',
  '?': '##. ..# .#. ... .#.', ':': '... .#. ... .#. ...', '+': '... .#. ### .#. ...', '-': '... ... ### ... ...', "'": '.#. .#. ... ... ...',
  '#': '#.# ### #.# ### #.#', '(': '.#. #.. #.. #.. .#.', ')': '.#. ..# ..# ..# .#.', ' ': '... ... ... ... ...',
};
for (const k in GLYPHS) GLYPHS[k] = GLYPHS[k].split(' ').join('');

const cleanCache = new Map();
export function clean(s) {
  const k = String(s);
  let v = cleanCache.get(k);
  if (v !== undefined) return v;
  v = k.replace(/[^\x20-\x7e]/g, '').trim().toUpperCase().split('').filter(c => GLYPHS[c]).join('');
  if (cleanCache.size > 512) cleanCache.clear();
  cleanCache.set(k, v);
  return v;
}

// a string's lit pixels in one colour, drawn once to a small canvas and kept: world labels say the same thing frame
// after frame, so each is one drawImage instead of a fillRect per lit pixel (the oldest goes once there are TEXT_PICS)
const TEXT_PICS = 600, textPics = new Map();
function textPic(s, sc, color) {
  const k = `${sc}|${color}|${s}`;
  let pic = textPics.get(k);
  if (pic) return pic;
  pic = document.createElement('canvas');
  pic.width = s.length * 4 * sc - sc; pic.height = 5 * sc;
  const g = pic.getContext('2d');
  g.fillStyle = color;
  for (let i = 0; i < s.length; i++) {
    for (let k = 0; k < 15; k++) if (GLYPHS[s[i]][k] === '#') g.fillRect(i * 4 * sc + (k % 3) * sc, ((k / 3) | 0) * sc, sc, sc);
  }
  textPics.set(k, pic);
  if (textPics.size > TEXT_PICS) textPics.delete(textPics.keys().next().value);
  return pic;
}

// (the shadow and the text are drawn as two layers, as before, so a fading label blends the same way)
export function canvasText(c, s, x, y, sc, col, align = 'left', shadow = '#000') {
  s = clean(s);
  if (!s) return;
  const w = s.length * 4 * sc - sc;
  const x0 = Math.round(align === 'center' ? x - w / 2 : align === 'right' ? x - w : x);
  if (shadow) c.drawImage(textPic(s, sc, shadow), x0 + sc, y + sc);
  c.drawImage(textPic(s, sc, col), x0, y);
}

const hexCache = Object.create(null);
export const hex = c => (hexCache[c] ??= parseInt(c.slice(1), 16));
export const fade = (now, t0, len) => Math.max(0, 1 - (now - t0) / len);

// ---------- the text layer: world text drawn sharp, at its own size, over the coarse art ----------
// The art is drawn a few screen px per art pixel (PX), so text drawn in it can't be smaller than 5 art px (15 screen
// px) tall. World text goes on this layer instead: a clear canvas over the art at the screen's own resolution, where a
// glyph pixel is any size. Positions are still given in screen art px (what the rest of the drawing uses).
// Sizes are CSS px per glyph pixel (the glyphs are 3x5):
export const TXT = {
  BIG: 3,      // a moment you must see: ARMOR BROKEN, FLARE!, a crit's number (as big as the art's own text was)
  MID: 2,      // what you act on: rigs' names, threats, your mission's places, the edge markers, damage numbers
  SMALL: 1.5,  // the scenery: place names, crate hints, things far off (dimmed too)
};
const SQ_W = 7;   // a label's square, in glyph px: 5 wide and a gap of 2
export class TextLayer {
  constructor(parent) {
    this.canvas = document.createElement('canvas');
    this.canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:0;image-rendering:pixelated';
    parent.appendChild(this.canvas);
    this.ctx = this.canvas.getContext('2d');
    this.ctx.imageSmoothingEnabled = false;
    this.kx = this.ky = 3; this.dpr = 1;
  }
  // w, h: the screen in CSS px; LW, LH: the art canvas in art px (stretched over the same screen)
  // The layer's own pixels: as many as the screen's up to 2 per CSS px; past that (a 3x phone) a whole number of screen
  // pixels each, so the glyphs stay crisp: 1.5 per CSS px on a 3x phone, each 2x2 screen px. It's redrawn every frame,
  // and a 3x phone's full resolution is four times the pixels to clear and hand to the compositor for no gain at these sizes.
  resize(w, h, LW, LH) {
    const dpr = Math.min(3, Math.max(1, window.devicePixelRatio || 1));
    this.dpr = dpr / Math.ceil(dpr / 2);   // (layer px per CSS px)
    this.dirty = null;   // (a resize clears the canvas)
    this.canvas.width = Math.round(w * this.dpr); this.canvas.height = Math.round(h * this.dpr);
    this.ctx.imageSmoothingEnabled = false;
    this.kx = this.canvas.width / LW; this.ky = this.canvas.height / LH;   // device px per art px
  }
  // only what was drawn last frame is cleared (the box round it all): most of the screen has no text on it
  clear() {
    const d = this.dirty; if (!d) return;
    this.ctx.setTransform(1, 0, 0, 1, 0, 0); this.ctx.globalAlpha = 1;
    this.ctx.clearRect(d[0], d[1], d[2] - d[0], d[3] - d[1]);
    this.dirty = null;
  }
  mark(x0, y0, x1, y1) {
    const d = this.dirty;
    if (!d) this.dirty = [x0, y0, x1, y1];
    else { if (x0 < d[0]) d[0] = x0; if (y0 < d[1]) d[1] = y0; if (x1 > d[2]) d[2] = x1; if (y1 > d[3]) d[3] = y1; }
  }
  sc(size) { return Math.max(1, Math.round(size * this.dpr)); }   // device px per glyph pixel (whole, so the glyphs stay crisp)
  // a string's box in art px at a size: [width, height] (the height counts the drop shadow); sq: with a square ahead of it
  box(s, size, sq = false) { const sc = this.sc(size), n = clean(s).length; return [n ? ((n * 4 - 1) + (sq ? SQ_W : 0)) * sc / this.kx : 0, 6 * sc / this.ky]; }
  // x, y in screen art px (y the top); align as canvasText; bg: a plate behind it (colour, alpha); sq: a colour, drawn
  // as a square ahead of the text at the text's own size (what it stands for: the colour of its dot on the minimap)
  text(s, x, y, size, col, align = 'left', alpha = 1, bg = null, sq = '') {
    s = clean(s); if (!s) return;
    const sc = this.sc(size), pre = sq ? SQ_W * sc : 0, w = s.length * 4 * sc - sc + pre, c = this.ctx;
    const X = Math.round(x * this.kx - (align === 'center' ? w / 2 : align === 'right' ? w : 0)), Y = Math.round(y * this.ky);
    this.mark(X - 2 * sc, Y - sc, X + w + 2 * sc, Y + 6 * sc);
    if (bg) { c.globalAlpha = alpha * bg[1]; c.fillStyle = bg[0]; c.fillRect(X - 2 * sc, Y - sc, w + 4 * sc, 7 * sc); }
    c.globalAlpha = alpha;
    if (sq) { c.fillStyle = '#000'; c.fillRect(X, Y, 5 * sc, 5 * sc); c.fillStyle = sq; c.fillRect(X + sc, Y + sc, 3 * sc, 3 * sc); }
    c.drawImage(textPic(s, sc, '#000'), X + pre + sc, Y + sc);
    c.drawImage(textPic(s, sc, col), X + pre, Y);
    c.globalAlpha = 1;
  }
}

// World labels (in screen art px), laid out once a frame on the text layer, most important first (pri), each kept
// inside the view (x0..x1, y0..y1); one that would land on another already placed tries a row up, then a row down, and
// otherwise isn't drawn this frame. labels: [x (center), y (top), text, color, pri, once]
// once: a key; only the first (most important) label with it is drawn.
// blocks: rects [x, y, w, h] no label may cover (the HUD, edge markers, rigs' health bars, the target's brackets).
// A label whose place is well outside the view (behind the thumb sticks, say) isn't pulled in: it would point at the
// wrong thing. Labels under QUIET (places, crate hints, far sentries) are drawn SMALL and dimmer, and only the
// QUIET_MAX most important of them a frame: rigs, threats and what you're doing stay loud, the scenery a whisper.
const QUIET = 50, QUIET_MAX = 3;
export function layText(T, labels, x0, y0, x1, y1, blocks = []) {
  labels.sort((a, b) => b[4] - a[4]);
  const placed = [], seen = new Set();
  let quiet = 0;
  for (const [x, y, s, col, pri, once] of labels) {
    if (y < y0 - 6 || y > y1 + 2 || x < x0 - 6 || x > x1 + 6) continue;
    if (once && seen.has(once)) continue;
    const low = pri < QUIET;
    if (low && quiet >= QUIET_MAX) break;   // (sorted: everything after is quieter still)
    const size = low ? TXT.SMALL : TXT.MID, [w, h] = T.box(s, size);
    if (!w) continue;
    const lx = Math.max(x0 + 1, Math.min(x1 - w - 1, x - w / 2));
    for (const dy of [0, -h - 2, h + 2]) {   // (and a pixel clear of the other labels: two stacked labels touching read as one)
      const ly = Math.max(y0 + 1, Math.min(y1 - h - 1, y + dy));
      if (blocks.some(r => lx < r[0] + r[2] && r[0] < lx + w && ly < r[1] + r[3] && r[1] < ly + h)) continue;
      if (placed.some(r => lx - 1 < r[0] + r[2] && r[0] < lx + w + 1 && ly - 1 < r[1] + r[3] && r[1] < ly + h + 1)) continue;
      placed.push([lx, ly, w, h]);
      if (low) quiet++;
      T.text(s, lx, ly, size, col, 'left', low ? 0.75 : 1);
      if (once) seen.add(once);
      break;
    }
  }
}
