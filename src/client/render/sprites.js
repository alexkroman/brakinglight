// Palette-baked 16-bit sprites for rigs, Seal sentries, Wardens, crates, vaults, and loot items.
import * as S from '../../shared/sim.js';
import { hex } from './font.js';

const { GEAR } = S;
const cache = {};

// 16-bit resolution: every sprite is drawn at HI times the art grid (a pixel half the size), from its art rows grown by
// Scale2x (curves and diagonals come out smooth rather than as staircases), its outline thinned back to one fine pixel.
// The lighting is then done at the fine grid, Dead Cells' way: a warm key light from the upper left (each palette's
// ramp, dithered where two of its tones meet: fx.ramps), a lit top edge, a cool rim light down the back edge (fx.rim),
// and glowing parts (fx.glow: their palette letters) that spill light onto the armor around them and haze the air.
// A sprite canvas is HI times its art size: draw it at c.w by c.h art px
export const HI = 2;
const RIM = '#7fd8ff';
const rgb = h => { const n = hex(h); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
function scale2x(rows) {
  const H = rows.length, W = rows[0].length, at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? '.' : rows[y][x]), out = [];
  for (let y = 0; y < H; y++) {
    let r0 = '', r1 = '';
    for (let x = 0; x < W; x++) {
      const P = at(x, y), A = at(x, y - 1), B = at(x + 1, y), C = at(x - 1, y), D = at(x, y + 1);
      r0 += C === A && C !== D && A !== B ? A : P; r0 += A === B && A !== C && B !== D ? B : P;
      r1 += D === C && D !== B && C !== A ? C : P; r1 += B === D && B !== A && D !== C ? D : P;
    }
    out.push(r0, r1);
  }
  return out;
}
// the outline's outer half goes: an ink pixel touching nothing but ink and air
function thin(rows) {
  const H = rows.length, W = rows[0].length, at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? '.' : rows[y][x]);
  const inner = ch => ch !== '.' && ch !== 'k';
  return rows.map((r, y) => [...r].map((ch, x) => (ch === 'k' && !inner(at(x - 1, y)) && !inner(at(x + 1, y)) && !inner(at(x, y - 1)) && !inner(at(x, y + 1))
    && !inner(at(x - 1, y - 1)) && !inner(at(x + 1, y + 1)) && !inner(at(x + 1, y - 1)) && !inner(at(x - 1, y + 1)) ? '.' : ch)).join(''));
}
// where two tones of one ramp meet, a checkerboard row (or column) of each into the other
function dither(rows, ramps) {
  const H = rows.length, W = rows[0].length, out = rows.map(r => [...r]);
  const near = (a, b) => a !== b && ramps.some(rp => { const i = rp.indexOf(a), j = rp.indexOf(b); return i >= 0 && j >= 0 && Math.abs(i - j) === 1; });
  for (let y = 0; y < H - 1; y++) for (let x = 0; x < W; x++) { const a = rows[y][x], b = rows[y + 1][x]; if (near(a, b) && (x + y) % 2) out[y][x] = b; }
  for (let y = 0; y < H; y++) for (let x = 0; x < W - 1; x++) { const a = rows[y][x], b = rows[y][x + 1]; if (near(a, b) && (x + y) % 2) out[y][x + 1] = a; }
  return out.map(r => r.join(''));
}
function light(g, rows, pal, fx, dir) {
  const W = rows[0].length, H = rows.length, img = g.getImageData(0, 0, W, H), d = img.data, src = new Uint8ClampedArray(d);
  const glow = fx.glow || '', at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? '.' : rows[y][x]);
  const solid = ch => ch !== '.' && !!pal[ch], edge = ch => ch === 'k' || !solid(ch), body = ch => solid(ch) && ch !== 'k' && !glow.includes(ch);
  const tint = (i, [r, gg, b], t, a) => {
    if (src[i + 3]) { d[i] += (r - d[i]) * t; d[i + 1] += (gg - d[i + 1]) * t; d[i + 2] += (b - d[i + 2]) * t; }
    else if (a > d[i + 3]) { d[i] = r; d[i + 1] = gg; d[i + 2] = b; d[i + 3] = a; }
  };
  const key = rgb('#fff0c8');
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const ch = at(x, y); if (!body(ch)) continue;
    if (edge(at(x, y - 1))) tint((y * W + x) * 4, key, 0.35, 0);                                   // the lit top edge
    if (fx.rim && edge(at(x + dir, y))) tint((y * W + x) * 4, rgb(fx.rim), 0.45, 0);                // the rim, one fine pixel
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {   // the glow's spill: onto the armor, and a haze in the air
    const ch = at(x, y); if (!glow.includes(ch) || !solid(ch)) continue;
    const c = rgb(pal[ch]);
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      const X = x + dx, Y = y + dy, n = at(X, Y), far = Math.max(Math.abs(dx), Math.abs(dy));
      if (far && !glow.includes(n) && X >= 0 && Y >= 0 && X < W && Y < H) tint((Y * W + X) * 4, c, (n === 'k' ? 0.4 : 0.22) / far, far > 1 ? 40 : 80);
    }
  }
  g.putImageData(img, 0, 0);
}

