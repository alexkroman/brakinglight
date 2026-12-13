// Mission types (LORE.md: Mission types): nine of them, five or more missions each. One test a type: every mission
// of the type gets done in the city the way its job says, in about the time it says, and the threat the type is
// built on (you're seen, you're heard, what you carry or guard can be lost, the target fights back) is really there.
// The timings are what to tune against: change a mission's numbers and these say whether it still plays as written.
import { test } from 'node:test';
import assert from 'node:assert';
import * as G from '../src/server/world/index.js';
import * as S from '../src/shared/sim.js';

await G.init();
const world = (o = {}) => { const w = G.createWorld({ withSeal: false, bots: 0, size: 4000, ...o }); w.start(); return w; };
const MISSIONS = [...Object.values(S.BOUNTIES).flat(), ...S.CONTRACT_STEPS];   // every job: the bounties and each contract's steps
const of = ty => MISSIONS.filter(m => m.type === ty);
const sideOf = m => (m.contract ? (m.side === 'visitor' ? 'visitor' : 'human') : S.BOUNTIES.visitor.includes(m) ? 'visitor' : 'human');
let n = 0;
// a rig launched on mission m (a bounty is given as if it were on offer)
function go(w, m, side = sideOf(m)) {
  const p = w.addPlayer(`P${n++}`, false, [['side', { id: side }], ['job', { id: m.id }]]); w.input(p, 'launch', {}); w.update();
  if (!m.contract) Object.assign(p, { job: m, jobDone: false, bounty: 0 });
  assert.ok(p.state === 'in' && p.job === m, `${m.id}: launched on it`);
  return p;
}
const run = (w, secs, f) => { for (let i = 0; i < Math.round(30 * secs); i++) { f && f(); w.update(); } };
const put = (p, at, dx = 0, dy = 0) => Object.assign(p, { x: at.x + dx, y: at.y + dy, lx: at.x + dx, ly: at.y + dy, dx: 0, dy: 0, hp: 100, ar: 100 });
// seconds of standing at it until the step is done (or the cap)
function until(w, p, cap, f) { let t = 0; while (!p.cmet && t < cap) { f(); w.update(); t += 1 / 30; } return t; }
// the Seal holds its fire (a test of what a step counts, not of dodging): nothing gets its aim settled or a shell off
const holdFire = w => { for (const t of w.sentries) Object.assign(t, { acq: 0, chargeT: 0, lungeN: 0, lobT: 1e9, holdT: 1e9 }); };
// a spot near `at` with a clear line to it
function inSight(w, at, d) {
  for (let a = 0; a < 6.28; a += 0.4) { const s = { x: at.x + Math.cos(a) * d, y: at.y + Math.sin(a) * d }; if (!S.lineBlocked(w.phys, s, at) && !S.walkBlocked(w.phys, s, s)) return s; }
  return { x: at.x + d, y: at.y };
}

test('mission types: nine, five or more of each, every job opens with its verb, and AUTO takes them in turn', () => {
  assert.deepStrictEqual(S.MISSION_TYPES, ['retrieve', 'record', 'hold', 'deliver', 'guard', 'sabotage', 'marked', 'hunt', 'haul']);
  for (const ty of S.MISSION_TYPES) assert.ok(of(ty).length >= 5, `${ty}: ${of(ty).length} missions (want 5+)`);
  assert.ok(MISSIONS.every(m => m.type === S.typeOf(m) && m.desc.startsWith(`${S.MISSION_VERB[m.type]}: `)), 'every job opens with its type: ' + MISSIONS.filter(m => !m.desc.startsWith(`${S.MISSION_VERB[m.type]}: `)).map(m => m.id).join(' '));
  assert.ok(MISSIONS.every(m => m.desc.length <= 80), 'every job fits the board');
  // AUTO: each launch the next type that's on offer, at the tier nearest the rig's
  const offers = S.MISSION_TYPES.flatMap(ty => of(ty).slice(0, 3));
  let last = '';
  const seen = [];
  for (let i = 0; i < 2 * S.MISSION_TYPES.length; i++) { const m = S.autoPick(offers, last, 1); seen.push(m.type); last = m.type; }
  assert.deepStrictEqual(seen, [...S.MISSION_TYPES, ...S.MISSION_TYPES], 'the types take turns, and come round again');
  const some = offers.filter(m => m.type === 'hold' || m.type === 'haul');
  assert.ok(S.autoPick(some, 'hold').type === 'haul' && S.autoPick(some, 'haul').type === 'hold', "a type that isn't on offer is skipped");
  const hauls = of('haul');
  assert.ok(S.autoPick(hauls, '', 2).tier === 2 && S.autoPick(hauls, '', 0).tier === 0, 'of a type, the one at the tier that suits the rig');
});

