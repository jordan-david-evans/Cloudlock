import { test } from 'node:test';
import assert from 'node:assert/strict';
import { abilityScaling, heroItemGains, weaponShare } from '../src/hero-items.js';
import { normalizeCatalog } from '../src/catalog.js';
import { sitePages } from '../src/pages.js';

const stat = (modifier, amount, extra = {}) => ({ key: modifier, label: modifier, modifier, unit: '', section: 'innate', amount, ...extra });
const item = (id, category, ...stats) => ({ id, code: `upgrade_${id}`, name: `Item ${id}`, category, cost: 800, stats, effects: [] });
const hero = { id: 1, name: 'Alpha', base: { max_health: 1000 }, boons: {}, scale: {}, levels: [{ level: 1, souls: 0 }],
  weapon: { bullet_damage: 10, bullets: 1, shots_per_second: 5, clip_size: 10, reload_duration: 2 },
  abilities: [{ name: 'Bolt', ranks: [], rankChanges: [], stats: [
    { key: 'Damage', label: 'Damage', amount: 100, unit: '', scale: 'ETechPower', coefficient: 2 },
    { key: 'SelfDamage', label: 'Self', amount: 900, unit: '' },
    { key: 'AbilityCooldown', label: 'Cooldown', amount: 20, unit: 's', scale: 'ETechCooldown' }] }] };
const items = [item(1, 'weapon', stat('WEAPON_DAMAGE_INCREASE', 20)), item(2, 'spirit', stat('TECH_POWER', 10)),
  item(3, 'spirit', stat('COOLDOWN_REDUCTION_PERCENTAGE', 20)),
  item(4, 'vitality', stat('HEALTH_MAX', 100), stat('HEALTH_MAX', 100, { section: 'active', conditional: true }))];

test('item gains follow the hero’s gun, ability scaling and health, weighted by real spending', () => {
  const { gunShare, rows } = heroItemGains(hero, items, { 1: 0.75, 2: 0.25 });
  assert.equal(gunShare, 0.75);
  const of = (id, key) => Math.round(rows.find((row) => row.item.id === id)[key] * 10) / 10;
  assert.deepEqual([of(1, 'gun'), of(1, 'ability'), of(1, 'overall')], [20, 0, 15]);
  assert.deepEqual([of(2, 'gun'), of(2, 'ability'), of(2, 'overall')], [0, 20, 5]);
  assert.equal(of(3, 'ability'), 25);
  assert.deepEqual([of(4, 'toughness'), of(4, 'overall'), of(4, 'active')], [10, 10, 20]);
  assert.deepEqual(abilityScaling(hero).map(({ main, base, perSpirit }) => [main.key, base, perSpirit]), [['Damage', 100, 2]]);
  assert.equal(weaponShare(items, {}), 0.5);
});

test('spirit scaling is recognised when the API names only the kind of scaling', () => {
  const property = (scale_function) => ({ value: '100', label: 'Damage', tooltip_section: 'innate', scale_function });
  const raw = [{ id: 9, type: 'ability', class_name: 'bolt', name: 'Bolt', properties: {
    Damage: property({ class_name: 'scale_function_tech_damage', stat_scale: 1.6 }),
    OtherDamage: property({ class_name: 'scale_function_tech_damage', specific_stat_scale_type: 'EStatsCount', stat_scale: 1 }) } },
  { id: 8, type: 'upgrade', class_name: 'upgrade_x', name: 'X', shopable: true, item_slot_type: 'spirit', item_tier: 1, cost: 800, properties: {} }];
  const { heroes } = normalizeCatalog([{ id: 1, name: 'Alpha', player_selectable: true, items: { signature1: 'bolt' } }], raw);
  assert.deepEqual(heroes[0].abilities[0].stats.map(({ key, scale }) => [key, scale]), [['Damage', 'ETechPower'], ['OtherDamage', 'EStatsCount']]);
});

test('heroes without purchase data get no best items page, and the page date follows the newest data', () => {
  const other = { ...hero, id: 2, name: 'Bravo' };
  const files = sitePages({ updatedAt: '2026-01-01T00:00:00.000Z', heroes: [hero, other], items },
    { updatedAt: '2026-02-01T00:00:00.000Z', heroes: { 1: { matches: 5000, items: { 1: 0.6, 2: 0.2 } } } });
  assert.match(files['heroes/alpha/best-items.html'], /Alpha players buy Item 1 and Item 2 most often/);
  assert.match(files['heroes/alpha.html'], /href="\/heroes\/alpha\/best-items"/);
  assert.equal(files['heroes/bravo/best-items.html'], undefined);
  assert.doesNotMatch(files['heroes/bravo.html'], /best-items/);
  assert.match(files['sitemap.xml'], /alpha\/best-items<\/loc><lastmod>2026-02-01/);
  assert.match(files['sitemap.xml'], /heroes\/alpha<\/loc><lastmod>2026-01-01/);
  assert.equal(JSON.parse(files['catalog.json']).purchases, undefined);
});