export function sprite(key, rows, pal, flip, fx) {
  const id = key + (flip ? '<' : '>');
  if (cache[id]) return cache[id];
  if (typeof pal === 'function') pal = pal();
  if (flip) rows = rows.map(r => [...r].reverse().join(''));
  const pre = fx && fx.fine, w = rows[0].length / (pre ? HI : 1), h = rows.length / (pre ? HI : 1);   // (fx.fine: rows already drawn at the fine grid)
  let fine = pre ? rows : thin(scale2x(rows));
  if (fx && fx.ramps) fine = dither(fine, fx.ramps);
  const c = document.createElement('canvas'); c.width = w * HI; c.height = h * HI; c.w = w; c.h = h;
  const g = c.getContext('2d', { willReadFrequently: true });
  fine.forEach((r, y) => [...r].forEach((ch, x) => { if (pal[ch]) { g.fillStyle = pal[ch]; g.fillRect(x, y, 1, 1); } }));
  if (fx) light(g, fine, pal, fx, flip ? -1 : 1);
  c.key = id;
  return (cache[id] = c);
}

const mix = (h1, h2, t) => {
  const a = hex(h1), b = hex(h2), f = s => Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t);
  return '#' + ((f(16) << 16) | (f(8) << 8) | f(0)).toString(16).padStart(6, '0');
};
const INK = '#0b0a18';                                   // every outline: a deep navy, never brown-black
const deep = (c, t) => mix(c, '#1c1240', t), warm = (c, t) => mix(c, '#fff0c8', t);   // hue-shifted ramps: shadows go violet, lights go cream
const white = rows => Object.fromEntries([...new Set(rows.join(''))].filter(c => c !== '.').map(c => [c, '#fff']));

