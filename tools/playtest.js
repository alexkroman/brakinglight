// Play test: scripted phones (iPhone 13, real touch on the move stick) play runs in the one open world, the way a
// person would: on the launch screen pick a mission and a rig and tap LAUNCH; in the field loot crates and what beats
// their kit, shoot the nearest rig or sentry in range, and once they've got enough (or they're hurt, or their time's
// up) walk to an open green lift pad and hold it until the lift takes them out. Then back to the launch screen and again.
// It starts its own server (so TUNE, SEED, WORLD_SIZE and WORLD_RIGS apply), prints one line per phone per run and a summary.
//
//   node tools/playtest.js [--phones 1] [--runs 1] [--build scavenger|assault|...|mix] [--side human|visitor|mix]
//                          [--stash 1000] [--seed n] [--tune '{"PADS":{...}}'] [--size 4000] [--rigs 10] [--port 3191]
//                          [--greed 150] [--runtime 240] [--verbose] [--keys] [--log file] [--shots dir] [--every n] [--shotphones n]
//                          [--mission mix|auto|retrieve|record|hold|deliver|guard|sabotage|marked|hunt|haul] [--jobtime 200]
//                          [--crew 2] [--net good|wifi|4g|3g|bad] [--netphones n] [--cut 8] [--cutat 45] [--quiet]
//                          [--shop] [--cores 30]
//
// --runs: runs each phone plays back to back (a run ends when the phone is downed or extracts).
// --size: the city's size (WORLD_SIZE; smaller is quicker to cross). --rigs: rigs bots keep in the city (WORLD_RIGS).
// --build mix / --side mix: phones (and their runs) take turns through the open builds and the sides.
// --greed: salvage the phone wants before it heads for a pad; it also goes when hurt or after --runtime seconds.
// --mission: the mission type each launch takes (AUTO steered to it; a type the three offers lack is a test pick from
//   every contract step of it, a different one each launch; HUNT and HAUL are
//   bounties only, so they come when on offer). mix (the default): phones and
//   their runs take turns through the nine types; auto: whatever AUTO picks. In the field the phone works its mission
//   from what its screen shows (the edge markers' places, the ring's count), as a person would: walk to the marked
//   place and stand in it (HOLD, DELIVER, GUARD), get the target in sight and in range (RECORD, from outside its keep),
//   shoot the depot (SABOTAGE), crack the vault or catch the Exit Four rig and carry the thing out (RETRIEVE), take up
//   the live tag and keep it (MARKED), go after the Warden or the tag's carrier (HUNT); HAUL and the other hunts are
//   plain looting and fighting. It doesn't head for a pad on --greed till the mission is done (or past --jobtime).
// --crew n: phones play in crews of n, as friends do: the first opens the game and SHARE CREW's invite link, the others
//   open that link; they're on one side, launch together (each waits a few seconds for a crewmate to be in, so it drops
//   beside them) and don't aim at each other. Each run says how far off the nearest crewmate was at the drop, what the
//   crew's pickups put in its bag (CREW +...), and whether a crewmate downed it (a crew can't hurt each other).
// --net: a mobile link for the phones (tools/netproxy.js: round trip, jitter, and the stalls a lost packet makes on
//   TCP; HTTP and the WebSocket both). --netphones n: only the first n phones (the rest on a clean link, to compare).
//   Each run says how far the server's answer moved the phone's own rig from where it had it (the prediction's
//   corrections: rubber-banding), and the summary compares the slow phones with the clean ones.
// --cut s / --cutat t: t seconds into each run the slow phones' link goes for s seconds (every
//   connection dropped, new ones refused); --quiet: it goes silent instead (a tunnel: nothing moves, then it all comes
//   through). Each run says when the phone said SIGNAL LOST, when it was back, and whether it came back to the same rig
//   (the server holds a dropped rig 30 s) or had to join again.
// --shop: between runs the phone goes through the Workshop as a person would: buys what READY offers, crafts the
//   first blueprint it can afford and EQUIP NOW, then fits gun mods at Bea's Bench, and launches; the run says what
//   it bought, crafted and fitted, what that cost, and whether the rig it launched carries it. --cores: Seal Cores
//   to start with (crafting takes some; default 30 with --shop).
// Every run also says what its gadget did (OVERCLOCK bursts, health the nanites or moss gave back) and how its lift
// went: called (stood on an open pad till the countdown started), held to the end, hit while holding, downed on it.
// --keys: walk with WASD instead of the touch stick (it switches by itself if the stick throws).
// --verbose: print each phone's state every couple of seconds (position, hp, goal, pad distance, extract progress).
// --log: write the server's whole output to a file (its play log can be read with node tools/logs.js --file <file>).
// --shots: save screenshots of the first phone on the launch screen, 30 s / 1 / 2 / 3 min into each run, on a pad,
//   and after the run.  --every n: also one every n seconds of a run.  --shotphones n: screenshot the first n phones.
import { startServer, sleep } from './server.js';
import { fmt, pct } from './stats.js';
import { parseArgs } from 'node:util';
import path from 'node:path';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import * as S from '../src/shared/sim.js';
import { NET_PROFILES, startProxy } from './netproxy.js';
const { chromium, devices } = createRequire(import.meta.url)('playwright');   // (installed globally: found on NODE_PATH, which import doesn't look at)

const { values: cli } = parseArgs({
  options: {
    phones: { type: 'string', default: '1' }, runs: { type: 'string', default: '1' }, port: { type: 'string' },
    build: { type: 'string', default: 'scavenger' }, side: { type: 'string', default: 'human' }, stash: { type: 'string', default: '1000' },
    greed: { type: 'string', default: '150' }, runtime: { type: 'string', default: '240' }, verbose: { type: 'boolean', default: false },
    shots: { type: 'string', default: '' }, seed: { type: 'string', default: '' }, tune: { type: 'string' }, every: { type: 'string', default: '0' },
    shotphones: { type: 'string', default: '1' }, keys: { type: 'boolean', default: false }, rigs: { type: 'string' }, size: { type: 'string' }, log: { type: 'string', default: '' },
    mission: { type: 'string', default: 'mix' }, jobtime: { type: 'string', default: '200' },
    crew: { type: 'string', default: '1' }, net: { type: 'string', default: 'good' }, netphones: { type: 'string' }, cut: { type: 'string', default: '0' },
    cutat: { type: 'string', default: '45' }, quiet: { type: 'boolean', default: false }, shop: { type: 'boolean', default: false }, cores: { type: 'string' },
  },
  strict: false,
});
const PHONES = +cli.phones, RUNS = +cli.runs, PORT = +(cli.port ?? (3150 + (process.pid % 400)));
const BUILD = cli.build, SIDE = cli.side, STASH = +cli.stash, GREED = +cli.greed, RUNTIME = +cli.runtime;
const VERBOSE = !!cli.verbose, SHOTS = cli.shots, SEED = cli.seed, TUNE = cli.tune ?? (process.env.TUNE || '');
const EVERY = +cli.every, SHOTPHONES = +cli.shotphones, KEYS = !!cli.keys, MISSION = cli.mission, JOBTIME = +cli.jobtime;
const CREW = Math.max(1, +cli.crew | 0), NET = cli.net, CUT = +cli.cut, CUTAT = +cli.cutat, QUIET = !!cli.quiet, SHOP = !!cli.shop;
const CORES = +(cli.cores ?? (SHOP ? 30 : 0));
if (!NET_PROFILES[NET]) throw new Error(`unknown net ${NET}: ${Object.keys(NET_PROFILES).join(' ')}`);
const NETPHONES = NET === 'good' && !CUT ? 0 : +(cli.netphones ?? PHONES);   // (the phones behind the proxy: a slow link, or one that gets cut)
if (!['mix', 'auto', ...S.MISSION_TYPES].includes(MISSION)) throw new Error(`unknown mission ${MISSION}: mix auto ${S.MISSION_TYPES.join(' ')}`);
const SIDES = ['human', 'visitor'], UNLOCKED = ['assault', 'brawler', 'scout', 'mechanic'];
const BUILDS = ['scavenger', ...UNLOCKED];   // (the human-side names: a visitor phone flies each one's twin)
if (BUILD !== 'mix' && !S.BUILDS[BUILD]) throw new Error(`unknown build ${BUILD}: ${Object.keys(S.BUILDS).join(' ')}`);
const k0 = n => n - 1;
const buildOf = (n, r) => (BUILD === 'mix' ? BUILDS[(k0(n) + r) % BUILDS.length] : BUILD);
const crewOf = n => Math.floor(k0(n) / CREW), crewHost = n => CREW > 1 && k0(n) % CREW === 0;
const sideOf = n => (SIDE === 'mix' ? SIDES[(CREW > 1 ? crewOf(n) : k0(n)) % 2] : SIDE);   // (a crew is on one side)
const slow = n => k0(n) < NETPHONES;
const missionOf = (n, r) => (MISSION === 'mix' ? S.MISSION_TYPES[(k0(n) + r) % S.MISSION_TYPES.length] : MISSION === 'auto' ? null : MISSION);
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const SCORE = Object.fromEntries(Object.entries(S.GEAR).map(([k, g]) => [k, g.score || 0]));
const SLOT = Object.fromEntries(Object.entries(S.GEAR).map(([k, g]) => [k, ['weapon', 'armor', 'gadget'].indexOf(g.slot)]));
const NAMES = Object.fromEntries(Object.entries(S.GEAR).map(([k, g]) => [g.name, k]));
const TIERS = Object.entries(S.GEAR_TIERS).map(([t, d]) => [+t, d && d.name]).filter(([t]) => t > 1).sort((a, b) => b[1].length - a[1].length);   // (MK III before MK II)

