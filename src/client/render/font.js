// The pixel font (5x7, drawn by hand: the same glyphs as public/styles.css's Brake Pixel), the canvas text renderer,
// colour and array helpers. Text is drawn on the fine grid: at sc 1 a glyph pixel is one fine pixel (half an art px).
const F = 0.5;   // an art px in fine px: 1 / HI (sprites.js), kept here so this file stays free of it
const GLYPHS = {
  "A": ".###. #...# #...# ##### #...# #...# #...#", "B": "####. #...# #...# ####. #...# #...# ####.", "C": ".###. #...# #.... #.... #.... #...# .###.", "D": "###.. #..#. #...# #...# #...# #..#. ###..",
  "E": "##### #.... #.... ####. #.... #.... #####", "F": "##### #.... #.... ####. #.... #.... #....", "G": ".###. #...# #.... #.### #...# #...# .####", "H": "#...# #...# #...# ##### #...# #...# #...#",
  "I": "### .#. .#. .#. .#. .#. ###", "J": "..### ...#. ...#. ...#. ...#. #..#. .##..", "K": "#...# #..#. #.#.. ##... #.#.. #..#. #...#", "L": "#.... #.... #.... #.... #.... #.... #####",
  "M": "#...# ##.## #.#.# #.#.# #...# #...# #...#", "N": "#...# #...# ##..# #.#.# #..## #...# #...#", "O": ".###. #...# #...# #...# #...# #...# .###.", "P": "####. #...# #...# ####. #.... #.... #....",
  "Q": ".###. #...# #...# #...# #.#.# #..#. .##.#", "R": "####. #...# #...# ####. #.#.. #..#. #...#", "S": ".#### #.... #.... .###. ....# ....# ####.", "T": "##### ..#.. ..#.. ..#.. ..#.. ..#.. ..#..",
  "U": "#...# #...# #...# #...# #...# #...# .###.", "V": "#...# #...# #...# #...# #...# .#.#. ..#..", "W": "#...# #...# #...# #.#.# #.#.# #.#.# .#.#.", "X": "#...# #...# .#.#. ..#.. .#.#. #...# #...#",
  "Y": "#...# #...# .#.#. ..#.. ..#.. ..#.. ..#..", "Z": "##### ....# ...#. ..#.. .#... #.... #####", "0": ".###. #...# #..## #.#.# ##..# #...# .###.", "1": ".#. ##. .#. .#. .#. .#. ###",
  "2": ".###. #...# ....# ...#. ..#.. .#... #####", "3": "##### ...#. ..#.. ...#. ....# #...# .###.", "4": "...#. ..##. .#.#. #..#. ##### ...#. ...#.", "5": "##### #.... ####. ....# ....# #...# .###.",
  "6": "..##. .#... #.... ####. #...# #...# .###.", "7": "##### ....# ...#. ..#.. .#... .#... .#...", "8": ".###. #...# #...# .###. #...# #...# .###.", "9": ".###. #...# #...# .#### ....# ...#. .##..",
  " ": ".. .. .. .. .. .. ..", ".": ". . . . . . #", ",": ".. .. .. .. .. .# .# #.", "!": "# # # # # . #",
  "?": ".###. #...# ....# ...#. ..#.. ..... ..#..", ":": ". . # . . # .", ";": ".. .. .# .. .. .# .# #.", "+": "..... ..#.. ..#.. ##### ..#.. ..#.. .....",
  "-": "... ... ... ### ... ... ...", "'": "# # . . . . .", "\"": "#.# #.# ... ... ... ... ...", "#": ".#.#. .#.#. ##### .#.#. ##### .#.#. .#.#.",
  "(": "..# .#. #.. #.. #.. .#. ..#", ")": "#.. .#. ..# ..# ..# .#. #..", "[": "## #. #. #. #. #. ##", "]": "## .# .# .# .# .# ##",
  "/": "....# ....# ...#. ..#.. .#... #.... #....", "\\": "#.... #.... .#... ..#.. ...#. ....# ....#", "%": "##..# ##..# ...#. ..#.. .#... #..## #..##", "&": ".##.. #..#. #.#.. .#... #.#.# #..#. .##.#",
  "*": "..... #.#.# .###. ##### .###. #.#.# .....", "=": "..... ..... ##### ..... ##### ..... .....", "<": "...# ..#. .#.. #... .#.. ..#. ...#", ">": "#... .#.. ..#. ...# ..#. .#.. #...",
  "_": "..... ..... ..... ..... ..... ..... ..... #####", "@": ".###. #...# #.### #.#.# #.### #.... .###.", "$": "..#.. .#### #.#.. .###. ..#.# ####. ..#..", "|": "# # # # # # # #",
  "^": ".#. #.# ... ... ... ... ...", "~": "..... ..... .#... #.#.# ...#. ..... .....", "`": "#. .# .. .. .. .. ..", "{": "..# .#. .#. #.. .#. .#. ..#",
  "}": "#.. .#. .#. ..# .#. .#. #..",
};
for (const k in GLYPHS) { const rows = GLYPHS[k].split(' '); GLYPHS[k] = { w: rows[0].length, rows }; }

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