// 16-bit rigs: a light-from-the-upper-left ramp on every surface (h highlight, a light, A mid, D shadow), the side's
// colour in three tones on the shoulders or fins (t, s, S), and a lens that glows (e, E) with a white catchlight (W)
// the human rig is drawn by hand at the fine grid (26 x 32): its left half, the right half mirrored one tone darker
// (the light is from the left). A helmet with a visor slit and a catchlight, layered pauldrons in the side's colour,
// a chest plate round a glowing core, jointed arms, armoured legs with knee pads and boots
const DARKER = { h: 'a', a: 'A', A: 'D', t: 's', s: 'S', W: 'E' };
const whole = half => half.map(l => l + [...l].reverse().map(ch => DARKER[ch] || ch).join(''));
const RBODY = whole([
  '.........kkkk',
  '.......kkhhhh',
  '......khhaaaa',
  '.....khaaaaaa',
  '.....khaaakkk',
  '.....kaaakeWe',
  '.....kaAAkeEE',
  '.....kAAAAkkk',
  '......kAADDDD',
  '.......kkkmmm',
  '.kkkkkk..kkkk',
  'kthhhttk.khha',
  'kthttsskkhaaa',
  'ktttsssSkhaaa',
  'ktsssssSkaaac',
  'kSssssSSkaacC',
  '.kSSSSSkkaaac',
  '..kkkkk.kAAAA',
  '..kaAk..kAAAA',
  '..kAAk..kADDD',
  '..kmmk..kmmmm',
  '..kaAk...kkkk',
]).map(r => r.replace('WE', 'ee'));
const LEG = ['.....kAAAAkmm', '.....khaAAk..', '.....kaaADk..', '.....kmmmmk..', '.....ktttsk..', '.....kaAADk..', '.....kaAADk..', '....kkaAADkk.', '....khaaAADk.', '....kkkkkkkk.'];
const BLANK = '.............';
const slide = (rows, by) => rows.map((r, i) => { const n = by(i); return n ? r.slice(n) + '.'.repeat(n) : r; });
const LEG_SPREAD = slide(LEG, i => (i < 3 ? 0 : i < 6 ? 1 : 2));
const LEG_UP = [LEG[0], LEG[1], LEG[3], LEG[4], LEG[5], LEG[7], LEG[8], LEG[9], BLANK, BLANK];
const HAND = ['..kmk', '..kkk'];
const legs = (L, R) => L.map((l, i) => {
  if (i < 2) l = HAND[i] + l.slice(5);
  let r = R[i]; if (i < 2) r = HAND[i] + r.slice(5);
  return l + [...r].reverse().map(ch => DARKER[ch] || ch).join('');
});
const RAIDER = RBODY;
const RLEGS = [legs(LEG, LEG), legs(LEG_SPREAD, LEG_SPREAD), legs(LEG_UP, LEG), legs(LEG_SPREAD, LEG_SPREAD), legs(LEG, LEG_UP)];
const VISITOR = [
  '....kkkkk....',
  '..kkhhaaAkk..',
  '.khaaeeeeADk.',
  '.kaaeEEEeADk.',
  'khaaeEWEeADDk',
  '.kAaeEEEeDDk.',
  '.kAAAeeeDDDk.',
  '..kkDDDDDkk..',
  '.kstkkkkktsk.',
  'ktsSk.c.kSstk',
  'k.sSk...kSs.k',
];
const VTAIL = ['....kAsDk....', '.....kak.....', '.....kAk.....', '......k......', '.....k.k.....'];
const shift = (r, n) => (n > 0 ? '.'.repeat(n) + r.slice(0, r.length - n) : n < 0 ? r.slice(-n) + '.'.repeat(-n) : r);
const VSWAY = [[0, 0, 0, 0, 0], [0, 0, 1, 1, 2], [0, 0, 0, 0, 0], [0, 0, -1, -1, -2], [0, 0, 0, 0, 0]];
const backOf = rows => rows.map(r => r.replace(/[eEW]/g, 'A').replace(/[cC]/g, 'a'));
const RROWS = {};
for (const visitor of [false, true]) for (const back of [false, true]) for (let f = 0; f < 5; f++) {
  const rows = visitor ? [...VISITOR, ...VTAIL.map((r, i) => shift(r, VSWAY[f][i]))] : [...RAIDER, ...RLEGS[f]];
  RROWS[(visitor ? 'v' : '') + (back ? 'b' : '') + f] = back ? backOf(rows) : rows;
}

export const SHAKE = { pistol: 2, rifle: 1.5, scatter: 4, rail: 5, smg: 1, bouncer: 2, frag: 6, nailer: 3, seal_carbine: 3 };
export const SND = { seal_carbine: 'seal' };
for (const [k, g] of Object.entries(GEAR)) if (g.like && g.slot === 'weapon') { SHAKE[k] ??= SHAKE[g.like]; SND[k] = 'v' + g.like; }

