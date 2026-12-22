import { abilityNumbers, alwaysOn, calculateStats } from '../public/analysis.js';
import { amount, escape, heroRoutes, image, layout } from './seo.js';

const round = (value) => Math.round(value * 100) / 100;

// Each entry becomes one page at /stats/<slug>. `most` and `least` complete the
// sentence "<name> has …", which is the direct answer at the top of the page.
const HERO_PAGES = [
  { slug: 'heroes-with-most-health', stat: 'health', label: 'Max health', title: 'Deadlock Heroes With the Most Health',
    most: 'the most health', least: 'the least' },
  { slug: 'heroes-with-most-health-regen', stat: 'regen', label: 'Health regen', unit: ' /s', title: 'Deadlock Heroes With the Most Health Regen',
    most: 'the most base health regen', least: 'the least' },
  { slug: 'fastest-heroes', stat: 'move', label: 'Move speed', unit: ' m/s', title: 'Fastest Deadlock Heroes by Move Speed',
    most: 'the fastest move speed', least: 'the slowest', order: ['Fastest first', 'Slowest first'] },
  { slug: 'heroes-with-fastest-sprint', stat: 'sprint', label: 'Sprint speed', unit: ' m/s', title: 'Deadlock Heroes With the Fastest Sprint Speed',
    most: 'the fastest sprint speed', least: 'the slowest', order: ['Fastest first', 'Slowest first'] },
  { slug: 'heroes-with-most-stamina', stat: 'stamina', label: 'Stamina', title: 'Deadlock Heroes With the Most Stamina',
    most: 'the most stamina', least: 'the least', extra: [['staminaRegen', 'Recovery time', ' s']] },
  { slug: 'heroes-with-most-melee-damage', stat: 'heavyMelee', label: 'Heavy melee', title: 'Deadlock Heroes With the Most Melee Damage',
    most: 'the highest heavy melee damage', least: 'the lowest', extra: [['lightMelee', 'Light melee', '']] },
  { slug: 'heroes-with-most-spirit-power', stat: 'spirit', label: 'Spirit Power', title: 'Deadlock Heroes With the Most Spirit Power',
    most: 'the most Spirit Power', least: 'the least', maxOnly: true,
    note: 'Every hero starts with no Spirit Power. These values come from boons alone, before items and investment bonuses.' }
];

const DPS_NOTE = 'Damage assumes every projectile hits the body before falloff. Headshots, abilities and items are not included.';
const GUN_PAGES = [
  { slug: 'highest-dps-weapons', stat: 'weaponDps', label: 'Weapon DPS', title: 'Highest DPS Weapons in Deadlock',
    most: 'the highest weapon DPS', least: 'the lowest', extra: [['reloadDps', 'With reloads', '']], note: DPS_NOTE },
  { slug: 'highest-sustained-dps-weapons', stat: 'reloadDps', label: 'DPS with reload', title: 'Highest Sustained DPS Weapons in Deadlock',
    most: 'the highest weapon DPS once reloads are counted', least: 'the lowest', extra: [['weaponDps', 'Without reloads', '']],
    note: `Sustained DPS averages damage over emptying and reloading a full magazine. ${DPS_NOTE}` },
  { slug: 'highest-damage-per-shot-weapons', stat: 'shotDamage', label: 'Damage per shot', title: 'Deadlock Weapons With the Most Damage per Shot',
    most: 'the most damage per shot', least: 'the least', extra: [['bulletDamage', 'Per projectile', '']],
    note: `Shotguns and other spread weapons count every projectile in the shot. ${DPS_NOTE}` },
  { slug: 'weapons-with-most-damage-per-magazine', stat: 'magazineDamage', label: 'Damage per magazine', title: 'Deadlock Weapons With the Most Damage per Magazine',
    most: 'the most damage per magazine', least: 'the least', extra: [['ammo', 'Magazine', '']], note: DPS_NOTE },
  { slug: 'fastest-firing-weapons', stat: 'shotRate', label: 'Rounds per second', title: 'Fastest Firing Weapons in Deadlock',
    most: 'the fastest fire rate', least: 'the slowest', order: ['Fastest first', 'Slowest first'], noMax: true, extra: [['shotDamage', 'Damage per shot', '']],
    note: 'Burst weapons use their average rate across the whole burst cycle. A shotgun blast counts as one round.' },
  { slug: 'weapons-with-biggest-magazine', stat: 'ammo', label: 'Magazine', title: 'Deadlock Weapons With the Biggest Magazine',
    most: 'the biggest magazine', least: 'the smallest', noMax: true, order: ['Biggest first', 'Smallest first'], extra: [['reload', 'Reload time', ' s']] },
  { slug: 'fastest-reloading-weapons', stat: 'reload', label: 'Reload time', unit: ' s', title: 'Fastest Reloading Weapons in Deadlock',
    most: 'the fastest reload', least: 'the slowest', ascending: true, noMax: true, order: ['Fastest first', 'Slowest first'], extra: [['ammo', 'Magazine', '']],
    note: 'Times are for an empty magazine. Weapons that load one shell at a time are estimated from their per-shell time.' },
  { slug: 'longest-range-weapons', stat: 'falloffStart', label: 'Falloff starts', unit: ' m', title: 'Longest Range Weapons in Deadlock',
    most: 'the longest range before damage falloff', least: 'the shortest', noMax: true, order: ['Longest first', 'Shortest first'], extra: [['falloffEnd', 'Falloff ends', ' m']],
    note: 'A weapon deals full damage up to the start of its falloff range, then loses damage until falloff ends.' },
  { slug: 'fastest-bullet-velocity-weapons', stat: 'bulletSpeed', label: 'Bullet velocity', unit: ' m/s', title: 'Deadlock Weapons With the Fastest Bullet Velocity',
    most: 'the fastest bullet velocity', least: 'the slowest', noMax: true, order: ['Fastest first', 'Slowest first'],
    note: 'Faster bullets need less lead on a moving target.' }
];

