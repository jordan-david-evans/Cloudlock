import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calculateStats } from '../public/analysis.js';
import { buildRankings, heroStandings, rankingPaths, renderStats } from '../src/rankings.js';
import { SITE, sitemap } from '../src/seo.js';

const hero = (id, name, health, weapon = {}) => ({
  id, name, weaponName: `${name}'s gun`, abilities: [], base: { max_health: health },
  weapon: { bullet_damage: 10, bullets: 1, clip_size: 10, reload_duration: 2, shots_per_second: 2, ...weapon },
  levels: [{ level: 1, souls: 0 }, { level: 2, souls: 500, boon: true }], boons: { BASE_HEALTH_FROM_LEVEL: 50 }
});
const bonus = (amount, extra = {}) => ({ key: 'x', label: 'Bonus Health', modifier: 'HEALTH_MAX', section: 'innate', amount, ...extra });
const item = (id, name, cost, ...stats) => ({ id, code: `upgrade_${id}`, name, cost, category: 'vitality', stats, effects: [] });
const catalog = {
  updatedAt: '2026-01-02T00:00:00Z',
  heroes: [hero(1, 'Alpha', 700), hero(2, 'Bravo & Co', 900), hero(3, 'Charlie', 700),
    hero(4, 'Delta', 600, { reload_duration: .3, reload_per_shell: true, reload_delay: .5 })],
  items: [item(1, 'Plate', 800, bonus(200)), item(2, 'Rage', 1600, bonus(100), bonus(500, { section: 'active', conditional: true })),
    item(3, 'Cloak', 3200, bonus(300)), item(4, 'Curse', 800, bonus(-900)), item(5, 'upgrade_5', 800, bonus(9999))]
};
const groups = buildRankings(catalog);
const find = (slug) => groups.flatMap(({ rankings }) => rankings).find((ranking) => ranking.slug === slug);

test('heroes are ranked with shared places and both ends are answered in the page text', () => {
  assert.deepEqual(find('heroes-with-most-health').ranked.map(({ name, rank }) => [name, rank]),
    [['Bravo & Co', 1], ['Alpha', 2], ['Charlie', 2], ['Delta', 4]]);
  const html = renderStats(catalog, '/stats/heroes-with-most-health');
  assert.match(html, /At level 1, Bravo &amp; Co has the most health at 900\. Delta has the least at 600\./);
  assert.match(html, /href="\/heroes\/alpha"/);
  assert.equal(heroStandings(groups, 3).health.text, '#2 of 4');
});

test('a shell-by-shell reload is timed for the whole magazine', () => {
  assert.equal(calculateStats(catalog.heroes[3]).values.reload, 3.5);
  assert.equal(find('fastest-reloading-weapons').ranked.at(-1).name, 'Delta');
});

test('item rankings separate triggered bonuses and skip penalties and unnamed entries', () => {
  const { ranked } = find('items-with-most-health');
  assert.deepEqual(ranked.map((row) => [row.name, row.amount, row.permanent]), [['Rage', 500, 100], ['Cloak', 300, 300], ['Plate', 200, 200]]);
  assert.match(ranked[0].when, /^When activated/);
  assert.equal(ranked[2].perSouls, 250);
});

test('effects on the target rank by size whichever sign the API uses, without self-inflicted penalties', () => {
  const effect = (id, amount, modifier, code) => ({ ...item(id, `Item ${id}`, 800,
    bonus(amount, { modifier, section: 'passive', conditional: true })), ...code && { code } });
  const items = [effect(1, 24, 'MOVEMENT_SPEED_SLOW_PERCENT'), effect(2, 48, 'MOVEMENT_SPEED_SLOW_PERCENT'), effect(3, 16, 'MOVEMENT_SPEED_SLOW_PERCENT'),
    effect(4, -40, 'HEAL_AMP_RECEIVE_PERCENT'), effect(5, -35, 'HEAL_AMP_RECEIVE_PERCENT'), effect(6, -55, 'HEAL_AMP_RECEIVE_PERCENT'),
    effect(7, -60, 'HEAL_AMP_RECEIVE_PERCENT', 'upgrade_cheat_death')];
  const { rankings } = buildRankings({ ...catalog, items }).find(({ key }) => key === 'items');
  assert.deepEqual(rankings.map(({ slug, ranked }) => [slug, ranked.map(({ amount }) => amount)]),
    [['items-with-most-slow', [48, 24, 16]], ['items-with-most-healing-reduction', [55, 40, 35]]]);
});

test('every published ranking is unique, canonical and in the sitemap', () => {
  const paths = rankingPaths(groups);
  assert.equal(new Set(paths).size, paths.length);
  const xml = sitemap([], paths);
  for (const path of paths) {
    assert.ok(renderStats(catalog, path).includes(`rel="canonical" href="${SITE}${path}"`));
    assert.ok(xml.includes(`<loc>${SITE}${path}</loc>`));
  }
  assert.equal(find('heroes-with-most-stamina'), undefined);
  assert.equal(renderStats(catalog, '/stats/nope'), undefined);
});