function serverEnv() {
  const env = { ...process.env, PORT };
  if (cli.rigs) env.WORLD_RIGS = cli.rigs;
  if (cli.size) env.WORLD_SIZE = cli.size;
  if (SEED) env.SEED = SEED; if (TUNE) env.TUNE = TUNE;
  return env;
}

// ---------- the map: a walk grid from the city's walls (a person sees the streets; the phone plans along them) ----------
const CELL = 16, PAD = 13;   // grid cell, and how far a drone (radius 10) keeps off a wall
let mapOf = null;
function buildMap(city, size, walls) {
  if (mapOf && mapOf.city === city && mapOf.size === size) return mapOf;
  const half = size / 2, n = Math.ceil(size / CELL), solid = new Uint8Array(n * n);
  for (const w of walls) {
    const x0 = Math.max(0, Math.floor((w.x - PAD + half) / CELL)), x1 = Math.min(n - 1, Math.floor((w.x + w.w + PAD + half) / CELL));
    const y0 = Math.max(0, Math.floor((w.y - PAD + half) / CELL)), y1 = Math.min(n - 1, Math.floor((w.y + w.h + PAD + half) / CELL));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) solid[y * n + x] = 1;
  }
  for (let i = 0; i < n; i++) solid[i] = solid[(n - 1) * n + i] = solid[i * n] = solid[i * n + n - 1] = 1;
  return (mapOf = { city, size, half, n, solid });
}
const cellOf = (m, x, y) => [S.clamp(Math.floor((x + m.half) / CELL), 0, m.n - 1), S.clamp(Math.floor((y + m.half) / CELL), 0, m.n - 1)];
const centre = (m, cx, cy) => ({ x: (cx + 0.5) * CELL - m.half, y: (cy + 0.5) * CELL - m.half });
function freeNear(m, cx, cy) {   // the nearest open cell (a crate stands against a wall: its own cell is in the wall's margin)
  if (!m.solid[cy * m.n + cx]) return [cx, cy];
  for (let r = 1; r < 12; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
    const x = cx + dx, y = cy + dy; if (x < 0 || y < 0 || x >= m.n || y >= m.n) continue;
    if (!m.solid[y * m.n + x]) return [x, y];
  }
  return [cx, cy];
}
function lineFree(m, a, b) {   // a straight walk between two cells stays off the walls
  let [x0, y0] = a; const [x1, y1] = b, dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx - dy;
  for (;;) {
    if (m.solid[y0 * m.n + x0]) return false;
    if (x0 === x1 && y0 === y1) return true;
    const e2 = 2 * err;
    if (e2 > -dy && e2 < dx) { if (m.solid[y0 * m.n + x0 + sx] || m.solid[(y0 + sy) * m.n + x0]) return false; }   // (no cutting corners)
    if (e2 > -dy) { err -= dy; x0 += sx; }
    if (e2 < dx) { err += dx; y0 += sy; }
  }
}
// A* over the grid (8 ways), then string-pulled to the corners; null when there's no way (or it's too far to search)
function findPath(m, from, to) {
  const n = m.n, s = freeNear(m, ...cellOf(m, from.x, from.y)), g = freeNear(m, ...cellOf(m, to.x, to.y));
  const si = s[1] * n + s[0], gi = g[1] * n + g[0];
  if (si === gi) return [to];
  const cost = new Float32Array(n * n).fill(Infinity), prev = new Int32Array(n * n).fill(-1), done = new Uint8Array(n * n);
  const heap = [], h = i => { const x = i % n, y = (i / n) | 0, dx = Math.abs(x - g[0]), dy = Math.abs(y - g[1]); return Math.max(dx, dy) + 0.414 * Math.min(dx, dy); };
  const push = (f, i) => { heap.push([f, i]); let k = heap.length - 1; while (k) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let k = 0; for (;;) { const l = 2 * k + 1, r = l + 1; let b = k; if (l < heap.length && heap[l][0] < heap[b][0]) b = l; if (r < heap.length && heap[r][0] < heap[b][0]) b = r; if (b === k) break; [heap[b], heap[k]] = [heap[k], heap[b]]; k = b; } } return top; };
  cost[si] = 0; push(h(si), si);
  let found = false, steps = 0;
  while (heap.length && steps++ < n * n) {
    const [, i] = pop(); if (done[i]) continue; done[i] = 1;
    if (i === gi) { found = true; break; }
    const x = i % n, y = (i / n) | 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= n || ny >= n) continue;
      const j = ny * n + nx; if (m.solid[j] || done[j]) continue;
      if (dx && dy && (m.solid[y * n + nx] || m.solid[ny * n + x])) continue;
      const c = cost[i] + (dx && dy ? 1.414 : 1);
      if (c < cost[j]) { cost[j] = c; prev[j] = i; push(c + h(j), j); }
    }
  }
  if (!found) return null;
  const cells = []; for (let i = gi; i !== -1; i = prev[i]) cells.push([i % n, (i / n) | 0]); cells.reverse();
  const out = []; let a = 0;
  while (a < cells.length - 1) { let b = cells.length - 1; while (b > a + 1 && !lineFree(m, cells[a], cells[b])) b--; out.push(centre(m, ...cells[b])); a = b; }
  out[out.length - 1] = to;
  return out;
}

