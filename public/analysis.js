export const CATEGORIES = ['weapon', 'vitality', 'spirit'];
export const INVESTMENT_LABELS = { weapon: 'weapon damage', vitality: 'base health', spirit: 'Spirit Power' };

// The API labels some permanent properties as passive. Include these known
// properties when their data does not also mark them as conditional.
const ALWAYS_PASSIVE = new Set([
  'StatusResistancePercent', 'HealAmpCastPercent', 'SlowResistancePercent',
  'TechRangeMultiplier', 'ItemCooldownReduction'
]);
const GLOBAL_COOLDOWN = new Set(['upgrade_cooldown_reduction', 'upgrade_transcendent_cooldown']);
const BATTLE_MODIFIERS = {
  HEALTH_MAX: 'health', BASE_HEALTH_PERCENT: 'baseHealthPercent', HEALTH_MAX_PERCENT: 'maxHealthPercent',
  HEALTH_REGEN_PER_SECOND: 'regen', OUT_OF_COMBAT_HEALTH_REGEN: 'outOfCombat',
  BULLET_ARMOR_DAMAGE_RESIST: 'bulletResist', TECH_RESIST: 'spiritResist', MELEE_RESIST: 'meleeResist',
  STATUS_RESISTANCE: 'debuffResist', MOVEMENT_SLOW_RESISTANCE: 'slowResist',
  HEAL_AMP_CAST_PERCENT: 'healing', MOVEMENT_SPEED_MAX: 'move', SPRINT_SPEED_BONUS: 'sprint',
  STAMINA: 'stamina', STAMINA_REGEN_PER_SECOND_PERCENTAGE: 'staminaRecovery',
  WEAPON_DAMAGE_INCREASE: 'weaponDamage', FIRE_RATE: 'fireRate', AMMO_CLIP_SIZE_PERCENT: 'ammo',
  RELOAD_SPEED: 'reloadSpeed', MELEE_DAMAGE_INCREASE: 'meleeDamage',
  BONUS_BULLET_SPEED_PERCENT: 'bulletSpeed', BONUS_ATTACK_RANGE_PERCENT: 'falloff',
  BULLET_LIFESTEAL: 'bulletLifesteal', TECH_LIFESTEAL: 'spiritLifesteal',
  TECH_POWER: 'spirit', TECH_POWER_PERCENT: 'spiritPercent', TECH_RANGE_PERCENT: 'abilityRange',
  BONUS_ABILITY_DURATION_PERCENTAGE: 'abilityDuration', COOLDOWN_REDUCTION_PERCENTAGE: 'cooldown',
  COOLDOWN_BETWEEN_CHARGE_REDUCTION_PERCENTAGE: 'chargeCooldown',
  ULTIMATE_COOLDOWN_REDUCTION_PERCENTAGE: 'ultimateCooldown',
  ITEM_COOLDOWN_REDUCTION_PERCENTAGE: 'itemCooldown', BONUS_ABILITY_CHARGES: 'abilityCharges',
  WEAPON_DAMAGE_TO_NPC_INCREASE: 'npcDamage', BULLET_RESIST_NON_HERO: 'npcResist',
  MOVEMENT_SLIDE_DISTANCE_SCALE: 'slide', AIR_MOVE_DISTANCE_INCREASE_PERCENT: 'airDashPercent',
  AIR_CONTROL_PERCENT: 'airControl', AIR_CONTROL_ACCEL_PERCENT: 'airAcceleration',
  MELEE_TRAVEL_DISTANCE_PERCENTAGE: 'meleeDistance', BONUS_ZOOM_INCREASE_PERCENT: 'zoom', ZOOM_INCREASE_PERCENT: 'zoom',
  ALL_DAMAGE_MULTIPLIER: 'allDamage'
};
const SCOPED_MODIFIERS = new Set(['npcDamage', 'npcResist']);
const MULTIPLICATIVE = new Set(['bulletResist', 'spiritResist', 'meleeResist', 'debuffResist', 'slowResist']);
const pct = (value = 0) => value / 100;
const factor = (value) => 1 + pct(value);
const safeProduct = (value, multiplier) => Number.isFinite(value) ? value * multiplier : undefined;
const safeSum = (value, addition) => Number.isFinite(value) ? value + addition : undefined;
const sourceUnitsPerMeter = 39.3701;

