// What the live server does all day without a restart: nothing it makes along the way may pile up.
// Run: npm test
import { test } from 'node:test';
import assert from 'node:assert';
import * as Recast from 'recast-navigation';
import * as G from '../src/server/world/index.js';
import { WorldRoom } from '../src/server/room.js';

await G.init();
test('rigs and sentries coming and going from the crowd leave nothing behind in WebAssembly', () => {
  const { Module } = Recast.Raw, made = Module.getCache(Module.dtCrowdAgentParams), count = () => Object.keys(made).length;
  const w = G.createWorld({ seed: 11, size: 4000, bots: 0, withSeal: false }); w.start();
  const p = w.addPlayer('A', false); p.build = '';
  const cycle = () => { w.deploy(p); w.update(); w.extract(p); w.update(); };   // into the field (and the crowd), and out again
  cycle();
  const before = count();
  for (let i = 0; i < 20; i++) cycle();
  assert.strictEqual(count(), before);
  w.dispose();
});

test('a phone that drops before it finished joining is no unhandled error', async () => {
  const lost = [], on = e => lost.push(e);
  process.on('unhandledRejection', on);
  const room = { world: { input() {} }, roomId: 'r', allowReconnection: () => Promise.reject(new Error('not joined')) };
  WorldRoom.prototype.onDrop.call(room, { userData: { p: { state: 'spec' } } });
  await new Promise(ok => setTimeout(ok, 20));
  process.off('unhandledRejection', on);
  assert.deepStrictEqual(lost, []);
});
