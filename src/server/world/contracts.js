// Contracts (LORE.md: Contracts): the places and things in the city that a contract is about, and each rig's progress
// on the one it took. The world (index.js) owns the rigs, the items and the clock; this keeps
//   the marked places: three relay rooms, the old frame, the crate at the lift door, Carrow Savings (a vault),
//     the pump houses (ruins) and motor sheds (yard), where impellers and fan motors lie
//   the Exit Four rig: walks the south run with its radio dead, never fires, can't be stopped
//   the hauler: crosses the city every few minutes, slow and loud; downing it spills salvage and costs the rig that
//     did it standing with both buyers. While a rig on SEE IT THROUGH stands by it, the Seal sends packs at it
//   the wards: a pump house, motor shed or relay room a rig on a GUARD step has set running; loud, and the Seal sends
//     packs at it as at the hauler, and it can be wrecked
//   the shared totals (PURIFIER 4, DECK FOUR'S FANS): every load anyone gets out counts
//   the Seal's depots (SABOTAGE): cages of spares with a body and health; shot at, they're heard and the Seal sends
//     packs; wrecked, they spill their spares, pay every rig on a wreck step that hit them, and are restocked later
//   the live tag (MARKED): one Seal transponder lit in the city at a time; its carrier shows on every map, is heard,
//     and is hunted by packs; a rig on a marked step counts the seconds it keeps it unbroken
// and, for every rig in the field on a contract, how far along its step is (p.cprog, p.cmet, p.cheld, p.cargo).
// A step's place (at) is one thing (the Exit Four rig, the Warden, the hauler, the old frame, the crate, the vault),
// a kind of place there are several of (relay, pumps, sheds: the nearest one counts), or a kind of thing that moves
// (sentry, of j.kind; rig, of the other people).
import * as S from '../../shared/sim.js';
import { REMNANTS } from '../../shared/lore.js';

const DT_S = 1 / 30;   // (one world step)
export const CT = {
  SCAN_R: 320,          // how near a scan has to be (in sight, too)
  NEAR: 60,             // how near a fetch, hold or leave has to stand
  HOLD: 6,              // seconds a place has to be held (unless the step says t)
  HOLD_R: S.HOLD_R,     // how near a hold, a delivery (or a guard setting a site running) has to stand to start
  HOLD_KEEP: 150,       // once started, how far it can drift (dodging) and still count
  HOLD_DECAY: 0.5,      // stepped right off: what's done drains at this much a second, not all at once
  HOLD_RAID: { pumps: { wave: [4, 10], pack: [1, 2] } },   // places whose hold the Seal sends packs at: the first pack 4 s in, then one every 10 s
  WARD: { hp: 1500, r: 16, near: 300, idle: 20, loud: 2, sealHit: 1.5, wave: [3, 14], pack: [2, 3] },   // a guarded site: its health, how near a guard has to stay, how long it runs with no guard, how often it's heard, the Seal's hits on it while guarded, its packs (as the hauler's)
  CRATE: { time: 3, r: 46, keep: 3 },   // standing still at the crate this long leaves or takes one thing; it holds 3
  GHOST: { speed: 60, wait: [2, 6] },   // the Exit Four rig: its pace, and how long it stands between walks
  HAULER: { speed: 62, hp: 900, gap: [150, 240], first: [20, 60], near: 450, spill: 300, r: 18, loud: 2,
    wave: [3, 14], pack: [2, 3], hurry: [8, 20], sealHit: 3 },   // the Seal's first pack once a guard shows, then one every 14 s; a guard taken on calls the next run this soon
  SPOTS: { relay: 3, pumps: 3, sheds: 3, depots: 3, respawn: 40, remnants: 6 },
  // a Seal depot: its health, body, how often a hit is heard, its packs (the first at the first hit, then one every
  // wave[1] s while it's under fire), what it spills, and how long till the recovery drones restock a wrecked one
  DEPOT: { hp: 1800, r: 18, loud: 1, wave: [0, 12], pack: [2, 3], spill: 150, back: 75 },
  // the live tag: when the first is lit, how long till the next once one has left the city (or burnt out lying
  // loose), how often its carrier is heard, and the packs the Seal sends at its carrier (the first wave[0] s after
  // it's taken up, then one every wave[1] s)
  TAG: { first: [10, 25], back: 30, life: 60, loud: 2, wave: [8, 14], pack: [1, 2] },
  TARGET_R: { sentry: Infinity, rig: 1500 },   // how near a RECORD step's sentry (or rig) has to be for the phone to point at it (a sentry: anywhere; a rig: near, so it can't be tracked across the city)
  UNHURT: 0.08,         // a scan that must go unhurt starts over if a hit landed this recently
  BOT_GIVE_UP: 120,     // a bot that hasn't got anywhere with its step's errand in this long gives it up and loots instead
};