const ITEM_PAGES = [
  ['health', 'Health', ['HEALTH_MAX']],
  ['weapon-damage', 'Weapon Damage', ['WEAPON_DAMAGE_INCREASE', 'CLOSE_RANGE_WEAPON_DAMAGE_INCREASE', 'LONG_RANGE_BULLET_DAMAGE_INCREASE'], '%'],
  ['spirit-power', 'Spirit Power', ['TECH_POWER']],
  ['fire-rate', 'Fire Rate', ['FIRE_RATE'], '%'],
  ['ammo', 'Ammo', ['AMMO_CLIP_SIZE_PERCENT'], '%'],
  ['bullet-velocity', 'Bullet Velocity', ['BONUS_BULLET_SPEED_PERCENT'], '%'],
  ['melee-damage', 'Melee Damage', ['MELEE_DAMAGE_INCREASE'], '%'],
  ['bullet-resist', 'Bullet Resist', ['BULLET_ARMOR_DAMAGE_RESIST'], '%'],
  ['spirit-resist', 'Spirit Resist', ['TECH_RESIST'], '%'],
  ['melee-resist', 'Melee Resist', ['MELEE_RESIST'], '%'],
  ['debuff-resist', 'Debuff Resist', ['STATUS_RESISTANCE'], '%'],
  ['barrier', 'Barrier', ['BARRIER_HEALTH']],
  ['bullet-lifesteal', 'Bullet Lifesteal', ['BULLET_LIFESTEAL'], '%'],
  ['spirit-lifesteal', 'Spirit Lifesteal', ['TECH_LIFESTEAL'], '%'],
  ['out-of-combat-regen', 'Out-of-Combat Regen', ['OUT_OF_COMBAT_HEALTH_REGEN'], ' /s'],
  ['move-speed', 'Move Speed', ['MOVEMENT_SPEED_MAX'], ' m/s'],
  ['sprint-speed', 'Sprint Speed', ['SPRINT_SPEED_BONUS'], ' m/s'],
  ['cooldown-reduction', 'Cooldown Reduction', ['COOLDOWN_REDUCTION_PERCENTAGE'], '%'],
  ['ability-range', 'Ability Range', ['TECH_RANGE_PERCENT'], '%'],
  ['ability-duration', 'Ability Duration', ['BONUS_ABILITY_DURATION_PERCENTAGE'], '%'],
  // Effects on the target. The API signs these inconsistently, so only their size is used.
  ['slow', 'Movement Slow', ['MOVEMENT_SPEED_SLOW_PERCENT'], '%', true],
  ['bullet-resist-reduction', 'Bullet Resist Reduction', ['BULLET_AND_MELEE_RESIST_REDUCTION'], '%', true],
  ['spirit-resist-reduction', 'Spirit Resist Reduction', ['TECH_RESIST_REDUCTION'], '%', true],
  ['healing-reduction', 'Healing Reduction', ['HEAL_AMP_RECEIVE_PERCENT'], '%', true]
].map(([key, label, modifiers, unit = '', onTarget = false]) => ({
  slug: `items-with-most-${key}`, label, modifiers, unit, onTarget, most: `the most ${label === 'Spirit Power' ? label : label.toLowerCase()}`,
  title: `Deadlock Items With the Most ${label}`
}));

