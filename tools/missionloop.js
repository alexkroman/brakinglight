// Missions and the loop: do bots out on missions make a run more interesting for everyone else in the city?
//
// The same city twice (same seed, same number of bots): once with bots taking missions the way they do in the game, once
// with none of them on one. In both, some of the bots are probes: they never take a mission, they just play their
// style (loot, fight, get out), like a player who skips the board. The only thing that differs between the two cities
// is what the *other* bots are doing, so what changes in the probes' runs is what the missions bring to the city.
//
// What a probe's run is scored on (per run, from its launch to its getting out or going down):
//  - met: other rigs that came on screen, a minute
//  - fights: exchanges with other rigs (a hit either way, 3 s of quiet ends one), a minute
//  - places: districts walked through
//  - lull: the longest stretch with nobody on screen and no shot landing either way, as a share of the run
//  - beats: how many kinds of thing happened (a rig on screen, a fight with a rig, a fight with the Seal, a crate opened,
//    the hauler on screen, a new district): variety, not volume. (Meeting a rig on its mission isn't one of them: it
//    can't happen in the city without missions, so it would count for them by definition. That's `crossed`.)
//  - crossed: whether it ran into someone else's mission (a rig still on its job came on screen)
// and the missions themselves are checked for spread: how many mission types the probes crossed, and whether one place
// draws more of the rigs than it does without missions (missions that pile everyone into one spot are a hotspot, not a loop).
//
// Run: node tools/missionloop.js [minutes] [seeds]      (the numbers test/missionloop.test.js checks)
import { pathToFileURL, fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';
import os from 'node:os';
import { simulate } from './balance.js';
import * as S from '../src/shared/sim.js';
import { avg } from './stats.js';

const HZ = 30;
const NEAR = Math.min(S.VIEW.short, S.VIEW.long) / 2;   // a rig this close is on screen on every device (as tools/balance.js)
export const isProbe = b => b.id % 4 === 0;   // a quarter of the bots: never on a mission, in both cities

// one city: every probe run's score, and where the rigs on missions stood
export async function measure({ minutes = 8, seed = 1, missions = true, warmup = 150, size, rigs } = {}) {
  const runs = [], live = {}, crossedTypes = {}, spots = {};
  const botJobs = missions ? b => !isProbe(b) : false;
  let tick = 0;
  const close = (r, t) => { r.lull = Math.max(r.lull, t - r.quiet); r.life = t - r.t0; if (r.life >= 20) runs.push(r); };
  await simulate({ minutes, seed, size, rigs, warmup, botJobs }, {
    step(g, on) {
      const t = g.time, ps = g.players;
      // runs start and end
      for (const p of Object.values(ps)) {
        if (!p.bot || !isProbe(p)) continue;
        const r = live[p.id];
        if (p.state === 'in' && !r && on) live[p.id] = { t0: t, quiet: t, lull: 0, met: new Set(), fights: 0, fightT: -9, places: new Set([g.districtAt(p)]), beats: new Set(), crossed: new Set(), crates: p.log ? p.log.crates : 0 };
        else if (p.state !== 'in' && r) { close(r, t); delete live[p.id]; }
      }
      for (const id in live) if (!ps[id]) { close(live[id], t); delete live[id]; }   // (gone from the city)
      // shots landing: a fight with a rig, or with the Seal
      for (const e of g.events) {
        if (e[0] !== 'h') continue;
        for (const [me, them] of [[e[4], e[3]], [e[3], e[4]]]) {
          const r = live[me]; if (!r) continue;
          r.quiet = t;
          const o = ps[them];
          if (o && o.state !== undefined && !o.sentry && !o.hauler) { if (t - r.fightT > 3) r.fights++; r.fightT = t; r.beats.add('fight'); }
          else r.beats.add('seal');
        }
      }
      if (++tick % HZ) return;
      // once a second: who's on screen, where it is
      const field = Object.values(ps).filter(p => p.state === 'in');
      if (on) for (const p of field) { const k = g.districtAt(p); spots[k] = (spots[k] || 0) + 1; }   // where the rigs are
      const hauler = g.marks.find(m => m.k === 'hauler') || null;
      for (const id in live) {
        const r = live[id], p = ps[id]; if (!p || p.state !== 'in') continue;
        r.places.add(g.districtAt(p));
        if (r.places.size > 1) r.beats.add('district');
        if (p.log && p.log.crates > r.crates) r.beats.add('crate');
        let seen = false;
        for (const o of field) {
          if (o === p || Math.hypot(o.x - p.x, o.y - p.y) > NEAR) continue;
          seen = true; r.met.add(o.id); r.beats.add('rig');
          if (o.job && !o.jobDone) { r.crossed.add(o.job.type || S.typeOf(o.job)); r.beats.add('mission'); }
        }
        if (hauler && Math.hypot(hauler.x - p.x, hauler.y - p.y) < NEAR) r.beats.add('hauler');
        if (seen) r.quiet = t;
        else r.lull = Math.max(r.lull, t - r.quiet);
      }
    },
  });
  for (const r of runs) for (const ty of r.crossed) crossedTypes[ty] = (crossedTypes[ty] || 0) + 1;
  return { runs: runs.map(r => ({ life: r.life, met: r.met.size / (r.life / 60), fights: r.fights / (r.life / 60), places: r.places.size, lull: r.lull / r.life, beats: [...r.beats].filter(b => b !== 'mission').length, crossed: r.crossed.size > 0, kinds: [...r.beats] })), crossedTypes, spots };
}

// one city in a process of its own (the cities are independent: compare() runs them side by side, a core each)
const SELF = fileURLToPath(import.meta.url);
const inChild = (seed, missions, minutes) => new Promise((ok, fail) =>
  execFile(process.execPath, [SELF, '--one', seed, missions ? 1 : 0, minutes], { maxBuffer: 1 << 24 }, (err, out) => (err ? fail(err) : ok(JSON.parse(out)))));
async function pool(jobs, n) {   // run the jobs (functions giving promises) n at a time, results in order
  const out = new Array(jobs.length); let next = 0;
  await Promise.all(Array.from({ length: Math.min(n, jobs.length) }, async () => { while (next < jobs.length) { const i = next++; out[i] = await jobs[i](); } }));
  return out;
}

// the two cities over several seeds, boiled down to what the test checks
export async function compare({ minutes = 8, seeds = [1, 2], procs = os.availableParallelism() } = {}) {
  const jobs = [true, false].flatMap(missions => seeds.map(seed => () => inChild(seed, missions, minutes).then(m => ({ missions, ...m }))));
  const cities = await pool(jobs, procs);
  const side = missions => {
    const all = { runs: [], crossedTypes: {}, spots: {} };
    for (const m of cities.filter(c => c.missions === missions)) {
      all.runs.push(...m.runs);
      for (const [k, v] of Object.entries(m.crossedTypes)) all.crossedTypes[k] = (all.crossedTypes[k] || 0) + v;
      for (const [k, v] of Object.entries(m.spots)) all.spots[k] = (all.spots[k] || 0) + v;
    }
    const R = all.runs, share = f => R.filter(f).length / Math.max(1, R.length);
    const spotTot = Object.values(all.spots).reduce((a, b) => a + b, 0);
    return {
      n: R.length, met: avg(R.map(r => r.met)), fights: avg(R.map(r => r.fights)), places: avg(R.map(r => r.places)),
      lull: avg(R.map(r => r.lull)), beats: avg(R.map(r => r.beats)), crossed: share(r => r.crossed),
      kinds: Object.fromEntries(['rig', 'fight', 'seal', 'crate', 'hauler', 'district'].map(k => [k, share(r => r.kinds.includes(k))])),
      crossedTypes: all.crossedTypes, topSpot: spotTot ? Math.max(...Object.values(all.spots)) / spotTot : 0,
    };
  };
  return { on: side(true), off: side(false) };
}

export function report({ on, off }) {
  const f = v => (typeof v === 'number' ? v.toFixed(2) : v);
  const rows = [['probe runs', 'n'], ['rigs met / min', 'met'], ['fights / min', 'fights'], ['districts walked', 'places'], ['longest lull (share of run)', 'lull'], ['kinds of beat', 'beats'], ['crossed a mission', 'crossed']];
  return [
    `${'probe runs (bots that never take a mission)'.padEnd(36)}  missions on   missions off`,
    ...rows.map(([name, k]) => `${name.padEnd(36)}  ${f(on[k]).padStart(11)}  ${f(off[k]).padStart(13)}`),
    `runs with each kind of beat (on / off): ${Object.keys(on.kinds).map(k => `${k} ${(100 * on.kinds[k]).toFixed(0)}/${(100 * off.kinds[k]).toFixed(0)}%`).join(', ')}`,
    `mission types crossed: ${Object.entries(on.crossedTypes).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', ') || 'none'}`,
    `busiest district's share of the rigs in the field: ${(100 * on.topSpot).toFixed(0)}% with missions, ${(100 * off.topSpot).toFixed(0)}% without`,
  ];
}

if (import.meta.url === pathToFileURL(process.argv[1]).href && process.argv[2] === '--one') {
  const [seed, missions, minutes] = process.argv.slice(3).map(Number);
  process.stdout.write(JSON.stringify(await measure({ seed, missions: !!missions, minutes })));
} else if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const minutes = +(process.argv[2] || 8), nSeeds = +(process.argv[3] || 2);
  console.log(report(await compare({ minutes, seeds: Array.from({ length: nSeeds }, (_, i) => i + 1) })).join('\n'));
}
