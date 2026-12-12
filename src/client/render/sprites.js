// Hand-drawn 16-bit sprites (art.js) for rigs, Seal sentries, Wardens, crates, vaults, and loot items.
import * as S from '../../shared/sim.js';
import { hex } from './font.js';
import { ART } from './art.js';

const { GEAR } = S;
const cache = {};

// 16-bit resolution: every sprite is drawn by hand at HI times the art grid (art.js: a pixel half the size), and drawn
// in the world at its art size (c.w by c.h art px). The lighting follows Dead Cells' look (Motion Twin rendered their
// characters small, toon-shaded, with no anti-aliasing, lit by normal maps; a saturated palette, warm light on the
// figures, cold shadow in the world): flat tone bands, no dithering, a warm key light from the upper left (each
// palette's ramp, and a lit top edge), a cool rim light down the back edge (fx.rim), and glowing parts (fx.glow: their
// palette letters) that spill light onto the armour round them and haze the air
export const HI = 2;
const RIM = '#7fd8ff';
const rgb = h => { const n = hex(h); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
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
  // no black outlines (Dead Cells shapes its figures by value, not ink): each outline pixel takes the colour it
  // borders, sunk deep into umber, so a red pauldron is edged in dark wine and a teal shell in deep slate
  const sink = rgb('#1a120c');
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (at(x, y) !== 'k') continue;
    let n = -1;
    for (const [dx, dy] of [[0, -1], [-1, 0], [1, 0], [0, 1]]) { const ch = at(x + dx, y + dy); if (solid(ch) && ch !== 'k') { n = ((y + dy) * W + x + dx) * 4; break; } }
    const i = (y * W + x) * 4;
    if (n < 0) { d[i] = sink[0]; d[i + 1] = sink[1]; d[i + 2] = sink[2]; continue; }
    for (let k = 0; k < 3; k++) d[i + k] = src[n + k] * 0.3 + sink[k] * 0.7;
  }
  if (fx.halo) {   // an enemy's glow (Dead Cells marks its enemies so): a faint ring of its danger colour round the outline
    const c = rgb(fx.halo);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (solid(at(x, y))) continue;
      if (at(x - 1, y) === 'k' || at(x + 1, y) === 'k' || at(x, y - 1) === 'k' || at(x, y + 1) === 'k') tint((y * W + x) * 4, c, 1, 110);
    }
  }
  g.putImageData(img, 0, 0);
}

export function sprite(key, rows, pal, flip, fx) {
  const id = key + (flip ? '<' : '>');
  if (cache[id]) return cache[id];
  if (typeof pal === 'function') pal = pal();
  if (flip) rows = rows.map(r => [...r].reverse().join(''));
  const c = document.createElement('canvas'); c.width = rows[0].length; c.height = rows.length; c.w = c.width / HI; c.h = c.height / HI;
  const g = c.getContext('2d', { willReadFrequently: true });
  rows.forEach((r, y) => [...r].forEach((ch, x) => { if (pal[ch]) { g.fillStyle = pal[ch]; g.fillRect(x, y, 1, 1); } }));
  if (fx) light(g, rows, pal, fx, flip ? -1 : 1);
  c.key = id;
  return (cache[id] = c);
}

const mix = (h1, h2, t) => {
  const a = hex(h1), b = hex(h2), f = s => Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t);
  return '#' + ((f(16) << 16) | (f(8) << 8) | f(0)).toString(16).padStart(6, '0');
};
const INK = '#14100c';                                   // every outline: a warm umber-black
const deep = (c, t) => mix(c, '#2a1c14', t), warm = (c, t) => mix(c, '#fff0c8', t);   // hue-shifted ramps: shadows go umber, lights go cream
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
const VISITOR = ART.VISITOR, VTAIL = ART.VTAIL;
const shift = (r, n) => (n > 0 ? '.'.repeat(n) + r.slice(0, r.length - n) : n < 0 ? r.slice(-n) + '.'.repeat(-n) : r);
const VSWAY = [0, 1, 0, -1, 0].map(k => [0, 0, 0, 1, 1, 2, 2, 3, 3, 4].map(n => n * k));   // the tail swings, more at its tip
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
  if (hurt) return sprite('rh' + v + frame, rows, () => white(rows), flip);
  return sprite('r' + v + color + frame + (auto ? 'a' : ''), rows, () => {
    const glow = auto ? '#ff3a2a' : mix(color, '#ffffff', 0.3);
    const tone = { s: color, t: warm(color, 0.45), S: deep(color, 0.5), e: mix(glow, '#000000', 0.1), E: warm(glow, 0.6), W: '#ffffff', c: glow, C: warm(glow, 0.65) };
    if (!visitor) Object.assign(tone, { e: deep(color, 0.75), E: warm(glow, 0.2), W: warm(glow, 0.8) });   // (the visor: dark glass with the glow in it)
    return visitor
      ? { k: '#070914', h: '#9fe0d8', a: '#3f7480', A: '#284860', D: '#1a2244', m: '#100f2a', ...tone }
      : { k: INK, h: '#fff4dc', a: '#cfc6bc', A: '#868aa4', D: '#454668', m: '#26244a', ...tone };
  }, flip, { glow: visitor ? 'EWC' : 'WC', rim: RIM });   // (a visor spills no light: it would wash the helmet)
}