// a pump house or motor shed with m's part lying at it (one restocks a while after its part is taken)
const stocked = (w, m) => w.contracts.spots[m.at].find(s => w.items.some(it => it.k === 'q' && it.v === m.cargo && Math.hypot(it.x - s.x, it.y - s.y) < 80)) || w.contracts.spots[m.at][0];
test('RETRIEVE: every retrieve mission is got and carried out, and what you carry is a target', () => {
  const w = world({ seed: 41 }), C = w.contracts;
  for (const m of of('retrieve')) {
    const p = go(w, m);
    if (m.at === 'ghost') { const t = until(w, { get cmet() { return p.cargo.includes(m.cargo); } }, 30, () => put(p, C.ghost, 20)); assert.ok(Math.abs(t - m.n) < 0.2, `${m.id}: ${t.toFixed(1)} s beside it for ${m.n}`); }
    else if (m.at === 'vault') {
      const v = C.spots.vault; v.open = false; put(p, v, 30); w.openCrate(v, p); w.update();
      const it = w.items.find(i => i.k === 'q' && i.v === m.cargo); assert.ok(it || p.cargo.includes(m.cargo), `${m.id}: cracking the vault shakes it out`);
      if (it) run(w, 0.5, () => put(p, it));
    } else { w.update(); const at = stocked(w, m); run(w, 2, () => put(p, at)); }
    assert.ok(p.cargo.includes(m.cargo), `${m.id}: got the ${m.cargo}`);
    assert.ok(w.marks.some(k => k.k === 'cargo' && k.v === p.id), `${m.id}: every map shows who carries it`);
    w.extract(p);
    assert.ok(p.jobDone, `${m.id}: carried out, it pays`);
  }
  // the threat: it falls when you go down, and only a rig on the same mission can take it up
  const m = of('retrieve').find(x => x.at === 'pumps'), a = go(w, m), b = go(w, m), c = go(w, S.bountyById('water'));
  w.update(); const at = stocked(w, m); run(w, 2, () => put(a, at));
  assert.ok(a.cargo.includes(m.cargo));
  w.damageRaider(a, 999, b);
  const fell = w.items.find(it => it.k === 'q' && it.v === m.cargo);
  assert.ok(fell && !a.cargo.length, 'going down, it falls with the load');
  run(w, 0.5, () => { put(c, fell); put(b, fell, 400); });
  assert.ok(!c.cargo.includes(m.cargo), 'a rig on another job leaves it lying');
  run(w, 0.5, () => put(b, fell));
  assert.ok(b.cargo.includes(m.cargo), 'a rig on the same one takes it');
  // Carrow Savings cracked by someone else first: the rig after its document finds it in the open vault
  const mv = of('retrieve').find(x => x.at === 'vault'), d = go(w, mv), v = C.spots.vault;
  v.open = false; w.openCrate(v, c); w.update();
  assert.ok(v.open && !w.items.some(i => i.k === 'q' && i.v === mv.cargo), 'a rig on another job cracks the vault: nothing of the contract in it yet');
  run(w, 3, () => put(d, v, 30));
  assert.ok(d.cargo.includes(mv.cargo), `${mv.id}: at the cracked vault, what it's after is there`);
  w.dispose();
});

