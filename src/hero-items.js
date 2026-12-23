import { abilityNumbers, alwaysOn, calculateStats } from '../public/analysis.js';

/** Every hero is compared at the same point: this many souls earned, all abilities fully upgraded. */
export const SOULS = 16000;
const RANK = 3;
const DAMAGE = /(damage|dps|lifedrain)(base)?(per\w+)?$/i;
const NOT_ABILITY_DAMAGE = /self|weapon|summon|npc|building|taken|reduc/i;
const PER_SECOND = /dps|persecond/i;

/** An ability's largest damage number stands for the ability, because casts differ too much to add up. */
function mainDamage(ability, values) {
  return abilityNumbers(ability, RANK, values).filter((stat) => stat.estimate > 0 && !/[%x]/.test(stat.unit) &&
    DAMAGE.test(stat.key) && !NOT_ABILITY_DAMAGE.test(stat.key))
    .reduce((best, stat) => !best || stat.estimate > best.estimate ? stat : best, undefined);
}

/** The same item with its triggered and conditional self bonuses always running. */
function fullyActive(item) {
  const limited = {};
  for (const stat of item.stats ?? []) {
    if (!alwaysOn(item, stat) && stat.amount > (limited[stat.modifier]?.amount ?? 0)) limited[stat.modifier] = stat;
  }
  const extra = Object.values(limited).map((stat) => ({ ...stat, key: '', scale: '', condition: '', conditional: false, section: 'innate',
    modifier: /_RANGE_(WEAPON|BULLET)_DAMAGE_INCREASE$/.test(stat.modifier) ? 'WEAPON_DAMAGE_INCREASE' : stat.modifier }));
  return { ...item, effects: [], stats: [...(item.stats ?? []).filter((stat) => alwaysOn(item, stat)), ...extra] };
}

/** How a hero's abilities grow with Spirit Power. */
export function abilityScaling(hero) {
  const { values } = calculateStats({ ...hero, investments: {} }, [], SOULS);
  return hero.abilities.flatMap((ability) => {
    const main = mainDamage(ability, values);
    if (!main) return [];
    const at = (spirit) => abilityNumbers(ability, RANK, { ...values, spirit }).find(({ key }) => key === main.key).estimate;
    return [{ ability, main, base: at(0), perSpirit: at(1) - at(0), now: main.estimate }];
  });
}

/** Share of a hero's weapon and spirit item spending that goes on weapon items. */
export function weaponShare(items, bought) {
  let weapon = 0;
  let spirit = 0;
  for (const { id, category, cost } of items) {
    if (category === 'weapon') weapon += cost * (bought[id] ?? 0);
    if (category === 'spirit') spirit += cost * (bought[id] ?? 0);
  }
  return weapon + spirit ? weapon / (weapon + spirit) : 0.5;
}

/**
 * What one item adds to one hero, as percentage gains.
 *
 * `overall` multiplies damage by toughness, because a fight is won by damage dealt
 * over the time survived. Damage is split between gun and abilities the way the
 * hero's players split their spending.
 */
export function heroItemGains(hero, items, bought) {
  const plain = { ...hero, investments: {} };
  const before = calculateStats(plain, [], SOULS).values;
  const abilities = hero.abilities.map((ability) => ({ ability, main: mainDamage(ability, before) })).filter(({ main }) => main);
  const gunShare = abilities.length ? weaponShare(items, bought) : 1;
  const cooldown = (numbers) => numbers.find(({ key }) => key === 'AbilityCooldown')?.estimate || 0;
  const starts = new Map(abilities.map(({ ability }) => [ability, cooldown(abilityNumbers(ability, RANK, before))]));
  function gains(item) {
    const after = calculateStats(plain, [item], SOULS).values;
    const gun = after.reloadDps / before.reloadDps - 1;
    const ability = abilities.reduce((sum, { ability: entry, main }) => {
      const numbers = abilityNumbers(entry, RANK, after);
      const damage = numbers.find(({ key }) => key === main.key).estimate / main.estimate;
      const casts = cooldown(numbers) > 0 ? starts.get(entry) / cooldown(numbers) : 1;
      const lasts = PER_SECOND.test(main.key) && numbers.some(({ scale, amount }) => scale === 'ETechDuration' && amount > 0)
        ? 1 + after.abilityDuration / 100 : 1;
      return sum + damage * casts * lasts;
    }, 0) / (abilities.length || 1) - (abilities.length ? 1 : 0);
    const toughness = (after.bulletEhp / before.bulletEhp + after.spiritEhp / before.spiritEhp) / 2 - 1;
    const overall = (1 + gunShare * gun + (1 - gunShare) * ability) * (1 + toughness) - 1;
    return { gun: gun * 100, ability: ability * 100, toughness: toughness * 100, overall: overall * 100 };
  }
  return { gunShare, rows: items.map((item) => ({ item, ...gains(item), active: gains(fullyActive(item)).overall })) };
}