// ---------- its mission: where the screen says to go, and what to do there ----------
// (from what a person sees: the edge markers, the ring; the Warden and a live tag show on everyone's map)
const SCAN_R = 320, STAND_AT = 30, TAG_NAME = (S.CARGO.tag || {}).name || 'tag';
function jobGoal(m, r, d2, map) {
  const marks = m.marks.filter(k => k.k !== 'cargo'), near = k => marks.filter(o => o.k === k).sort((a, b) => d2(a) - d2(b))[0];
  const sees = t => lineFree(map, freeNear(map, ...cellOf(map, r.x, r.y)), freeNear(map, ...cellOf(map, t.x, t.y)));
  const standIn = (t, at = STAND_AT) => t && { k: t.k, x: t.x, y: t.y, stand: d2(t) < at };
  if (m.goal === 'scan') {   // into range with a clear line (and outside its keep), then stand and let the take run
    const t = near('target') || marks[0] || (m.at === 'warden' && r.wup ? { k: 'warden', x: r.wx, y: r.wy } : null); if (!t) return null;
    const R = m.r || SCAN_R, d = d2(t), seen = d < R && sees(t), spare = { x: t.x, y: t.y };
    if (!m.keep) return { k: t.k, x: t.x, y: t.y, stand: d < R * (t.k === 'target' ? 0.85 : 0.6) && seen, spare };   // (a sentry or rig: from as far off as the take reaches)
    if (d > m.keep + 15 && d < R - 25 && seen) return { k: t.k, x: r.x, y: r.y, stand: true, spare };
    const at = (m.keep + R) / 2, s = at / (d || 1);
    return { k: t.k, x: t.x + (r.x - t.x) * s, y: t.y + (r.y - t.y) * s, stand: false, spare };
  }
  if (m.goal === 'wreck') {   // in range of the depot with a clear line: stand and shoot it
    const t = near('depot'); if (!t) return null;
    const d = d2(t), seen = sees(t), inRange = d < 160 && seen;
    return { k: 'depot', x: t.x, y: t.y, stand: inRange, shoot: d < 260 && seen ? { x: t.x, y: t.y } : null };
  }
  if (m.goal === 'escort') {
    const h = near('hauler'); if (h) return { k: 'hauler', x: h.x, y: h.y, stand: d2(h) < 140 };   // (alongside the truck: it moves, so keep after it)
    const g = near('haulgate'); if (g) return standIn(g, 60);   // (not on the road yet: wait where it sets out)
    return standIn(marks[0]);   // (a ward: stand by it)
  }
  if (m.goal === 'fetch') {   // the Exit Four rig (stand by it while it hands over), the vault (crack it), or the place it lies: then it's loot
    const t = near('ghost'); if (t) return standIn(t, 45);
    const v = near('vault'); if (v) return { k: 'vault', x: v.x, y: v.y, stand: false };
    const at = marks[0]; return at ? { k: at.k, x: at.x, y: at.y, stand: false } : null;   // (a pump house, a motor shed: what it's after lies there, and is picked up as loot)
  }
  if (m.goal === 'marked' || m.goal === 'tagkill') {   // to the tag where it lies, else after whoever carries it (down them and it drops)
    if (m.goal === 'marked' && r.cargo.includes('tag')) return null;   // (got it: keep it, and keep alive)
    const t = near('tag') || m.marks.filter(o => o.k === 'cargo' && o.n === TAG_NAME).sort((a, b) => d2(a) - d2(b))[0];
    return t ? { k: 'tag', x: t.x, y: t.y, stand: false } : null;
  }
  if (m.goal === 'warden') return r.wup ? { k: 'warden', x: r.wx, y: r.wy, stand: false } : null;
  if (m.goal === 'leave' && m.cargo && !r.cargo.includes(m.cargo)) return null;   // (lost what it was to leave: nothing to do)
  return standIn(marks[0]);   // hold, deliver: stand in the place (the nearest of its kind it hasn't held)
}
// whether its mission is something to stay out for (not plain looting and fighting, which greed already covers)
const jobWorkable = (m, r) => m.marks.length > 0 || m.goal === 'warden' || (m.goal === 'scan' && m.at === 'warden') || (m.goal === 'marked' && r.cargo.includes('tag'));

