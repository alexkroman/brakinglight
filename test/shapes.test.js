// Every field a rig or a sentry gets is set in its constructor (world/units.js), so they all share one hidden class
// in V8. A field first set anywhere else still works, but slowly: this plays a bot world and a crowd of people a few
// minutes and names any such field
import { test } from 'node:test';
import assert from 'node:assert';
import * as G from '../src/server/world/index.js';
import { Rig, Sentry } from '../src/server/world/units.js';

test('rigs and sentries get no field that their constructors leave out', async () => {
  await G.init();
  const rig = new Set(Object.keys(new Rig(1, '', false, '', {}, '', '', null))), sentry = new Set(Object.keys(new Sentry(60000, false, 'watcher', '', { x: 0, y: 0 }, null, {}, 1, 0))), extra = { rig: new Set(), sentry: new Set() };
  const look = g => {
    for (const p of Object.values(g.players)) for (const k in p) if (!rig.has(k)) extra.rig.add(k);
    for (const t of g.sentries) for (const k in t) if (!sentry.has(k)) extra.sentry.add(k);
  };
  // bots only (their minds), then people (launching, shooting, dying, launching again) with few bots left
  for (const [bots, people] of [[G.TUNE.RIGS, 0], [G.TUNE.LIVE_RIGS, 40]]) {
    const g = G.createWorld({ seed: 11, bots }); g.start();
    const ps = Array.from({ length: people }, (_, i) => g.addPlayer('TEST', false, [['side', { id: i % 2 ? 'human' : 'visitor' }]]));
    for (let k = 0; k < 30 * 60 * 4; k++) {
      for (const p of ps) {
        if (k % 60 === 0 && p.state !== 'in') g.input(p, 'launch', {});
        g.input(p, 'input', { dx: Math.cos(k / 70 + p.id), dy: Math.sin(k / 70 + p.id), a: k / 20, aiming: true, f: k % 3 === 0 });
      }
      g.update();
      if (k % 30 === 0) look(g);
    }
    g.dispose();
  }
  assert.deepStrictEqual([...extra.rig], [], `set these in Rig's constructor (world/units.js): ${[...extra.rig].join(' ')}`);
  assert.deepStrictEqual([...extra.sentry], [], `set these in Sentry's constructor (world/units.js): ${[...extra.sentry].join(' ')}`);
});