const ABILITY_PAGES = [
  { slug: 'shortest-ultimate-cooldowns', property: 'AbilityCooldown', ultimate: true, label: 'Cooldown', title: 'Deadlock Ultimate Cooldowns, Shortest to Longest',
    most: 'the shortest ultimate cooldown', least: 'the longest', ascending: true, order: ['Shortest first', 'Longest first'],
    note: 'Cooldowns are before any cooldown reduction items.' },
  { slug: 'shortest-ability-cooldowns', property: 'AbilityCooldown', ultimate: false, charges: true, label: 'Cooldown', title: 'Deadlock Ability Cooldowns, Shortest to Longest',
    most: 'the shortest ability cooldown', least: 'the longest', ascending: true, order: ['Shortest first', 'Longest first'],
    note: 'Covers the three standard abilities of each hero. Passive abilities without a cooldown are left out. The shortest cooldowns often belong to toggles or abilities limited in another way, such as by charges. Cooldowns are before any cooldown reduction items.' },
  { slug: 'longest-stuns', property: 'StunDuration', label: 'Stun duration', title: 'Longest Stuns in Deadlock',
    most: 'the longest stun', least: 'the shortest', order: ['Longest first', 'Shortest first'],
    note: 'Covers abilities the game data lists with a stun duration. Other crowd control such as sleep, immobilize or displacement is not included.' }
];

const GROUPS = [
  ['heroes', 'Heroes', HERO_PAGES], ['guns', 'Weapons', GUN_PAGES],
  ['items', 'Items', ITEM_PAGES], ['abilities', 'Abilities', ABILITY_PAGES]
];
const HERO_SHEET = '/stats/hero-stats-spreadsheet';
// These reduce the owner's own healing, which the API doesn't distinguish from an effect on the target.
const SELF_PENALTY = new Set(['upgrade_cheat_death']);
const DEFAULT_ORDER = ['Most to least', 'Least to most'];

function heroRows(catalog) {
  return heroRoutes(catalog.heroes).map(({ hero, path }) => {
    const read = (souls) => {
      const { values } = calculateStats(hero, [], souls);
      return { ...values, magazineDamage: values.shotDamage * values.ammo };
    };
    return { name: hero.name, picture: hero.portrait, href: path, hero, start: read(0), max: read(Infinity) };
  });
}

function heroRanking(page, group, rows) {
  const { stat, label, unit = '', extra = [] } = page;
  const hasMax = !page.maxOnly && !page.noMax;
  const columns = [
    { label: page.maxOnly ? `${label} at max level` : hasMax ? `${label} at level 1` : label, unit, value: (row) => row[page.maxOnly ? 'max' : 'start'][stat] },
    ...hasMax ? [{ label: 'At max level', unit, value: (row) => row.max[stat] },
      { label: 'Gained', unit, value: (row) => row.max[stat] - row.start[stat] }] : [],
    ...extra.map(([key, name, suffix]) => ({ label: name, unit: suffix, value: (row) => row.start[key] }))
  ];
  if (group === 'guns') columns.push({ label: 'Weapon', text: (row) => row.hero.weaponName });
  return { ...page, nameLabel: 'Hero', noun: 'heroes', columns, rows, hasMax,
    scope: page.maxOnly ? 'At max level, ' : hasMax ? 'At level 1, ' : '' };
}

