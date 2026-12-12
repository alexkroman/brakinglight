// Palette-baked 8-bit sprites for rigs, Seal sentries, Wardens, crates, vaults, and loot items.
import * as S from '../../shared/sim.js';
import { hex } from './font.js';

const { GEAR } = S;
const cache = {};

export function sprite(key, rows, pal, flip) {
  const id = key + (flip ? '<' : '>');
  if (cache[id]) return cache[id];
  if (typeof pal === 'function') pal = pal();
  const c = document.createElement('canvas'); c.width = rows[0].length; c.height = rows.length;
  const g = c.getContext('2d');
  rows.forEach((r, y) => [...(flip ? [...r].reverse().join('') : r)].forEach((ch, x) => {
    if (pal[ch]) { g.fillStyle = pal[ch]; g.fillRect(x, y, 1, 1); }
  }));
  c.key = id;
  return (cache[id] = c);
}

const mix = (h1, h2, t) => {
  const a = hex(h1), b = hex(h2), f = s => Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t);
  return '#' + ((f(16) << 16) | (f(8) << 8) | f(0)).toString(16).padStart(6, '0');
};
const white = rows => Object.fromEntries([...new Set(rows.join(''))].filter(c => c !== '.').map(c => [c, '#fff']));

// 16-bit rigs: a light-from-the-upper-left ramp on every surface (h highlight, a light, A mid, D shadow), the side's
// colour in three tones on the shoulders or fins (t, s, S), and a lens that glows (e, E) with a white catchlight (W)
const RAIDER = [
  '....kkkkk....',
  '...khhaaAk...',
  '..khaaaaaAk..',
  '..kaeEEeeAk..',
  '..kAeeeeeDk..',
  '...kDAADDk...',
  '.kkkkmmmkkkk.',
  'kttskhaAksSSk',
  'ktsskaCAksSSk',
  'kssSkAcDkSSSk',
  '.kmkkADDkkmk.',
];
const RLEGS = [
  ['..kaDk.kaDk..', '..kAmk.kAmk..', '..kaDk.kaDk..', '.kkAAk.kAAkk.', '.kkkkk.kkkkk.'],
  ['..kaDk.kaDk..', '.kaDk...kaDk.', '.kAmk...kAmk.', 'kaDk.....kaDk', 'kkkk.....kkkk'],
  ['..kaDk.kaDk..', '..kAmk.kAmk..', '..kaDk.kkkk..', '.kkAAk.......', '.kkkkk.......'],
  ['..kaDk.kaDk..', '.kaDk...kaDk.', '.kAmk...kAmk.', 'kaDk.....kaDk', 'kkkk.....kkkk'],
  ['..kaDk.kaDk..', '..kAmk.kAmk..', '..kkkk.kaDk..', '.......kAAkk.', '.......kkkkk.'],
];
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
  if (hurt) return sprite('rh' + v + frame, rows, () => white(rows), flip);
  return sprite('r' + v + color + frame + (auto ? 'a' : ''), rows, () => {
    const glow = auto ? '#ff3a2a' : mix(color, '#ffffff', 0.3);
    const tone = { s: color, t: mix(color, '#ffffff', 0.4), S: mix(color, '#000000', 0.4), e: mix(glow, '#000000', 0.15), E: mix(glow, '#ffffff', 0.55), W: '#ffffff', c: glow, C: mix(glow, '#ffffff', 0.6) };
    return visitor
      ? { k: '#0b0d10', h: '#6e8692', a: '#46606a', A: '#2e3e46', D: '#1c262c', m: '#141a1e', ...tone }
      : { k: '#0d0b09', h: '#f2f3f5', a: '#c4c7cd', A: '#8e939c', D: '#5c6068', m: '#3a3c42', ...tone };
  }, flip);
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
const paint = (y, b, on) => ({ k: '#0d0b09', h: mix(y, '#ffffff', 0.45), y, Y: mix(y, b, 0.4), b, m: '#4a4744', L: lit('L'), E: lit('E', on), W: lit('W', on) });
export const sentrySpr = (on, hurt, kind = 'watcher') => {
  const rows = SENTRY_ROWS[kind] || SENTRY_ROWS.watcher, [y, b] = SENTRY_TINT[kind] || SENTRY_TINT.watcher;
  return sprite('sentry' + kind + (hurt ? 'h' : on ? 'o' : 'i'), rows, () => (hurt ? white(rows) : paint(y, b, on)));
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
  () => (hurt ? white(WARDEN_ROWS) : { ...paint('#ffbf3f', '#2c2824', on), L: '#6a120a', E: on ? '#ff2a1a' : '#ff7a2a' }));