async function phone(browser, n, results, crews) {
  const c = await browser.newContext({ ...devices['iPhone 13'] });
  const builds = BUILD === 'mix' ? BUILDS : [BUILD];
  await c.addInitScript(([b, s, r, name, unl, cores]) => {
    if (sessionStorage.pt) return; sessionStorage.pt = 1;
    Object.assign(localStorage, { rbuild: b, rside: s, rstash: r, rname: name, runlocked: JSON.stringify(unl) }, cores ? { rcores: cores } : {});
  }, [buildOf(n, 0), sideOf(n), STASH, `TEST${n}`, [...new Set([...UNLOCKED, ...builds])], CORES]);
  const p = await c.newPage(), errors = [];
  let diverged = 0, droppedNoise = 0, cutting = false;   // (the prediction's divergence warnings with ?debug, and the console noise a cut link makes: counted, not errors)
  p.on('pageerror', e => errors.push(e.message));
  p.on('response', q => { if (q.status() >= 400) errors.push(`HTTP ${q.status()} ${q.request().method()} ${q.url().replace(/^https?:\/\/[^/]+/, '')}`); });
  p.on('console', msg => {
    const t = msg.text();
    if (/diverg/i.test(t)) { diverged++; return; }
    if (cutting && msg.type() === 'error') { droppedNoise++; return; }
    if (msg.type() === 'error' || (msg.type() === 'warning' && !/GPU|WebGL|AudioContext|GL Driver/i.test(t))) errors.push(`console ${msg.type()}: ${t.slice(0, 200)}`);
  });
  // its link: straight to the server, or through a slow (or cut) one. Crew: the first phone opens the game and passes
  // on SHARE CREW's link; the others open it
  const proxy = slow(n) ? await startProxy(PORT, NET_PROFILES[NET]) : null;
  const base = `http://localhost:${proxy ? proxy.port : PORT}`, dbg = NETPHONES ? 'debug' : '';
  const crew = CREW > 1 ? crews.get(crewOf(n)) : null;
  let url = `${base}/${dbg ? '?' + dbg : ''}`;
  if (crew && !crewHost(n)) url = `${base}/?crew=${new URL(await crew.link).searchParams.get('crew')}${dbg ? '&' + dbg : ''}`;
  await p.goto(url);
  await p.waitForFunction(() => window.brakinglight && brakinglight.room && brakinglight.me && brakinglight.room.state.players.get(String(brakinglight.me)) && brakinglight.room.state.walls.length, null, { timeout: 60000 });
  if (crew && crewHost(n)) crew.ok(await p.evaluate(() => brakinglight.crewLink));
  const cdp = await c.newCDPSession(p);
  // right thumb: every 50 ms aim at the nearest rig or sentry within 260 and hold it there (the gun fires on a lock, as for anyone)
  await p.evaluate(() => {
    window.pt = { shots: 0, aimOn: 0, ticks: 0, last: null, jobs: 0, jobPay: 0, said: [], crew: [] };
    // (wired to each room it joins: a phone that loses its link joins a new one)
    let wired = null;
    const wire = () => { const room = brakinglight.room; if (!room || room === wired) return; wired = room; room.onMessage('ev', evs => {
      for (const e of evs) {
        if (e[0] === 'p' && e[1] === brakinglight.me && /^CREW /.test(e[2])) pt.crew.push(e[2]);
        else if (e[0] === 'b' && e[6] === brakinglight.me) pt.shots++;
        else if (e[0] === 'L' && e[1] === brakinglight.me) pt.last = e[2];
        else if (e[0] === 'J' && e[1] === brakinglight.me) { pt.jobs++; pt.jobPay += e[2]; }
      }
    }); };
    wire(); setInterval(wire, 500);
    setInterval(() => {
      const st = brakinglight.room.state, me = st.players.get(String(brakinglight.me)); if (!me || me.s !== 'in') return;
      const v = (o, k) => o[k], at = brakinglight.selfAt || me, mx = at.x, my = at.y; let best = null, bd = 260;   // (from where its rig is drawn)
      // (a RECORD step's target is left alone unless it's on top of you: shooting it would end the take)
      const spare = pt.spare, consider = (o, x, y) => { const d = Math.hypot(x - mx, y - my); if (spare && d > 140 && Math.hypot(x - spare.x, y - spare.y) < 40) return; if (d < bd) { bd = d; best = { x, y }; } };
      st.players.forEach((o, k) => { if (k !== String(brakinglight.me) && o.s === 'in' && !(me.team && o.team === me.team)) consider(o, v(o, 'x'), v(o, 'y')); });   // (not a crewmate)
      st.sentries.forEach(q => consider(q, v(q, 'x'), v(q, 'y')));
      if (pt.aimAt && !best) best = pt.aimAt;   // (the depot a SABOTAGE step is shooting, when nothing's shooting back)
      pt.ticks++; if (best) pt.aimOn++;
      brakinglight.setAim(best ? Math.atan2(best.y - my, best.x - mx) : null);
    }, 50);
  });
  const shot = async name => { if (SHOTS && n <= SHOTPHONES) await p.screenshot({ path: path.join(SHOTS, `p${n}-${name}.png`) }).catch(() => {}); };
  const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((q, i) => ({ x: q.x, y: q.y, id: i + 1 })) });
  const press = sel => p.evaluate(sel => { const b = document.querySelector(sel); if (!b) return false; b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true })); return true; }, sel);
  const walls = await p.evaluate(() => ({ city: brakinglight.room.state.city, size: brakinglight.room.state.size, walls: brakinglight.room.state.walls.toArray().map(w => ({ x: w.x, y: w.y, w: w.w, h: w.h })) }));
  const map = buildMap(walls.city, walls.size, walls.walls);
  const readOnce = () => p.evaluate(([SCORE, SLOT, NAMES, TIERS]) => {
    const st = brakinglight.room && brakinglight.room.state, me = st && st.players && st.players.get(String(brakinglight.me)), goals = [];
    if (!me || !st.pads) return null;   // (between rooms: a phone that lost its link and joined again)
    const kit = [me.weapon, me.armor, me.gadget], tiers = [me.wt, me.at, me.gt];
    const better = (v, t) => SCORE[v] > (SCORE[kit[SLOT[v]]] || 0) || (v === kit[SLOT[v]] && t > tiers[SLOT[v]]);
    const mods = me.mods ? me.mods.split(/[+,]/).filter(Boolean) : [];
    st.crates.forEach((cr, id) => { if (!cr.open) goals.push({ id: 'c' + id, x: cr.x, y: cr.y, crate: 1, t: cr.t, vault: cr.v }); });
    st.items.forEach((it, id) => {
      if (it.k === 'g' ? better(it.v, it.t) : it.k === 'd' ? mods.length < 2 && !mods.includes(it.v) : true) goals.push({ id: 'i' + id, x: it.x, y: it.y, k: it.k });
    });
    // the loot card: take what beats the kit (gear) or fills a free mount (mod); with several things in reach, look
    // through the tabs for one worth taking (the card says what's what by name, as a person reads it)
    const off = document.getElementById('offer'), card = off && off.style.display === 'block';
    const gearIn = txt => { const k = Object.keys(NAMES).filter(nm => txt.startsWith(nm)).sort((a, b) => b.length - a.length)[0]; if (!k) return null;
      const rest = txt.slice(k.length), t = TIERS.find(([, nm]) => nm && rest.includes(nm)); return { v: NAMES[k], t: t ? t[0] : 1 }; };
    const tap = b => b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true }));
    let took = '';
    if (card) {
      const btn = off.querySelector('.acts button'), txt = btn ? btn.textContent.replace(/ \[[A-Z]\]$/, '') : '';
      const g = /^(EQUIP|TAKE) /.test(txt) ? gearIn(txt.replace(/^(EQUIP|TAKE) /, '')) : null;
      if (btn && (/^FIT /.test(txt) || (g && better(g.v, g.t)))) { tap(btn); took = txt; }
      else {
        const tab = [...off.querySelectorAll('.tabs button:not(.on)')].find(b => { const t = b.textContent; if (/^MOD: /.test(t)) return mods.length < 2; const q = gearIn(t); return q && better(q.v, q.t); });
        if (tab) tap(tab);
      }
    }
    let up = 0, foes = 0; const mates = [];
    st.players.forEach((o, k) => {
      if (k !== String(brakinglight.me) && me.team && o.team === me.team) mates.push({ x: o.x, y: o.y, s: o.s, name: o.name });
      if (o.s === 'in') { up++; if (k !== String(brakinglight.me) && Math.hypot(o.x - me.x, o.y - me.y) < 400) foes++; }
    });
    return { pads: [...st.pads].map(d => ({ x: d.x, y: d.y, open: d.open, call: d.call, in: d.in, out: d.out })), goals, took,
      kit: kit.filter(Boolean).join('+') + (me.mods ? `(${me.mods})` : ''), s: me.s, hp: me.hp, ar: me.ar, kills: me.kills, salvage: me.salvage,
      relics: me.relics, cores: me.cores, ext: me.ext, t: st.t, ...(me.s === 'in' && brakinglight.selfAt || { x: me.x, y: me.y }), sx: me.x, sy: me.y,   // (x, y: where its rig is drawn, as a person steers by)
      up, foes, sentries: st.sentries.size, build: me.build, side: me.side,
      killer: me.killer, stash: +localStorage.rstash || 0, bank: JSON.parse(localStorage.rarchive || '[]').length, perf: brakinglight.perf || null,
      shots: pt.shots, aimOn: pt.aimOn, ticks: pt.ticks, last: pt.last, jobs: pt.jobs, jobPay: pt.jobPay,
      mission: brakinglight.mission, cargo: me.cargo ? me.cargo.split(',').filter(Boolean) : [], cp: me.cp, cn: me.cn, wup: st.wup, wx: st.wx, wy: st.wy,
      team: me.team, mates, crewGot: pt.crew.length, crewSaid: pt.crew.slice(-12), gadget: me.gadget, stim: me.stim, link: brakinglight.link, me: brakinglight.me,
      name: me.name, corr: brakinglight.corrections.length };
  }, [SCORE, SLOT, NAMES, TIERS]);
  const read = async () => {
    for (const tw = Date.now(); ;) { const v = await readOnce(); if (v) return v; if (Date.now() - tw > 45000) throw new Error(`phone ${n}: no rig of its own in the room for 45 s`); await sleep(150); }
  };
  // ---- the Workshop between runs, as a person goes through it: buy what READY offers, craft and bring it, fit mods ----
  const card = loc => loc.locator('xpath=ancestor::div[contains(concat(" ", @class, " "), " card ")][1]/b').first().evaluate(b => [...b.childNodes].filter(x => x.nodeType === 3).map(x => x.textContent).join('').trim()).catch(() => '?');
  const tapIt = async loc => { await loc.scrollIntoViewIfNeeded().catch(() => {}); await loc.tap({ timeout: 3000 }); await sleep(250); };
  async function workshop() {
    const out = { bought: [], crafted: '', equipped: false, mods: [], spent: null, note: '' };
    const money = () => p.evaluate(() => ({ s: +localStorage.rstash || 0, c: +localStorage.rcores || 0 }));
    const m0 = await money(), ws = p.locator('#workshop'), mb = p.locator('#modbench');
    try { await go(); } catch (e) { out.note = `stuck: ${String(e.message).split('\n')[0].slice(0, 120)}`; await p.keyboard.press('Escape').catch(() => {}); }
    const m1 = await money(); out.spent = { s: m0.s - m1.s, c: m0.c - m1.c };
    out.picked = await p.evaluate(() => { try { return { mods: JSON.parse(localStorage.rmods || '[]'), loadout: JSON.parse(localStorage.rloadout || '{}'), locker: JSON.parse(localStorage.rlocker || '[]') }; } catch { return null; } });
    return out;
    async function go() {
      const btn = p.locator('#builds .ws-btn');
      if (!(await btn.isVisible())) { out.note = 'no WORKSHOP button (a first launch: it shows once a run is over)'; out.first = true; return; }
      await tapIt(btn);
      if (!(await ws.isVisible())) { out.note = 'WORKSHOP did not open'; return; }
      for (let k = 0; k < 2; k++) {   // READY: what it can buy now (the cheapest few)
        const b = ws.locator('.card button:not([disabled])', { hasText: /^BUY: / }).first(); if (!(await b.count())) break;
        const nm = await card(b); await tapIt(b); out.bought.push(nm);
      }
      await tapIt(ws.locator('.tabs button', { hasText: /^CRAFT/ }));
      const cb = ws.locator('.card button:not([disabled])', { hasText: /^CRAFT MK I/ }).first();
      if (await cb.count()) {
        out.crafted = await card(cb); await tapIt(cb);
        const eq = ws.locator('button', { hasText: 'EQUIP NOW' }).first();
        if (await eq.count()) { await tapIt(eq); out.equipped = true; }
      }
      await tapIt(ws.locator('.tabs button', { hasText: 'LOADOUT' }));
      await tapIt(ws.locator('button', { hasText: "BEA'S BENCH" }));
      if (!(await mb.isVisible())) out.note = "BEA'S BENCH did not open";
      else {
        for (const slot of [0, 1]) {
          await tapIt(mb.locator('.slots button').nth(slot));
          const mc = mb.locator('.grid .mcard:not([disabled]):not(.on)').first(); if (!(await mc.count())) break;
          const nm = await mc.locator('b').first().textContent(); await tapIt(mc); out.mods.push(nm.trim());
        }
        await tapIt(mb.locator('.x'));
      }
      if (await ws.isVisible()) await tapIt(ws.locator('.x'));
    }
  }

  let left = false, i = 0;
  // the left thumb: real touch on the move stick. If the stick throws (its handler gets no data: see the report it
  // prints), the phone walks with the keyboard instead (WASD, which a phone with a keyboard has too), so the run goes on
  let keysHeld = new Set(), useKeys = KEYS, L = null;
  const setKeys = async want => {
    for (const k of keysHeld) if (!want.has(k)) await p.keyboard.up(k);
    for (const k of want) if (!keysHeld.has(k)) await p.keyboard.down(k);
    keysHeld = want;
  };
  const steer = async (a, pp) => {
    if (useKeys) {   // 8 ways, the nearest to the angle
      const o = Math.round(a / (Math.PI / 4)), dx = Math.round(Math.cos(o * Math.PI / 4)), dy = Math.round(Math.sin(o * Math.PI / 4));
      return setKeys(new Set([dx > 0 && 'KeyD', dx < 0 && 'KeyA', dy > 0 && 'KeyS', dy < 0 && 'KeyW'].filter(Boolean)));
    }
    if (!left) { await touch('touchStart', [L]); left = true; }
    await touch('touchMove', [{ x: L.x + Math.cos(a) * pp, y: L.y + Math.sin(a) * pp }]);
    if (!KEYS && errors.some(e => /reading 'force'/.test(e))) {
      useKeys = true; await touch('touchEnd', []).catch(() => {}); left = false;
      console.log(`  p${n}: the move stick throws on touch (${errors.find(e => /force/.test(e))}): walking with the keyboard instead`);
    }
  };
  const lift = async () => { if (left) { await touch('touchEnd', []).catch(() => {}); left = false; } if (keysHeld.size) await setKeys(new Set()); };
  for (let run = 0; run < RUNS; run++) {
    // ---- the launch screen: wait for it, pick a rig and a mission, LAUNCH ----
    let r = await read(); const tw = Date.now();
    while (r.s === 'in' || !(await p.isVisible('#builds button.launch'))) { if (Date.now() - tw > 30000) throw new Error(`phone ${n}: no launch screen`); await sleep(300); r = await read(); }
    await sleep(2500);   // (RELAUNCH: a phone can go again a couple of seconds after its last run ended)
    if (run === 0) await shot('launch-screen');
    const want = S.BUILDS[S.buildFor(buildOf(n, run), sideOf(n))];
    // (the rig is picked in the Workshop, which a first launch doesn't have yet: the page's own pick, as the Workshop's button does)
    const picked = await p.evaluate(id => { window.brakinglight.pickBuild(id); return window.brakinglight.build === id; }, S.buildFor(buildOf(n, run), sideOf(n)));
    await sleep(150);
    const shop = SHOP ? await workshop() : null;   // (after the rig: the Workshop's own LOADOUT keeps it)
    const wantType = missionOf(n, run);   // (the launch screen's mission is AUTO's pick: steered to the type this run wants)
    const offered = wantType ? await p.evaluate(([t, k]) => window.brakinglight.missionType(t, k), [wantType, k0(n) + run * PHONES]) : null;
    await sleep(150);
    const label = await p.textContent('#builds button.launch span').catch(() => '');
    await p.evaluate(() => { pt.last = null; });   // (this run's end-of-run summary, when it comes)
    const before = await read(), launches = await p.evaluate(() => brakinglight.launches);
    if (crew && !crewHost(n)) for (const tw = Date.now(); Date.now() - tw < 15000 && !r.mates.some(o => o.s === 'in');) { await sleep(300); r = await read(); }   // (drop in beside a crewmate)
    let tl = Date.now(), taps = 0;
    while (r.s !== 'in') {
      if (taps === 0 || Date.now() - tl > 6000) { await p.tap('#builds button.launch').catch(() => press('#builds button.launch')); taps++; tl = Date.now(); }
      if (taps > 4) throw new Error(`phone ${n}: LAUNCH did nothing (${label})`);
      await sleep(200); r = await read();
    }
    for (const tw = Date.now(); Date.now() - tw < 5000 && await p.evaluate(() => brakinglight.launches) === launches;) await sleep(100);   // (this life's mission, not the last one's)
    r = await read();
    const sticks = await p.evaluate(() => brakinglight.sticks); L = sticks && sticks.move; const push = sticks ? Math.min(45, sticks.r * 0.8) : 45;
    if (!L) throw new Error(`phone ${n}: no move stick in the field`);
    const start = r, t0 = Date.now(), shots = {};
    const bad = new Set();   // goals given up on this run
    let goal = null, goalT = 0, pathTo = null, path_ = null, pathT = 0, trail = [], detour = 0, side = 1, waitT = 0, padSeen = false, tookLog = [];
    const job = r.mission ? { type: r.mission.type, id: r.mission.id, goal: r.mission.goal, at: r.mission.at, desc: r.mission.desc, wanted: wantType, offered: offered ? offered.offered : true } : null;
    let jobAt = null, jobDoneAt = null, jobStood = 0;   // (when it first stood at its mission's place, when the mission was done, seconds stood working it)
    const inMates = r.mates.filter(o => o.s === 'in');
    const crewRun = crew ? { team: r.team, mates: r.mates.length, dist: inMates.length ? Math.round(Math.min(...inMates.map(o => Math.hypot(o.x - r.x, o.y - r.y)))) : null, got0: r.crewGot } : null;
    const gad = { id: r.gadget, stims: 0, healed: 0 }, lift_ = { called: null, hits: 0, onPad: false, standT: 0 };
    let prev = r; const link0 = r.link, corr0 = r.corr, me0 = r.me;
    let cutRun = null;   // { at, down, back, same }
    if (VERBOSE) console.log(`  p${n} run ${run + 1} launched ${r.build} (${label}) at ${r.x | 0},${r.y | 0}${picked ? '' : ' (rig not open)'}`);
    // ---- the field ----
    while (r.s === 'in' && Date.now() - t0 < (RUNTIME + 180) * 1000) {
      const el = (Date.now() - t0) / 1000;
      for (const s of [30, 60, 120, 180]) if (el >= s && !shots[s]) { shots[s] = 1; await shot(`run${run + 1}-${s < 60 ? s + 's' : s / 60 + 'min'}`); }
      if (EVERY && el >= (shots.next || EVERY)) { shots.next = (Math.floor(el / EVERY) + 1) * EVERY; await shot(`run${run + 1}-t${String(Math.floor(el)).padStart(3, '0')}`); }
      if (r.took) tookLog.push(r.took.replace(/ \[E\]$/, ''));
      const d2 = o => Math.hypot(o.x - r.x, o.y - r.y);
      // its gadget at work: an OVERCLOCK burst starting, health coming back
      if (r.gadget) gad.id = r.gadget;   // (the one it has now: it may have picked one up)
      if (r.stim && !prev.stim) gad.stims++;
      if (r.hp > prev.hp && r.me === prev.me) gad.healed += r.hp - prev.hp;
      // its lift: standing on an open pad, the countdown started (called), hit while it holds
      const pad = r.pads.find(d => d.open && d2(d) < 30);
      lift_.onPad = !!pad;
      if (pad) { lift_.standT += 0.12; if (pad.call && lift_.called === null) lift_.called = el; if (lift_.called !== null && r.hp + r.ar < prev.hp + prev.ar) lift_.hits++; }
      // the link cut: SIGNAL LOST, and back (to the same rig, or joined again)
      if (proxy && CUT && !cutRun && el >= CUTAT) { cutRun = { at: el, down: null, back: null, same: null }; cutting = true; proxy.cut(CUT, QUIET); }
      if (cutRun) {
        if (cutRun.down === null && r.link.down) cutRun.down = el;
        if (cutRun.down !== null && cutRun.back === null && !r.link.down) { cutRun.back = el; cutRun.same = r.me === me0; setTimeout(() => { cutting = false; }, 3000); }
      }
      prev = r;
      const m = r.mission, mDone = !!(m && m.done);
      if (mDone && jobDoneAt === null) jobDoneAt = el;
      const jg = m && !mDone && el < JOBTIME ? jobGoal(m, r, d2, map) : null;   // (where its mission wants it now, if anywhere)
      const gotIt = m && !mDone && m.goal === 'fetch' && r.cargo.includes(m.cargo);   // (carrying what it came for: the lift's what's left)
      const leave = r.hp < 45 || el > RUNTIME || gotIt || m && m.done === 'half' || (r.salvage >= GREED && !(m && !mDone && el < JOBTIME && jobWorkable(m, r)));
      await p.evaluate(a => { pt.aimAt = a.aim; pt.spare = a.spare; }, { aim: !leave && jg && jg.shoot ? jg.shoot : null, spare: jg && jg.spare ? jg.spare : null });
      // where to: an open pad (one that won't shut before the lift comes), else the pad that opens soonest; or loot
      let g = null, mode = 'wander';
      if (leave) {
        const ok = r.pads.filter(d => d.open && (d.call || d.out > 12 + d2(d) / 150));
        const pad = ok.sort((a, b) => d2(a) - d2(b))[0] || [...r.pads].filter(d => !d.open).sort((a, b) => (a.in + d2(a) / 150) - (b.in + d2(b) / 150))[0];
        if (pad) { g = { id: `pad${pad.x},${pad.y}`, x: pad.x, y: pad.y, pad }; mode = pad.open ? 'to pad' : `to pad (opens in ${pad.in}s)`; }
      }
      if (!g && jg) {   // its mission: loot on the way only if it's right there and the mission's place is a walk off
        let gd = jg.stand ? 0 : Math.min(140, d2(jg) - 500); for (const o of r.goals) { if (bad.has(o.id)) continue; const d = d2(o); if (d < gd) { gd = d; g = o; } }
        if (g) mode = g.crate ? 'to crate (on the way)' : `to loot ${g.k} (on the way)`;
        else { g = { id: `job:${jg.k}`, x: jg.x, y: jg.y, job: true, stand: jg.stand }; mode = `mission ${m.type} ${jg.k}${jg.stand ? ' (working it)' : ''}`; }
      }
      if (!g) {
        let gd = 900; for (const o of r.goals) { if (bad.has(o.id)) continue; const d = d2(o) * (o.crate ? 1 : 0.7); if (d < gd) { gd = d; g = o; } }
        if (g) mode = g.crate ? (g.vault ? 'to vault' : 'to crate') : `to loot ${g.k}`;
      }
      if (!g) {   // nothing in sight: a far point of the city (a new one now and then)
        if (!goal || !goal.wander || d2(goal) < 60 || Date.now() - goalT > 45000) {
          const lim = map.half * 0.85, a = Math.random() * Math.PI * 2, far = 500 + Math.random() * 1000, c = v => S.clamp(v, -lim, lim);
          goal = { id: 'w' + i, wander: 1, x: c(r.x + Math.cos(a) * far), y: c(r.y + Math.sin(a) * far) }; goalT = Date.now(); pathTo = null;
        }
        g = goal;
      }
      if (!goal || g.id !== goal.id) { goal = g; goalT = Date.now(); pathTo = null; }
      goal = Object.assign(goal, g);
      // given up on a crate or loot that it's been after for too long (behind a wall, under someone's feet)
      if (!goal.pad && !goal.wander && !goal.job && Date.now() - goalT > (goal.crate ? 25000 : 15000)) { bad.add(goal.id); goal = null; pathTo = null; await lift(); r = await read(); continue; }
      const dg = d2(goal);
      const onPad = goal.pad && goal.pad.open && dg < 26, atCrate = goal.crate && dg < 45, waitPad = goal.pad && !goal.pad.open && dg < 60, atJob = goal.job && goal.stand;
      if (atJob) { if (jobAt === null) jobAt = el; jobStood += 0.12; }
      if (VERBOSE && i % 16 === 0) console.log(`  p${n} ${fmt(el)} at ${r.x | 0},${r.y | 0} hp ${r.hp}+${r.ar} salvage ${r.salvage} kills ${r.kills} ${mode} ${dg | 0} away${goal.pad ? ` (pad ${goal.pad.open ? 'open' : 'shut'}${goal.pad.call ? `, lift in ${goal.pad.call}s` : ''})` : ''} ext ${r.ext}% foes ${r.foes}${m ? ` job ${m.type} ${r.cp}%${r.cn ? ` (${r.cn} held)` : ""}${mDone ? " done" : ""}` : ""}${detour ? ' (unsticking)' : ''}`);
      if (onPad && !padSeen) { padSeen = true; await shot(`run${run + 1}-pad`); }
      // the way there: planned on the walk grid (again every few seconds, or when it changes)
      const moved = goal.job && path_ && path_.length && Math.hypot(path_[path_.length - 1].x - goal.x, path_[path_.length - 1].y - goal.y) > 120;   // (a moving target: the hauler, the Exit Four rig, a tag's carrier)
      if (!pathTo || pathTo !== goal.id || moved || Date.now() - pathT > 4000 || !path_ || !path_.length) {
        path_ = findPath(map, r, goal); pathTo = goal.id; pathT = Date.now();
        if (!path_) {   // no way found on the grid: give up on loot; for a pad or a walk, head straight for it and let the unsticking sort it out
          if (!goal.pad && !goal.wander && !goal.job) { bad.add(goal.id); pathTo = null; r = await read(); i++; continue; }
          path_ = [{ x: goal.x, y: goal.y }];
        }
      }
      while (path_.length > 1 && d2(path_[0]) < 20) path_.shift();
      const wp = path_[0];
      let mv = Math.atan2(wp.y - r.y, wp.x - r.x);
      // stuck (barely moved in the last second while pushing): sidestep for a moment
      trail.push({ x: r.x, y: r.y }); if (trail.length > 8) trail.shift();
      const still = onPad || atCrate || waitPad || atJob;
      if (!detour && !still && trail.length === 8 && Math.hypot(trail[0].x - r.x, trail[0].y - r.y) < 12) { detour = 8; side = -side; pathTo = null; }
      if (detour) { detour--; mv += side * 1.6; }
      if (still) { await lift(); waitT += 0.12; }
      else {
        const pp = detour ? 45 : goal.job ? push : goal.pad || goal.crate || !goal.wander ? Math.min(push, 12 + dg) : push;   // ease off at the end so it doesn't overshoot
        await steer(mv, pp);
      }
      await sleep(120); i++; r = await read();
    }
    await lift(); trail = []; await p.evaluate(() => { pt.aimAt = null; pt.spare = null; });
    if (cutRun && cutRun.back === null && r.me !== me0) { cutRun.back = (Date.now() - t0) / 1000; cutRun.same = false; }
    const timedOut = r.s === 'in';
    await sleep(1500);   // (the stash and the end-of-run summary land a moment after)
    // the phone keeps what a run paid in memory and writes it out at the next change on the launch screen (or when the
    // page is put away), so pick the rig that's already picked, as the Workshop's button would
    await p.evaluate(() => window.brakinglight.pickBuild(window.brakinglight.build)); await sleep(150);
    const end = await read();
    await shot(`run${run + 1}-end`);
    const last = end.last;
    const how = timedOut ? 'still in (gave up)' : end.me !== me0 ? 'lost (joined again)' : end.s === 'out' ? 'extracted' : 'downed';
    const corr = await p.evaluate(k => brakinglight.corrections.slice(k), corr0);
    const res = { phone: n, run: run + 1, build: start.build, side: start.side, how, life: (Date.now() - t0) / 1000, kills: end.kills,
      salvage: last ? last.salvage : end.salvage, stash: end.stash - before.stash, relics: end.bank - before.bank, kit: end.kit, by: end.killer || (last && last.by) || '',
      job: job ? `${job.type}:${job.id}` : '?', jobType: job ? job.type : '', jobWanted: wantType, jobOffered: job ? job.offered : true, jobAt, jobDoneAt, jobStood,
      jobDone: last ? last.jobDone : end.jobs > before.jobs, aim: Math.round(100 * (end.aimOn - start.aimOn) / Math.max(1, end.ticks - start.ticks)), shots: end.shots - start.shots,
      took: tookLog, padSeen, perf: end.perf, slow: !!proxy, shop,
      crew: crewRun && { ...crewRun, got: end.crewGot - crewRun.got0, said: end.crewSaid.slice(-(end.crewGot - crewRun.got0)), byMate: how === 'downed' && end.mates.some(o => o.name === (end.killer || (last && last.by))) },
      gadget: gad, lift: { called: lift_.called, held: lift_.called !== null && how === 'extracted', hits: lift_.hits, downedOn: how === 'downed' && lift_.onPad, stood: lift_.standT },
      cut: cutRun, link: { drops: end.link.drops - link0.drops, back: end.link.back - link0.back, rejoins: end.link.rejoins - link0.rejoins },
      corr: corr.length ? { n: corr.length, p50: pct(corr, 0.5), p95: pct(corr, 0.95), max: Math.max(...corr) } : null,
      kitOk: shop && shop.crafted ? start.kit.split(/[+(]/).includes(NAMES[shop.crafted] || '?') : null,   // (the rig it launched: what it brought, before it looted anything)
      modsOk: shop && shop.mods.length ? shop.mods.every(nm => (start.kit.match(/\((.*)\)/) || ['', ''])[1].split(/[+,]/).includes(Object.keys(S.MODS).find(id => S.MODS[id].name === nm))) : null };
    results.push(res);
    console.log(`phone ${n} run ${res.run}  ${res.build.padEnd(10)} ${res.how.padEnd(9)} life ${fmt(res.life)}  kills ${res.kills}  salvage ${res.salvage}  stash ${res.stash >= 0 ? '+' : ''}${res.stash}`
      + `  relics ${res.relics >= 0 ? '+' : ''}${res.relics}  mission ${res.job}${res.jobWanted && res.jobType !== res.jobWanted ? ` (wanted ${res.jobWanted}: none to take)` : res.jobOffered ? '' : ' (not on offer: a test pick)'}`
      + `${res.jobDone ? ` DONE${res.jobDoneAt !== null ? ` at ${fmt(res.jobDoneAt)}` : ''}` : res.jobAt !== null ? ` (worked it ${Math.round(res.jobStood)}s)` : ''}  kit ${res.kit}${res.took.length ? ` (took ${res.took.length})` : ''}`
      + `  shots ${res.shots} aiming ${res.aim}%${res.how === 'downed' && res.by ? `  by ${res.by}` : ''}${res.perf ? `  ${res.perf.fps} fps (slowest 5% ${res.perf.low}), ping ${res.perf.ping} ms` : ''}`);
    // the rest of what it did: crew, gadget, lift, the link, the Workshop
    const more = [];
    if (res.crew) more.push(`crew ${res.crew.team ? `#${res.crew.team} of ${res.crew.mates + 1}` : 'NOT ON A CREW'}${res.crew.dist !== null ? `, dropped ${res.crew.dist} from a crewmate` : ', first in'}, crew pickups ${res.crew.got}${res.crew.byMate ? ', DOWNED BY A CREWMATE' : ''}`);
    more.push(`gadget ${res.gadget.id || 'none'}${res.gadget.stims ? ` ${res.gadget.stims} burst(s)` : ''}, healed ${res.gadget.healed}`);
    if (res.lift.called !== null) more.push(`lift called at ${fmt(res.lift.called)}${res.lift.held ? ', held to the end' : res.lift.downedOn ? ', DOWNED ON THE PAD' : ', not held'}${res.lift.hits ? `, hit ${res.lift.hits}x holding` : ''}`);
    else if (res.padSeen) more.push(`on a pad ${Math.round(res.lift.stood)}s, no countdown`);
    if (res.slow) more.push(`${NET} link${res.corr ? `: rubber-band p50 ${res.corr.p50.toFixed(1)} p95 ${res.corr.p95.toFixed(1)} max ${res.corr.max.toFixed(0)}` : ''}`);
    if (res.cut) more.push(`link cut ${CUT}s${QUIET ? ' (silent)' : ''} at ${fmt(res.cut.at)}: ${res.cut.down !== null ? `SIGNAL LOST after ${(res.cut.down - res.cut.at).toFixed(1)}s` : 'never said so'}, ${res.cut.back !== null ? `back after ${(res.cut.back - res.cut.at).toFixed(1)}s ${res.cut.same ? 'to the same rig' : 'as a new rig (joined again)'}` : 'NOT BACK'}`);
    if (res.link.drops || res.link.rejoins) more.push(`link drop events ${res.link.drops}, reconnected ${res.link.back}, joined again ${res.link.rejoins}`);
    if (res.shop) more.push(`workshop: ${res.shop.note || [res.shop.bought.length ? `bought ${res.shop.bought.join(', ')}` : 'bought nothing', res.shop.crafted ? `crafted ${res.shop.crafted}${res.shop.equipped ? ' (equipped)' : ''}` : 'crafted nothing', res.shop.mods.length ? `fitted ${res.shop.mods.join(' + ')}` : 'fitted no mod'].join(', ')}, spent ${res.shop.spent.s}S ${res.shop.spent.c}C${res.kitOk === false ? ', CRAFTED GEAR NOT IN THE KIT' : res.kitOk ? ', launched with it' : ''}${res.modsOk === false ? ', MODS NOT ON THE GUN' : res.modsOk ? ', mods on the gun' : ''}`);
    console.log(`    ${more.join('  |  ')}`);
  }
  if (errors.length) console.log(`phone ${n} page errors:\n  ` + [...new Set(errors)].join('\n  '));
  if (diverged || droppedNoise) console.log(`phone ${n}: ${diverged} prediction divergence warning(s), ${droppedNoise} console error(s) while its link was cut (expected)`);
  if (proxy) { if (NET !== 'good') console.log(`phone ${n}: ${proxy.stalls} lost-packet stall(s) in ${proxy.chunks} chunks`); proxy.close(); }
  await c.close();
}

(async () => {
  const { srv, log } = await startServer(serverEnv());
  const browser = await chromium.launch(), results = [];
  try {
    console.log(`${PHONES} phone(s), ${RUNS} run(s) each, build ${BUILD}, side ${SIDE}, greed ${GREED}, runtime ${RUNTIME}s${cli.size ? `, size ${cli.size}` : ''}${cli.rigs ? `, rigs ${cli.rigs}` : ''}${SEED ? `, seed ${SEED}` : ''}${TUNE ? `, tune ${TUNE}` : ''}, port ${PORT}`
      + `${CREW > 1 ? `, crews of ${CREW}` : ''}${NETPHONES ? `, ${NETPHONES} phone(s) on a ${NET} link${CUT ? `, cut ${CUT}s${QUIET ? ' (silent)' : ''} at ${CUTAT}s` : ''}` : ''}${SHOP ? `, workshop between runs (${CORES} cores)` : ''}`);
    // each crew's invite link, passed from its first phone to the rest (given up on if the first never gets in)
    const crews = new Map();
    for (let g = 0; g * CREW < PHONES; g++) {
      const cr = {}; cr.link = new Promise((ok, no) => { cr.ok = ok; setTimeout(() => no(new Error(`crew ${g + 1}: no invite link`)), 120000); }); cr.link.catch(() => {}); crews.set(g, cr);
    }
    const out = await Promise.allSettled(Array.from({ length: PHONES }, (_, k) => phone(browser, k + 1, results, crews)));
    for (const o of out) if (o.status === 'rejected') console.log('phone failed: ' + (o.reason && o.reason.stack || o.reason));
    if (results.length) {
      const med = a => pct(a, 0.5);
      const count = k => results.filter(r => r.how === k).length;
      console.log(`summary  ${results.length} run(s)  extracted ${count('extracted')}  downed ${count('downed')}  gave up ${count('still in (gave up)')}`
        + `  median life ${fmt(med(results.map(r => r.life)))}  median salvage ${med(results.map(r => r.salvage))}  median stash ${med(results.map(r => r.stash))}`
        + `  kills ${results.reduce((s, r) => s + r.kills, 0)}  missions done ${results.filter(r => r.jobDone).length}  reached a pad ${results.filter(r => r.padSeen).length}`);
      // the missions by type: how many launched on it, got to its place, got it done (and how long that took), and got out
      const types = [...new Set(results.map(r => r.jobType).filter(Boolean))].sort((a, b) => S.MISSION_TYPES.indexOf(a) - S.MISSION_TYPES.indexOf(b));
      for (const ty of types) {
        const rs = results.filter(r => r.jobType === ty), done = rs.filter(r => r.jobDone), at = done.map(r => r.jobDoneAt).filter(v => v !== null);
        console.log(`  ${ty.padEnd(9)} ${String(rs.length).padStart(2)} run(s)  reached its place ${rs.filter(r => r.jobAt !== null).length}  done ${done.length}${at.length ? ` (median ${fmt(med(at))} in)` : ''}`
          + `  got out ${rs.filter(r => r.how === 'extracted').length}  ${[...new Set(rs.map(r => r.job.split(':')[1]))].join(' ')}`);
      }
      const share = (a, b) => `${a}/${b}`;
      // lifts and gadgets: every run
      const called = results.filter(r => r.lift.called !== null);
      console.log(`  lifts: on a pad ${results.filter(r => r.padSeen).length}, called ${called.length}, held to the end ${called.filter(r => r.lift.held).length}, downed on the pad ${results.filter(r => r.lift.downedOn).length}, hit while holding ${called.filter(r => r.lift.hits).length}`);
      const gads = [...new Set(results.map(r => r.gadget.id || 'none'))];
      console.log(`  gadgets: ${gads.map(gd => { const rs = results.filter(r => (r.gadget.id || 'none') === gd); return `${gd} ${rs.length} run(s), ${rs.reduce((a, r) => a + r.gadget.stims, 0)} burst(s), healed ${Math.round(med(rs.map(r => r.gadget.healed / Math.max(1, r.life) * 60)))}/min`; }).join('; ')}`);
      if (CREW > 1) {
        const cr = results.filter(r => r.crew), off = cr.filter(r => !r.crew.team), joined = cr.filter(r => r.crew.dist !== null);
        console.log(`  crews: ${cr.length} run(s), ${off.length} not on a crew, dropped beside a crewmate ${share(joined.filter(r => r.crew.dist < 150).length, joined.length)} (median ${med(joined.map(r => r.crew.dist)) ?? '-'} away), `
          + `crew pickups ${cr.reduce((a, r) => a + r.crew.got, 0)} in ${cr.filter(r => r.crew.got).length} run(s), downed by a crewmate ${cr.filter(r => r.crew.byMate).length}`);
      }
      if (NETPHONES) {
        for (const [nm, rs] of [[`${NET} link`, results.filter(r => r.slow)], ['clean link', results.filter(r => !r.slow)]]) {
          if (!rs.length) continue;
          const pings = rs.map(r => r.perf && r.perf.ping).filter(v => v != null), c95 = rs.map(r => r.corr && r.corr.p95).filter(v => v != null);
          console.log(`  ${nm.padEnd(10)} ${rs.length} run(s)  extracted ${share(rs.filter(r => r.how === 'extracted').length, rs.length)}  median life ${fmt(med(rs.map(r => r.life)))}  aiming ${Math.round(med(rs.map(r => r.aim)))}%`
            + `  ping ${pings.length ? Math.round(med(pings)) : '-'} ms  rubber-band p95 ${c95.length ? med(c95).toFixed(1) : '-'}, worst ${rs.some(r => r.corr) ? Math.round(Math.max(...rs.map(r => r.corr ? r.corr.max : 0))) : '-'}  link drops ${rs.reduce((a, r) => a + r.link.drops, 0)}, joined again ${rs.reduce((a, r) => a + r.link.rejoins, 0)}`);
        }
      }
      if (CUT) {
        const cs = results.filter(r => r.cut), back = cs.filter(r => r.cut.back !== null);
        const snaps = cs.map(r => r.corr ? r.corr.max : 0);
        console.log(`  cuts: ${cs.length}, worst snap-back ${snaps.length ? Math.round(Math.max(...snaps)) : '-'} (median of runs ${snaps.length ? Math.round(med(snaps)) : '-'})`);
        console.log(`  cuts: ${cs.length}, SIGNAL LOST shown ${share(cs.filter(r => r.cut.down !== null).length, cs.length)}, back ${share(back.length, cs.length)} (same rig ${back.filter(r => r.cut.same).length}, joined again ${back.filter(r => !r.cut.same).length}; median ${back.length ? (med(back.map(r => r.cut.back - r.cut.at))).toFixed(1) : '-'}s after the cut)`);
      }
      if (SHOP) {
        const sh = results.filter(r => r.shop && !r.shop.first), went = sh.filter(r => !r.shop.note || /^stuck/.test(r.shop.note));
        console.log(`  workshop (after a first run): ${share(went.length, sh.length)} visits, bought something ${went.filter(r => r.shop.bought.length).length}, crafted ${went.filter(r => r.shop.crafted).length} (equipped ${went.filter(r => r.shop.equipped).length}, launched with it ${sh.filter(r => r.kitOk).length}), `
          + `fitted mods ${went.filter(r => r.shop.mods.length).length} (on the gun ${sh.filter(r => r.modsOk).length}), stuck ${sh.filter(r => /^stuck/.test(r.shop.note)).length}`
          + `${[...new Set(sh.map(r => r.shop.note).filter(Boolean))].map(t => `\n    ${t}`).join('')}`);
      }
      const missed = results.filter(r => r.jobWanted && r.jobType !== r.jobWanted);
      if (missed.length) console.log(`  (${missed.length} launch(es) wanted a type that wasn't on offer: ${[...new Set(missed.map(r => r.jobWanted))].join(' ')})`);
    }
    const errs = log().split('\n').filter(l => /seed|rror|warn/i.test(l));
    console.log('server:\n  ' + errs.slice(0, 20).join('\n  '));
    if (cli.log) fs.writeFileSync(cli.log, log());
  } finally { await browser.close(); srv.kill(); }
})().catch(e => { console.error(e); process.exit(1); });