const WHEN = { active: 'When activated', passive: 'Passive effect', innate: 'Limited effect' };
const GROWS = { ELevelUpBoons: 'grows with boons', ETechPower: 'grows with Spirit Power' };

function itemRow(item, page) {
  const { onTarget } = page;
  if (onTarget && SELF_PENALTY.has(item.code)) return null;
  const effects = (item.stats ?? []).filter((stat) => page.modifiers.includes(stat.modifier) && (onTarget ? stat.amount : stat.amount > 0))
    .map((stat) => {
      const always = !onTarget && Boolean(alwaysOn(item, stat));
      const detail = [onTarget || stat.label.toLowerCase() === page.label.toLowerCase() ? '' : stat.label, stat.condition, GROWS[stat.scale]];
      return { amount: onTarget ? Math.abs(stat.amount) : stat.amount, always,
        when: always ? 'Always on' : [WHEN[stat.section] ?? 'Limited effect', ...detail.filter(Boolean)].join(', ') };
    });
  if (!effects.length) return null;
  const best = effects.reduce((a, b) => b.amount > a.amount ? b : a);
  const permanent = effects.filter((effect) => effect.always).reduce((sum, effect) => sum + effect.amount, 0) || undefined;
  return { name: item.name, picture: item.image, item, amount: best.amount, when: best.when, permanent,
    perSouls: permanent && permanent / item.cost * 1000 };
}

function itemRanking(page, catalog) {
  const { unit } = page;
  // Entries whose name is still the internal code have no in-game name in the API yet.
  const rows = catalog.items.filter((item) => item.name !== item.code).map((item) => itemRow(item, page)).filter(Boolean);
  const columns = [{ label: page.label, unit, value: (row) => row.amount }, { label: 'When it applies', text: (row) => row.when }];
  if (rows.some((row) => row.permanent)) {
    columns.push({ label: 'Always on', unit, value: (row) => row.permanent },
      { label: 'Always on per 1,000 souls', unit, value: (row) => row.perSouls });
  }
  columns.push({ label: 'Cost', value: (row) => row.item.cost },
    { label: 'Type', text: (row) => row.item.category[0].toUpperCase() + row.item.category.slice(1), category: true });
  return { ...page, nameLabel: 'Item', noun: 'items', columns, rows,
    note: page.onTarget ? 'Values are the effect on the target. Items are ranked by their largest single effect.'
      : 'Items are ranked by their largest single bonus, which may need a trigger. Use the “Always on” column for bonuses you keep all the time. Investment bonuses from spending souls in a category are not included.' };
}

function abilityRanking(page, rows) {
  const abilities = rows.flatMap((row) => row.hero.abilities
    .filter((ability) => page.ultimate == null || Boolean(ability.ultimate) === page.ultimate)
    .flatMap((ability) => {
      const at = (rank) => abilityNumbers(ability, rank, row.start).find((stat) => stat.key === page.property)?.estimate;
      const start = at(0);
      const upgraded = at(ability.rankChanges?.length ?? 0);
      // Zero means the property is only added by a later rank.
      return start > 0 || upgraded > 0 ? [{ name: ability.name, picture: ability.image, href: row.href, owner: row.name,
        start: start > 0 ? start : undefined, upgraded,
        charges: ability.stats.find((stat) => stat.key === 'AbilityCharges')?.amount || undefined }] : [];
    }));
  return { ...page, nameLabel: 'Ability', noun: 'abilities', rows: abilities, columns: [
    { label: page.label, unit: ' s', value: (row) => row.start },
    { label: 'Fully upgraded', unit: ' s', value: (row) => row.upgraded },
    { label: 'Hero', text: (row) => row.owner },
    ...page.charges ? [{ label: 'Charges', value: (row) => row.charges }] : []
  ] };
}