// a bevelled crate: lit lid, stencilled label, slats in shadow; open, its dark inside shows under the rim
const CRATE = ['kkkkkkkkkkk', 'khhhhhhhhGk', 'khGGGGGGGgk', 'khGGyyyGGgk', 'kDkkkkkkkDk', 'khgGgggGgDk', 'khgGgggGgDk', 'kGgGgggGgDk', 'kkkkkkkkkkk'];
const CRATE_OPEN = ['kkkkkkkkkkk', 'kGhhhhhhhGk', 'kdddddddddk', 'kdDdddddDdk', 'kdddddddddk', 'khgGgggGgDk', 'khgGgggGgDk', 'kGgGgggGgDk', 'kkkkkkkkkkk'];
export const crateSpr = open => sprite('crate' + open, open ? CRATE_OPEN : CRATE, { k: '#141008', h: '#8e9a5a', G: '#6e7a44', g: '#56603a', D: '#3a4226', y: '#e8b830', d: '#1e1a12' });
export const vaultSpr = open => sprite('vault' + open, open ? CRATE_OPEN : CRATE, { k: '#0a0e14', h: '#a4c0e0', G: '#6a86a8', g: '#46607e', D: '#2c3c52', y: '#bfe8ff', d: '#121a24' });

export const ITEMS = {
  r: () => sprite('relic', ['...k...', '..kWk..', '.kWwbk.', 'kWwBbBk', '.kbBBk.', '..kBk..', '...k...'], { k: '#0e2a44', W: '#ffffff', w: '#cfe8ff', b: '#7fc8ff', B: '#3a86c8' }),
  s: () => sprite('salv', ['..kkk..', '.khyyk.', 'khyooyk', 'kyokkok', 'kyoooOk', '.kOOOk.', '..kkk..'], { k: '#141008', h: '#fff0a0', y: '#e8b830', o: '#a8641e', O: '#6a3c12' }),
  c: () => sprite('core', ['..kkk..', '.kcCck.', 'kcyWycK', 'kCWWWCk', 'kcyWyck', '.kdcdk.', '..kkk..'], { k: '#0a141c', K: '#0a141c', c: '#3ddbd9', C: '#9ff8f4', d: '#1e7a80', y: '#ffd23f', W: '#ffffff' }),
  m: key => {
    const m = S.MATERIALS[key] || { color: '#ffae42' }, c = m.color, d = mix(c, '#000000', 0.45);
    return sprite('mat' + key, ['.kkkkk.', 'khcCcck', 'kcCCccd'.replace('d', 'k'), 'kcccddk', '.kkkkk.'], { k: '#0d0b09', h: mix(c, '#ffffff', 0.6), c, d, C: mix(c, '#fff3cf', 0.6) });
  },
  d: key => {
    const m = S.MODS[key] || { color: '#7ff0c8' }, c = m.color, d = mix(c, '#000000', 0.45);
    return sprite('mod' + key, ['.kkkkk.', 'khsCsSk', 'kdcCcdk', 'ksSdSSk', '.kkkkk.'], { k: '#0d0b09', h: '#c4c7cd', s: '#8e939c', S: '#5c6068', d, c, C: '#ffffff' });
  },
  g: key => {
    const g = GEAR[key] || { slot: 'weapon', color: '#cccccc' }, c = g.color, d = mix(c, '#000000', 0.45);
    if (g.make === 'seal') {
      if (g.slot === 'weapon') return sprite('gw' + key, ['kkkkkkkk', 'kykccckk', 'kkcCCck.', '..kkk...'], { k: '#0d0b09', y: '#e8b830', c, C: '#fff3cf' });
      if (g.slot === 'armor') return sprite('ga' + key, ['kkkkkkk', 'kycCcyk', 'kccCcck', '.kycyk.', '..kkk..'], { k: '#0d0b09', y: '#e8b830', c, C: '#fff3cf' });
      return sprite('gg' + key, ['.kkkkk.', 'kycCcyk', 'kcCCCck', '.kdddk.', '..kkk..'], { k: '#0d0b09', y: '#e8b830', c, C: '#fff3cf', d });
    }
    if (g.make === 'visitor') {
      if (g.slot === 'weapon') return sprite('gw' + key, ['.kkkkk..', 'kddcCck.', '.kkdckkk', '...kk...'], { k: '#0d0b09', d, c, C: '#ffffff' });
      if (g.slot === 'armor') return sprite('ga' + key, ['.kkkkk.', 'kdcCcdk', 'kcdcdck', '.kcdck.', '..kkk..'], { k: '#0d0b09', c, C: '#ffffff', d });
      return sprite('gg' + key, ['.kkk.', 'kcCck', 'kcdck', '.kdk.', '..k..'], { k: '#0d0b09', c, C: '#ffffff', d });
    }
    if (g.slot === 'weapon') return sprite('gw' + key, ['kkkkkkkk', 'khhhhhgk', 'kGGGGGGk', 'kkcGkkk.', '..kk....'], { k: '#0d0b09', h: '#8a8680', g: '#5e5a56', G: '#3a3734', c });
    if (g.slot === 'armor') return sprite('ga' + key, ['kkkkkkk', 'kCcccdk', 'khcccdk', 'kdcccdk', '.kdcdk.', '..kdk..'], { k: '#0d0b09', h: mix(c, '#ffffff', 0.35), C: mix(c, '#ffffff', 0.6), c, d });
    return sprite('gg' + key, ['..k..', '.kWk.', 'kcCck', 'khccdk'.slice(0, 5), 'kdddk', '.kkk.'], { k: '#0d0b09', c, C: '#ffffff', W: mix(c, '#ffffff', 0.5), h: mix(c, '#ffffff', 0.3), d });
  },
  q: key => {   // contract cargo (a recorder, a manifest, an impeller...): a strapped bundle in its own colour
    const c = (S.CARGO[key] || {}).color || '#f0e0b0', d = mix(c, '#000000', 0.45);
    return sprite('q' + key, ['.kkkkk.', 'kcykycK', 'kdcycdk', 'kcykyck', '.kkkkk.'], { k: '#0d0b09', K: '#0d0b09', c, d, y: '#e8b830' });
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
    k: '#0d0b09', w: '#8a8070', W: '#d8ccb0', T: water ? '#3a6a8a' : '#a8641e', t: water ? '#7fc8ff' : '#e8a040',
    h: water ? '#c0e8ff' : '#ffd08a', D: water ? '#24445a' : '#6a3c12', m: '#2a2826', o: '#5a5754',
  }), flip);
};
export const relaySpr = on => sprite('relay' + on, ['...k...', '..kak..', '.kaWak.', '..kak..', '...k...', '..khk..', '..kAk..', '..khk..', '.khADk.', 'khAADDk', 'kkkkkkk'],
  { k: '#0d0b09', a: on ? '#7fe0ff' : '#5a6a74', W: on ? '#ffffff' : '#8a9aa4', h: '#a8acb4', A: '#767b84', D: '#4a4e56' });