const THIN_GROUPS = [
  ['Weapon', [
    ['weaponDps', 'Weapon DPS', ' /s'], ['reloadDps', 'DPS with reload', ' /s'], ['bulletDamage', 'Bullet damage'],
    ['shotDamage', 'Damage per shot'], ['shotRate', 'Rounds per second', ' /s'], ['weaponDamage', 'Weapon damage bonus', '%'],
    ['fireRate', 'Fire rate bonus', '%'], ['ammo', 'Magazine'], ['reload', 'Reload time', ' s'],
    ['bulletSpeed', 'Bullet velocity', ' m/s'], ['falloffStart', 'Falloff start', ' m'], ['falloffEnd', 'Falloff end', ' m'],
    ['bulletLifesteal', 'Bullet lifesteal', '%'], ['crit', 'Near headshot multiplier', '×'], ['zoom', 'Zoom bonus', '%'],
    ['lightMelee', 'Light melee'], ['heavyMelee', 'Heavy melee'], ['meleeDistance', 'Heavy melee distance bonus', '%'],
    ['npcDamage', 'Weapon bonus vs NPCs', '%']
  ]],
  ['Vitality & movement', [
    ['health', 'Max health'], ['bulletEhp', 'Bullet effective health'], ['spiritEhp', 'Spirit effective health'],
    ['regen', 'Health regen', ' /s'], ['outOfCombat', 'Out-of-combat regen bonus', ' /s'],
    ['bulletResist', 'Bullet resist', '%'], ['spiritResist', 'Spirit resist', '%'],
    ['meleeResist', 'Melee resist', '%'], ['debuffResist', 'Debuff resist', '%'], ['slowResist', 'Slow resist', '%'],
    ['npcResist', 'Bullet resist vs NPCs', '%'], ['healing', 'Outgoing healing bonus', '%'],
    ['move', 'Move speed', ' m/s'], ['sprint', 'Sprint speed', ' m/s'], ['crouch', 'Crouch speed', ' m/s'],
    ['stamina', 'Stamina'], ['staminaRegen', 'Stamina recovery time', ' s'], ['groundDash', 'Ground dash distance', ' m'],
    ['airDash', 'Air dash distance', ' m'], ['slide', 'Slide distance bonus', '%'],
    ['airControl', 'Air control bonus', '%'], ['airAcceleration', 'Air acceleration bonus', '%']
  ]],
  ['Spirit', [
    ['spirit', 'Spirit Power'], ['cooldown', 'Ability cooldown reduction', '%'],
    ['abilityRange', 'Ability range bonus', '%'], ['abilityDuration', 'Ability duration bonus', '%'],
    ['abilityCharges', 'Extra charges'], ['chargeCooldown', 'Charge cooldown reduction', '%'],
    ['ultimateCooldown', 'Ultimate cooldown reduction', '%'], ['itemCooldown', 'Item cooldown reduction', '%'],
    ['spiritLifesteal', 'Spirit lifesteal', '%']
  ]]
];

export const STAT_GROUPS = THIN_GROUPS.map(([group, rows]) =>
  [group, rows.map(([key, label, unit = '']) => ({ key, label, unit }))]);
export const HEADLINES = ['health', 'weaponDps', 'spirit', 'move'];

export function investmentAt(hero, owned) {
  return CATEGORIES.map((category) => {
    const spent = owned.filter((item) => item.category === category).reduce((sum, item) => sum + item.cost, 0);
    const thresholds = hero?.investments?.[category] ?? [];
    const next = thresholds.find((step) => step.souls > spent);
    const current = thresholds.findLast((step) => step.souls <= spent);
    return { category, spent, bonus: current?.bonus ?? 0, current, next, available: thresholds.length > 0 };
  });
}

/** The modelled stat this bonus permanently adds to, or null for triggered and scoped effects. */
export function alwaysOn(item, stat) {
  if (stat.amount == null || stat.conditional || stat.scale === 'ELevelUpBoons') return null;
  const modifier = BATTLE_MODIFIERS[stat.modifier];
  if (!modifier || (stat.condition && !SCOPED_MODIFIERS.has(modifier))) return null;
  if (stat.key === 'BonusSpiritForChargedAbilities' || stat.key === 'CooldownReductionOnChargedAbilities') return null;
  if (stat.section === 'innate') return modifier;
  if (stat.section !== 'passive') return null;
  if (ALWAYS_PASSIVE.has(stat.key) && !item.effects?.some(({ text }) => /imbu|after (?:you|cast)|when you/i.test(text))) {
    return modifier;
  }
  if (stat.key === 'BonusAbilityDurationPercent' && item.code === 'upgrade_imbued_duration_extender') return modifier;
  return stat.key === 'CooldownReduction' && GLOBAL_COOLDOWN.has(item.code) ? modifier : null;
}

