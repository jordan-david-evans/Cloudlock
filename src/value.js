import { alwaysOn } from '../public/analysis.js';

/**
 * Item value without inventing a price for each stat: how much would other items
 * charge for the same stats? A stat needs this many sellers to have a market.
 */
const SELLERS = 3;

/**
 * Finds the cheapest mix of offers that covers every wanted stat.
 *
 * Solves the dual problem with the simplex method: choose the stat prices that make
 * the wanted stats worth most while no offer is worth more than it costs. Both
 * problems have the same answer, and this one starts from a valid point (all
 * prices zero). `mix` reads the matching purchases back from the final row.
 */
export function cheapestMatch(wanted, offers) {
  const keys = Object.keys(wanted);
  const useful = offers.filter(({ stats }) => keys.some((key) => stats[key] > 0));
  if (!keys.length || keys.some((key) => !useful.some(({ stats }) => stats[key] > 0))) return undefined;
  const size = keys.length + useful.length;
  // Scaling by the wanted amount keeps health and percentages in a similar range.
  const rows = useful.map(({ stats, cost }, index) => [
    ...keys.map((key) => Math.max(stats[key] ?? 0, 0) / wanted[key]),
    ...useful.map((_, other) => Number(other === index)), cost]);
  const goal = [...keys.map(() => -1), ...useful.map(() => 0), 0];
  // Bland's rule (always the first improving column) cannot cycle.
  for (let column; (column = goal.findIndex((value, index) => index < size && value < -1e-9)) >= 0;) {
    let pivot;
    let limit = Infinity;
    for (const row of rows) {
      if (row[column] > 1e-9 && row[size] / row[column] < limit) {
        pivot = row;
        limit = row[size] / row[column];
      }
    }
    const scale = pivot[column];
    pivot.forEach((value, index) => { pivot[index] = value / scale; });
    for (const row of [...rows, goal]) {
      const factor = row === pivot ? 0 : row[column];
      if (factor) pivot.forEach((value, index) => { row[index] -= factor * value; });
    }
  }
  const mix = useful.map((offer, index) => ({ ...offer, souls: goal[keys.length + index] * offer.cost }))
    .filter(({ souls }) => souls > 0.5).sort((a, b) => b.souls - a.souls);
  return { cost: goal[size], mix };
}

function add(total, stat) {
  total[stat.modifier] = (total[stat.modifier] ?? 0) + stat.amount;
}

/** Compares each named item with the cheapest way to buy its stats elsewhere. */
export function itemValues(items) {
  const offers = items.map((item) => {
    const stats = {};
    const limited = {};
    for (const stat of item.stats ?? []) {
      if (!stat.amount || !stat.modifier) continue;
      if (alwaysOn(item, stat)) add(stats, stat);
      else if (stat.amount > (limited[stat.modifier] ?? 0)) limited[stat.modifier] = stat.amount;
    }
    return { item, cost: item.cost, stats, limited };
  });
  const sellers = {};
  for (const { stats } of offers) {
    for (const [key, amount] of Object.entries(stats)) if (amount > 0) sellers[key] = (sellers[key] ?? 0) + 1;
  }
  const comparable = (stats) => Object.fromEntries(Object.entries(stats)
    .filter(([key, amount]) => amount > 0 && sellers[key] >= SELLERS));
  return offers.map((offer) => {
    const others = offers.filter((other) => other !== offer);
    const counted = comparable(offer.stats);
    const boosted = { ...counted };
    for (const [key, amount] of Object.entries(comparable(offer.limited))) boosted[key] = (boosted[key] ?? 0) + amount;
    const match = cheapestMatch(counted, others);
    return {
      item: offer.item, counted, worth: match?.cost ?? 0, mix: match?.mix ?? [],
      boosted: cheapestMatch(boosted, others)?.cost ?? 0,
      penalty: Object.values(offer.stats).some((amount) => amount < 0),
      uncounted: Object.entries(offer.stats).some(([key, amount]) => amount > 0 && !counted[key])
    };
  });
}