function finish(ranking) {
  const value = ranking.columns[0].value;
  const direction = ranking.ascending ? 1 : -1;
  const ranked = ranking.rows.filter((row) => Number.isFinite(value(row)))
    .sort((a, b) => direction * (round(value(a)) - round(value(b))) || a.name.localeCompare(b.name));
  let rank = 0;
  ranked.forEach((row, index) => {
    if (!index || round(value(row)) !== round(value(ranked[index - 1]))) rank = index + 1;
    row.rank = rank;
  });
  const rest = ranking.rows.filter((row) => !Number.isFinite(value(row))).map((row) => ({ ...row, rank: undefined }));
  return { ...ranking, path: `/stats/${ranking.slug}`, order: ranking.order ?? DEFAULT_ORDER, ranked, rows: [...ranked, ...rest] };
}

export function buildRankings(catalog) {
  const heroes = heroRows(catalog);
  return GROUPS.map(([key, label, pages]) => ({
    key, label, rankings: pages.map((page) => finish(
      key === 'items' ? itemRanking(page, catalog)
        : key === 'abilities' ? abilityRanking(page, heroes)
          // Ranks are stored on rows, so every hero ranking needs its own copies.
          : heroRanking(page, key, heroes.map((row) => ({ ...row })))))
      // A list that is too short, or where everyone ties, answers no question.
      .filter(({ ranked, columns }) => ranked.length > 2 && new Set(ranked.map((row) => round(columns[0].value(row)))).size > 1)
  })).filter((group) => group.rankings.length);
}

function named(row) {
  return row.owner ? `${row.name} (${row.owner})` : row.name;
}

function joined(rows) {
  if (rows.length > 3) return `${named(rows[0])} and ${rows.length - 1} others`;
  const names = rows.map(named);
  return names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0];
}

function edge(rows, column, highest) {
  const values = rows.map(column.value).filter(Number.isFinite).map(round);
  const target = highest ? Math.max(...values) : Math.min(...values);
  return { rows: rows.filter((row) => round(column.value(row)) === target), value: amount(target, column.unit) };
}

function claim({ rows, value }, phrase, plural = 'have', singular = 'has') {
  return `${joined(rows)} ${rows.length > 1 ? plural : singular} ${phrase} at ${value}`;
}

function answer(ranking) {
  const { ranked, columns, most, least, ascending, scope = '' } = ranking;
  const [main] = columns;
  const top = edge(ranked, main, !ascending);
  const lines = [];
  if (ranking.modifiers) {
    lines.push(`${claim(top, most, 'give', 'gives')}.`);
    const always = columns.find((column) => column.label === 'Always on');
    const value = columns.find((column) => column.label === 'Always on per 1,000 souls');
    if (always) {
      const permanent = edge(ranked, always, true);
      if (permanent.rows[0] !== top.rows[0]) lines.push(`${claim(permanent, 'the highest always-on bonus')}.`);
      lines.push(`${claim(edge(ranked, value, true), 'the best always-on value for the cost', 'offer', 'offers')} per 1,000 souls.`);
    }
    return lines;
  }
  lines.push(`${scope}${claim(top, most)}.`, `${claim(edge(ranked, main, ascending), least)}.`);
  if (ranking.hasMax) {
    const max = edge(ranked, columns[1], true);
    if (max.value !== top.value) lines.push(`At max level, ${joined(max.rows)} ${max.rows.length > 1 ? 'lead' : 'leads'} with ${max.value}.`);
  }
  return lines;
}

function table({ caption, nameLabel, columns, rows, ascending = false, ranked = true }) {
  const heading = (column, index) => {
    const sorted = ranked && index === 0 ? ` aria-sort="${ascending ? 'ascending' : 'descending'}"` : '';
    return `<th scope="col" data-type="${column.text ? 'text' : 'number'}"${sorted}>${escape(column.label)}</th>`;
  };
  const cell = (row, column) => {
    if (column.text) return `<td class="text-cell${column.category ? ` ${escape(row.item.category)}` : ''}">${escape(column.text(row) || '—')}</td>`;
    const value = column.value(row);
    return Number.isFinite(value) ? `<td data-value="${round(value)}">${escape(amount(value, column.unit))}</td>` : '<td>—</td>';
  };
  return `<div class="panel sheet-scroll" tabindex="0" role="region" aria-label="${escape(caption)}">
    <table class="sheet" id="ranking"><caption class="sr-only">${escape(caption)}</caption>
      <thead><tr>${ranked ? '<th scope="col" class="rank-cell">Rank</th>' : ''}<th scope="col" class="name-cell" data-type="text">${escape(nameLabel)}</th>${columns.map(heading).join('')}</tr></thead>
      <tbody>${rows.map((row) => `<tr>${ranked ? `<td class="rank-cell">${row.rank ?? '—'}</td>` : ''}
        <th scope="row" class="name-cell"><span>${image(row.picture, 'sheet-image', 'width="30" height="30" loading="lazy"')}${row.href
      ? `<a href="${escape(row.href)}">${escape(row.name)}</a>` : `<b>${escape(row.name)}</b>`}</span></th>${columns.map((column) => cell(row, column)).join('')}</tr>`).join('\n')}
      </tbody></table></div>`;
}

