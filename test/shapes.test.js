// Every field a rig or a sentry gets is declared in RIG_SHAPE / SENTRY_SHAPE (world/index.js), so they all share one
// hidden class in V8. A field added somewhere without being declared there still works, but slowly: this plays a
// bot world and a crowd of people a few minutes and names any such field
import { test } from 'node:test';
import assert from 'node:assert';
import * as G from '../src/server/world/index.js';

test('rigs and sentries get no field that RIG_SHAPE / SENTRY_SHAPE leave out', async () => {
  await G.init();
  const rig = new Set(Object.keys(G.RIG_SHAPE)), sentry = new Set(Object.keys(G.SENTRY_SHAPE)), extra = { rig: new Set(), sentry: new Set() };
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
  assert.deepStrictEqual([...extra.rig], [], `add these to RIG_SHAPE in world/index.js: ${[...extra.rig].join(' ')}`);
  assert.deepStrictEqual([...extra.sentry], [], `add these to SENTRY_SHAPE in world/index.js: ${[...extra.sentry].join(' ')}`);
});