function allModifiers(items) {
  const totals = {};
  const unmodeled = [];
  for (const item of items) {
    const extra = [];
    for (const stat of item.stats ?? []) {
      const key = alwaysOn(item, stat);
      if (!key) {
        extra.push(stat);
        continue;
      }
      const current = totals[key] ?? 0;
      totals[key] = MULTIPLICATIVE.has(key)
        ? 100 * (1 - (1 - pct(current)) * (1 - pct(stat.amount)))
        : current + stat.amount;
    }
    if (extra.length || item.effects?.length || item.description) unmodeled.push({ item, extra });
  }
  return { totals, unmodeled };
}

export function heroProgress(hero, souls = 0) {
  const levels = hero?.levels ?? [];
  const next = levels.find((step) => step.souls > souls);
  const atLevel = levels.findLast((step) => step.souls <= souls);
  return {
    level: atLevel?.level ?? 1,
    boons: levels.filter((step) => step.boon && step.souls <= souls).length,
    next
  };
}

export function calculateStats(hero, owned = [], earned = 0) {
  const base = hero?.base ?? {};
  const weapon = hero?.weapon ?? {};
  const level = heroProgress(hero, earned);
  const investments = investmentAt(hero, owned);
  const [weaponBonus, healthBonus, spiritBonus] = investments.map((track) => track.bonus);
  const { totals, unmodeled } = allModifiers(owned);
  const get = (key) => totals[key] ?? 0;
  const boon = (key) => level.boons * (hero?.boons?.[key] ?? 0);
  const spirit = (boon('TECH_POWER') + spiritBonus + get('spirit')) * factor(get('spiritPercent'));
  const scaled = (key) => spirit * (hero?.scale?.[key] ?? 0);
  const weaponDamage = (base.weapon_power ?? 0) + weaponBonus + get('weaponDamage');
  const fireRate = get('fireRate') + scaled('EFireRate');
  const globalDamage = factor(get('allDamage'));
  const bulletBase = safeSum(weapon.bullet_damage, boon('BASE_BULLET_DAMAGE_FROM_LEVEL') + scaled('EBulletDamage'));
  const bulletDamage = safeProduct(bulletBase, factor(weaponDamage) * globalDamage);
  const shotDamage = safeProduct(bulletDamage, weapon.bullets);
  const shotRate = safeProduct(weapon.shots_per_second, factor(fireRate));
  const weaponDps = safeProduct(shotDamage, shotRate);
  const rawAmmo = safeProduct(safeSum(weapon.clip_size, scaled('EClipSize')), factor(get('ammo')));
  const ammo = Number.isFinite(rawAmmo) ? Math.max(1, Math.round(rawAmmo)) : undefined;
  // Some weapons load one shell at a time, so their duration applies to each round.
  const emptyReload = weapon.reload_per_shell && ammo
    ? weapon.reload_delay + weapon.reload_duration * ammo : weapon.reload_duration;
  const reload = safeProduct(emptyReload, 1 / Math.max(.1, (base.reload_speed ?? 1) + pct(get('reloadSpeed'))));
  const recovery = weapon.shots_per_second_with_reload > 0 && weapon.shots_per_second > 0
    ? Math.max(0, weapon.clip_size / weapon.shots_per_second_with_reload -
      weapon.clip_size / weapon.shots_per_second - weapon.reload_duration) : 0;
  const reloadDps = Number.isFinite(weaponDps) && ammo && reload >= 0
    ? weaponDps / (1 + (reload + recovery) * shotRate / ammo) : undefined;
  const startingHealth = safeSum(base.max_health, boon('BASE_HEALTH_FROM_LEVEL'));
  const health = safeProduct(safeSum(safeProduct(startingHealth, factor(healthBonus + get('baseHealthPercent'))),
    get('health')), factor(get('maxHealthPercent')));
  function resist(baseKey, boonKey, scaleKey, itemKey) {
    const initial = (base[baseKey] ?? 0) + boon(boonKey) + scaled(scaleKey);
    return 100 * (1 - (1 - pct(initial)) * (1 - pct(get(itemKey))));
  }
  const bulletResist = resist('bullet_armor_damage_reduction', 'BULLET_ARMOR_DAMAGE_RESIST', 'EBulletArmorDamageReduction', 'bulletResist');
  const spiritResist = resist('tech_armor_damage_reduction', 'TECH_RESIST', 'ETechArmorDamageReduction', 'spiritResist');
  const move = safeSum(base.max_move_speed, scaled('EMaxMoveSpeed') + get('move'));
  const meleeBonus = factor(weaponDamage / 2 + get('meleeDamage')) * globalDamage;
  const falloff = (key) => safeProduct(weapon[key],
    factor(get('falloff')) / sourceUnitsPerMeter);
  const staminaRate = safeProduct(base.stamina_regen_per_second, factor(get('staminaRecovery')));
  return {
    values: {
      health, spirit, weaponDps, reloadDps, bulletDamage, shotDamage, shotRate, weaponDamage, fireRate, ammo, reload,
      bulletSpeed: safeProduct(weapon.bullet_speed, factor(get('bulletSpeed')) / sourceUnitsPerMeter),
      falloffStart: falloff('damage_falloff_start_range'), falloffEnd: falloff('damage_falloff_end_range'),
      bulletLifesteal: get('bulletLifesteal'), crit: weapon.crit_bonus_start, zoom: get('zoom'),
      lightMelee: safeProduct(safeSum(base.light_melee_damage, boon('BASE_MELEE_DAMAGE_FROM_LEVEL')), meleeBonus),
      heavyMelee: safeProduct(safeSum(base.heavy_melee_damage, boon('BASE_MELEE_DAMAGE_FROM_LEVEL') + scaled('EHeavyMeleeDamage')), meleeBonus),
      meleeDistance: get('meleeDistance'), npcDamage: get('npcDamage'), npcResist: get('npcResist'), bulletResist, spiritResist,
      bulletEhp: bulletResist < 100 ? safeProduct(health, 1 / (1 - pct(bulletResist))) : undefined,
      spiritEhp: spiritResist < 100 ? safeProduct(health, 1 / (1 - pct(spiritResist))) : undefined,
      meleeResist: get('meleeResist'), debuffResist: get('debuffResist'), slowResist: get('slowResist'),
      regen: safeSum(base.base_health_regen, scaled('EBaseHealthRegen') + get('regen')),
      outOfCombat: safeSum(base.ooc_health_regen, boon('OUT_OF_COMBAT_HEALTH_REGEN') + get('outOfCombat')),
      healing: get('healing'), move, sprint: safeSum(move, (base.sprint_speed ?? 0) + scaled('ESprintSpeed') + get('sprint')),
      crouch: base.crouch_speed, stamina: safeSum(base.stamina, get('stamina')),
      staminaRegen: staminaRate > 0 ? 1 / staminaRate : undefined,
      groundDash: base.ground_dash_distance_in_meters, airDash: safeProduct(base.air_dash_distance_in_meters, factor(get('airDashPercent'))),
      slide: get('slide'), airControl: get('airControl'), airAcceleration: get('airAcceleration'),
      cooldown: get('cooldown'), abilityRange: get('abilityRange'), abilityDuration: get('abilityDuration'),
      abilityCharges: get('abilityCharges'), chargeCooldown: get('chargeCooldown'),
      ultimateCooldown: get('ultimateCooldown'), itemCooldown: get('itemCooldown'),
      spiritLifesteal: get('spiritLifesteal')
    },
    investments, unmodeled, level
  };
}