test('RECORD: every record mission takes its seconds in sight, no more, and only in sight', () => {
  // a city with a sentry of every kind a RECORD step films (which kinds stand in a city is the luck of its seed)
  const kinds = [...new Set(of('record').filter(m => m.at === 'sentry').map(m => m.kind))];
  let w = null;
  for (let seed = 1; seed <= 20 && !w; seed++) {
    const c = world({ seed, withSeal: true });
    if (kinds.every(k => c.sentries.some(s => s.state === 'in' && !s.elite && s.kind === k))) w = c; else c.dispose();
  }
  assert.ok(w, `a city among the first 20 seeds has one of each of ${kinds.join(', ')} to film`);
  const C = w.contracts;
  run(w, 1);
  for (const m of of('record')) {
    const p = go(w, m);
    let other = null;
    if (m.at === 'rig') { other = go(w, S.bountyById(m.side === 'visitor' ? 'water' : 'air'), sideOf(m) === 'visitor' ? 'human' : 'visitor'); }
    const target = () => (m.at === 'ghost' ? C.ghost : m.at === 'warden' ? w.warden : m.at === 'rig' ? other : w.sentries.find(s => s.state === 'in' && !s.elite && s.kind === m.kind));
    assert.ok(target(), `${m.id}: there is one to film`);
    const at = () => { const t = target(); return inSight(w, t, 200); };
    const t = until(w, p, m.n + 10, () => { holdFire(w); if (other) put(other, inSight(w, p, 200)); else { const s = at(); put(p, s); } });
    assert.ok(p.cmet && t >= m.n - 0.1 && t <= m.n + 0.5, `${m.id}: ${t.toFixed(1)} s in sight for ${m.n}`);
    assert.ok(p.jobDone && p.bounty === m.pay / 2, `${m.id}: half pays at once`);
  }
  // a RECORD step on a kind of sentry: the phone is pointed at the nearest one, however far (else there's no telling where to go)
  const hm = of('record').find(m => m.at === 'sentry'), hp = go(w, hm), hound = w.sentries.find(s => s.state === 'in' && !s.elite && s.kind === hm.kind);
  run(w, 0.2, () => { holdFire(w); put(hp, hound, 900); });
  assert.ok(hp.cT && hp.cT.kind === hm.kind && Math.hypot(hp.cT.x - hp.x, hp.cT.y - hp.y) < 1000, `${hm.id}: 900 off, the phone points at the ${hm.kind}`);
  run(w, 0.2, () => { holdFire(w); put(hp, hound, 1e5); });
  assert.ok(hp.cT && hp.cT.kind === hm.kind, `${hm.id}: far off, the phone still points at the nearest ${hm.kind}`);
  // the threat: out of range it doesn't count; on an unhurt step a hit starts it over
  const g = go(w, of('record').find(m => m.at === 'ghost'));
  run(w, 3, () => put(g, C.ghost, 700));
  assert.ok(g.cprog === 0, 'too far off, nothing is recorded');
  const wm = of('record').find(m => m.unhurt), h = go(w, wm);
  run(w, 5, () => { holdFire(w); put(h, inSight(w, w.warden, 200)); });
  assert.ok(h.cprog > 4);
  h.hurtT = w.time; w.update();
  assert.ok(h.cprog === 0, 'unhurt: a hit starts the count over');
  // the Warden's watch is done from out of its sight: a ring past WARDEN.sight that still counts, and bots wait in it
  const ww = S.CONTRACT_STEPS.find(s => s.id === 'watch'), sight = G.TUNE.WARDEN.sight;
  assert.ok(ww.keep > sight && ww.r > ww.keep + 20 && ww.r <= S.VIEW.short / 2, `watch: the ring ${ww.keep}-${ww.r} is past the Warden's sight (${sight}) and on screen`);
  const ring = go(w, ww), out = inSight(w, w.warden, (ww.keep + ww.r) / 2);
  run(w, 3, () => { holdFire(w); put(ring, out); });
  assert.ok(ring.cprog > 2, `watch: from ${Math.round(Math.hypot(out.x - w.warden.x, out.y - w.warden.y))} off, out of its sight, it counts`);
  const goal = C.botGoal(ring);
  assert.ok(goal && goal.stand, 'watch: a bot in the ring with a clear line stays there');
  put(ring, inSight(w, w.warden, 150)); const back = C.botGoal(ring), bd = back && Math.hypot(back.x - w.warden.x, back.y - w.warden.y);
  assert.ok(back && !back.stand && bd > ww.keep && bd < ww.r, `watch: a bot too close backs off into the ring (${bd && bd.toFixed(0)})`);
  w.dispose();
});

test('HOLD: every hold mission takes its seconds at each place, and holding is seen by everyone', () => {
  const w = world({ seed: 42 }), C = w.contracts;
  for (const m of of('hold')) {
    const p = go(w, m), places = C.spots[m.at], each = m.t || 6;
    assert.ok(places.length >= m.n, `${m.id}: the city has ${m.n} ${m.at}`);
    let t = 0;
    for (let k = 0; k < m.n && !p.cmet; k++) {
      const s0 = p.cn;
      t += until(w, { get cmet() { return p.cmet || p.cn > s0; } }, each + 2, () => put(p, places[k]));
      if (k === 0) assert.ok(w.marks.some(x => (x.k === 'relay' || x.k === 'pump' || x.k === 'shed') && x.on) || p.cn === 1, `${m.id}: the place shows held`);
    }
    assert.ok(p.cmet && Math.abs(t - each * m.n) < 0.5, `${m.id}: ${t.toFixed(1)} s for ${m.n} x ${each}`);
  }
  // the threat: a held place shows on every map while you hold it; the same place twice counts once
  const m = of('hold').find(x => x.n >= 2), p = go(w, m), s = C.spots[m.at][0];
  run(w, 1, () => put(p, s));
  const k = { relay: 'relay', pumps: 'pump', sheds: 'shed' }[m.at];
  assert.ok(w.marks.some(x => x.k === k && x.on && Math.hypot(x.x - s.x, x.y - s.y) < 1), 'everyone sees the place is held');
  run(w, (m.t || 6) * 2 + 1, () => put(p, s));
  assert.ok(p.cn === 1 && !p.cmet, 'one place held twice is one place');
  w.dispose();
});