// the Seal's kinds, each its own shape so you know what you're up against: a watcher (the sentry), a low hound, a tall
// lancer with its long barrel, a squat mortar with its tube. Each is shaded in its own hazard paint (h highlight,
// y paint, Y mid, b the dark underside), banded in hazard stripes, its lens (L housing, E glow, W catchlight) lit
const SENTRY_ROWS = { watcher: ART.watcher, hound: ART.hound, lancer: ART.lancer, mortar: ART.mortar };
const SENTRY_TINT = { watcher: ['#e8b830', '#3a3530'], hound: ['#d86a2a', '#3a2820'], lancer: ['#c8d0dc', '#2c3038'], mortar: ['#8a9a4a', '#33361f'] };
const lit = (ch, on) => ch === 'E' ? (on ? '#ff3a2a' : '#ff9f1c') : ch === 'W' ? (on ? '#ffd0c0' : '#fff0c0') : ch === 'L' ? '#5a1a10' : null;
const paint = (y, b, on) => ({ k: INK, h: warm(y, 0.5), y, Y: deep(mix(y, b, 0.25), 0.3), b: deep(b, 0.35), m: '#34304e', L: lit('L'), E: lit('E', on), W: lit('W', on) });
const SEAL_FX = on => ({ glow: 'EW', rim: RIM, halo: on ? '#ff3a2a' : '#ffa020' });
export const sentrySpr = (on, hurt, kind = 'watcher') => {
  const rows = SENTRY_ROWS[kind] || SENTRY_ROWS.watcher, [y, b] = SENTRY_TINT[kind] || SENTRY_TINT.watcher;
  return sprite('sentry' + kind + (hurt ? 'h' : on ? 'o' : 'i'), rows, () => (hurt ? white(rows) : paint(y, b, on)), false, hurt ? null : SEAL_FX(on));
};

const WARDEN_ROWS = ART.WARDEN;
export const wardenSpr = (on, hurt) => sprite('warden' + (hurt ? 'h' : on ? 'o' : 'i'), WARDEN_ROWS,
  () => (hurt ? white(WARDEN_ROWS) : { ...paint('#ffbf3f', '#2c2824', on), L: '#6a120a', E: on ? '#ff2a1a' : '#ff7a2a' }), false, hurt ? null : SEAL_FX(on));

// a bevelled crate: lit lid, stencilled label, slats in shadow; open, its dark inside shows under the rim
const CRATE = ART.CRATE, CRATE_OPEN = ART.CRATE_OPEN;
export const crateSpr = open => sprite('crate' + open, open ? CRATE_OPEN : CRATE, { k: INK, h: '#b0b46a', G: '#6e7a44', g: '#4c5a40', D: '#2a3038', y: '#ffc840', d: '#140f22' }, false, { glow: 'y', rim: RIM });
export const vaultSpr = open => sprite('vault' + open, open ? CRATE_OPEN : CRATE, { k: INK, h: '#d0e8ff', G: '#6a86a8', g: '#3e5478', D: '#24284e', y: '#bfe8ff', d: '#0c0e24' }, false, { glow: 'y', rim: RIM });