export function raiderSpr(color, frame, flip, hurt, auto, visitor, back) {
  const v = (visitor ? 'v' : '') + (back ? 'b' : ''), rows = RROWS[v + frame];
  if (hurt) return sprite('rh' + v + frame, rows, () => white(rows), flip, visitor ? null : { fine: true });
  return sprite('r' + v + color + frame + (auto ? 'a' : ''), rows, () => {
    const glow = auto ? '#ff3a2a' : mix(color, '#ffffff', 0.3);
    const tone = { s: color, t: warm(color, 0.45), S: deep(color, 0.5), e: mix(glow, '#000000', 0.1), E: warm(glow, 0.6), W: '#ffffff', c: glow, C: warm(glow, 0.65) };
    return visitor
      ? { k: '#070914', h: '#9fe0d8', a: '#3f7480', A: '#284860', D: '#1a2244', m: '#100f2a', ...tone }
      : { k: INK, h: '#fff4dc', a: '#cfc6bc', A: '#868aa4', D: '#454668', m: '#26244a', ...tone };
  }, flip, visitor ? { glow: 'EWC', rim: RIM, ramps: ['haAD', 'tsS'] } : { glow: 'EWC', rim: RIM, fine: true });
}

// the Seal's kinds, each its own shape so you know what you're up against: a watcher (the sentry), a low hound, a tall
// lancer with its long barrel, a squat mortar with its tube. Each is shaded in its own hazard paint (h highlight,
// y paint, Y mid, b the dark underside), banded in hazard stripes, its lens (L housing, E glow, W catchlight) lit
const SENTRY_ROWS = {
  watcher: ['...kkkkk...', '..khhyyYk..', '.khyyyyyYk.', 'khyLLELLYYk', 'kyyLEWELYbk', 'kYYLLELLbbk', 'kbybybybybk', '.kmkmkmkmk.', '..km...mk..'],
  hound: ['..kkkkkkk..', '.khyyyyyYk.', 'khyLLELLYbk', 'kYYLEWELbbk', 'kbybybybybk', '.kmk...kmk.', '.kk.....kk.'],
  lancer: ['...kkk...', '..khyYk..', '..kyyYk..', '..kLELk..', '..kEWEk..', '..kLELk..', '.kkbbbkk.', 'khyYbYYbk', 'kyYbybYbk', '.kbbbbbk.', '..km.mk..', '.kk...kk.'],
  mortar: ['....kkk....', '...kmhmk...', '...kmmmk...', '...kbmbk...', '.kkkkkkkkk.', 'khyyLELyyYk', 'kyyYLWLYYbk', 'kbybybybybk', 'kbbbbbbbbbk', '.kmk...kmk.', '.kk.....kk.'],
};
const SENTRY_TINT = { watcher: ['#e8b830', '#3a3530'], hound: ['#d86a2a', '#3a2820'], lancer: ['#c8d0dc', '#2c3038'], mortar: ['#8a9a4a', '#33361f'] };
const lit = (ch, on) => ch === 'E' ? (on ? '#ff3a2a' : '#ff9f1c') : ch === 'W' ? (on ? '#ffd0c0' : '#fff0c0') : ch === 'L' ? '#5a1a10' : null;
const paint = (y, b, on) => ({ k: INK, h: warm(y, 0.5), y, Y: deep(mix(y, b, 0.25), 0.3), b: deep(b, 0.35), m: '#34304e', L: lit('L'), E: lit('E', on), W: lit('W', on) });
const SEAL_FX = { glow: 'EW', rim: RIM, ramps: ['hyYb'] };
export const sentrySpr = (on, hurt, kind = 'watcher') => {
  const rows = SENTRY_ROWS[kind] || SENTRY_ROWS.watcher, [y, b] = SENTRY_TINT[kind] || SENTRY_TINT.watcher;
  return sprite('sentry' + kind + (hurt ? 'h' : on ? 'o' : 'i'), rows, () => (hurt ? white(rows) : paint(y, b, on)), false, hurt ? null : SEAL_FX);
};