// how wide a (cleaned) string is, in fine px at sc 1: each glyph its own width and a pixel between
const fineW = s => { let w = -1; for (const ch of s) w += GLYPHS[ch].w + 1; return Math.max(0, w); };
export const textW = (s, sc = 1) => fineW(clean(s)) * sc * F;   // in art px

// a string's lit pixels in one colour, drawn once to a small canvas (a canvas px to a font pixel) and kept: world
// labels say the same thing frame after frame, so each is one drawImage instead of a fillRect per run of lit pixels
// (the oldest goes once there are TEXT_PICS)
const TEXT_PICS = 600, textPics = new Map();
function textPic(s, sc, color) {
  const k = `${sc}|${color}|${s}`;
  let pic = textPics.get(k);
  if (pic) return pic;
  pic = document.createElement('canvas');
  pic.width = Math.max(1, fineW(s) * sc); pic.height = 9 * sc;   // (9 rows: a comma's tail hangs below the line)
  const g = pic.getContext('2d');
  g.fillStyle = color;
  let cx = 0;
  for (const ch of s) {
    const gl = GLYPHS[ch];
    for (let r = 0; r < gl.rows.length; r++) {
      const row = gl.rows[r];
      for (let i = 0; i < row.length; i++) {
        if (row[i] !== '#') continue;
        let j = i; while (j + 1 < row.length && row[j + 1] === '#') j++;   // (a run of pixels in one rect)
        g.fillRect(cx + i * sc, r * sc, (j - i + 1) * sc, sc);
        i = j;
      }
    }
    cx += (gl.w + 1) * sc;
  }
  textPics.set(k, pic);
  if (textPics.size > TEXT_PICS) textPics.delete(textPics.keys().next().value);
  return pic;
}

// on the fine grid: at sc 1 a font pixel is a fine pixel. shadow: a dark drop one pixel down and one down-right, so
// the letters stand off any ground (drawn as its own layer, so a fading label blends the same way)
export function canvasText(c, s, x, y, sc, col, align = 'left', shadow = '#120c08') {
  s = clean(s);
  if (!s) return;
  const p = sc * F, w = fineW(s) * p;
  const x0 = Math.round((align === 'center' ? x - w / 2 : align === 'right' ? x - w : x) / F) * F, y0 = Math.round(y / F) * F;
  const draw = (pic, dx, dy) => c.drawImage(pic, x0 + dx, y0 + dy, pic.width * F, pic.height * F);
  if (shadow) { const sp = textPic(s, sc, shadow); draw(sp, 0, p); draw(sp, p, p); }
  draw(textPic(s, sc, col), 0, 0);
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
export function layText(c, labels, x0, y0, x1, y1, blocks = []) {
  labels.sort((a, b) => b[4] - a[4]);
  const placed = [...blocks], seen = new Set();
  for (const [x, y, s, col, , once] of labels) {
    if (y < y0 - 6 || y > y1 + 2 || x < x0 - 6 || x > x1 + 6) continue;
    if (once && seen.has(once)) continue;
    const w = Math.ceil(textW(s)) + 1, h = 5;
    const lx = Math.max(x0 + 1, Math.min(x1 - w - 1, Math.round(x - w / 2)));
    for (const dy of [0, -5, 5]) {
      const ly = Math.max(y0 + 1, Math.min(y1 - h - 1, y + dy));
      if (placed.some(r => lx < r[0] + r[2] && r[0] < lx + w && ly < r[1] + r[3] && r[1] < ly + h)) continue;
      placed.push([lx, ly, w, h]);
      canvasText(c, s, lx + 1, ly + 1, 1, col);
      if (once) seen.add(once);
      break;
    }
  }
}