export const frameSpr = cords => sprite('frame' + Math.min(cords, 3), [
  '.........kk..',
  'kkkk....kAAk.',
  'kaaakkkkkaak.',
  'kAaaaaaaaaAkk',
  '.kkAaaaaAkk' + (cords ? 'c' : 'k') + '.',
  '...kkkkkk' + (cords > 1 ? 'cc' : '..') + '..',
], { k: '#0d0b09', a: '#8e939c', A: '#4a4744', c: '#d8a0ff' });
// what the city kept (LORE.md): a small thing left in the street, drawn by the kind of district it stands in
const REMNANT = {
  plaza: [['.......', '.kk.kk.', 'kaAkaAk', 'kkkkkkk'], { k: '#16120c', a: '#8a6a4a', A: '#b89470' }],                       // a pair of shoes
  downtown: [['..kkk..', '.k...k.', 'kaaaaak', 'kaAaAak', 'kaaaaak', 'kkkkkkk'], { k: '#14100c', a: '#6a5444', A: '#c8a060' }],   // a suitcase
  ruins: [['.w.w.', 'wywyw', '.wgw.', '..g..', '.gg.g'], { w: '#dcdccc', y: '#c8d0a0', g: '#7a8a6a' }],                          // pale flowers
  yard: [['.kkkkk.', 'kaaaaak', 'kAaaaAk', 'kaaaaak', '.kkkkk.'], { k: '#141208', a: '#5e6a3c', A: '#7e8a54' }],                 // a sandbag
};
export const remnantSpr = kind => { const [rows, pal] = REMNANT[kind] || REMNANT.downtown; return sprite('remnant' + kind, rows, pal); };