const GEAR_ROWS = { human: ['gw_h', 'ga_h', 'gg_h'], visitor: ['gw_v', 'ga_v', 'gg_v'], seal: ['gw_s', 'ga_s', 'gg_s'] };
export const ITEMS = {
  r: () => sprite('relic', ART.relic, { k: INK, W: '#ffffff', w: '#cfe8ff', b: '#7fc8ff', B: '#3a6ac8' }, false, { glow: 'W' }),
  s: () => sprite('salv', ART.salv, { k: INK, h: '#fff0a0', y: '#e8b830', o: '#b8641e', O: '#5a2a28' }, false, { rim: RIM }),
  c: () => sprite('core', ART.core, { k: INK, m: '#26244a', c: '#3ddbd9', C: '#9ff8f4', d: '#1e5a80', W: '#ffffff' }, false, { glow: 'WC' }),
  m: key => {
    const c = (S.MATERIALS[key] || { color: '#ffae42' }).color;
    return sprite('mat' + key, ART.mat, { k: INK, h: warm(c, 0.6), C: warm(c, 0.35), c, d: deep(c, 0.45) }, false, { rim: RIM });
  },
  d: key => {
    const c = (S.MODS[key] || { color: '#7ff0c8' }).color;
    return sprite('mod' + key, ART.mod, { k: INK, h: '#cfc6bc', s: '#868aa4', S: '#454668', c, C: warm(c, 0.6) }, false, { glow: 'C' });
  },
  g: key => {
    const g = GEAR[key] || { slot: 'weapon', color: '#cccccc' }, c = g.color, make = g.make === 'seal' || g.make === 'visitor' ? g.make : 'human';
    const art = ART[GEAR_ROWS[make][g.slot === 'weapon' ? 0 : g.slot === 'armor' ? 1 : 2]];
    const pal = { k: INK, c, C: warm(c, 0.55), d: deep(c, 0.45), h: make === 'human' && g.slot === 'weapon' ? '#a8a4b4' : warm(c, 0.35), g: '#5e5a70', G: '#34304e', y: '#e8b830', W: warm(c, 0.75) };
    return sprite('g' + g.slot[0] + key, art, pal, false, { rim: RIM });
  },
  q: key => {   // contract cargo (a recorder, a manifest, an impeller...): a strapped bundle in its own colour
    const c = (S.CARGO[key] || {}).color || '#f0e0b0';
    return sprite('q' + key, ART.cargo, { k: INK, c, C: warm(c, 0.5), d: deep(c, 0.45), y: '#e8b830' }, false, { rim: RIM });
  },
};

// contracts' things in the city (contracts.js marks): the hauler (a water tanker or a copper cart), a relay room's
// mast, the old frame on its back
export const haulerSpr = (water, hurt, flip) => sprite('haul' + water + hurt, ART.HAUL, () => (hurt ? white(ART.HAUL) : {
  k: INK, w: '#8a8070', W: '#d8ccb0', T: water ? '#3a6a8a' : '#a8641e', t: water ? '#7fc8ff' : '#e8a040',
  h: water ? '#c0e8ff' : '#ffd08a', D: water ? '#1e2c5a' : '#5a2a2a', m: '#1e1c34', o: '#5a5870',
}), flip, hurt ? null : { rim: RIM });
export const relaySpr = on => sprite('relay' + on, ART.relay,
  { k: INK, a: on ? '#7fe0ff' : '#5a6a74', W: on ? '#ffffff' : '#8a9aa4', h: '#c8c4d0', A: '#767b94', D: '#3a3c5e', m: '#26244a' }, false, { glow: on ? 'W' : '', rim: RIM });
export const frameSpr = cords => sprite('frame' + Math.min(cords, 3), ART.FRAME,
  { k: INK, h: '#cfc6bc', a: '#8e939c', A: '#4a4a66', 1: cords ? '#d8a0ff' : null, 2: cords > 1 ? '#d8a0ff' : null }, false, { rim: RIM });
// what the city kept (LORE.md): a small thing left in the street, drawn by the kind of district it stands in
const REMNANT = {
  plaza: ['shoes', { k: INK, h: '#e0c49c', a: '#a07a54', A: '#6a4a3a' }],                        // a pair of shoes
  downtown: ['suitcase', { k: INK, h: '#c8a87e', a: '#7a5e48', A: '#4a3646', y: '#c8a060' }],      // a suitcase
  ruins: ['flowers', { w: '#dcdccc', W: '#ffffff', y: '#e8e070', g: '#6a9a4a' }],                   // pale flowers
  yard: ['sandbag', { k: INK, h: '#b4b47a', a: '#7e8a54', A: '#4a5238' }],                          // a sandbag
};
export const remnantSpr = kind => { const [art, pal] = REMNANT[kind] || REMNANT.downtown; return sprite('remnant' + kind, ART[art], pal, false, { rim: RIM }); };

// a pool of light on the ground, in flat bands as toon-lit pixel art is (Dead Cells' glow): drawn additively under a rig or a
// sentry in its lens's colour. r: its radius in art px
export function lightPool(col, r) {
  const id = 'pool' + col + r; if (cache[id]) return cache[id];
  const R = r * HI, c = document.createElement('canvas'); c.width = c.height = R * 2 + 1; c.w = c.h = (R * 2 + 1) / HI;
  const g = c.getContext('2d'), [Rr, G, B] = rgb(col);
  for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) {
    const d = Math.hypot(x, y * 1.6) / R; if (d >= 1) continue;   // (squashed: it lies flat on the ground)
    const band = Math.ceil((1 - d) * 3) / 3;   // three flat steps (toon light: hard edges, no dithering)
    if (band <= 0) continue;
    g.fillStyle = `rgba(${Rr},${G},${B},${(0.08 + 0.3 * band * band).toFixed(3)})`; g.fillRect(x + R, y + R, 1, 1);
  }
  return (cache[id] = c);
}