test('HOLD: a pump house hold starts from a step off, keeps counting while you dodge, and the Seal sends packs at it', () => {
  const w = world({ seed: 42, withSeal: true }), C = w.contracts, m = S.contractStep('meters'), p = go(w, m), [a, b] = C.spots.pumps;
  assert.ok(m.t >= 15, `the water table is a long hold (${m.t} s)`);
  const ids = new Set(w.sentries.map(s => s.id));
  run(w, 1, () => { holdFire(w); put(p, a, 90, 0); });
  assert.ok(p.cprog > 0.8, 'standing 90 off the pump house starts the hold');
  run(w, 2, () => { holdFire(w); put(p, a, 0, 140); });
  assert.ok(p.cprog > 2.5, 'drifting out to 140 while dodging keeps it counting');
  const was = p.cprog; run(w, 1, () => { holdFire(w); put(p, a, 400, 0); });
  assert.ok(p.cprog > 0 && p.cprog < was, `stepping right off drains it, slowly (${was.toFixed(1)} -> ${p.cprog.toFixed(1)})`);
  run(w, m.t, () => { holdFire(w); put(p, a, 40, 0); });
  assert.ok(p.cn === 1, 'the first pump house is held');
  assert.ok(w.sentries.some(s => !ids.has(s.id) && s.raid === a), 'the Seal sent a pack at the pump house');
  assert.ok(p.cheld.has(a) && Number.isInteger(a.id) && w.marks.some(x => x.k === 'pump' && x.v === a.id && x.x === a.x), 'the held pump house has an id its mark carries, so the phone can point at the next one');
  run(w, m.t + 1, () => { holdFire(w); put(p, b, 40, 0); });
  assert.ok(p.cmet, 'the second pump house finishes it');
  w.dispose();
});

test('DELIVER: every deliver mission goes in carried and is left in its seconds, and the load can be lost', () => {
  const w = world({ seed: 43 }), C = w.contracts;
  for (const m of of('deliver')) {
    const p = go(w, m);
    assert.ok(p.cargo.includes(m.cargo), `${m.id}: it goes in carrying the ${m.cargo}`);
    const at = m.at === 'wreck' ? C.spots.wreck : m.at === 'crate' ? C.spots.crate : C.spots[m.at][0];
    const t = until(w, p, m.n + 5, () => put(p, at));
    assert.ok(p.cmet && !p.cargo.includes(m.cargo) && Math.abs(t - m.n) < 0.2, `${m.id}: left in ${t.toFixed(1)} s for ${m.n}`);
  }
  // the threat: the load is on every map and falls when you go down; a clean one won't be left with a rig down
  const m = of('deliver').find(x => x.cargo === 'filter'), p = go(w, m), q = go(w, S.bountyById('clear'));
  assert.ok(w.marks.some(x => x.k === 'cargo' && x.v === p.id), 'every map shows who carries it');
  w.damageRaider(p, 999, q);
  assert.ok(w.items.some(it => it.k === 'q' && it.v === 'filter'), 'going down, it falls');
  const cm = of('deliver').find(x => x.clean), c = go(w, cm); c.kills = 1;
  run(w, cm.n + 1, () => put(c, C.spots.wreck));
  assert.ok(!c.cmet, 'clean: not with a rig down');
  w.dispose();
});

