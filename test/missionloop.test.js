// Missions and the loop (tools/missionloop.js): with bots out on missions of every type, is a run more interesting
// for someone who isn't on one than in the same city where no bot takes a mission? The probes are bots that never take
// a mission, in both cities, so what changes for them is what the others' missions bring to the city.
// As in test/balance.test.js, two kinds of check:
//  - guardrails (plain tests): missions reach the other players at all, and don't make their runs emptier. Past these
//    the missions are working against the loop, and CI fails.
//  - targets (marked TODO): missions make the loop better, not just no worse. One that misses is listed as a TODO with
//    its numbers, without failing CI; once tuning brings it inside, take the todo off so it stays there.
// Run: npm test   (the numbers alone: npm run missionloop)
import { test } from 'node:test';
import assert from 'node:assert';
import * as M from '../tools/missionloop.js';

// (one city at a time: the test files already run side by side, and more would crowd the ones that time the world's steps)
const { on, off } = await M.compare({ minutes: 8, seeds: [1, 2, 3, 4], procs: 1 });
console.log(M.report({ on, off }).map(l => '# ' + l).join('\n'));

const f = v => v.toFixed(2);
const target = (name, fn) => test(name, { todo: 'a target the game does not hit yet' }, () => {
  const miss = []; fn((ok, why) => ok || miss.push(why)); assert.ok(!miss.length, miss.join('; '));
});

test('enough probe runs in both cities to compare', () => {
  assert.ok(on.n >= 30 && off.n >= 30, `probe runs: ${on.n} with missions, ${off.n} without (want 30+ each)`);
});

test("other people's missions reach you: most runs cross one, of several types", () => {
  assert.ok(on.crossed >= 0.4, `${(100 * on.crossed).toFixed(0)}% of runs crossed a rig on its mission (want 40%+)`);
  const types = Object.keys(on.crossedTypes);
  assert.ok(types.length >= 3, `mission types crossed: ${types.join(' ') || 'none'} (want 3+)`);
});

test("missions don't empty the city around you: about as many rigs, fights and as short lulls", () => {
  assert.ok(on.met >= 0.8 * off.met, `rigs met a minute: ${f(on.met)} with missions, ${f(off.met)} without`);
  assert.ok(on.fights >= 0.6 * off.fights, `fights a minute: ${f(on.fights)} with missions, ${f(off.fights)} without`);
  assert.ok(on.lull <= off.lull + 0.08, `longest lull: ${f(on.lull)} of a run with missions, ${f(off.lull)} without`);
  assert.ok(on.beats >= off.beats - 0.5, `kinds of beat: ${f(on.beats)} with missions, ${f(off.beats)} without`);
});

test("missions don't pile everyone into one place", () => {
  assert.ok(on.topSpot <= off.topSpot + 0.1, `the busiest district holds ${(100 * on.topSpot).toFixed(0)}% of the rigs with missions, ${(100 * off.topSpot).toFixed(0)}% without`);
});

target("missions make your run more interesting: more rigs met, more fights, more kinds of thing, shorter lulls", ok => {
  ok(on.met >= 1.1 * off.met, `rigs met a minute: ${f(on.met)} with missions, ${f(off.met)} without (want 10%+ more)`);
  ok(on.fights >= off.fights, `fights a minute: ${f(on.fights)} with missions, ${f(off.fights)} without (want no fewer)`);
  ok(on.beats >= off.beats + 0.25, `kinds of beat: ${f(on.beats)} with missions, ${f(off.beats)} without (want 0.25+ more)`);
  ok(on.lull <= off.lull - 0.03, `longest lull: ${f(on.lull)} of a run with missions, ${f(off.lull)} without (want 3 points shorter)`);
});
