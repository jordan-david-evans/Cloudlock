import { abilityNumbers, alwaysOn, calculateStats } from '../public/analysis.js';
import { amount, escape, heroRoutes, image, layout } from './seo.js';
import { SOULS, abilityScaling, heroItemGains, weaponShare } from './hero-items.js';
import { itemValues } from './value.js';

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

// Value pages rank the permanent part of each item bonus by its price. Stats
// with fewer than five always-on items are left to the ranking above.
const VALUE_MINIMUM = 5;
const VALUE_PAGES = ITEM_PAGES.filter((page) => !page.onTarget).map((page) => ({
  ...page, slug: `${page.slug}-per-soul`, value: true, minimum: VALUE_MINIMUM, title: `${page.title} per Soul`,
  order: ['Best value first', 'Worst value first']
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
  ['items', 'Items', ITEM_PAGES], ['value', 'Items per Soul', VALUE_PAGES], ['abilities', 'Abilities', ABILITY_PAGES]
];
const HERO_SHEET = '/stats/hero-stats-spreadsheet';
const BEST_VALUE = '/stats/best-value-items';
const VALUE_SHEET = '/stats/item-value-spreadsheet';
const INVESTMENT_SHEET = '/stats/soul-investment-bonuses';
const LEVEL_SHEET = '/stats/souls-per-level';
const BOON_SHEET = '/stats/hero-stats-per-boon';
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

const categoryName = (category) => category[0].toUpperCase() + category.slice(1);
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
    { label: 'Type', text: (row) => categoryName(row.item.category), category: true });
  return { ...page, nameLabel: 'Item', noun: 'items', columns, rows,
    note: page.onTarget ? 'Values are the effect on the target. Items are ranked by their largest single effect.'
      : 'Items are ranked by their largest single bonus, which may need a trigger. Use the “Always on” column for bonuses you keep all the time. Investment bonuses from spending souls in a category are not included.' };
}

function valueRanking(page, catalog) {
  const { rows } = itemRanking(page, catalog);
  const { unit } = page;
  return { ...page, nameLabel: 'Item', noun: 'items', rows: rows.filter((row) => row.permanent), columns: [
    { label: 'Per 1,000 souls', unit, value: (row) => row.perSouls },
    { label: `${page.label} from item`, unit, value: (row) => row.permanent },
    { label: `Souls per ${unit === '%' ? '1%' : unit ? `1${unit}` : `point of ${page.label === 'Spirit Power' ? page.label : page.label.toLowerCase()}`}`, value: (row) => row.item.cost / row.permanent },
    { label: 'Cost', value: (row) => row.item.cost },
    { label: 'Type', text: (row) => categoryName(row.item.category), category: true }
  ], note: 'Only always-on bonuses count, so triggered and conditional effects are left out. An item’s other stats are not counted here, so a low rank does not make it a bad buy. Costs are full shop prices, before credit for components you already own.' };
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
        : key === 'value' ? valueRanking(page, catalog)
        : key === 'abilities' ? abilityRanking(page, heroes)
          // Ranks are stored on rows, so every hero ranking needs its own copies.
          : heroRanking(page, key, heroes.map((row) => ({ ...row })))))
      // A list that is too short, or where everyone ties, answers no question.
      .filter(({ ranked, columns, minimum = 3 }) => ranked.length >= minimum && new Set(ranked.map((row) => round(columns[0].value(row)))).size > 1)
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
  if (ranking.value) {
    const total = columns[1];
    const biggest = edge(ranked, total, true);
    lines.push(`${claim(top, `${most} per soul`, 'give', 'gives')} per 1,000 souls.`);
    if (top.rows.length === 1) lines.push(`It adds ${amount(total.value(top.rows[0]), total.unit)} for ${amount(top.rows[0].item.cost)} souls.`);
    lines.push(biggest.rows[0] === top.rows[0] && biggest.rows.length === 1 ? 'It is also the biggest always-on bonus from a single item.'
      : `${claim(biggest, 'the biggest always-on bonus from a single item', 'give', 'gives')}.`);
    return lines;
  }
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