test('GUARD: every guard mission takes its seconds by the thing, and the Seal comes for it', () => {
  const w = world({ seed: 44 }), C = w.contracts;
  for (const m of of('guard')) {
    const p = go(w, m);
    if (m.at === 'hauler') { C.hauler.nextT = w.time; w.update(); }
    const site = m.at === 'hauler' ? null : C.spots[m.at][0];
    let shown = false;
    const t = until(w, p, m.n + 5, () => { put(p, site || C.hauler, site ? 0 : 60); shown ||= w.marks.some(x => x.k === (site ? 'ward' : 'hauler')); });
    assert.ok(p.cmet && shown && Math.abs(t - m.n) < 0.5, `${m.id}: ${t.toFixed(1)} s by it for ${m.n}, on every map`);
    if (site) assert.ok(!site.ward.on, `${m.id}: done, the site stops`);
    if (m.at === 'hauler') C.hurtHauler(C.hauler, 1e5, null);
  }
  w.dispose();
  // the threat: packs come at it, their shots hit it hard, and if it goes down the count starts over
  const s = world({ seed: 45, withSeal: true }), CS = s.contracts;
  const m = of('guard').find(x => x.at === 'pumps'), p = go(s, m), site = CS.spots.pumps[0];
  run(s, 25, () => put(p, site, 0, 40));
  const ward = site.ward;
  assert.ok(s.sentries.some(t => t.raid === ward), 'the Seal sends a pack at the running site');
  assert.ok(ward.hp < ward.hpMax || !ward.on, `and wears it down (${Math.round(ward.hp)} of ${ward.hpMax})`);
  const guarding = p.cWard === ward;
  if (ward.on) CS.hurtHauler(ward, 1e5, s.sentries.find(t => t.raid === ward));
  assert.ok(!guarding || s.events.some(e => e[0] === 'w' && e[1] === p.id), 'its guard is told it was wrecked');
  s.update();
  assert.ok(!ward.on && p.cprog < 0.05 && !p.cmet, 'wrecked, the count starts over');
  const q = go(s, m), site2 = CS.spots.pumps[1];
  run(s, 1, () => put(q, site2));
  run(s, 22, () => put(q, site2, 2000));
  assert.ok(!site2.ward.on, 'left with no guard, a site stops');
  // the hauler: while none is on the road, how long till the next one sets out (for the phone of a rig waiting to guard it)
  if (CS.hauler.on) CS.hurtHauler(CS.hauler, 1e5, null);
  CS.hauler.nextT = s.time + 42;
  assert.ok(Math.abs(CS.haulIn - 42) <= 1, `the next hauler is ${CS.haulIn} s off`);
  CS.hauler.nextT = s.time; s.update();
  assert.ok(CS.hauler.on && CS.haulIn === 0, 'on the road: nothing to count down');
  // the city closing: none sets out, so no countdown and no place to wait for one
  CS.hurtHauler(CS.hauler, 1e5, null); CS.hauler.nextT = s.time + 42;
  assert.ok(CS.haulIn > 0 && CS.marks().some(k => k.k === 'haulgate'), 'between runs: a countdown and where it sets out');
  s.evacuate(60);
  assert.ok(CS.haulIn === 0 && !CS.marks().some(k => k.k === 'haulgate'), 'closing: neither');
  s.dispose();
});

