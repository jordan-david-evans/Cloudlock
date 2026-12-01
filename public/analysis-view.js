import { abilityNumbers, calculateStats, HEADLINES, INVESTMENT_LABELS, STAT_GROUPS } from './analysis.js';

const number = new Intl.NumberFormat('en', { maximumFractionDigits: 2 });
const specs = STAT_GROUPS.flatMap(([, rows]) => rows);
const BUILD_LABELS = { innate: 'Innate', active: 'Active', passive: 'Passive', base: 'Base' };

export function text(value = '') {
  const chars = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  return String(value).replace(/[&<>"']/g, (char) => chars[char]);
}

export function amount(value, unit = '') {
  if (!Number.isFinite(value)) return '—';
  return number.format(Math.abs(value) < .005 ? 0 : value) + unit;
}

function deltaMarkup(value, unit) {
  const valueClass = value < 0 ? 'down' : 'up';
  if (!Number.isFinite(value) || Math.abs(value) < .005) return '<span class="stat-delta quiet">—</span>';
  return `<span class="stat-delta ${valueClass}">${value > 0 ? '+' : ''}${amount(value, unit)}</span>`;
}

function tableMarkup(rows, baseLabel = 'Base', buildLabel = 'With build') {
  return `<table class="stat-table"><thead><tr><th scope="col">Stat</th><th scope="col">${baseLabel}</th>
    <th scope="col">${buildLabel}</th><th scope="col">Change</th></tr></thead><tbody>
    ${rows.map(({ label, unit, base, built }) => `<tr><th scope="row">${text(label)}</th><td>${amount(base, unit)}</td>
      <td>${amount(built, unit)}</td><td>${deltaMarkup(built - base, unit)}</td></tr>`).join('')}
    </tbody></table>`;
}

function compareRows(baseline, current, rows = specs) {
  return rows.map((spec) => ({ ...spec, base: baseline.values[spec.key], built: current.values[spec.key] }))
    .filter((row) => Number.isFinite(row.base) || Number.isFinite(row.built));
}

function investmentValue(category, bonus) {
  return `+${amount(bonus)}${category === 'spirit' ? '' : '%'} ${INVESTMENT_LABELS[category]}`;
}

function investmentChanges(before, after) {
  return after.investments.flatMap((track, index) => {
    const previous = before.investments[index];
    if (!track.available || previous.bonus === track.bonus) return [];
    const bonus = track.bonus - previous.bonus;
    return [`${bonus > 0 ? '+' : ''}${amount(bonus)}${track.category === 'spirit' ? '' : '%'} ${INVESTMENT_LABELS[track.category]}`];
  });
}

function incomeEffects(items) {
  return items.flatMap((item) => {
    const find = /(?:souls|gold|refund)/i;
    const lines = [...new Set([...(item.effects ?? []).map(({ text: effect }) => effect),
      item.description, ...(item.stats ?? []).map((stat) => `${stat.label} ${stat.value}`)].filter((line) => line && find.test(line)))];
    return lines.length ? [{ item, lines }] : [];
  });
}

export function renderAnalysis({ hero, purchasePlan, itemsById, stage, earned }) {
  const target = document.getElementById('analysis-body');
  if (!hero?.base) {
    target.innerHTML = '<p class="analysis-empty">Choose a hero to see their stats and investment bonuses.</p>';
    return;
  }
  const snapshot = purchasePlan.snapshots[stage] ?? { owned: [], total: 0, listTotal: 0, missing: 0 };
  const owned = snapshot.owned.map((id) => itemsById.get(id)).filter(Boolean);
  const baseline = calculateStats(hero);
  const current = calculateStats(hero, owned, earned ?? 0);
  const headlines = compareRows(baseline, current, HEADLINES.map((key) => specs.find((spec) => spec.key === key)));
  const summary = headlines.map(({ label, unit, base, built }) => `<div class="metric">
      <span>${text(label)}</span><strong>${amount(built, unit)}</strong>
      <small>Base ${amount(base, unit)} ${deltaMarkup(built - base, unit)}</small></div>`).join('');
  const credit = snapshot.listTotal - snapshot.total;
  const balance = earned == null ? '' : `<span>${earned >= snapshot.total ? 'Souls left' : 'Souls short'}
    <strong>${amount(Math.abs(earned - snapshot.total))}</strong></span>`;
  const economic = `
    <div class="economy-summary">
      <span>Purchase spend<strong>${amount(snapshot.total)}${snapshot.missing ? '+' : ''}</strong></span>
      <span title="Credit applied at checkout for already owned components">Component credit<strong>${amount(credit)}</strong></span>
      <span>Items equipped<strong>${owned.length}</strong></span>
      ${balance}
    </div>
    <div class="investments">${current.investments.map((track) => {
      const last = track.current?.souls ?? 0;
      const goal = track.next?.souls ?? Math.max(last, 1);
      return `<div class="investment ${track.category}">
        <div><strong>${track.category}</strong><span>${amount(track.spent)} souls</span></div>
        <strong class="investment-bonus">${track.available ? investmentValue(track.category, track.bonus) : 'Bonus unavailable'}</strong>
        ${track.available ? `<progress max="${goal}" value="${Math.min(goal, track.spent)}"
          aria-label="${track.category} investment toward the next bonus"></progress>` : ''}
        <small>${track.next
          ? `${amount(track.next.souls - track.spent)} to ${investmentValue(track.category, track.next.bonus)}`
          : track.available ? 'Highest bonus reached' : ''}</small>
      </div>`;
    }).join('')}</div>`;
  const income = incomeEffects(owned);
  const effects = current.unmodeled.map(({ item, extra }) => `<div class="effect-item">
      <strong>${text(item.name)}</strong>${itemEffectsMarkup(item, extra)}</div>`).join('');
  const opened = new Set([...target.querySelectorAll('details[open]')].map((details) => details.dataset.group));
  target.innerHTML = `
    <p class="level-caption">Level ${current.level.level} · ${current.level.boons} ${current.level.boons === 1 ? 'boon' : 'boons'}
      ${current.level.next ? `<span>Next level at ${amount(current.level.next.souls)} earned souls</span>` : ''}</p>
    <div class="metrics">${summary}</div>
    <section class="analysis-block" aria-label="Build economy"><h3>Build economy</h3>${economic}
      ${income.length ? `<details data-group="income" ${opened.has('income') ? 'open' : ''}><summary>Soul and refund effects</summary>
        ${income.map(({ item, lines }) => `<p><strong>${text(item.name)}</strong> · ${text(lines.join(' / '))}</p>`).join('')}</details>` : ''}
    </section>
    <section class="analysis-block" aria-label="Detailed stat comparison"><h3>Stat comparison</h3>
      ${STAT_GROUPS.map(([group, rows]) => `<details data-group="${group}" ${opened.has(group) ? 'open' : ''}>
        <summary>${group}</summary>${tableMarkup(compareRows(baseline, current, rows))}</details>`).join('')}
      ${effects ? `<details data-group="effects" ${opened.has('effects') ? 'open' : ''}>
        <summary>Item effects and conditions</summary>${effects}</details>` : ''}
      <p class="analysis-note">Estimates use base hero stats, boons and equipped items. Weapon DPS assumes every projectile hits before falloff. Triggered effects and ability damage are shown in their own breakdowns.</p>
    </section>`;
}

export function itemEffectsMarkup(item, stats = item.stats ?? []) {
  const effects = item.effects ?? [];
  const uniqueDescription = item.description && !effects.some(({ text: effect }) => effect === item.description);
  const labels = [...new Set([...stats.map((stat) => stat.section), ...effects.map((effect) => effect.section)])];
  return `${uniqueDescription ? `<p>${text(item.description)}</p>` : ''}${labels.map((section) => `
    <div class="effect-group">
      <h4>${text(BUILD_LABELS[section] ?? section)}</h4>
      ${effects.filter((effect) => effect.section === section).map((effect) => `<p>${text(effect.text)}</p>`).join('')}
      ${stats.some((stat) => stat.section === section) ? `<dl class="stats">${stats.filter((stat) => stat.section === section).map((stat) =>
      `<div><dt>${text(stat.label)}${stat.condition ? ` <small>${text(stat.condition)}</small>` : ''}</dt>
      <dd>${text(stat.value)}</dd></div>`).join('')}</dl>` : ''}
    </div>`).join('')}`;
}

export function purchaseImpact(hero, purchase, itemsById, earned, heading) {
  if (!hero?.base || !purchase) return '';
  const read = (ids) => ids.map((id) => itemsById.get(id)).filter(Boolean);
  const before = calculateStats(hero, read(purchase.before), earned ?? 0);
  const after = calculateStats(hero, read(purchase.after), earned ?? 0);
  const rows = compareRows(before, after).filter((row) => Math.abs(row.base - row.built) >= .005);
  const bonuses = investmentChanges(before, after);
  const efficiency = purchase.price > 0 ? ['health', 'weaponDps', 'spirit']
    .map((key) => rows.find((row) => row.key === key)).filter((row) => row && row.built > row.base)
    .map((row) => `+${amount((row.built - row.base) * 1000 / purchase.price, row.unit)} ${row.label.toLowerCase()}`) : [];
  return `<div class="purchase-impact">
    <h3>${text(heading)}</h3>
    <div class="economy-summary"><span>Pay now<strong>${amount(purchase.price)}</strong></span>
      <span>Spend through purchase<strong>${amount(purchase.total)}</strong></span></div>
    ${purchase.discount ? `<p>${amount(purchase.discount)} credit from ${text(purchase.components.map((item) => item.name).join(', '))}. Their equipped stats are replaced.</p>` : ''}
    ${bonuses.length ? `<p class="breakpoint-note">Investment change · ${text(bonuses.join(', '))}</p>` : ''}
    ${rows.length ? tableMarkup(rows, 'Before', 'After') : '<p>See the item effects for situational changes.</p>'}
    ${efficiency.length ? `<p class="analysis-note">Per 1,000 souls paid · ${text(efficiency.join(', '))}</p>` : ''}
  </div>`;
}

export function abilityDetails(ability, rank, current, base) {
  const baseline = abilityNumbers(ability, 0, base.values);
  const changed = abilityNumbers(ability, rank, current.values);
  const choices = ['Base', ...ability.ranks.map((_, index) => `Rank ${index + 1}`)];
  return `<p>${text(ability.description)}</p>
    <div class="ability-ranks" role="group" aria-label="Ability rank">
      ${choices.map((label, i) => `<button type="button" data-action="ability-details" data-id="${ability.id}" data-rank="${i}"
        class="button outline" aria-pressed="${rank === i}">${label}</button>`).join('')}
    </div>
    ${rank ? `<p><strong>Rank ${rank}</strong> · ${text(ability.ranks[rank - 1])}</p>` : ''}
    ${changed.length ? tableMarkup(changed.filter((stat) => stat.estimate != null).map((stat) => ({
      label: stat.label, unit: stat.unit, built: stat.estimate, base: baseline.find((entry) => entry.key === stat.key)?.estimate
    })), 'Base', 'Estimate') : ''}
    ${changed.some((stat) => stat.estimate == null) ? `<dl class="stats">${changed.filter((stat) => stat.estimate == null)
      .map((stat) => `<div><dt>${text(stat.label)}</dt><dd>${text(stat.value)}</dd></div>`).join('')}</dl>` : ''}
    <p class="analysis-note">Uses the selected stats stage and earned souls. Skill-specific triggers, imbues and target effects depend on the fight.</p>`;
}