const WARDEN_ROWS = [
  '....kkkkkkk....',
  '..kkhyyyyyYkk..',
  '.khyykkkkkYYYk.',
  'khyykLLLLLkYYbk',
  'kyyYkLEEELkYbbk',
  'kyyYkLEWELkYbbk',
  'kYYbkLLLLLkbbbk',
  'kyYbbkkkkkbbYbk',
  'kbbbbbbbbbbbbbk',
  '.kbykbybybkybk.',
  '.kmmk.kmk.kmmk.',
  '.kk...k.k...kk.',
];
export const wardenSpr = (on, hurt) => sprite('warden' + (hurt ? 'h' : on ? 'o' : 'i'), WARDEN_ROWS,
  () => (hurt ? white(WARDEN_ROWS) : { ...paint('#ffbf3f', '#2c2824', on), L: '#6a120a', E: on ? '#ff2a1a' : '#ff7a2a' }), false, hurt ? null : SEAL_FX);

// a bevelled crate: lit lid, stencilled label, slats in shadow; open, its dark inside shows under the rim
const CRATE = ['kkkkkkkkkkk', 'khhhhhhhhGk', 'khGGGGGGGgk', 'khGGyyyGGgk', 'kDkkkkkkkDk', 'khgGgggGgDk', 'khgGgggGgDk', 'kGgGgggGgDk', 'kkkkkkkkkkk'];
const CRATE_OPEN = ['kkkkkkkkkkk', 'kGhhhhhhhGk', 'kdddddddddk', 'kdDdddddDdk', 'kdddddddddk', 'khgGgggGgDk', 'khgGgggGgDk', 'kGgGgggGgDk', 'kkkkkkkkkkk'];
export const crateSpr = open => sprite('crate' + open, open ? CRATE_OPEN : CRATE, { k: INK, h: '#b0b46a', G: '#6e7a44', g: '#4c5a40', D: '#2a3038', y: '#ffc840', d: '#140f22' }, false, { glow: 'y', rim: RIM, ramps: ['hGgD'] });
export const vaultSpr = open => sprite('vault' + open, open ? CRATE_OPEN : CRATE, { k: INK, h: '#d0e8ff', G: '#6a86a8', g: '#3e5478', D: '#24284e', y: '#bfe8ff', d: '#0c0e24' }, false, { glow: 'y', rim: RIM, ramps: ['hGgD'] });