// a spot a gun's length from `at`, facing it, with a clear line
const facing = (w, at, d) => { const s = inSight(w, at, d); return { ...s, a: Math.atan2(at.y - s.y, at.x - s.x) }; };
test('SABOTAGE: every sabotage mission is done when its depots fall, and a depot under fire is heard and defended', () => {
  const w = world({ seed: 48 }), C = w.contracts, D = G.CT.DEPOT;
  assert.ok(C.depots.length >= Math.max(...of('sabotage').map(m => m.n || 1)), 'the city has a depot for every one a mission asks for');
  assert.ok(w.marks.filter(k => k.k === 'depot' && k.v === 100).length === C.depots.length, 'every depot is on every map, whole');
  for (const m of of('sabotage')) {
    for (const d of C.depots) if (!d.on) { d.backT = w.time; } w.update();
    const p = go(w, m);
    assert.ok(p.job.at === 'depot', `${m.id}: about the Seal's depots`);
    for (let k = 0; k < (m.n || 1); k++) {
      const d = C.depots.find(x => x.on);
      assert.ok(!p.cmet, `${m.id}: not done before its depot ${k + 1} falls`);
      while (d.on) C.hurtDepot(d, 100, p);
    }
    assert.ok(p.cmet && p.jobDone && p.bounty === m.pay / 2, `${m.id}: done when its ${m.n || 1} depot(s) fall, half paid`);
  }
  w.dispose();

  // in a real fight: a rig's gun takes one down, the Seal hears it and sends packs, and won't fire on its own stores
  const s = world({ seed: 49, withSeal: true }), CS = s.contracts, m = of('sabotage').find(x => (x.n || 1) === 1);
  const p = go(s, m), d = CS.depots[0], spot = facing(s, d, 110), ids = new Set(s.sentries.map(t => t.id));
  let t = 0;
  while (d.on && t < 60) { put(p, spot); p.hp = 100; s.input(p, 'input', { dx: 0, dy: 0, a: spot.a, aiming: true, f: true }); s.update(); t += 1 / 30; }
  assert.ok(!d.on && p.cmet, `a starting gun wrecks a depot from 110 off (${t.toFixed(1)} s)`);
  assert.ok(t > 8 && t < 40, `wrecking one takes a long burst: ${t.toFixed(1)} s`);
  assert.ok(s.sentries.some(x => !ids.has(x.id) && x.pack === d), 'the Seal sent a pack to save it');
  assert.ok(s.items.some(it => it.k === 's' && it.v === D.spill && Math.hypot(it.x - d.x, it.y - d.y) < 60), 'wrecked, it spills its spares');
  assert.ok(s.marks.some(k => k.k === 'depot' && k.x === d.x && k.v === 0), 'and every map shows it down');
  // the Seal doesn't fire on it; a rig on another job gets no credit; two rigs on the step both do
  const d2 = CS.depots[1], hp = d2.hp;
  CS.hurtDepot(d2, 500, s.sentries.find(x => x.state === 'in'));
  assert.ok(d2.hp === hp, 'a sentry shot does it no harm');
  const a = go(s, m), b = go(s, m), c = go(s, S.bountyById('water'));
  CS.hurtDepot(d2, 10, a); CS.hurtDepot(d2, 10, c);
  while (d2.on) CS.hurtDepot(d2, 100, b);
  assert.ok(a.cmet && b.cmet && !c.cmet, 'every rig on the step that hit it is paid; the one on another job, not');
  // the recovery drones restock it
  run(s, D.back + 1);
  assert.ok(d.on && d.hp === d.hpMax && d.col, 'a while later it is restocked, whole');
  s.dispose();
});

test('MARKED: every marked mission is its seconds with the tag unbroken, and the tag puts its carrier on every map', () => {
  const w = world({ seed: 50 }), C = w.contracts, T = G.CT.TAG;
  const lit = () => { for (let i = 0; i < 90 && !w.items.some(it => it.v === 'tag'); i++) { C.tag.nextT = Math.min(C.tag.nextT, w.time); w.update(); } return w.items.find(it => it.k === 'q' && it.v === 'tag'); };   // (light one now)
  for (const m of of('marked')) {
    const p = go(w, m), tag = lit() || w.items.find(it => it.v === 'tag');
    assert.ok(tag && w.marks.some(k => k.k === 'tag'), `${m.id}: a live tag is burning, on every map`);
    run(w, 0.2, () => put(p, tag));
    assert.ok(p.cargo.includes('tag'), `${m.id}: picked up`);
    assert.ok(w.marks.some(k => k.k === 'cargo' && k.v === p.id) && !w.marks.some(k => k.k === 'tag'), `${m.id}: now its carrier is on every map`);
    const t = until(w, p, m.n + 5, () => { p.hp = 100; });
    assert.ok(p.cmet && Math.abs(t - m.n) < 0.5 && p.jobDone, `${m.id}: ${t.toFixed(1)} s with it for ${m.n}`);
    w.extract(p);
  }
  // a rig on another job leaves it lying; dropped, the count starts over, and another rig on a marked step takes it up
  const m = of('marked')[0], a = go(w, m), b = go(w, m), c = go(w, S.bountyById('water'), 'human');
  const tag = lit();
  run(w, 0.3, () => { put(c, tag); put(a, tag, 600); put(b, tag, -600); });
  assert.ok(!c.cargo.includes('tag'), 'a rig on another job leaves it lying');
  run(w, 0.3, () => { put(a, tag); put(b, tag, -600); });
  run(w, m.n / 2, () => { a.hp = 100; });
  assert.ok(a.cargo.includes('tag') && a.cprog > m.n / 2 - 1 && !a.cmet, 'half the count with it');
  w.damageRaider(a, 999, c);
  const fell = w.items.find(it => it.k === 'q' && it.v === 'tag');
  assert.ok(fell && fell.keep && a.cprog === 0, 'downed, it falls where the carrier lay, and the count is gone');
  assert.ok(w.marks.some(k => k.k === 'tag'), 'lying loose, it is on every map again');
  run(w, 0.3, () => put(b, fell));
  assert.ok(b.cargo.includes('tag'), 'another rig on a marked step takes it up');
  // got out with it: the tag leaves the city, and another is lit a while later
  w.extract(b); run(w, 1.5);
  assert.ok(!w.items.some(it => it.v === 'tag') && !C.tag.lit, 'got out with it, no tag burns');
  run(w, T.back + 2);
  assert.ok(w.items.some(it => it.v === 'tag'), `${T.back} s later a new one is lit`);
  // one left lying too long burns out
  const left = w.items.find(it => it.v === 'tag'); run(w, T.life + 2);
  assert.ok(!w.items.includes(left), 'left lying, it burns out');
  w.dispose();

  // the threat: the Seal hears the carrier, and sends packs to hunt it
  const s = world({ seed: 51, withSeal: true }), CS = s.contracts, p = go(s, of('marked').find(x => x.n >= 45));
  CS.tag.nextT = s.time; run(s, 1.1);
  const st = s.items.find(it => it.v === 'tag'); run(s, 0.3, () => put(p, st));
  const ids = new Set(s.sentries.map(t => t.id));
  run(s, T.wave[0] + 1, () => { p.hp = 100; p.ar = 100; });
  assert.ok(s.sentries.some(t => !ids.has(t.id) && t.pack === p), 'the Seal sends a pack at its carrier');
  assert.ok(s.sentries.filter(t => !ids.has(t.id) && t.pack === p).every(t => !t.raid), "the pack hunts the carrier: it doesn't go for anything else");
  s.dispose();
});