function table({ caption, nameLabel, columns, rows, ascending = false, ranked = true, id = 'ranking' }) {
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
    <table class="sheet" id="${id}"><caption class="sr-only">${escape(caption)}</caption>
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
  return Number.isNaN(date.getTime()) ? '' : `<p class="sheet-date">Game data last changed <time datetime="${date.toISOString()}">${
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
  const { title, path, noun, note, ranked, modifiers, value } = ranking;
  const lines = answer(ranking);
  const summary = lines.slice(0, modifiers && !value ? 1 : 2).join(' ');
  const group = groups.find(({ rankings }) => rankings.includes(ranking));
  const partnerPath = value ? path.replace(/-per-soul$/, '') : `${path}-per-soul`;
  const partner = groups.flatMap(({ rankings }) => rankings).find((entry) => entry.path === partnerPath);
  return page({
    title, heading: title, path, crumbs: [['Build planner', '/'], ['Stats', '/stats'], [title, path]],
    description: `${summary} Compare all ${ranked.length} Deadlock ${noun} in a sortable table.`,
    content: `<p class="reference-lead">${escape(lines.join(' '))}</p>
      ${controls(noun, ranking.order)}
      ${table({ ...ranking, caption: title })}
      <section class="reference-section sheet-notes" aria-labelledby="notes-title"><h2 id="notes-title">About these numbers</h2>
        ${note ? `<p>${escape(note)}</p>` : ''}
        ${partner ? `<p>${value ? 'To compare the biggest bonuses whatever they cost, including triggered effects, see' : 'To compare value for money, see'} <a href="${partner.path}">${escape(partner.title)}</a>.</p>` : ''}
        ${value ? `<p>Buying any item also counts towards that category’s <a href="${INVESTMENT_SHEET}">soul investment bonus</a>, which is not included here. To judge all of an item’s stats together, see <a href="${BEST_VALUE}">best value items</a>.</p>` : ''}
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

function referencePage(catalog, { title, path, description, lead, body, notes = '', ...options }) {
  return page({
    title, heading: title, path, description, crumbs: [['Build planner', '/'], ['Stats', '/stats'], [title, path]], ...options,
    content: `<p class="reference-lead">${escape(lead)}</p>${body}
      <section class="reference-section sheet-notes" aria-labelledby="notes-title"><h2 id="notes-title">About these numbers</h2>${notes}</section>
      <section class="reference-section" aria-labelledby="more-title"><h2 id="more-title">More Soul Economy Pages</h2>
        <ul class="ranking-links">${economyPages(catalog).filter((entry) => entry.path !== path).map((entry) =>
    `<li><a href="${entry.path}">${entry.name}</a></li>`).join('')}<li><a href="/stats">All Deadlock stat rankings</a></li></ul></section>`
  });
}

const recipe = (mix) => mix.map(({ item, souls }) => `${item.name} (${amount(Math.round(souls))})`).join(' + ');

/** Items with always-on stats to compare, best value first. */
function bestValueRows(catalog) {
  return itemValues(namedItems(catalog)).filter(({ worth }) => worth > 0)
    .map((entry) => ({ ...entry, name: entry.item.name, picture: entry.item.image }));
}

function bestValueSheet(catalog) {
  const columns = [
    { label: 'Stat value', unit: '%', value: ({ worth, item }) => Math.round(worth / item.cost * 100) },
    { label: 'Same stats elsewhere', value: ({ worth }) => Math.round(worth) },
    { label: 'Cost', value: ({ item }) => item.cost },
    { label: 'Left to justify', value: ({ worth, item }) => Math.max(0, Math.round(item.cost - worth)) },
    { label: 'Value with limited effects', unit: '%', value: ({ boosted, item }) => Math.round(boosted / item.cost * 100) },
    { label: 'Not counted', text: ({ item, penalty, uncounted }) =>
      [item.effects?.length && 'Effect', penalty && 'Penalty', uncounted && 'Rare stat'].filter(Boolean).join(', ') },
    { label: 'Type', text: ({ item }) => categoryName(item.category), category: true },
    { label: 'Cheapest way to match it, in souls', text: ({ mix }) => recipe(mix) }
  ];
  const { ranked } = finish({ slug: 'best-value-items', rows: bestValueRows(catalog), columns });
  const [top] = ranked;
  const over = ranked.filter((row) => row.worth > row.item.cost).length;
  const tiers = [...new Set(ranked.map(({ item }) => item.cost))].sort((a, b) => a - b);
  const describe = (row) => `${row.name} (${amount(columns[0].value(row), '%')})`;
  const lead = `${top.name} has the best stat value in Deadlock at ${amount(columns[0].value(top), '%')}. It costs ${amount(top.item.cost)} souls, and matching its always-on stats with other items would cost ${amount(Math.round(top.worth))}.`;
  const title = 'Best Value Items in Deadlock';
  return referencePage(catalog, {
    title, path: BEST_VALUE, lead: `${lead} ${over} of ${ranked.length} items cost less than their stats would elsewhere.`,
    description: `${lead} See every item ranked by all its stats.`,
    body: `${controls('items', ['Best value first', 'Worst value first'])}${table({ caption: title, nameLabel: 'Item', rows: ranked, columns })}
      <section class="reference-section" aria-labelledby="price-title"><h2 id="price-title">Best Stat Value at Each Price</h2>
        <ul class="value-tiers">${tiers.map((cost) => `<li><b>${amount(cost)} souls:</b> ${
    escape(ranked.filter(({ item }) => item.cost === cost).slice(0, 3).map(describe).join(', '))}</li>`).join('')}</ul></section>`,
    notes: `<p><b>Stat value</b> asks one question: what is the cheapest way to get at least the same always-on stats from other items? At 100% the item is priced the same as its best alternative. Above 100% it is a bargain. This counts every stat together without anyone choosing how much each stat should matter.</p>
      <p><b>A low score is not a bad item.</b> Damage, healing, stuns and other special effects are not counted, and they are what most expensive items are for. “Left to justify” is how many souls that effect has to be worth to you.</p>
      <p><b>Value with limited effects</b> adds stat bonuses that need a trigger or have a condition, as if they were always active. Real value sits between the two scores.</p>
      <p>Matches can use part of an item or several copies, which you can’t do in a match, so read them as exchange rates. Few items sell cooldown reduction, ability duration and similar stats, so those can score very high. Stats sold by fewer than three items are marked “Rare stat” and left out, and penalties are marked but not deducted. ${''
    }Items with no always-on stats to compare are not listed. Item slots, components and <a href="${INVESTMENT_SHEET}">investment bonuses</a> are not included.</p>
      <p>To compare one stat at a time, use the <a href="${VALUE_SHEET}">item value spreadsheet</a>.</p>${checked(catalog.updatedAt)}`
  });
}

function valueSheet(catalog, groups) {
  const value = groups.find(({ key }) => key === 'value')?.rankings ?? [];
  const rates = new Map();
  for (const { slug, ranked } of value) {
    for (const row of ranked) rates.set(row.item, { ...rates.get(row.item), [slug]: row.perSouls });
  }
  const rows = [...rates].map(([item, perSouls]) => ({ name: item.name, picture: item.image, item, perSouls }))
    .sort((a, b) => a.name.localeCompare(b.name));
  const title = 'Deadlock Item Value Spreadsheet';
  return referencePage(catalog, {
    title, path: VALUE_SHEET,
    description: `Compare what ${rows.length} Deadlock items give per 1,000 souls: health, weapon damage, Spirit Power, resists, lifesteal and more in one sortable table.`,
    lead: `What each item’s always-on stats give per 1,000 souls. Choose a column heading to find the best value for that stat, or filter by item or category.`,
    body: `${controls('items')}${table({ caption: title, nameLabel: 'Item', rows, ranked: false, columns: [
      { label: 'Cost', value: (row) => row.item.cost }, { label: 'Type', text: (row) => categoryName(row.item.category), category: true },
      ...value.map(({ slug, label, unit }) => ({ label, unit, value: (row) => row.perSouls[slug] }))] })}`,
    notes: `<p>Every stat column is an amount per 1,000 souls at full shop price. Triggered and conditional effects are left out, so items built around an active or a proc look weaker than they play.</p>${checked(catalog.updatedAt)}`
  });
}

/** Economy tables describe every hero at once, so they need data all heroes share. */
function shared(catalog, key) {
  const [first, ...rest] = catalog.heroes.map((hero) => JSON.stringify(hero[key] ?? null));
  return first && rest.every((entry) => entry === first) ? catalog.heroes[0][key] : undefined;
}

const INVESTMENT_STATS = [['weapon', 'Weapon damage', '%'], ['vitality', 'Base health', '%'], ['spirit', 'Spirit Power', '']];

function investmentSheet(catalog) {
  const tracks = shared(catalog, 'investments');
  const steps = Object.fromEntries(INVESTMENT_STATS.map(([key]) => [key, tracks[key].map((step, index) => {
    const before = tracks[key][index - 1] ?? { souls: 0, bonus: 0 };
    const gain = step.bonus - before.bonus;
    const cost = step.souls - before.souls;
    return { ...step, gain, cost, rate: gain / cost * 1000 };
  })]));
  const rows = [...new Set(INVESTMENT_STATS.flatMap(([key]) => tracks[key].map(({ souls }) => souls)))].sort((a, b) => a - b)
    .map((souls) => ({ name: amount(souls), ...Object.fromEntries(INVESTMENT_STATS.map(([key]) => [key, steps[key].find((step) => step.souls === souls)])) }));
  const best = INVESTMENT_STATS.map(([key, label, unit]) => {
    // On equal rates the later, larger step is the more useful one to know.
    const step = steps[key].reduce((a, b) => round(b.rate) >= round(a.rate) ? b : a);
    return { souls: step.souls, text: `${amount(step.gain, unit)} ${label === 'Spirit Power' ? label : label.toLowerCase()}` };
  });
  const same = best.every(({ souls }) => souls === best[0].souls);
  const lead = same ? `In every category, no step is better value than the one to ${amount(best[0].souls)} souls. It adds ${best[0].text}, ${best[1].text} or ${best[2].text}.`
    : `The best value steps are ${best.map(({ souls, text }) => `${amount(souls)} souls for ${text}`).join(', ')}.`;
  const title = 'Deadlock Soul Investment Bonuses';
  return referencePage(catalog, {
    title, path: INVESTMENT_SHEET, script: '', lead: `The items you own in a category earn a bonus based on what they cost in total. ${lead}`,
    description: `${lead} See every Deadlock weapon, vitality and spirit investment breakpoint.`,
    body: table({ caption: title, nameLabel: 'Souls invested', rows, ranked: false, columns: [
      ...INVESTMENT_STATS.map(([key, label, unit]) => ({ label, unit, value: (row) => row[key]?.bonus })),
      ...INVESTMENT_STATS.map(([key, label, unit]) => ({ label: `${label} per 1,000 souls`, unit, value: (row) => row[key]?.rate }))] }),
    notes: `<p>The first three columns are the total bonus at that investment. The last three show what the step from the previous breakpoint is worth per 1,000 extra souls. These bonuses are the same for every hero and come on top of each item’s own stats.</p>
      <p>Use the <a href="/">build planner</a> to see which breakpoints your build reaches.</p>${checked(catalog.updatedAt)}`
  });
}

function levelSheet(catalog) {
  const levels = shared(catalog, 'levels');
  let boons = 0;
  const rows = levels.map(({ level, souls, boon }, index) => ({
    name: String(level), souls, step: index ? souls - levels[index - 1].souls : 0, boons: boons += boon ? 1 : 0
  }));
  const last = rows.at(-1);
  const half = rows.find(({ souls }) => souls >= last.souls / 2);
  const lead = `Reaching level ${last.name}, the maximum, takes ${amount(last.souls)} souls. Half of those souls get you to about level ${half.name}.`;
  const title = 'Deadlock Souls Needed for Each Level';
  return referencePage(catalog, {
    title, path: LEVEL_SHEET, script: '', lead, description: `${lead} See the Deadlock soul cost of every level and boon.`,
    body: table({ caption: title, nameLabel: 'Level', rows, ranked: false, columns: [
      { label: 'Total souls', value: (row) => row.souls }, { label: 'Souls from previous level', value: (row) => row.step },
      { label: 'Boons', value: (row) => row.boons }] }),
    notes: `<p>Levels depend on total souls earned, not on what you have left after buying items. Every hero uses the same soul costs, but each gains different stats. Compare them in <a href="${BOON_SHEET}">hero stats per boon</a>.</p>${checked(catalog.updatedAt)}`
  });
}

function boonSheet(catalog) {
  const levels = shared(catalog, 'levels');
  const thousands = levels.at(-1).souls / 1000;
  const boon = (label, key, unit) => ({ label, unit, value: (row) => row.hero.boons?.[key] ?? 0 });
  const columns = [boon('Health per boon', 'BASE_HEALTH_FROM_LEVEL'),
    { label: 'Health per 1,000 souls', value: (row) => (row.max.health - row.start.health) / thousands },
    boon('Bullet damage per boon', 'BASE_BULLET_DAMAGE_FROM_LEVEL'),
    { label: 'DPS per 1,000 souls', value: (row) => (row.max.weaponDps - row.start.weaponDps) / thousands },
    boon('Spirit Power per boon', 'TECH_POWER'),
    { label: 'Spirit Power per 1,000 souls', value: (row) => row.max.spirit / thousands },
    boon('Melee damage per boon', 'BASE_MELEE_DAMAGE_FROM_LEVEL')];
  const rows = heroRows(catalog);
  const lead = `${claim(edge(rows, columns[1], true), 'the most health per soul earned', 'gain', 'gains')} per 1,000 souls. ${
    claim(edge(rows, columns[3], true), 'the most weapon DPS', 'gain', 'gains')}, and ${
    claim(edge(rows, columns[5], true), 'the most Spirit Power', 'gain', 'gains')}.`;
  const title = 'Deadlock Hero Stats per Boon and per Soul';
  return referencePage(catalog, {
    title, path: BOON_SHEET, lead, description: `${lead} Compare all ${rows.length} Deadlock heroes.`,
    body: `${controls('heroes')}${table({ caption: title, nameLabel: 'Hero', rows, ranked: false, columns })}`,
    notes: `<p>Heroes gain a boon as they earn souls, whatever they buy. The per 1,000 souls columns average the gain from level 1 to max level, without items or investment bonuses. ${DPS_NOTE}</p>
      <p>See <a href="${LEVEL_SHEET}">the souls needed for each level</a>.</p>${checked(catalog.updatedAt)}`
  });
}

const hasBoons = (catalog) => Boolean(shared(catalog, 'levels')?.some(({ boon }) => boon));

export const HERO_ITEMS = '/stats/best-items-by-hero';
export const bestItemsPath = ({ path }) => `${path}/best-items`;
const namedItems = (catalog) => catalog.items.filter((item) => item.name !== item.code);
const PASSIVE_SCALING = {
  EClipSize: ['rounds in the magazine'], EFireRate: ['fire rate', '%'], EBulletDamage: ['bullet damage'],
  EMaxMoveSpeed: ['move speed', ' m/s'], ESprintSpeed: ['sprint speed', ' m/s'], EHeavyMeleeDamage: ['heavy melee damage'],
  EBaseHealthRegen: ['health regen', ' /s'], EBulletArmorDamageReduction: ['bullet resist', '%'], ETechArmorDamageReduction: ['spirit resist', '%']
};

/** How often the average hero's players buy each item. */
function averageShares({ heroes }) {
  const all = Object.values(heroes);
  const totals = {};
  for (const { items } of all) for (const [id, share] of Object.entries(items)) totals[id] = (totals[id] ?? 0) + share / all.length;
  return totals;
}

function heroItemRows(catalog, hero) {
  const bought = catalog.purchases.heroes[hero.id].items;
  const average = averageShares(catalog.purchases);
  const { gunShare, rows } = heroItemGains(hero, namedItems(catalog), bought);
  return { gunShare, rows: rows.map((row) => {
    const share = bought[row.item.id] ?? 0;
    return { ...row, name: row.item.name, picture: row.item.image, share: share * 100, lift: share >= 0.01 ? share / average[row.item.id] : undefined };
  }) };
}

const top = (rows, key, count = 3) => rows.filter((row) => row[key] > 0).sort((a, b) => b[key] - a[key] || a.name.localeCompare(b.name)).slice(0, count);
const percent = (value) => amount(Math.round(value), '%');
/** Items this hero's players buy far more than others do, ignoring rarely bought ones. */
const signatures = (rows, count) => top(rows.filter(({ share, lift }) => share >= 20 && lift >= 1.5), 'lift', count);

export function renderHeroItems(catalog, route) {
  const { hero, path } = route;
  const { gunShare, rows } = heroItemRows(catalog, hero);
  const title = `Best Items for ${hero.name} in Deadlock`;
  const popular = top(rows, 'share');
  const special = signatures(rows, 3);
  const gun = Math.round(gunShare * 100);
  const lead = `${hero.name} players buy ${joined(popular)} most often.${
    special.length ? ` Compared with other heroes, ${special.length > 1 ? 'their standout picks are' : 'their standout pick is'} ${joined(special)}.` : ''}`;
  const columns = [
    { label: 'Overall stat gain', unit: '%', value: ({ overall }) => overall }, { label: 'Players who buy it', unit: '%', value: ({ share }) => share },
    { label: 'Compared with other heroes', unit: '×', value: ({ lift }) => lift }, { label: 'Cost', value: ({ item }) => item.cost },
    { label: 'Gun damage', unit: '%', value: (row) => row.gun }, { label: 'Ability damage', unit: '%', value: ({ ability }) => ability },
    { label: 'Toughness', unit: '%', value: ({ toughness }) => toughness }, { label: 'Overall with limited effects', unit: '%', value: ({ active }) => active },
    { label: 'Type', text: ({ item }) => categoryName(item.category), category: true }
  ];
  const { ranked } = finish({ slug: '', rows, columns });
  const tiers = [...new Set(rows.map(({ item }) => item.cost))].sort((a, b) => a - b);
  const list = (entries, key) => escape(entries.map((row) => `${row.name} (${percent(row[key])})`).join(', ') || '—');
  const scaling = abilityScaling(hero);
  const passive = Object.entries(hero.scale ?? {}).filter(([key, value]) => PASSIVE_SCALING[key] && value)
    .map(([key, value]) => `${Math.round(value * 1000) / 1000}${PASSIVE_SCALING[key][1] ?? ''} ${PASSIVE_SCALING[key][0]}`);
  const steepest = scaling.filter(({ perSpirit }) => perSpirit > 0).sort((a, b) => b.perSpirit - a.perSpirit)[0];
  const date = new Date(catalog.purchases.updatedAt);
  return page({
    title, heading: title, path: bestItemsPath(route), section: 'heroes',
    crumbs: [['Build planner', '/'], ['Heroes', '/heroes'], [hero.name, path], ['Best items', bestItemsPath(route)]],
    description: `${hero.name} players buy ${joined(popular)} most often. See what every item adds to ${hero.name}’s gun, abilities and toughness.`,
    content: `<p class="reference-lead">${escape(lead)}</p>
      <section class="reference-section" aria-labelledby="price-title"><h2 id="price-title">Best ${escape(hero.name)} Items at Each Price</h2>
        <div class="panel sheet-scroll" tabindex="0" role="region" aria-labelledby="price-title"><table class="sheet price-picks">
          <thead><tr><th scope="col" class="name-cell">Souls</th><th scope="col" data-type="text">Bought most by ${escape(hero.name)} players</th><th scope="col" data-type="text">Biggest overall stat gain</th></tr></thead>
          <tbody>${tiers.map((cost) => { const tier = rows.filter(({ item }) => item.cost === cost);
      return `<tr><th scope="row" class="name-cell">${amount(cost)}</th><td class="text-cell">${list(top(tier, 'share'), 'share')}</td><td class="text-cell">${list(top(tier, 'overall'), 'overall')}</td></tr>`; }).join('')}</tbody></table></div>
        <p class="sheet-date">The two lists often differ. Players also value damage, healing, stuns and other special effects, which stat gain can’t measure.</p></section>
      <section class="reference-section" aria-labelledby="scaling-title"><h2 id="scaling-title">How ${escape(hero.name)} Scales</h2>
        <p>${escape(hero.name)} players put ${gun}% of their weapon and spirit item souls into weapon items and ${100 - gun}% into spirit items.${
      steepest ? ` ${escape(steepest.ability.name)} gains the most damage from Spirit Power, at ${amount(round(steepest.perSpirit))} per point.` : ''}${
      passive.length ? ` Each point of Spirit Power also adds ${escape(passive.join(' and '))}.` : ''}</p>
        ${scaling.length ? table({ id: 'ability-scaling', caption: `${hero.name} ability scaling`, nameLabel: 'Ability', ranked: false,
      rows: scaling.map((entry) => ({ ...entry, name: entry.ability.name, picture: entry.ability.image })), columns: [
        { label: 'Main damage number', text: ({ main }) => main.label }, { label: 'Without Spirit Power', value: ({ base }) => base },
        { label: 'Added per Spirit Power', value: ({ perSpirit }) => perSpirit }, { label: `At ${amount(SOULS)} souls`, value: ({ now }) => now }] }) : ''}</section>
      <section class="reference-section" aria-labelledby="all-title"><h2 id="all-title">Every Item for ${escape(hero.name)}</h2>
        ${controls('items', ['Biggest gain first', 'Smallest gain first'])}${table({ caption: title, nameLabel: 'Item', rows: ranked, columns })}</section>
      <section class="reference-section sheet-notes" aria-labelledby="notes-title"><h2 id="notes-title">About these numbers</h2>
        <p><b>Stat gain</b> adds one item to ${escape(hero.name)} at ${amount(SOULS)} souls earned, with abilities fully upgraded and no other items. Gun damage includes reloading. Ability damage averages the main damage number of each damaging ability and counts cooldown reduction. Toughness averages effective health against bullets and spirit damage.</p>
        <p><b>Overall</b> multiplies the damage gain by the toughness gain. Gun and ability damage are weighted by how ${escape(hero.name)} players split their spending. It counts always-on stats only. “With limited effects” treats bonuses that need a trigger as always active.</p>
        <p><b>Not included:</b> damage, healing and control from item effects, melee damage, ability range, move speed, lifesteal and <a href="${INVESTMENT_SHEET}">investment bonuses</a>. Being bought often does not prove an item is strong, but it does show what stat gain misses.</p>
        <p>Purchases cover ${amount(catalog.purchases.heroes[hero.id].matches)} ${escape(hero.name)} games in the 30 days to <time datetime="${date.toISOString()}">${
      new Intl.DateTimeFormat('en-GB', { dateStyle: 'long', timeZone: 'UTC' }).format(date)}</time>.</p>${checked(catalog.updatedAt)}</section>
      <section class="reference-section" aria-labelledby="more-title"><h2 id="more-title">Keep Planning</h2><ul class="ranking-links">
        <li><a href="/?hero=${hero.id}">Build ${escape(hero.name)}</a></li><li><a href="${path}">${escape(hero.name)} stats and abilities</a></li>
        <li><a href="${HERO_ITEMS}">Best items for every hero</a></li><li><a href="${BEST_VALUE}">Best value items</a></li></ul></section>`
  });
}

function heroItemsSheet(catalog) {
  const rows = heroRoutes(catalog.heroes).filter(({ hero }) => catalog.purchases.heroes[hero.id]).map((route) => {
    const { gunShare, rows: items } = heroItemRows(catalog, route.hero);
    return { name: route.hero.name, picture: route.hero.portrait, href: bestItemsPath(route), gunShare: gunShare * 100, items };
  });
  const names = (entries) => entries.map(({ name }) => name).join(', ');
  const columns = [{ label: 'Weapon share of spending', unit: '%', value: ({ gunShare }) => Math.round(gunShare) },
    { label: 'Bought most', text: ({ items }) => names(top(items, 'share')) },
    { label: 'Standout picks', text: ({ items }) => names(signatures(items, 3)) },
    { label: 'Biggest stat gain, 3,200 souls or less', text: ({ items }) => names(top(items.filter(({ item }) => item.cost <= 3200), 'overall')) }];
  const lead = `${claim(edge(rows, columns[0], true), 'the most weapon-focused hero', 'are', 'is').replace(' at ', ', with ')} of weapon and spirit item souls going into weapon items. ${
    claim(edge(rows, columns[0], false), 'the least', 'are', 'is').replace(' at ', ', with ')}.`;
  const title = 'Best Items for Every Deadlock Hero';
  return referencePage(catalog, {
    title, path: HERO_ITEMS, lead: `Choose a hero to see their best items by purchases and by stat gain. ${lead}`,
    description: `See the best items for all ${rows.length} Deadlock heroes, based on what their players buy and how each hero’s gun, abilities and health scale.`,
    body: `${controls('heroes')}${table({ caption: title, nameLabel: 'Hero', rows, ranked: false, columns })}`,
    notes: `<p>Standout picks are items a hero’s players buy at least 1.5 times as often as the average hero’s players do. Each hero page explains how stat gain is worked out and what it leaves out.</p>${checked(catalog.updatedAt)}`
  });
}

const ECONOMY = [
  { path: HERO_ITEMS, name: 'Best Items by Hero', summary: 'What to buy on each hero', ready: (catalog) => Object.keys(catalog.purchases?.heroes ?? {}).length > 0, render: heroItemsSheet },
  { path: BEST_VALUE, name: 'Best Value Items', summary: 'All stats combined against cost', ready: (catalog) => bestValueRows(catalog).length > 2, render: bestValueSheet },
  { path: VALUE_SHEET, name: 'Item Value Spreadsheet', summary: 'Every stat per 1,000 souls', ready: () => true, render: valueSheet },
  { path: INVESTMENT_SHEET, name: 'Soul Investment Bonuses', summary: 'Weapon, vitality and spirit breakpoints', render: investmentSheet,
    ready: (catalog) => { const tracks = shared(catalog, 'investments'); return INVESTMENT_STATS.every(([key]) => tracks?.[key]?.length); } },
  { path: LEVEL_SHEET, name: 'Souls Needed for Each Level', summary: 'Soul cost of every level and boon', ready: hasBoons, render: levelSheet },
  { path: BOON_SHEET, name: 'Hero Stats per Boon and per Soul', summary: 'What each hero gains from souls', ready: hasBoons, render: boonSheet }
];

const economyPages = (catalog) => ECONOMY.filter(({ ready }) => ready(catalog));

export function rankingDirectory(groups, catalog) {
  const title = 'Deadlock Stat Rankings: Heroes, Weapons & Items';
  return page({
    title, heading: 'Deadlock Stat Rankings', path: '/stats', script: '', crumbs: [['Build planner', '/'], ['Stats', '/stats']],
    description: 'Find the Deadlock heroes with the most health, the highest DPS weapons, the best items for each stat, the best value per soul and the shortest ultimate cooldowns.',
    content: `<p class="reference-lead">See which hero, weapon, item or ability leads each stat. Every ranking can be sorted from most to least or least to most.</p>
      <p class="sheet-link"><a class="button primary" href="${HERO_SHEET}">Open the hero stats spreadsheet</a></p>
      <section class="reference-section" aria-labelledby="economy-title"><h2 id="economy-title">Soul Economy</h2>
        <ul class="hero-directory ranking-directory">${economyPages(catalog).map(({ path, name, summary }) =>
    `<li><a class="panel directory-card" href="${path}"><span><strong>${name}</strong><small>${summary}</small></span></a></li>`).join('')}</ul></section>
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

export function rankingPaths(groups, catalog) {
  return ['/stats', HERO_SHEET, ...economyPages(catalog).map(({ path }) => path), ...groups.flatMap(({ rankings }) => rankings.map(({ path }) => path))];
}

export function renderStats(catalog, pathname) {
  const groups = buildRankings(catalog);
  if (pathname === '/stats') return rankingDirectory(groups, catalog);
  if (pathname === HERO_SHEET) return heroSheet(catalog, groups);
  const economy = economyPages(catalog).find(({ path }) => path === pathname);
  if (economy) return economy.render(catalog, groups);
  const ranking = groups.flatMap(({ rankings }) => rankings).find(({ path }) => path === pathname);
  return ranking && rankingPage(ranking, groups, catalog.updatedAt);
}
