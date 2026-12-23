import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cheapestMatch, itemValues } from '../src/value.js';

const offer = (name, cost, stats) => ({ item: { name }, cost, stats });
const stat = (modifier, amount, extra = {}) => ({ key: modifier, label: modifier, modifier, section: 'innate', amount, ...extra });
const item = (name, cost, ...stats) => ({ name, cost, stats, effects: [] });

test('the cheapest match uses a bundle when it beats buying each stat alone', () => {
  const offers = [offer('Health', 800, { hp: 100 }), offer('Spirit', 800, { sp: 10 }), offer('Both', 1000, { hp: 100, sp: 10 })];
  const both = cheapestMatch({ hp: 100, sp: 10 }, offers);
  assert.equal(Math.round(both.cost), 1000);
  assert.deepEqual(both.mix.map((entry) => entry.item.name), ['Both']);
  const mostlyHealth = cheapestMatch({ hp: 300, sp: 10 }, offers);
  assert.equal(Math.round(mostlyHealth.cost), 2600);
  assert.deepEqual(mostlyHealth.mix.map((entry) => [entry.item.name, Math.round(entry.souls)]), [['Health', 1600], ['Both', 1000]]);
  assert.equal(cheapestMatch({ stamina: 1 }, offers), undefined);
});

test('item value never uses the item itself and separates triggers, penalties and rare stats', () => {
  const values = itemValues([
    item('Big', 800, stat('HEALTH_MAX', 200)), item('Small', 800, stat('HEALTH_MAX', 100)),
    item('Mixed', 1600, stat('HEALTH_MAX', 100), stat('HEALTH_MAX', 100, { section: 'active', conditional: true }),
      stat('STAMINA', 1), stat('WEAPON_DAMAGE_INCREASE', -10))]);
  const [big, small, mixed] = values;
  assert.deepEqual(values.map(({ worth }) => Math.round(worth)), [1600, 400, 400]);
  assert.equal(Math.round(mixed.boosted), 800);
  assert.deepEqual([mixed.penalty, mixed.uncounted, big.penalty, small.uncounted], [true, true, false, false]);
});