test('HUNT: every hunt mission is done the moment its target goes down, and pays half then', () => {
  for (const m of of('hunt')) {
    const w = world({ seed: 1, withSeal: true }); run(w, 1);
    const p = go(w, m);
    if (m.goal === 'kills') for (let i = 0; i < m.n; i++) { const v = go(w, S.bountyById('water'), p.side === 'human' ? 'visitor' : 'human'); w.damageRaider(v, 999, p); }
    else if (m.goal === 'sentries') for (let i = 0; i < m.n; i++) w.damageSentry(w.sentries.find(t => t.state === 'in' && !t.elite), 1e5, p);
    else if (m.goal === 'tagkill') for (let i = 0; i < m.n; i++) { const v = go(w, S.bountyById('water'), p.side === 'human' ? 'visitor' : 'human'); v.cargo.push('tag'); w.damageRaider(v, 999, p); }
    else w.damageSentry(w.warden, 1e6, p);
    assert.ok(p.jobDone && p.bounty >= m.pay / 2, `${m.id}: done on the spot, half paid`);
    w.dispose();
  }
  { // downing a rig that isn't carrying the live tag isn't a tagkill
    const w = world({ seed: 1, withSeal: true }), m = of('hunt').find(x => x.goal === 'tagkill'), p = go(w, m);
    w.damageRaider(go(w, S.bountyById('water'), 'visitor'), 999, p);
    assert.ok(!p.jobDone, `${m.id}: a rig with no tag down is not the job`);
    w.dispose();
  }
  const w = world({ seed: 1, withSeal: true }), m = of('hunt').find(x => x.goal === 'kills' && x.n >= 2), p = go(w, m);
  w.damageRaider(go(w, S.bountyById('water'), 'visitor'), 999, p);
  assert.ok(!p.jobDone, 'one short is not done');
  w.dispose();
});

test('HAUL: every haul mission pays for what you get out, and not for less', () => {
  const w = world({ seed: 46 });
  const cap = p => S.bagCap(p.rigMods) * S.STACK;
  const vaults = w.crates.filter(c => c.vault), crates = w.crates.filter(c => !c.vault);
  const load = (p, m) => {
    if (m.goal === 'full') p.salvage = cap(p);
    else if (m.goal === 'relics') p.relics = ['A DOG TAG'];
    else if (m.goal === 'vaults') for (let i = 0; i < m.n; i++) { vaults[i].open = false; w.openCrate(vaults[i], p); }
    else if (m.goal === 'crates') for (let i = 0; i < m.n; i++) { crates[i].open = false; w.openCrate(crates[i], p); }
    else p.salvage = m.goal === 'fast' ? m.min : m.n;
  };
  for (const m of of('haul')) {
    const p = go(w, m); load(p, m);
    if (m.goal !== 'vaults' && m.goal !== 'crates') { assert.ok(!p.jobDone, `${m.id}: not before you're out`); w.extract(p); }
    assert.ok(p.jobDone, `${m.id}: done`);
  }
  // and not for less: short, hit, a rig down, too late
  const short = go(w, S.bountyById('water')); short.salvage = 100; w.extract(short);
  const hit = go(w, of('haul').find(m => m.goal === 'unhurt')); load(hit, hit.job); hit.log.taken = 10; w.extract(hit);
  const dirty = go(w, of('haul').find(m => m.goal === 'clean')); load(dirty, dirty.job); dirty.kills = 1; w.extract(dirty);
  const late = go(w, of('haul').find(m => m.goal === 'fast')); load(late, late.job); late.log.t0 = w.time - late.job.n - 5; w.extract(late);
  assert.ok(![short, hit, dirty, late].some(p => p.jobDone), 'short, hit, with a rig down, or late: not done');
  w.dispose();
});

