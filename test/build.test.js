import { test } from 'node:test';
import { deepEqual, equal } from 'node:assert/strict';
import { abilitySteps, emptyBuild, estimatePurchases, readShare, shareHash } from '../public/build.js';

test('shared builds preserve Unicode and keep entries removed by later patches', () => {
  const build = emptyBuild({ id: 7, name: 'Wraith' });
  build.name = 'Rôdeur';
  build.notes = 'Timing 🕒';
  build.stages[0].push({ id: 11, name: 'Old item' });
  deepEqual(readShare(shareHash(build)), build);
  equal(readShare('#build=invalid'), null);
  const estimate = estimatePurchases(build.stages, new Map());
  equal(estimate.missing, 1);
  equal(estimate.total, 0);
});

test('existing components are credited across stages and consumed only once', () => {
  const items = new Map([
    [1, { cost: 800, components: [] }],
    [2, { cost: 1600, components: [1] }],
    [3, { cost: 3200, components: [2] }],
    [4, { cost: 3200, components: [1] }]
  ]);
  const estimate = estimatePurchases([[{ id: 1 }], [{ id: 3 }], [{ id: 4 }]], items);
  deepEqual(estimate.subtotals, [800, 2400, 3200]);
  equal(estimate.total, 6400);
});

test('ability order tolerates removed abilities and reduced rank counts', () => {
  const standard = { id: 1, ranks: ['first'] };
  const trained = { id: 2, startTrained: true, ranks: ['first'] };
  const order = [{ id: 1 }, { id: 9 }, { id: 2 }, { id: 1 }, { id: 1 }];
  deepEqual(abilitySteps(order, [standard, trained]).map((step) => step.label),
    ['Unlock', 'Unavailable', 'Rank 1', 'Rank 1', 'Unavailable']);
});