function controls(noun, order) {
  // Sorting and filtering need JavaScript, so the script reveals these.
  return `<div class="sheet-tools" id="sheet-tools" hidden>
    <label>Find <input type="search" id="sheet-filter" autocomplete="off" placeholder="Filter ${noun}"></label>
    ${order ? `<div class="sheet-order" role="group" aria-label="Sort order">${order.map((label, index) =>
    `<button type="button" class="button outline" data-order="${index ? 'reverse' : 'default'}" aria-pressed="${!index}">${label}</button>`).join('')}</div>` : ''}
    <span id="sheet-count" role="status"></span></div>`;
}

function checked(updatedAt) {
  const date = new Date(updatedAt);
  return Number.isNaN(date.getTime()) ? '' : `<p class="sheet-date">Game data checked <time datetime="${date.toISOString()}">${
    new Intl.DateTimeFormat('en-GB', { dateStyle: 'long', timeZone: 'UTC' }).format(date)}</time></p>`;
}

function links(groups, current) {
  return groups.map(({ label, rankings }) => {
    const others = rankings.filter(({ path }) => path !== current);
    return others.length ? `<h3>${label}</h3><ul class="ranking-links">${others.map(({ path, title }) =>
      `<li><a href="${path}">${escape(title.replace(/ (?:in Deadlock)$|^Deadlock /g, ''))}</a></li>`).join('')}</ul>` : '';
  }).join('');
}

const page = (options) => layout({ section: 'stats', script: '/rankings.js', ...options });

export function rankingPage(ranking, groups, updatedAt) {
  const { title, path, noun, note, ranked, modifiers } = ranking;
  const lines = answer(ranking);
  const summary = lines.slice(0, modifiers ? 1 : 2).join(' ');
  const group = groups.find(({ rankings }) => rankings.includes(ranking));
  return page({
    title, heading: title, path, crumbs: [['Build planner', '/'], ['Stats', '/stats'], [title, path]],
    description: `${summary} Compare all ${ranked.length} Deadlock ${noun} in a sortable table.`,
    content: `<p class="reference-lead">${escape(lines.join(' '))}</p>
      ${controls(noun, ranking.order)}
      ${table({ ...ranking, caption: title })}
      <section class="reference-section sheet-notes" aria-labelledby="notes-title"><h2 id="notes-title">About these numbers</h2>
        ${note ? `<p>${escape(note)}</p>` : ''}
        ${ranking.hasMax ? '<p>Max level includes every boon but no items.</p>' : ''}
        <p>Tied ${noun} share a rank. The table updates when the game data does.</p>${checked(updatedAt)}</section>
      <section class="reference-section" aria-labelledby="more-title"><h2 id="more-title">More Rankings</h2>
        ${links([group], path)}<p><a href="/stats">All Deadlock stat rankings</a> · <a href="${HERO_SHEET}">Hero stats spreadsheet</a></p></section>`
  });
}