test("the Warden's missions are only on offer while it's in the city", () => {
  const w = world({ seed: 7, withSeal: true, bots: 0 }), warden = w.warden;
  const hunt = S.BOUNTIES.human.find(b => b.goal === 'warden'), watch = S.CONTRACT_STEPS.find(s => s.at === 'warden');
  assert.ok(warden && S.needsWarden(hunt) && S.needsWarden(watch) && !MISSIONS.filter(m => m !== hunt && m !== watch && m.goal !== 'warden' && m.at !== 'warden').some(S.needsWarden), 'the hunt and the watch need the Warden, nothing else does');
  assert.ok(w.wardenBack === 0, 'while it\'s out there is no countdown');
  const up = w.addPlayer('Up', false, [['side', { id: 'visitor' }], ['job', { id: watch.id }]]); w.input(up, 'launch', {}); w.update();
  assert.ok(up.job === watch, 'with the Warden out, the watch launches as picked');
  w.damageSentry(warden, 1e6, null); w.update();
  assert.ok(!w.warden && w.wardenBack > 0 && w.wardenBack <= G.TUNE.WARDEN_BACK, `downed, it's back in ${w.wardenBack} s`);
  for (const [side, m] of [['visitor', watch], ['human', S.BOUNTIES.human.find(b => b.goal === 'warden')]]) {
    const p = w.addPlayer(`Down${side}`, false, [['side', { id: side }], ['job', { id: m.id }]]); w.input(p, 'launch', {}); w.update();
    assert.ok(p.state === 'in' && p.job && !S.needsWarden(p.job), `with it down, ${m.id} launches as something else (${p.job && p.job.id})`);
  }
  // bots pick from the same board: none takes a Warden mission while it's down
  const bw = world({ seed: 7, withSeal: true, bots: 30 }); bw.damageSentry(bw.warden, 1e6, null);
  const jobs = []; run(bw, 40, () => { for (const p of Object.values(bw.players)) if (p.bot && p.state === 'in' && p.job && !jobs.includes(p)) jobs.push(p); });
  assert.ok(jobs.length > 10 && !jobs.some(p => S.needsWarden(p.job)), `${jobs.length} bots launched, none on a Warden mission`);
  w.dispose(); bw.dispose();
});

test("a part carried for one person's errand is spoken for, and a favor carried in shows on no one's map", () => {
  const w = world({ seed: 47 }), C = w.contracts;
  const pump = S.contractStep('pump'), nell = S.contractStep('births_2');
  for (const m of [nell, pump]) {
    const p = go(w, m), before = C.shared.pump;
    w.update(); const at = stocked(w, m); run(w, 2, () => put(p, at));
    assert.ok(p.cargo.includes('impeller'), `${m.id}: got the impeller`);
    w.extract(p);
    assert.ok(p.jobDone && C.shared.pump === before + (m === pump ? 1 : 0), `${m.id}: ${m === pump ? 'counts toward Purifier 4' : "goes to Nell's birth room, not Purifier 4"}`);
  }
  for (const id of ['cord', 'knot', 'thread', 'ninth_2']) {
    const m = S.contractStep(id), p = go(w, m);
    assert.ok(p.cargo.includes(m.cargo) && S.CARGO[m.cargo].quiet && !w.marks.some(k => k.k === 'cargo' && k.v === p.id), `${id}: the ${m.cargo} is carried, and not on the map`);
  }
  w.dispose();
});

test("a shot that lands after its shooter went down still names it, not THE CITY", () => {
  const w = world({ seed: 3 }), a = go(w, S.bountyById('water'), 'human'), b = go(w, S.bountyById('air'), 'visitor');
  w.damageRaider(a, 999, b);   // (a is down: its last shot is still in the air)
  w.damageRaider(b, 999, null, 1, a);
  assert.ok(b.state === 'dead' && b.killer === a.name, `downed by ${b.killer}`);
  w.dispose();
});
