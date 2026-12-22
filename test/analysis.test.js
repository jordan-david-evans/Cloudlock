import { test } from 'node:test';
import assert from 'node:assert/strict';
import { abilityNumbers, calculateStats, investmentAt } from '../public/analysis.js';
import { estimatePurchases, placePurchase } from '../public/build.js';

const modifier = (key, amount, section = 'innate') => ({ key, modifier: key, amount, section });
const item = (id, category, cost, components = [], stats = []) => ({ id, category, cost, components, stats });
const hero = {
  base: { max_health: 700, max_move_speed: 7, sprint_speed: 1.2 },
  weapon: { bullet_damage: 10, shots_per_second: 8, bullets: 1, clip_size: 32, reload_duration: 2 },
  scale: { ESprintSpeed: 0.05 },
  levels: [{ level: 1, souls: 0 }, { level: 2, souls: 200, boon: true }, { level: 3, souls: 500, boon: true }],
  boons: { BASE_HEALTH_FROM_LEVEL: 30, BASE_BULLET_DAMAGE_FROM_LEVEL: 1, TECH_POWER: 2 },
  investments: {
    weapon: [{ souls: 800, bonus: 9 }, { souls: 1600, bonus: 12 }],
    vitality: [{ souls: 800, bonus: 9 }],
    spirit: [{ souls: 800, bonus: 7 }]
  }
};

test('a cross-category upgrade transfers investment and removes the earlier stats', () => {
  const health = item(1, 'vitality', 800, [], [modifier('HEALTH_MAX', 210)]);
  const weapon = item(2, 'weapon', 1600, [1], [modifier('FIRE_RATE', 25, 'active')]);
  const items = new Map([[1, health], [2, weapon]]);
  const stages = [[{ id: 1 }], [{ id: 2 }], []];
  const { snapshots, purchases } = estimatePurchases(stages, items);
  assert.deepEqual(snapshots.map((phase) => [phase.total, phase.owned]), [[800, [1]], [1600, [2]], [1600, [2]]]);
  assert.equal(purchases.get(2).discount, 800);
  assert.deepEqual(investmentAt(hero, [weapon]).map((track) => track.spent), [1600, 0, 0]);
  assert.ok(Math.abs(calculateStats(hero, [health]).values.health - 973) < 1e-8);
  const after = calculateStats(hero, [weapon]);
  assert.equal(after.values.health, 700);
  assert.equal(after.values.fireRate, 0);
  assert.equal(after.unmodeled[0].extra[0].amount, 25);
  assert.ok(placePurchase(stages, { id: 2 }, 0, 0));
  assert.equal(estimatePurchases(stages, items).purchases.get(2).discount, 0);
});

test('earned souls, flat health and spirit scale use the hero data independently of spend', () => {
  const health = item(1, 'vitality', 800, [], [modifier('HEALTH_MAX', 210), modifier('BULLET_ARMOR_DAMAGE_RESIST', 20)]);
  const spirit = item(2, 'spirit', 800, [], [modifier('TECH_POWER', 10), modifier('BULLET_ARMOR_DAMAGE_RESIST', 20)]);
  const built = calculateStats(hero, [health, spirit], 500);
  assert.equal(built.level.level, 3);
  assert.equal(built.values.spirit, 21);
  assert.ok(Math.abs(built.values.health - (760 * 1.09 + 210)) < 1e-8);
  assert.ok(Math.abs(built.values.bulletResist - 36) < 1e-8);
  assert.ok(Math.abs(built.values.sprint - 9.25) < 1e-8);
});

test('ability ranks alter the property and spirit coefficient once', () => {
  const ability = { stats: [{ key: 'Damage', amount: 50, coefficient: 0.5, scale: 'ETechPower' }],
    rankChanges: [[{ key: 'Damage', type: 'EAddToBase', bonus: 30 }],
      [{ key: 'Damage', type: 'EAddToScale', bonus: 0.5 }]] };
  assert.equal(abilityNumbers(ability, 0, { spirit: 20 })[0].estimate, 60);
  assert.equal(abilityNumbers(ability, 2, { spirit: 20 })[0].estimate, 100);
});

test('multiply upgrades read base bonuses as percentages and scale bonuses as factors', () => {
  const upgraded = (stat, ...changes) => abilityNumbers({ stats: [{ key: 'Value', ...stat }],
    rankChanges: [changes.map(([type, bonus]) => ({ key: 'Value', type, bonus }))] }, 1, { spirit: 100 })[0].estimate;
  const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-8, `${actual} should be ${expected}`);
  const spirit = { coefficient: 0.13, scale: 'ETechPower' };
  // Lash's Ground Strike: "Damage Per Meter +120%".
  close(upgraded({ amount: 5.5 }, ['EMultiplyBase', 120]), 12.1);
  // Baba's Brew: "+33.33% Brew Effectiveness", on a silence and on damage that also scales with spirit.
  close(upgraded({ amount: 2.75 }, ['EMultiplyBase', 33.33]), 3.666575);
  close(upgraded({ amount: 12, ...spirit }, ['EMultiplyBase', 33.33], ['EMultiplyScale', 1.3333]), 15.9996 + 17.3329);
  // A scale bonus is already a factor, and zero removes the scaling.
  close(upgraded({ amount: 12, ...spirit }, ['EMultiplyScale', 1.15]), 12 + 14.95);
  close(upgraded({ amount: 12, ...spirit }, ['EMultiplyScale', 0]), 12);
});
