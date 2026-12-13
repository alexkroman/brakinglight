// Mission play test: whole cities of bots, the Seal awake, with a few bots pinned to one mission each life and the rest
// playing as they like. For each mission: how many of the pinned lives got it done, how long it took, how many got out,
// and what the city did about it (depots wrecked, packs the Seal sent, tags picked up and carriers downed, and by whom).
// A mission that's never done, done in a few seconds, or a death sentence shows up here before a person plays it.
//
//   node tools/missions.js [--ids shelf,racks,lit,burn,ear,putout,haul,meters] [--seeds 4] [--mins 5] [--pinned 5] [--rigs 20] [--with lit]
// --with: as many bots again pinned to this mission too (a HUNT for the tag's carrier wants carriers in the city)
import { parseArgs } from 'node:util';
import * as G from '../src/server/world/index.js';
import * as S from '../src/shared/sim.js';
import { pct } from './stats.js';

const { values: cli } = parseArgs({ options: {
  ids: { type: 'string', default: 'shelf,racks,fewer,lit,burn,longlight,ear,spares,putout,haul,meters' },
  seeds: { type: 'string', default: '4' }, mins: { type: 'string', default: '5' }, pinned: { type: 'string', default: '5' }, rigs: { type: 'string', default: '20' }, with: { type: 'string', default: '' },
} });
const WITH = cli.with ? S.bountyById(cli.with) : null, IDS = cli.ids.split(','), SEEDS = +cli.seeds, SECS = +cli.mins * 60, PINNED = +cli.pinned, RIGS = +cli.rigs;
await G.init();
const r1 = n => (Number.isFinite(n) ? n.toFixed(1) : '-');

function play(id, seed) {
  const job = S.bountyById(id); if (!job) throw new Error(`no mission ${id}`);
  const w = G.createWorld({ seed, bots: RIGS, withSeal: true }); w.start();
  const C = w.contracts, out = { lives: [], doneAt: [], wrecked: 0, packs: 0, pickups: 0, carrierDown: { rig: 0, seal: 0 }, carried: [] };
  let pinned = 0, carrier = null, carryT = 0;
  const depotsOn = () => C.depots.filter(d => d.on).length;
  let on = depotsOn(), seen = new Set(w.sentries.map(t => t.id));
  for (let i = 0; w.time < SECS; i++) {
    for (const p of Object.values(w.players)) if (p.bot && p.forceJob === undefined) p.forceJob = pinned < PINNED ? job : WITH && pinned < 2 * PINNED ? WITH : null, pinned++;
    w.update();
    for (const p of Object.values(w.players)) if (p.forceJob === job && p.state === 'in' && p.jobDone && p.log && p.doneAt === undefined) { p.doneAt = w.time - p.log.t0; out.doneAt.push(p.doneAt); }
    for (const p of Object.values(w.players)) if (p.state !== 'in') p.doneAt = undefined;
    const n = depotsOn(); if (n < on) out.wrecked += on - n; on = n;
    for (const t of w.sentries) if (!seen.has(t.id)) { seen.add(t.id); if (t.pack && typeof t.pack === 'object' && (t.pack.depot || t.pack.cargo)) out.packs++; }
    const c = C.tagCarrier();
    if (c !== carrier) {
      if (carrier) { out.carried.push(carryT); if (carrier.state !== 'in') out.carrierDown[carrier.killerId ? 'rig' : 'seal']++; }
      if (c) out.pickups++;
      carrier = c; carryT = 0;
    }
    if (carrier) carryT += 1 / 30;
    for (const l of w.takeLives()) if (l.job === id) out.lives.push(l);
  }
  w.dispose();
  return out;
}

console.log(`${SEEDS} cities x ${SECS / 60} min, ${RIGS} rigs, ${PINNED} pinned to the mission, the Seal awake\n`);
console.log('mission      type      lives  done   out    done-at s (p25/p50/p75)  depots  packs  tags  carried s (p50/max)  carriers down (rig/seal)');
for (const id of IDS) {
  const all = { lives: [], doneAt: [], wrecked: 0, packs: 0, pickups: 0, carrierDown: { rig: 0, seal: 0 }, carried: [] };
  for (let s = 1; s <= SEEDS; s++) {
    const o = play(id, s * 7 + 3);
    all.lives.push(...o.lives); all.doneAt.push(...o.doneAt); all.wrecked += o.wrecked; all.packs += o.packs; all.pickups += o.pickups; all.carried.push(...o.carried);
    all.carrierDown.rig += o.carrierDown.rig; all.carrierDown.seal += o.carrierDown.seal;
  }
  const L = all.lives, done = L.filter(l => l.jobDone).length, outN = L.filter(l => l.outcome === 'out').length, j = S.bountyById(id);
  const d = all.doneAt.sort((a, b) => a - b), cr = all.carried.sort((a, b) => a - b);
  console.log(`${id.padEnd(12)} ${j.type.padEnd(9)} ${String(L.length).padStart(5)}  ${String(Math.round(100 * done / Math.max(1, L.length))).padStart(3)}%  ${String(Math.round(100 * outN / Math.max(1, L.length))).padStart(3)}%   ${[pct(d, 0.25), pct(d, 0.5), pct(d, 0.75)].map(r1).join(' / ').padEnd(22)}  ${String(all.wrecked).padStart(6)}  ${String(all.packs).padStart(5)}  ${String(all.pickups).padStart(4)}  ${(r1(pct(cr, 0.5)) + ' / ' + r1(cr[cr.length - 1])).padEnd(20)} ${all.carrierDown.rig} / ${all.carrierDown.seal}`);
}
