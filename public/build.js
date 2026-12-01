export const STAGES = ['Early game', 'Mid game', 'Late game'];
const SHARE_KEY = '#build=';
const MAX_ITEMS = 60;
const MAX_ABILITY_STEPS = 100;

export function emptyBuild(hero = null) {
  return { hero, name: '', notes: '', stages: STAGES.map(() => []), abilityOrder: [] };
}

function reference(value) {
  if (!value || !Number.isSafeInteger(value.id) || value.id < 1) return null;
  return { id: value.id, name: typeof value.name === 'string' ? value.name.slice(0, 100) : '' };
}

export function cleanBuild(data) {
  if (!data || typeof data !== 'object' || !Array.isArray(data.stages)) return null;
  const seen = new Set();
  return {
    hero: reference(data.hero),
    name: typeof data.name === 'string' ? data.name.slice(0, 70) : '',
    notes: typeof data.notes === 'string' ? data.notes.slice(0, 1000) : '',
    stages: STAGES.map((_, index) => {
      const entries = data.stages[index];
      if (!Array.isArray(entries)) return [];
      return entries.slice(0, MAX_ITEMS).flatMap((value) => {
        const item = reference(value);
        if (!item || seen.has(item.id)) return [];
        seen.add(item.id);
        return [item];
      });
    }),
    abilityOrder: Array.isArray(data.abilityOrder) ? data.abilityOrder.slice(0, MAX_ABILITY_STEPS)
      .map(reference).filter(Boolean) : []
  };
}

export function shareHash(build) {
  const bytes = new TextEncoder().encode(JSON.stringify({ v: 1, build }));
  const base64 = btoa(String.fromCharCode(...bytes));
  return SHARE_KEY + base64.replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

export function readShare(hash) {
  if (!hash.startsWith(SHARE_KEY)) return null;
  const value = hash.slice(SHARE_KEY.length);
  if (!/^[a-zA-Z0-9_-]{1,80000}$/.test(value)) return null;
  try {
    const raw = atob(value.replaceAll('-', '+').replaceAll('_', '/'));
    const parsed = JSON.parse(new TextDecoder('utf-8', { fatal: true })
      .decode(Uint8Array.from(raw, (char) => char.charCodeAt(0))));
    return parsed.v === 1 ? cleanBuild(parsed.build) : null;
  } catch {
    return null;
  }
}

export function estimatePurchases(stages, itemsById) {
  const owned = new Set();
  const subtotals = [];
  const prices = new Map();
  let missing = 0;

  function credit(id, checked) {
    if (checked.has(id)) return 0;
    checked.add(id);
    const item = itemsById.get(id);
    if (!item) return 0;
    if (owned.delete(id)) return item.cost;
    return item.components.reduce((sum, component) => sum + credit(component, checked), 0);
  }

  for (const stage of stages) {
    let subtotal = 0;
    for (const { id } of stage) {
      const item = itemsById.get(id);
      if (!item) {
        missing++;
        continue;
      }
      const checked = new Set([id]);
      const discount = item.components.reduce((sum, component) => sum + credit(component, checked), 0);
      const price = Math.max(0, item.cost - discount);
      prices.set(id, price);
      subtotal += price;
      owned.add(id);
    }
    subtotals.push(subtotal);
  }
  return { subtotals, prices, missing, total: subtotals.reduce((sum, value) => sum + value, 0) };
}

export function abilitySteps(order, abilities) {
  const byId = new Map(abilities.map((ability) => [ability.id, ability]));
  const times = new Map();
  return order.map((entry) => {
    const ability = byId.get(entry.id);
    const count = times.get(entry.id) ?? 0;
    times.set(entry.id, count + 1);
    const rank = ability?.startTrained ? count + 1 : count;
    if (!ability || rank > ability.ranks.length) return { ...entry, label: 'Unavailable' };
    return { ...ability, label: rank === 0 ? 'Unlock' : `Rank ${rank}` };
  });
}