export const ITEMS = {
  r: () => sprite('relic', ['...k...', '..kWk..', '.kWwbk.', 'kWwBbBk', '.kbBBk.', '..kBk..', '...k...'], { k: INK, W: '#ffffff', w: '#cfe8ff', b: '#7fc8ff', B: '#3a6ac8' }, false, { glow: 'Ww' }),
  s: () => sprite('salv', ['..kkk..', '.khyyk.', 'khyooyk', 'kyokkok', 'kyoooOk', '.kOOOk.', '..kkk..'], { k: INK, h: '#fff0a0', y: '#e8b830', o: '#b8641e', O: '#5a2a28' }, false, { rim: RIM }),
  c: () => sprite('core', ['..kkk..', '.kcCck.', 'kcyWycK', 'kCWWWCk', 'kcyWyck', '.kdcdk.', '..kkk..'], { k: INK, K: INK, c: '#3ddbd9', C: '#9ff8f4', d: '#1e5a80', y: '#ffd23f', W: '#ffffff' }, false, { glow: 'WC' }),
  m: key => {
    const m = S.MATERIALS[key] || { color: '#ffae42' }, c = m.color, d = mix(c, '#000000', 0.45);
    return sprite('mat' + key, ['.kkkkk.', 'khcCcck', 'kcCCccd'.replace('d', 'k'), 'kcccddk', '.kkkkk.'], { k: INK, h: mix(c, '#ffffff', 0.6), c, d, C: mix(c, '#fff3cf', 0.6) });
  },
  d: key => {
    const m = S.MODS[key] || { color: '#7ff0c8' }, c = m.color, d = mix(c, '#000000', 0.45);
    return sprite('mod' + key, ['.kkkkk.', 'khsCsSk', 'kdcCcdk', 'ksSdSSk', '.kkkkk.'], { k: INK, h: '#c4c7cd', s: '#8e939c', S: '#5c6068', d, c, C: '#ffffff' });
  },
  g: key => {
    const g = GEAR[key] || { slot: 'weapon', color: '#cccccc' }, c = g.color, d = mix(c, '#000000', 0.45);
    if (g.make === 'seal') {
      if (g.slot === 'weapon') return sprite('gw' + key, ['kkkkkkkk', 'kykccckk', 'kkcCCck.', '..kkk...'], { k: INK, y: '#e8b830', c, C: '#fff3cf' });
      if (g.slot === 'armor') return sprite('ga' + key, ['kkkkkkk', 'kycCcyk', 'kccCcck', '.kycyk.', '..kkk..'], { k: INK, y: '#e8b830', c, C: '#fff3cf' });
      return sprite('gg' + key, ['.kkkkk.', 'kycCcyk', 'kcCCCck', '.kdddk.', '..kkk..'], { k: INK, y: '#e8b830', c, C: '#fff3cf', d });
    }
    if (g.make === 'visitor') {
      if (g.slot === 'weapon') return sprite('gw' + key, ['.kkkkk..', 'kddcCck.', '.kkdckkk', '...kk...'], { k: INK, d, c, C: '#ffffff' });
      if (g.slot === 'armor') return sprite('ga' + key, ['.kkkkk.', 'kdcCcdk', 'kcdcdck', '.kcdck.', '..kkk..'], { k: INK, c, C: '#ffffff', d });
      return sprite('gg' + key, ['.kkk.', 'kcCck', 'kcdck', '.kdk.', '..k..'], { k: INK, c, C: '#ffffff', d });
    }
    if (g.slot === 'weapon') return sprite('gw' + key, ['kkkkkkkk', 'khhhhhgk', 'kGGGGGGk', 'kkcGkkk.', '..kk....'], { k: INK, h: '#8a8680', g: '#5e5a56', G: '#3a3734', c });
    if (g.slot === 'armor') return sprite('ga' + key, ['kkkkkkk', 'kCcccdk', 'khcccdk', 'kdcccdk', '.kdcdk.', '..kdk..'], { k: INK, h: mix(c, '#ffffff', 0.35), C: mix(c, '#ffffff', 0.6), c, d });
    return sprite('gg' + key, ['..k..', '.kWk.', 'kcCck', 'khccdk'.slice(0, 5), 'kdddk', '.kkk.'], { k: INK, c, C: '#ffffff', W: mix(c, '#ffffff', 0.5), h: mix(c, '#ffffff', 0.3), d });
  },
  q: key => {   // contract cargo (a recorder, a manifest, an impeller...): a strapped bundle in its own colour
    const c = (S.CARGO[key] || {}).color || '#f0e0b0', d = mix(c, '#000000', 0.45);
    return sprite('q' + key, ['.kkkkk.', 'kcykycK', 'kdcycdk', 'kcykyck', '.kkkkk.'], { k: INK, K: INK, c, d, y: '#e8b830' });
  },
};