export function heroSheet(catalog, groups) {
  const start = (label, key, unit) => ({ label, unit, value: (row) => row.start[key] });
  const max = (label, key, unit) => ({ label, unit, value: (row) => row.max[key] });
  const rows = heroRows(catalog);
  const title = 'Deadlock Hero Stats Spreadsheet';
  return page({
    title, heading: title, path: HERO_SHEET, crumbs: [['Build planner', '/'], ['Stats', '/stats'], [title, HERO_SHEET]],
    description: `Compare health, move speed, stamina, weapon DPS, magazine, reload and range for all ${rows.length} Deadlock heroes in one sortable table.`,
    content: `<p class="reference-lead">Base stats for all ${rows.length} playable heroes. Values are at level 1 without items unless the column says max level. Choose a column heading to sort by it.</p>
      ${controls('heroes')}
      ${table({ caption: title, nameLabel: 'Hero', rows, ranked: false, columns: [
      start('Health', 'health'), max('Health, max level', 'health'), start('Regen /s', 'regen'), start('Move m/s', 'move'),
      start('Sprint m/s', 'sprint'), start('Stamina', 'stamina'), start('DPS', 'weaponDps'), max('DPS, max level', 'weaponDps'),
      start('DPS with reload', 'reloadDps'), start('Damage per shot', 'shotDamage'), start('Rounds /s', 'shotRate'),
      start('Magazine', 'ammo'), start('Reload s', 'reload'), start('Falloff start m', 'falloffStart'), start('Falloff end m', 'falloffEnd'),
      start('Heavy melee', 'heavyMelee'), max('Spirit Power, max level', 'spirit')] })}
      <section class="reference-section sheet-notes" aria-labelledby="notes-title"><h2 id="notes-title">About these numbers</h2>
        <p>${DPS_NOTE}</p>${checked(catalog.updatedAt)}</section>
      <section class="reference-section" aria-labelledby="more-title"><h2 id="more-title">Hero and Weapon Rankings</h2>
        ${links(groups.filter(({ key }) => key === 'heroes' || key === 'guns'))}</section>`
  });
}

export function rankingDirectory(groups) {
  const title = 'Deadlock Stat Rankings: Heroes, Weapons & Items';
  return page({
    title, heading: 'Deadlock Stat Rankings', path: '/stats', script: '', crumbs: [['Build planner', '/'], ['Stats', '/stats']],
    description: 'Find the Deadlock heroes with the most health, the highest DPS weapons, the best items for each stat and the shortest ultimate cooldowns.',
    content: `<p class="reference-lead">See which hero, weapon, item or ability leads each stat. Every ranking can be sorted from most to least or least to most.</p>
      <p class="sheet-link"><a class="button primary" href="${HERO_SHEET}">Open the hero stats spreadsheet</a></p>
      ${groups.map(({ key, label, rankings }) => `<section class="reference-section" aria-labelledby="${key}-title"><h2 id="${key}-title">${label}</h2>
        <ul class="hero-directory ranking-directory">${rankings.map((ranking) => {
    const top = edge(ranking.ranked, ranking.columns[0], !ranking.ascending);
    return `<li><a class="panel directory-card" href="${ranking.path}"><span><strong>${escape(ranking.title.replace(/ in Deadlock$|^Deadlock /g, ''))}</strong>
          <small>${escape(joined(top.rows))}: ${escape(top.value)}</small></span></a></li>`;
  }).join('')}</ul></section>`).join('')}`
  });
}

/** Rank links for a hero's reference page, keyed by stat. */
export function heroStandings(groups, heroId) {
  return Object.fromEntries(groups.filter(({ key }) => key === 'heroes' || key === 'guns').flatMap(({ rankings }) =>
    rankings.filter((ranking) => !ranking.maxOnly).map((ranking) => {
      const row = ranking.ranked.find(({ hero }) => hero.id === heroId);
      return [ranking.stat, row && { path: ranking.path, text: `#${row.rank} of ${ranking.ranked.length}`, title: ranking.title }];
    })));
}

export function rankingPaths(groups) {
  return ['/stats', HERO_SHEET, ...groups.flatMap(({ rankings }) => rankings.map(({ path }) => path))];
}

export function renderStats(catalog, pathname) {
  const groups = buildRankings(catalog);
  if (pathname === '/stats') return rankingDirectory(groups);
  if (pathname === HERO_SHEET) return heroSheet(catalog, groups);
  const ranking = groups.flatMap(({ rankings }) => rankings).find(({ path }) => path === pathname);
  return ranking && rankingPage(ranking, groups, catalog.updatedAt);
}