export function abilityNumbers(ability, rank, values) {
  const changes = (ability.rankChanges ?? []).slice(0, rank).flat();
  return (ability.stats ?? []).map((stat) => {
    let base = stat.amount;
    let coefficient = stat.coefficient ?? 0;
    if (base == null) return { ...stat, estimate: null };
    for (const change of changes) {
      if (change.key !== stat.key) continue;
      if (change.type === 'EAddToBase') base += change.bonus;
      if (change.type === 'EAddToScale') coefficient += change.bonus;
      // The API gives base multipliers as percentage increases, but scale multipliers as plain factors.
      if (change.type === 'EMultiplyBase') base *= factor(change.bonus);
      if (change.type === 'EMultiplyScale') coefficient *= change.bonus;
    }
    let estimate = base;
    if (stat.scale === 'ETechPower' || stat.scaleClass === 'scale_function_healing_spirit_scale') {
      estimate += coefficient * values.spirit;
    }
    if (stat.key === 'AbilityCooldown' && stat.scale === 'ETechCooldown' && stat.coefficient !== 0) {
      estimate *= Math.max(0, 1 - pct(values.cooldown + (ability.ultimate ? values.ultimateCooldown : 0)));
    }
    if (stat.key === 'AbilityCharges') estimate += values.abilityCharges;
    if (stat.key === 'AbilityCooldownBetweenCharge') estimate *= Math.max(0, 1 - pct(values.chargeCooldown));
    if (stat.scale === 'ETechRange' && stat.coefficient == null) estimate *= factor(values.abilityRange);
    if (stat.scale === 'ETechDuration' && stat.coefficient == null) estimate *= factor(values.abilityDuration);
    return { ...stat, estimate };
  });
}