// contracts' things in the city (contracts.js marks): the hauler (a water tanker or a copper cart), a relay room's
// mast, the old frame on its back
export const haulerSpr = (water, hurt, flip) => {
  const rows = [
    '....kkkkkkkkkkkkk.',
    '..kkkhTTTTTTTTTTTk',
    '.kWwkTttttttttttTk',
    'kwWwkTtTtTtTtTtTDk',
    'kwwwkTDDDDDDDDDDDk',
    'kkkkkkkkkkkkkkkkkk',
    '.kmmk.....kmmkmmk.',
    '.kook.....kookook.',
    '..kk.......kk..kk.',
  ];
  return sprite('haul' + water + hurt, rows, () => (hurt ? white(rows) : {
    k: INK, w: '#8a8070', W: '#d8ccb0', T: water ? '#3a6a8a' : '#a8641e', t: water ? '#7fc8ff' : '#e8a040',
    h: water ? '#c0e8ff' : '#ffd08a', D: water ? '#1e2c5a' : '#5a2a2a', m: '#1e1c34', o: '#5a5870',
  }), flip, hurt ? null : { glow: 't', rim: RIM, ramps: ['htTD'] });
};
export const relaySpr = on => sprite('relay' + on, ['...k...', '..kak..', '.kaWak.', '..kak..', '...k...', '..khk..', '..kAk..', '..khk..', '.khADk.', 'khAADDk', 'kkkkkkk'],
  { k: INK, a: on ? '#7fe0ff' : '#5a6a74', W: on ? '#ffffff' : '#8a9aa4', h: '#c8c4d0', A: '#767b94', D: '#3a3c5e' }, false, { glow: on ? 'aW' : '', rim: RIM });
export const frameSpr = cords => sprite('frame' + Math.min(cords, 3), [
  '.........kk..',
  'kkkk....kAAk.',
  'kaaakkkkkaak.',
  'kAaaaaaaaaAkk',
  '.kkAaaaaAkk' + (cords ? 'c' : 'k') + '.',
  '...kkkkkk' + (cords > 1 ? 'cc' : '..') + '..',
], { k: INK, a: '#8e939c', A: '#4a4744', c: '#d8a0ff' });
// what the city kept (LORE.md): a small thing left in the street, drawn by the kind of district it stands in
const REMNANT = {
  plaza: [['.......', '.kk.kk.', 'kaAkaAk', 'kkkkkkk'], { k: INK, a: '#8a6a4a', A: '#b89470' }],                       // a pair of shoes
  downtown: [['..kkk..', '.k...k.', 'kaaaaak', 'kaAaAak', 'kaaaaak', 'kkkkkkk'], { k: INK, a: '#6a5444', A: '#c8a060' }],   // a suitcase
  ruins: [['.w.w.', 'wywyw', '.wgw.', '..g..', '.gg.g'], { w: '#dcdccc', y: '#c8d0a0', g: '#7a8a6a' }],                          // pale flowers
  yard: [['.kkkkk.', 'kaaaaak', 'kAaaaAk', 'kaaaaak', '.kkkkk.'], { k: INK, a: '#5e6a3c', A: '#7e8a54' }],                 // a sandbag
};
export const remnantSpr = kind => { const [rows, pal] = REMNANT[kind] || REMNANT.downtown; return sprite('remnant' + kind, rows, pal, false, { rim: RIM }); };

// a pool of light on the ground, in bands as pixel art lights are (Dead Cells' glow): drawn additively under a rig or a
// sentry in its lens's colour. r: its radius in art px
export function lightPool(col, r) {
  const id = 'pool' + col + r; if (cache[id]) return cache[id];
  const R = r * HI, c = document.createElement('canvas'); c.width = c.height = R * 2 + 1; c.w = c.h = (R * 2 + 1) / HI;
  const g = c.getContext('2d'), [Rr, G, B] = rgb(col);
  for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) {
    const d = Math.hypot(x, y * 1.6) / R; if (d >= 1) continue;   // (squashed: it lies flat on the ground)
    const t = (1 - d) * 4, band = Math.floor(t + ((x + y) & 1) * 0.5) / 4;   // four steps, dithered where they meet
    if (band <= 0) continue;
    g.fillStyle = `rgba(${Rr},${G},${B},${(0.08 + 0.3 * band * band).toFixed(3)})`; g.fillRect(x + R, y + R, 1, 1);
  }
  return (cache[id] = c);
}