// ctx: what the world lends (see index.js, contracts section)
export function makeContracts(ctx) {
  const { random } = ctx;
  const rand = (a, b) => a + random() * (b - a);
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const pct = (v, of) => Math.min(100, Math.round(100 * v / of));   // a step's progress, as the phones show it
  let spots = null, ghost = null, hauler = null;
  const PLACE = { relay: 'A RELAY ROOM', pumps: 'A PUMP HOUSE', sheds: 'A MOTOR SHED', wreck: 'THE OLD FRAME', crate: 'THE CRATE', depot: 'A SEAL DEPOT' };
  const WARD_NAME = { relay: 'THE RELAY ROOM', pumps: 'THE PUMP HOUSE', sheds: 'THE MOTOR SHED' };
  const listOf = at => (!spots ? [] : at === 'wreck' ? [spots.wreck] : at === 'crate' ? [spots.crate] : at === 'depot' ? spots.depots.filter(d => d.on) : spots[at] || []);
  const nearest = (p, ls) => ls.reduce((a, b) => (!a || dist(p, b) < dist(p, a) ? b : a), null);
  const shared = { pump: 0, fans: 0, pumpRuns: 0, fansRuns: 0 };
  const needOf = id => (S.contractById(id)?.shared?.need) || 8;

  // ---------- the places: chosen once the city is built ----------
  // Every marked place is picked the same way, so they're scattered over the whole city instead of piling up at its
  // edges: of a few candidates, the one with the most room, where room is the distance to the nearest place already
  // picked (of any kind) or, if less, a little more than its distance to the city's edge (so the edge counts as a neighbour, and a
  // place in the middle is as likely as one by the wall)
  const EDGE = 0.8;   // no marked place farther out than this share of the way to the city's edge
  const inside = (s, f = EDGE) => Math.abs(s.x) <= ctx.half * f && Math.abs(s.y) <= ctx.half * f;
  const roomOf = (s, taken) => Math.min(1.2 * (ctx.half - Math.max(Math.abs(s.x), Math.abs(s.y))), ...taken.map(o => dist(o, s)));
  function best(cands, taken) {
    let out = null, bd = -1;
    for (const s of cands) { if (!s || !inside(s)) continue; const d = roomOf(s, taken); if (d > bd) { bd = d; out = s; } }
    return out;
  }
  // n spots, each the roomiest of a few tries from `gen` (a spot's maker; null when it has nothing to offer)
  function scatter(n, taken, gen, tries = 24) {
    const out = [];
    for (let k = 0; k < n; k++) {
      const s = best(Array.from({ length: tries }, gen), [...taken, ...out]);
      if (s) out.push(s);
    }
    return out;
  }
  // a spot anywhere in the city
  const anywhere = () => ctx.freeSpot(rand(-ctx.half * EDGE, ctx.half * EDGE), rand(-ctx.half * EDGE, ctx.half * EDGE), 30);
  // a spot in a district of this kind (anywhere, if the city has none)
  function inDistrict(kind) {
    const ds = ctx.districts().filter(d => d.k === kind);
    return () => { if (!ds.length) return anywhere(); const d = ds[Math.floor(random() * ds.length)]; return ctx.freeSpot(d.x + rand(-160, 160), d.y + rand(-160, 160), 30); };
  }
  function place() {
    const half = ctx.half, taken = [];
    const add = ls => { taken.push(...ls); return ls; };
    const relay = add(scatter(CT.SPOTS.relay, taken, anywhere));
    const wreck = add(scatter(1, taken, inDistrict('yard')))[0] || ctx.freeSpot(-half * 0.4, half * 0.3, 30);
    const pumps = add(scatter(CT.SPOTS.pumps, taken, inDistrict('ruins')));
    const sheds = add(scatter(CT.SPOTS.sheds, taken, inDistrict('yard')));
    const vaults = ctx.crates().filter(c => c.vault);
    const vault = best(vaults, taken) || (vaults.length ? vaults[Math.floor(random() * vaults.length)] : null);
    if (vault) taken.push(vault);
    // the crate at the lift door: deep in the city, like the rest
    const crate = scatter(1, taken, anywhere)[0] || ctx.freeSpot(0, 0, 30);
    taken.push(crate);
    // the Seal's depots: in the open, scattered like the rest
    const depots = scatter(CT.SPOTS.depots, taken, anywhere);
    spots = {
      relay: relay.map((s, i) => ({ ...s, id: i, by: null })),
      wreck: { ...wreck, cords: 0 },
      crate: { ...crate, held: [], by: null },
      pumps: pumps.map((s, i) => ({ ...s, id: i, cargo: 'impeller', t: -99, by: null })),
      sheds: sheds.map((s, i) => ({ ...s, id: i, cargo: 'motor', t: -99, by: null })),
      vault,
      depots: depots.map((s, i) => makeDepot(s, i)),
      tag: { nextT: ctx.time() + rand(...CT.TAG.first), lit: false, n: 0 },
    };
    const g = ctx.freeSpot(rand(-half * 0.5, half * 0.5), rand(half * 0.3, half * 0.7), 20);
    ghost = { x: g.x, y: g.y, path: [], waitT: 0, aim: 0 };
    hauler = { cfg: CT.HAULER, on: false, nextT: ctx.time() + rand(...CT.HAULER.first), runs: 0 };
    planRun();
    for (const d of spots.depots) { d.col = ctx.addDrone(d); if (d.col) d.col.r = d.cfg.r; }   // (a body: shots and rigs stop on it)
    spots.remnants = remnantSpots();
  }
  // what the city kept (LORE.md: What the city kept): a few of them stand in each sector, each in a district of its
  // kind, a different few each city. They're picked by their own generator, seeded from the places above, so they
  // take nothing from the contracts' draws
  function remnantSpots() {
    const rnd = S.seeded((Math.round(spots.crate.y) * 7919 + Math.round(spots.wreck.x) * 104729 + Math.round(spots.wreck.y)) >>> 0);
    const out = [], taken = [spots.wreck, spots.crate, ...spots.relay, ...spots.pumps, ...spots.sheds, ...(spots.vault ? [spots.vault] : [])];
    const pool = REMNANTS.map((r, i) => ({ r, i, o: rnd() })).sort((x, y) => x.o - y.o);
    for (const { r, i } of pool) {
      if (out.length >= CT.SPOTS.remnants) break;
      const ds = ctx.districts().filter(d => d.k === r.at); if (!ds.length) continue;
      const cands = [];
      for (let k = 0; k < 8; k++) {
        const d = ds[Math.floor(rnd() * ds.length)], s = ctx.freeSpot(d.x + (rnd() - 0.5) * 360, d.y + (rnd() - 0.5) * 360, 24, rnd);
        if ([...taken, ...out].every(o => dist(o, s) > 220)) cands.push(s);
      }
      const s = best(cands, [...taken, ...out]);
      if (s) out.push({ x: s.x, y: s.y, id: r.id, i });
    }
    return out;
  }

  // ---------- the Exit Four rig ----------
  function walkGhost(dt) {
    const g = ghost, t = ctx.time();
    if (!g.path.length) {
      if (t < g.waitT) return;
      const half = ctx.half, to = ctx.freeSpot(g.x + rand(-700, 700), Math.max(half * 0.2, Math.min(half * 0.75, g.y + rand(-500, 500))), 20);
      g.path = ctx.pathTo(g, to).slice(0, 40); g.waitT = t + rand(...CT.GHOST.wait);
      return;
    }
    const n = g.path[0], d = dist(g, n), step = CT.GHOST.speed * dt;
    if (d <= step) { g.x = n.x; g.y = n.y; g.path.shift(); if (!g.path.length) g.waitT = t + rand(...CT.GHOST.wait); }
    else { g.aim = Math.atan2(n.y - g.y, n.x - g.x); g.x += (n.x - g.x) / d * step; g.y += (n.y - g.y) / d * step; }
  }

  // ---------- the hauler ----------
  // where the next run sets out and where it's headed: picked when it's scheduled, so the phones can show a guard
  // where to wait for it (state.marks 'haulgate')
  function planRun() {
    const half = ctx.half, y0 = rand(-half * 0.6, half * 0.6), y1 = rand(-half * 0.6, half * 0.6), west = random() < 0.5;
    hauler.from = ctx.freeSpot((west ? -1 : 1) * half * 0.75, y0, 24); hauler.to = ctx.freeSpot((west ? 1 : -1) * half * 0.75, y1, 24);
  }
  // when the next run sets out: soon if a rig is out to guard it, else after the usual gap
  const guardWaiting = () => ctx.field().some(p => p.job && p.job.goal === 'escort' && p.job.at === 'hauler' && !p.cmet);
  function startHauler() {
    if (!hauler.from) planRun();
    const a = ctx.freeSpot(hauler.from.x, hauler.from.y, 24), b = ctx.freeSpot(hauler.to.x, hauler.to.y, 24);   // (walls may have moved since)
    const path = ctx.pathTo(a, b);
    if (path.length < 2) { planRun(); hauler.nextT = ctx.time() + 10; return; }
    const water = hauler.runs % 2 === 0;
    Object.assign(hauler, { on: true, x: a.x, y: a.y, end: b, path, hp: CT.HAULER.hp, hpMax: CT.HAULER.hp, water, name: water ? 'WATER TRUCK' : 'COPPER CART',
      hauler: true, state: 'in', ar: 0, aim: 0, hitT: -9, guardT: -9, waveT: 0, id: hauler.id || ctx.takeId(), noiseT: 0, t0: ctx.time() });
    hauler.col = ctx.addDrone(hauler); if (hauler.col) hauler.col.r = hauler.cfg.r;
    ctx.say(`THE ${hauler.name} IS ON THE ROAD`);
  }
  function stopHauler() {
    if (hauler.col) ctx.removeDrone(hauler.col);
    const gap = guardWaiting() && !ctx.closing() ? CT.HAULER.hurry : CT.HAULER.gap;
    Object.assign(hauler, { on: false, col: null, state: 'gone', nextT: ctx.time() + rand(...gap), runs: hauler.runs + 1 });
    planRun();
  }
  function driveHauler(dt) {
    const h = hauler, t = ctx.time();
    if (!h.on) { if (t >= h.nextT && !ctx.closing()) startHauler(); return; }
    if (t >= h.noiseT) { h.noiseT = t + CT.HAULER.loud; ctx.noise(h); }
    raid(h, t);
    while (h.path.length && dist(h, h.path[0]) < 8) h.path.shift();
    if (!h.path.length) { arrive(); return; }
    const n = h.path[0], d = dist(h, n) || 1;
    h.aim = Math.atan2(n.y - h.y, n.x - h.x);
    const r = ctx.moveDrone(h, (n.x - h.x) / d, (n.y - h.y) / d, CT.HAULER.speed, dt);
    if (dist(r, h) < CT.HAULER.speed * dt * 0.1) { h.x += (n.x - h.x) / d * CT.HAULER.speed * dt; h.y += (n.y - h.y) / d * CT.HAULER.speed * dt; }   // (squeezed by a wall corner: slide on)
    else { h.x = r.x; h.y = r.y; }
    if (h.col) h.col.setTranslation({ x: h.x, y: h.y });
  }
  // a guard by it (the hauler or a ward, each with its own cfg; or a held place, with its own packs): the Seal comes for
  // it, a pack at a time
  function raid(h, t, { wave, pack } = h.cfg) {
    if (t - h.guardT >= 1) return;
    if (!h.waveT) { h.waveT = t + wave[0]; return; }
    if (t < h.waveT) return;
    h.waveT = t + wave[1];
    if (ctx.ambush(h, Math.round(rand(...pack)))) ctx.say(`THE SEAL IS COMING FOR ${h.hauler ? 'THE ' + h.name : h.name}`, h);
  }

  // ---------- the wards: a site a guard set running ----------
  function startWard(s, at) {
    const t = ctx.time(), w = { ward: true, cfg: CT.WARD, site: s, at, name: WARD_NAME[at] || 'THE SITE', x: s.x, y: s.y, hp: CT.WARD.hp, hpMax: CT.WARD.hp, on: true, state: 'in',
      ar: 0, aim: 0, hitT: -9, guardT: t, waveT: 0, noiseT: 0, t0: t, id: s.wardId || (s.wardId = ctx.takeId()) };
    w.col = ctx.addDrone(w); if (w.col) w.col.r = w.cfg.r;
    ctx.say(`${w.name} IS RUNNING`, w);
    return (s.ward = w);
  }
  function endWard(w) {
    if (!w.on) return;
    if (w.col) ctx.removeDrone(w.col);
    Object.assign(w, { on: false, col: null, state: 'gone' });
  }
  const wards = () => (spots ? [...spots.relay, ...spots.pumps, ...spots.sheds].map(s => s.ward).filter(w => w && w.on) : []);
  function runWards() {
    const t = ctx.time();
    for (const w of wards()) {
      if (t - w.guardT > CT.WARD.idle) { endWard(w); continue; }
      if (t >= w.noiseT) { w.noiseT = t + CT.WARD.loud; ctx.noise(w); }
      raid(w, t);
    }
  }
  // what a GUARD step is guarding for p: the hauler on the road, or the ward p set running (set one running at the
  // nearest site of its kind, standing at it)
  function guardOf(p, j) {
    if (j.at === 'hauler') return hauler.on && hauler.state === 'in' ? hauler : null;
    if (p.cWard && p.cWard.on) return p.cWard;
    const s = listOf(j.at).find(o => dist(p, o) < CT.HOLD_R); if (!s) return null;
    return (p.cWard = s.ward && s.ward.on ? s.ward : startWard(s, j.at));
  }

  function arrive() {
    ctx.say(`THE ${hauler.name} MADE THE FAR GATE`);
    for (const p of ctx.field()) if (p.job && p.job.goal === 'escort' && p.job.at === 'hauler' && !p.cmet && dist(p, hauler) < CT.HAULER.near) met(p);
    stopHauler();
  }
  // a hit on the hauler or a ward: d damage from src. Returns the damage done
  function hurtHauler(h, d, src) {
    if (!h.on || h.state !== 'in') return 0;
    if (src && src.sentry && ctx.time() - h.guardT < 1) d *= h.cfg.sealHit;
    h.hp -= d; h.hitT = ctx.time();
    if (h.hp > 0) return d;
    if (h.ward) {
      ctx.say(`${src ? (src.sentry ? 'THE SEAL' : src.name) : 'THE CITY'} WRECKED ${h.name}`, h);
      for (const p of ctx.field()) if (p.cWard === h) { p.cWard = null; ctx.event(['w', p.id, `${h.name} WAS WRECKED: GUARD IT AGAIN`]); }   // (its guard's count starts over: say so)
      endWard(h); return d;
    }
    ctx.addItem(h.x, h.y, 's', CT.HAULER.spill, 'rig');
    ctx.say(`${src ? (src.sentry ? 'THE SEAL' : src.name) : 'THE CITY'} DOWNED THE ${h.name}`);
    if (src && !src.sentry && !src.bot) ctx.event(['T', src.id, h.name]);
    h.state = 'down';
    stopHauler();
    return d;
  }

  // ---------- the pump houses and motor sheds: while a rig is after its part, a part lies at each, and another turns up a
  // while after it's taken ----------
  function stock() {
    const t = ctx.time(), items = ctx.items(), after = new Set(ctx.field().map(p => p.job && p.job.goal === 'fetch' && p.job.cargo).filter(Boolean));
    for (const s of [...spots.pumps, ...spots.sheds]) {
      if (!after.has(s.cargo)) continue;
      if (t - s.t < CT.SPOTS.respawn) continue;
      if (items.some(it => it.k === 'q' && it.v === s.cargo && Math.abs(it.x - s.x) < 80 && Math.abs(it.y - s.y) < 80)) continue;
      ctx.addItem(s.x, s.y, 'q', s.cargo); s.t = t;
    }
    // Carrow Savings already cracked (by anyone): what a rig on a step for it is after was left in it, and is there
    // when that rig gets to it (else the step waits on the vault refilling, which it won't with a rig standing by)
    const v = spots.vault;
    if (v && v.open) for (const p of ctx.field()) {
      const j = stepOf(p);
      if (!j || j.goal !== 'fetch' || j.at !== 'vault' || !j.cargo || p.cargo.includes(j.cargo) || dist(p, v) > CT.NEAR * 2 || (dist(p, v) > CT.NEAR && ctx.blocked(p, v))) continue;   // (right by it: its own wall may stand in the line)
      if (cargoOut(j.cargo)) continue;
      ctx.addItem(p.x, p.y, 'q', j.cargo);   // (at its feet: the vault's own front can be against a wall)
    }
  }

  // ---------- each rig's step ----------
  const stepOf = p => (S.placeJob(p.job) ? p.job : null);
  // launching on a contract step: nothing done yet; a leave step goes in carrying what it leaves
  function launch(p) {
    p.cmet = false; p.cprog = 0; p.cheld = new Set(); p.cp = 0; p.cn = 0; p.crateT = 0; p.cargo = [];
    const j = stepOf(p);
    if (j && j.goal === 'leave') p.cargo.push(j.cargo);
    p.cWard = null;
    if (j && j.goal === 'escort' && j.at === 'hauler' && !hauler.on && !hauler.quiet && !ctx.closing()) hauler.nextT = Math.min(hauler.nextT, ctx.time() + rand(...CT.HAULER.hurry));
  }
  function met(p) {
    if (p.cmet) return;
    p.cmet = true; p.cp = 0;
    if (p.cWard) { endWard(p.cWard); p.cWard = null; }   // (a guarded site ran its course)
    ctx.event(['p', p.id, `${p.job.name}: DONE`, '#ffd27a']);
    ctx.bountyCheck(p, 'contract');
  }
  // is this contract cargo item one p is after (and has room for)?
  const wants = (p, v) => { const j = stepOf(p); return !!(j && !p.cargo.includes(v) && ((j.goal === 'fetch' && j.cargo === v) || (j.goal === 'marked' && v === 'tag'))); };
  const roomFor = (p, v) => ctx.bagFree(p) >= ((S.CARGO[v] || {}).slots || 1);
  function take(p, v) {
    p.cargo.push(v);
    const c = S.CARGO[v] || {};
    ctx.event(['p', p.id, `${c.name || v} (${c.slots || 1} SLOTS)`, c.color || '#f0e0b0']);
    for (const s of [...spots.pumps, ...spots.sheds]) if (s.cargo === v && dist(s, p) < 120) s.t = ctx.time();
  }
  // what a RECORD step films for p: the one thing, or of a kind of thing that moves, the nearest in sight (else the nearest)
  // how near a RECORD step has to be: its own r, else SCAN_R. keep: how far off it has to stay (the Warden's: just out of its sight)
  const scanR = j => j.r || CT.SCAN_R;
  function targetOf(j, p) {
    if (j.at === 'ghost') return ghost;
    if (j.at === 'warden') return ctx.warden();
    if (j.at === 'hauler') return hauler.on ? hauler : null;
    const pool = j.at === 'sentry' ? ctx.sentries().filter(t => t.state === 'in' && !t.elite && t.kind === j.kind)
      : j.at === 'rig' ? ctx.field().filter(r => r !== p && r.state === 'in' && r.side && r.side !== p.side) : [];
    const seen = pool.filter(t => dist(p, t) < CT.SCAN_R && !ctx.blocked(p, t));
    return nearest(p, seen.length ? seen : pool);
  }
  // off the spot: the count runs back down (and the phone says so: cpd)
  function drain(p, by) { p.cprog = Math.max(0, p.cprog - by); p.cpd = p.cprog > 0; }
  function work(p, dt) {
    const j = stepOf(p); if (!j) return;
    if (j.goal === 'scan' && !p.cmet) {
      const t = targetOf(j, p);
      // a kind of thing that moves (a sentry of a kind, a rig): the nearest one near enough shows on the phone
      p.cT = (j.at === 'sentry' || j.at === 'rig') && t && dist(p, t) < (j.at === 'rig' ? CT.TARGET_R.rig : CT.TARGET_R.sentry) ? t : null;
      if (j.unhurt && ctx.time() - p.hurtT < CT.UNHURT) p.cprog = 0;
      else if (t && dist(p, t) < scanR(j) && !ctx.blocked(p, t)) p.cprog += dt;
      p.cp = pct(p.cprog, j.n);
      if (p.cprog >= j.n) { met(p); if (j.at === 'warden' && t) ctx.repostWarden(t); }
    } else if (j.goal === 'escort' && !p.cmet) {   // n seconds near this run of the hauler (or this ward); it goes down or gets in, and the count starts over
      const h = guardOf(p, j);
      if (!h || p.cRun !== h.t0) { p.cprog = 0; p.cRun = h ? h.t0 : null; }
      if (h && dist(p, h) < h.cfg.near) { p.cprog += dt; h.guardT = ctx.time(); }
      p.cp = pct(p.cprog, j.n);
      if (p.cprog >= j.n) met(p);
    } else if (j.goal === 'fetch' && j.at === 'ghost' && !p.cargo.includes(j.cargo)) {
      if (dist(p, ghost) < CT.NEAR + 10) p.cprog += dt; else drain(p, dt);
      p.cp = pct(p.cprog, j.n);
      if (p.cprog >= j.n) {
        if (roomFor(p, j.cargo)) { take(p, j.cargo); p.cprog = 0; p.cp = 0; }
        else if (ctx.time() - (p.fullT || -9) > 2) { p.fullT = ctx.time(); ctx.event(['p', p.id, 'BAG FULL: MAKE ROOM FOR THE RECORDER', '#ff9f1c']); }
      }
    } else if (j.goal === 'wreck' && !p.cmet) {   // the depot nearest, how far it's down (the ring on the phone)
      const d = nearest(p, liveDepots());
      p.cp = d && dist(p, d) < 600 && d.hitBy.has(p) ? pct(d.hpMax - d.hp, d.hpMax) : 0;
    } else if (j.goal === 'marked' && !p.cmet) {   // seconds with the tag, unbroken: dropped, it starts over
      if (carrying(p, 'tag')) p.cprog += dt; else p.cprog = 0;
      p.cp = pct(p.cprog, j.n);
      if (p.cprog >= j.n) met(p);
    } else if (j.goal === 'hold' && !p.cmet) {   // t seconds at each of n places of its kind: everyone sees where, and the Seal hears
      // (step in near it to start; once started it counts while you dodge round it, and stepping off drains it slowly)
      const need = j.t || CT.HOLD, now = ctx.time(), loud = CT.HOLD_RAID[j.at];
      const r = listOf(j.at).find(s => !p.cheld.has(s) && dist(p, s) < (s === p.holdAt ? CT.HOLD_KEEP : CT.HOLD_R));
      if (r) {
        if (p.holdAt !== r) { p.holdAt = r; p.cprog = 0; ctx.say(`${p.name} IS HOLDING ${PLACE[j.at]}`, r); }
        r.by = p; r.byT = now; p.cprog += dt;
        if (Math.floor(p.cprog) !== Math.floor(p.cprog - dt)) ctx.noise(r, p);
        if (loud) { if (now - (r.guardT ?? -9) > 2) r.waveT = 0; r.guardT = now; r.name = WARD_NAME[j.at]; raid(r, now, loud); }
        if (p.cprog >= need) { p.cheld.add(r); p.cn = p.cheld.size; p.cprog = 0; p.holdAt = null; r.waveT = 0; ctx.event(['p', p.id, `${j.name} ${p.cheld.size}/${j.n}`, '#7fe0ff']); }
      } else if (p.holdAt) { drain(p, dt * CT.HOLD_DECAY); if (!p.cprog) p.holdAt = null; }
      p.cp = p.holdAt ? pct(p.cprog, need) : 0;
      if (p.cheld.size >= j.n) met(p);
    } else if (j.goal === 'leave' && !p.cmet && p.cargo.includes(j.cargo)) {
      const at = nearest(p, listOf(j.at));   // (placing it is heard: the Seal knows where you're standing)
      if (at && dist(p, at) < CT.HOLD_R) {   // (the same ring a hold stands in)
        if (j.clean && p.kills) { if (ctx.time() - (p.cleanT || -9) > 3) { p.cleanT = ctx.time(); ctx.event(['p', p.id, 'NOT WITH A RIG DOWN: THESSA ASKED', '#ff9a5a']); } }
        else { p.cprog += dt; if (Math.floor(p.cprog) !== Math.floor(p.cprog - dt)) ctx.noise(at, p); }
      } else drain(p, dt);
      p.cp = pct(p.cprog, j.n);
      if (p.cprog >= j.n) {
        p.cargo.splice(p.cargo.indexOf(j.cargo), 1);
        if (j.at === 'crate') put({ k: 'thread' }); else if (j.at === 'wreck') spots.wreck.cords++; else at.left = (at.left || 0) + 1;
        ctx.say(j.at === 'crate' ? 'SOMEONE LEFT A THREAD IN THE CRATE' : j.at === 'wreck' ? 'A CORD WAS TIED ON THE OLD FRAME'
          : `SOMEONE LEFT A ${(S.CARGO[j.cargo] || {}).name || 'THING'} AT ${PLACE[j.at]}`, at);
        met(p);
      }
    }
  }
  // the crate at the lift door: stand still beside it and you take what's in it (the last thing left), or, if it's
  // empty, leave one thing of yours (a named material, else a relic). People only: a bot has nothing to say to Kade
  function put(thing) { const c = spots.crate; c.held.push(thing); while (c.held.length > CT.CRATE.keep) c.held.shift(); }
  function useCrate(p, dt) {
    const c = spots.crate, j = stepOf(p);
    if (p.bot || (j && j.goal === 'leave' && j.at === 'crate' && p.cargo.includes(j.cargo))) return;
    const still = Math.hypot(p.dx || 0, p.dy || 0) < 0.15;
    if (dist(p, c) > CT.CRATE.r || !still) { p.crateT = 0; return; }
    const top = c.held[c.held.length - 1];
    if (!top && !(p.mats || []).length && !p.relics.length) { p.crateT = 0; return; }
    if (top && top.k !== 'thread' && ctx.bagFree(p) < 1) { p.crateT = 0; return; }
    p.crateT += dt; if (!j || p.cmet) { p.cp = pct(p.crateT, CT.CRATE.time); p.cpc = true; }
    if (p.crateT < CT.CRATE.time) return;
    p.crateT = 0; p.cp = 0;
    if (top) {
      c.held.pop();
      if (top.k === 'r') { p.relics.push(top.v); ctx.event(['p', p.id, `FROM THE CRATE: ${top.v}`, '#bfe8ff']); }
      else if (top.k === 'm') { (p.mats ||= []).push(top.v); ctx.event(['p', p.id, `FROM THE CRATE: ${(S.MATERIALS[top.v] || {}).name || top.v}`, '#ffae42']); }
      else ctx.event(['p', p.id, "FROM THE CRATE: KADE'S THREAD", '#ff9a5a']);
      ctx.say('THE CRATE WAS OPENED', c);
    } else {
      const left = (p.mats || []).length ? { k: 'm', v: p.mats.shift() } : { k: 'r', v: p.relics.shift() };
      put(left);
      ctx.event(['p', p.id, `LEFT IN THE CRATE: ${left.k === 'm' ? (S.MATERIALS[left.v] || {}).name || left.v : left.v}`, '#c8bca0']);
    }
  }

  // ---------- the Seal's depots (SABOTAGE) ----------
  function makeDepot(s, i) {
    return { depot: true, cfg: CT.DEPOT, id: i, x: s.x, y: s.y, name: 'THE SEAL DEPOT', hp: CT.DEPOT.hp, hpMax: CT.DEPOT.hp, on: true, state: 'in',
      ar: 0, aim: 0, hitT: -9, waveT: 0, noiseT: 0, backT: 0, hitBy: new Set(), col: null };
  }
  const liveDepots = () => (spots ? spots.depots.filter(d => d.on) : []);
  // a hit on a depot: d damage from src. The Seal doesn't fire on its own stores. Returns the damage done
  function hurtDepot(h, d, src) {
    if (!h.on || !src || src.sentry) return 0;
    const t = ctx.time();
    h.hp -= d; h.hitT = t;
    const j = stepOf(src);
    if (j && j.goal === 'wreck' && !src.cmet) h.hitBy.add(src);
    if (t >= h.noiseT) { h.noiseT = t + CT.DEPOT.loud; ctx.noise(h, src); }
    if (t >= h.waveT) {   // under fire: the Seal sends a pack to save it (the first at once, then one every wave[1] s)
      h.waveT = t + CT.DEPOT.wave[1];
      if (ctx.ambush(h, Math.round(rand(...CT.DEPOT.pack)), true)) ctx.say('THE SEAL IS COMING TO SAVE ITS DEPOT', h);
    }
    if (h.hp <= 0) wreckDepot(h, src);
    return d;
  }
  function wreckDepot(h, src) {
    Object.assign(h, { on: false, state: 'down', hp: 0, backT: ctx.time() + CT.DEPOT.back });
    if (h.col) { ctx.removeDrone(h.col); h.col = null; }
    ctx.addItem(h.x, h.y, 's', CT.DEPOT.spill, 'rig');
    ctx.say(`${src ? src.name : 'SOMEONE'} WRECKED A SEAL DEPOT`, h);
    for (const p of h.hitBy) {   // every rig on a wreck step that put a shot in it
      const j = stepOf(p);
      if (!j || j.goal !== 'wreck' || p.cmet || p.state !== 'in') continue;
      p.cn = (p.cn || 0) + 1;
      ctx.event(['p', p.id, `${j.name} ${p.cn}/${j.n || 1}`, '#ffd23f']);
      if (p.cn >= (j.n || 1)) met(p);
    }
    h.hitBy.clear();
  }
  function runDepots() {
    const t = ctx.time();
    for (const h of spots.depots) {
      if (h.on) { if (t - h.hitT > 20 && h.hp < h.hpMax) h.hp = Math.min(h.hpMax, h.hp + 20 * DT_S); continue; }   // (left alone a while, the Seal patches it up)
      if (t < h.backT) continue;
      Object.assign(h, { on: true, state: 'in', hp: h.hpMax, waveT: 0 });
      h.col = ctx.addDrone(h); if (h.col) h.col.r = h.cfg.r;
      ctx.say('THE RECOVERY DRONES RESTOCKED A SEAL DEPOT', h);
    }
  }

  // ---------- the live tag (MARKED) ----------
  const tagCarrier = () => ctx.field().find(p => p.state === 'in' && carrying(p, 'tag')) || null;
  const tagLying = () => ctx.items().find(it => it.k === 'q' && it.v === 'tag' && !it._gone) || null;
  // once a second: light one when it's time; note when the last one has gone (got out, or burnt out lying loose)
  function stockTag() {
    const g = spots.tag, t = ctx.time();
    if (cargoOut('tag')) return;
    if (g.lit) { g.lit = false; g.nextT = t + CT.TAG.back; return; }
    if (t < g.nextT || ctx.closing()) return;
    const at = scatter(1, [...ctx.field().filter(p => p.state === 'in'), ...spots.depots], anywhere, 12)[0];
    if (!at) return;
    const it = ctx.addItem(at.x, at.y, 'q', 'tag');
    if (it) { it.keep = true; it.tagT = t; }
    g.lit = true; g.n++;
    ctx.say('A LIVE SEAL TAG IS BURNING IN THE CITY', at);
  }
  // every step: whoever carries it is heard, and hunted; one lying loose too long burns out
  function runTag() {
    const t = ctx.time(), c = tagCarrier(), g = spots.tag;
    const lying = tagLying();
    if (lying && t - (lying.tagT ?? t) > CT.TAG.life) { lying.keep = false; lying.born = -1e9; }   // (expired at the next sweep)
    if (!c) { g.by = null; return; }
    if (g.by !== c) { g.by = c; g.waveT = t + CT.TAG.wave[0]; ctx.say(`${c.name} HAS THE LIVE TAG`, c); }
    if (t >= (g.noiseT || 0)) { g.noiseT = t + CT.TAG.loud; ctx.noise(c, c); }
    if (t >= g.waveT) {
      g.waveT = t + CT.TAG.wave[1];
      if (ctx.ambush(c, Math.round(rand(...CT.TAG.pack)), true)) ctx.event(['w', c.id, 'THE SEAL HEARS THE TAG: A PACK IS COMING']);
    }
  }

  // ---------- the world's hooks ----------
  function update(dt) {
    if (!spots) return;
    walkGhost(dt); driveHauler(dt); runWards(); runDepots(); runTag();
    if (Math.floor(ctx.time()) !== Math.floor(ctx.time() - dt)) { stock(); stockTag(); }
    for (const r of [...spots.relay, ...spots.pumps, ...spots.sheds]) if (r.by && (r.by.state !== 'in' || ctx.time() - r.byT > 0.25)) r.by = null;
    for (const p of ctx.field()) {
      if (!p.cargo) launch(p);
      if (!stepOf(p) || p.cmet) { p.cp = 0; p.cT = null; }
      p.cpc = p.cpd = false;   // (what cp counts, and whether it's falling: set afresh by work and useCrate)
      work(p, dt); useCrate(p, dt);
    }
  }
  // a crate opened: Carrow Savings shakes out what a rig on a contract fetching from it is after (the cache manifest,
  // the deed ledger), once at a time
  function opened(c, by) {
    const j = by && by.job;
    if (!spots || c !== spots.vault || !j || j.goal !== 'fetch' || j.at !== 'vault' || !j.cargo) return;
    if (cargoOut(j.cargo)) return;
    ctx.addItem(c.x, c.y + 26, 'q', j.cargo);
  }
  // the rig went down: its contract cargo falls with the rest of its load (what it carried in, too)
  function dropped(p) {
    for (const v of p.cargo || []) {
      const it = ctx.addItem(p.x + rand(-24, 24), p.y + rand(-24, 24), 'q', v);
      if (it && v === 'tag') { it.keep = true; it.tagT = ctx.time(); p.cprog = 0; p.cp = 0; ctx.say(`THE LIVE TAG FELL WITH ${p.name}`, p); }
    }
    p.cargo = [];
  }
  // the rig got out: a fetch is done if it carried the cargo out; a shared load counts toward the total (only one
  // carried for the shared contract: an impeller for Nell's birth room or a motor for Yeth's bench is spoken for)
  function out(p) {
    if (carrying(p, 'tag')) ctx.say(`${p.name} GOT OUT WITH THE LIVE TAG`);
    for (const v of p.cargo || []) {
      const id = v === 'impeller' ? 'pump' : v === 'motor' ? 'fans' : null;
      if (!id || (p.job && p.job.contract && p.job.contract !== id)) continue;
      if (++shared[id] >= needOf(id)) { shared[id] = 0; shared[id + 'Runs'] = (shared[id + 'Runs'] || 0) + 1; ctx.say(id === 'pump' ? 'PURIFIER 4 IS RUNNING' : "DECK FOUR'S FANS ARE TURNING"); }
    }
  }
  const carrying = (p, v) => !!(p.cargo && p.cargo.includes(v));
  // a piece of contract cargo is already out: lying loose somewhere, or in a rig's bag (so none more is shaken out)
  const cargoOut = v => ctx.items().some(it => it.k === 'q' && it.v === v) || ctx.field().some(o => carrying(o, v));
  // what every phone sees of it all (state.marks): k the kind, n the name, v a number (the hauler's health, what the
  // crate holds, the cords on the frame, a carrier's id), on: busy (a relay held, the hauler under fire, the vault open)
  function marks() {
    if (!spots) return [];
    const t = ctx.time(), out = [{ k: 'ghost', x: ghost.x, y: ghost.y, n: 'EXIT FOUR', v: Math.round(((ghost.aim % 6.283) + 6.283) % 6.283 * 10), on: ghost.path.length > 0 }];
    if (hauler.on) out.push({ k: 'hauler', x: hauler.x, y: hauler.y, n: hauler.name, v: Math.max(1, Math.round(100 * hauler.hp / hauler.hpMax)), on: t - hauler.hitT < 2 });
    else if (hauler.from && Number.isFinite(hauler.nextT) && !ctx.closing()) out.push({ k: 'haulgate', x: hauler.from.x, y: hauler.from.y, n: hauler.runs % 2 === 0 ? 'WATER TRUCK' : 'COPPER CART', v: 0, on: false });
    for (const r of spots.relay) out.push({ k: 'relay', x: r.x, y: r.y, n: 'RELAY ROOM', v: r.id, on: !!r.by });
    out.push({ k: 'wreck', x: spots.wreck.x, y: spots.wreck.y, n: 'THE OLD FRAME', v: spots.wreck.cords, on: false });
    out.push({ k: 'crate', x: spots.crate.x, y: spots.crate.y, n: 'THE CRATE', v: spots.crate.held.length, on: false });
    for (const s of spots.pumps) out.push({ k: S.STEP_MARK.pumps, x: s.x, y: s.y, n: 'PUMP HOUSE', v: s.id, on: !!s.by });
    for (const s of spots.sheds) out.push({ k: S.STEP_MARK.sheds, x: s.x, y: s.y, n: 'MOTOR SHED', v: s.id, on: !!s.by });
    for (const w of wards()) out.push({ k: 'ward', x: w.x, y: w.y, n: w.name, v: Math.max(1, Math.round(100 * w.hp / w.hpMax)), on: t - w.hitT < 2 });
    for (const r of spots.remnants || []) out.push({ k: 'remnant', x: r.x, y: r.y, n: r.id, v: r.i, on: false });
    for (const d of spots.depots) out.push({ k: 'depot', x: d.x, y: d.y, n: 'SEAL DEPOT', v: d.on ? Math.max(1, Math.round(100 * d.hp / d.hpMax)) : 0, on: d.on && t - d.hitT < 2 });
    const lt = tagLying(); if (lt) out.push({ k: 'tag', x: lt.x, y: lt.y, n: 'LIVE TAG', v: 0, on: true });
    if (spots.vault) out.push({ k: 'vault', x: spots.vault.x, y: spots.vault.y, n: 'CARROW SAVINGS', v: 0, on: !!spots.vault.open });
    for (const p of ctx.field()) for (const v of p.cargo || []) if (!(S.CARGO[v] || {}).quiet) out.push({ k: 'cargo', x: p.x, y: p.y, n: (S.CARGO[v] || {}).name || v, v: p.id, on: true });
    return out;
  }
  return {
    place, update, opened, dropped, out, marks, wants, roomFor, take, launch, hurtHauler, hurtDepot, carrying, wards, tagCarrier,
    // the things with a body in the physics world (rebuilt with the walls)
    bodies: () => [...(hauler && hauler.on ? [hauler] : []), ...wards(), ...liveDepots()],
    get depots() { return spots ? spots.depots : []; }, get tag() { return spots ? spots.tag : null; },
    // no hauler on the road (the tests' bare arenas: a truck driving through a duel isn't what they measure)
    // (nor a live tag lit: the arenas' items are what they set)
    quiet() {
      if (hauler) { if (hauler.on) stopHauler(); hauler.nextT = Infinity; hauler.quiet = true; }
      if (spots) { spots.tag.nextT = Infinity; spots.tag.lit = false; const lt = tagLying(); if (lt) { lt.keep = false; lt.born = -1e9; } }
    },
    // seconds till the next hauler sets out (0: one's on the road, or none is coming: the city's closing sends none), and whether it's the water truck
    get haulIn() { return !hauler || hauler.on || !Number.isFinite(hauler.nextT) || ctx.closing() ? 0 : Math.max(1, Math.ceil(hauler.nextT - ctx.time())); },
    get haulWater() { return !!hauler && hauler.runs % 2 === 0; },
    get ghost() { return ghost; }, get hauler() { return hauler; }, get spots() { return spots; }, get shared() { return shared; },
    // a bot's errand for its contract: where to go, and whether to stand there (null: nothing to do for it now)
    botGoal(b) {
      b.cShoot = null;
      const j = stepOf(b); if (!j || b.cmet || !spots) return null;
      // (the clock starts over with any headway: counting at a place, a place held, the cargo picked up)
      const head = `${b.cn}|${b.cargo.length}`;
      if (b.cStart === undefined || b.cFor !== j || b.cprog > 0 || b.cHead !== head) { b.cStart = ctx.time(); b.cFor = j; b.cHead = head; }
      if (ctx.time() - b.cStart > CT.BOT_GIVE_UP) return null;   // (couldn't get it done: back to looting)
      if (j.goal === 'scan') {
        const t = targetOf(j, b); if (!t) return null;
        const d = dist(b, t), seen = !ctx.blocked(b, t);
        if (!j.keep) return { x: t.x, y: t.y, stand: d < scanR(j) * 0.7 && seen };
        // one that has to stay off: a spot in the ring between keep and r, on its own side, until it's there with a clear line
        if (d > j.keep && d < scanR(j) - 10 && seen) return { x: b.x, y: b.y, stand: true };
        const at = (j.keep + scanR(j)) / 2, k = at / (d || 1);
        return { x: t.x + (b.x - t.x) * k, y: t.y + (b.y - t.y) * k, stand: false };
      }
      if (j.goal === 'fetch') {
        if (b.cargo.includes(j.cargo)) return null;   // (now it's a run for a pad: goExtract)
        if (j.at === 'ghost') return { x: ghost.x, y: ghost.y, stand: dist(b, ghost) < CT.NEAR * 0.6 };
        const lying = ctx.items().filter(it => it.k === 'q' && it.v === j.cargo).sort((a, c) => dist(b, a) - dist(b, c))[0];
        if (lying) return { x: lying.x, y: lying.y, stand: false };
        if (cargoOut(j.cargo)) return null;   // (another rig has it in its bag: none turns up at the vault while it does)
        if (j.at === 'vault' && spots.vault) return spots.vault.open ? { x: spots.vault.x, y: spots.vault.y, stand: dist(b, spots.vault) < CT.NEAR }   // (cracked already: what it's after turns up there)
          : { x: spots.vault.x, y: spots.vault.y, stand: dist(b, spots.vault) < 18, crate: spots.vault };
        return null;
      }
      if (j.goal === 'wreck') {   // the nearest depot: into range with a clear line, then stand and shoot it (botFire)
        const d = nearest(b, liveDepots()); if (!d) return null;
        const r = Math.max(90, Math.min(260, ctx.rangeOf(b) * 0.8)), dd = dist(b, d), seen = !ctx.blocked(b, d);
        if (dd < r + 60 && seen) b.cShoot = d;
        return { x: d.x, y: d.y, stand: dd < r && seen };
      }
      if (j.goal === 'tagkill') {   // after whoever has the live tag (every map shows them), else where it lies
        const c = tagCarrier();
        if (c && c !== b) return { x: c.x, y: c.y, stand: false };
        const lt = tagLying(); return lt ? { x: lt.x, y: lt.y, stand: false } : null;
      }
      if (j.goal === 'marked') {   // to the tag where it lies; once it's carried (by anyone), nothing to walk to
        if (carrying(b, 'tag')) return null;
        const lt = tagLying(); return lt ? { x: lt.x, y: lt.y, stand: false } : null;
      }
      if (j.goal === 'hold') { const r = nearest(b, listOf(j.at).filter(s => !b.cheld.has(s))); return r ? { x: r.x, y: r.y, stand: dist(b, r) < CT.NEAR * 0.5 } : null; }
      if (j.goal === 'leave') {   // (a clean step can't be done once it has downed a rig: it gives up)
        if (!b.cargo.includes(j.cargo) || (j.clean && b.kills)) return null;
        const at = nearest(b, listOf(j.at)); return at ? { x: at.x, y: at.y, stand: dist(b, at) < CT.NEAR * 0.5 } : null; }
      if (j.goal === 'escort' && j.at === 'hauler') return hauler.on ? { x: hauler.x + Math.cos(hauler.aim + 2.4) * 90, y: hauler.y + Math.sin(hauler.aim + 2.4) * 90, stand: false }
        : hauler.from ? { x: hauler.from.x, y: hauler.from.y, stand: dist(b, hauler.from) < CT.NEAR } : null;   // (not out yet: wait where it sets out)
      if (j.goal === 'escort') { const at = b.cWard && b.cWard.on ? b.cWard : nearest(b, listOf(j.at)); return at ? { x: at.x, y: at.y, stand: dist(b, at) < CT.NEAR * 0.5 } : null; }
      return null;
    },
  };
}
