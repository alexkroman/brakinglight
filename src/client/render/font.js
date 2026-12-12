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

// World labels (in screen art px), laid out once a frame: the art is coarse (an art pixel is several screen pixels on a phone), so the
// smallest text is still big, and labels left where they fall pile up on each other. Most important first (pri), each
// kept inside the view (x0..x1, y0..y1), and one that would land on another already placed tries a row up, then a row
// down, and otherwise isn't drawn this frame. labels: [x (center), y (top), text, color, pri]
// once: a key; only the first (most important) label with it is drawn.
// blocks: rects [x, y, w, h] no label may cover (the HUD, edge markers, rigs' health bars). A label whose place is
// well outside the view (behind the thumb sticks, say) isn't pulled in: it would point at the wrong thing.
// Labels under QUIET (places, crate hints, far sentries) are drawn dimmer, and only the QUIET_MAX most important of
// them a frame: rigs, threats and what you're doing stay loud, the scenery stays a whisper.
const QUIET = 50, QUIET_MAX = 3;
export function layText(c, labels, x0, y0, x1, y1, blocks = []) {
  labels.sort((a, b) => b[4] - a[4]);
  const placed = [...blocks], seen = new Set();
  let quiet = 0;
  for (const [x, y, s, col, pri, once] of labels) {
    if (y < y0 - 6 || y > y1 + 2 || x < x0 - 6 || x > x1 + 6) continue;
    if (once && seen.has(once)) continue;
    const low = pri < QUIET;
    if (low && quiet >= QUIET_MAX) break;   // (sorted: everything after is quieter still)
    const w = clean(s).length * 4 + 1, h = 7;
    const lx = Math.max(x0 + 1, Math.min(x1 - w - 1, Math.round(x - w / 2)));
    for (const dy of [0, -7, 7]) {
      const ly = Math.max(y0 + 1, Math.min(y1 - h - 1, y + dy));
      if (placed.some(r => lx < r[0] + r[2] && r[0] < lx + w && ly < r[1] + r[3] && r[1] < ly + h)) continue;
      placed.push([lx, ly, w, h]);
      if (low) { quiet++; c.globalAlpha = 0.7; }
      canvasText(c, s, lx + 1, ly + 1, 1, col);
      c.globalAlpha = 1;
      if (once) seen.add(once);
      break;
    }
  }
}
