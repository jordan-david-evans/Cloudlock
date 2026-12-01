const API = 'https://api.deadlock-api.com/v1/assets';
const FRESH_MS = 60 * 60 * 1000;
const RETAIN_SECONDS = 7 * 24 * 60 * 60;
const CATEGORIES = new Set(['weapon', 'vitality', 'spirit']);
let pendingRefresh;

function plainText(value) {
  if (typeof value !== 'string') return '';
  const entities = { amp: '&', quot: '"', apos: "'", '#39': "'", lt: '<', gt: '>', nbsp: ' ' };
  return value
    .replace(/<svg\b[^>]*>[\s\S]*?<\/svg>/gi, '')
    .replace(/<\/?(?:br|p|li)\b[^>]*>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&(amp|quot|apos|#39|lt|gt|nbsp);/g, (_, key) => entities[key])
    .replace(/\s+/g, ' ')
    .trim();
}

function imageUrl(...options) {
  return options.find((value) => typeof value === 'string' &&
    /^https:\/\/[a-z0-9-]+\.deadlock-api\.com\//i.test(value)) ?? '';
}

function formatStat(property) {
  const value = String(property.value);
  const prefix = property.prefix === '{s:sign}'
    ? (Number.parseFloat(value) >= 0 ? '+' : '')
    : plainText(property.prefix);
  const suffix = plainText(property.postfix);
  return {
    label: plainText(property.label),
    value: prefix + value + (suffix && !value.endsWith(suffix) ? suffix : '')
  };
}

export function normalizeCatalog(heroes, items) {
  if (!Array.isArray(heroes) || !Array.isArray(items)) {
    throw new Error('Unexpected Deadlock API response');
  }
  const abilitiesByClass = new Map(items.filter((item) => item.type === 'ability')
    .map((item) => [item.class_name, item]));
  const shop = items.filter((item) => item.type === 'upgrade' && item.shopable === true &&
    !item.disabled && CATEGORIES.has(item.item_slot_type) &&
    Number.isSafeInteger(item.id) && Number.isSafeInteger(item.item_tier) &&
    Number.isFinite(item.cost) && item.cost > 0 &&
    !item.shop_image?.includes('/items/brawl/') &&
    typeof item.name === 'string');
  const itemIdsByClass = new Map(shop.map((item) => [item.class_name, item.id]));
  const normalizedItems = shop.map((item) => ({
    id: item.id,
    name: plainText(item.name),
    category: item.item_slot_type,
    tier: item.item_tier,
    cost: item.cost,
    image: imageUrl(item.shop_image_webp, item.shop_image, item.image_webp, item.image),
    description: plainText(item.description?.desc),
    active: item.is_active_item === true,
    components: (item.component_items ?? []).map((key) => itemIdsByClass.get(key)).filter(Boolean),
    stats: Object.values(item.properties ?? {})
      .filter((property) => property?.label && property.tooltip_section &&
        property.value != null && Number.parseFloat(property.value) !== 0)
      .slice(0, 18)
      .map(formatStat)
  }));
  const normalizedHeroes = heroes.filter((hero) => hero.player_selectable === true &&
    !hero.disabled && !hero.prerelease_only && !hero.limited_testing &&
    Number.isSafeInteger(hero.id) && typeof hero.name === 'string')
    .map((hero) => ({
      id: hero.id,
      name: plainText(hero.name),
      role: plainText(hero.description?.role ?? hero.gun_tag),
      portrait: imageUrl(hero.images?.icon_image_small_webp, hero.images?.icon_image_small),
      artwork: imageUrl(hero.images?.icon_hero_card_webp, hero.images?.icon_hero_card),
      background: imageUrl(hero.images?.background_image_webp, hero.images?.background_image),
      abilities: Object.entries(hero.items ?? {})
        .filter(([key]) => /^signature\d+$/.test(key))
        .sort(([a], [b]) => a.localeCompare(b, 'en', { numeric: true }))
        .flatMap(([key, className]) => {
          const ability = abilitiesByClass.get(className);
          if (!ability?.name || !Number.isSafeInteger(ability.id)) return [];
          return [{
            id: ability.id,
            slot: Number(key.slice(9)),
            name: plainText(ability.name),
            image: imageUrl(ability.image_webp, ability.image),
            description: plainText(ability.description?.desc ?? ability.description?.quip),
            startTrained: ability.start_trained === true,
            ranks: (ability.upgrades ?? []).map((upgrade, index) => {
              const description = plainText(ability.description?.[`t${index + 1}_desc`]);
              return description || (upgrade.property_upgrades ?? []).map((property) => {
                const label = ability.properties?.[property.name]?.label ?? property.name;
                return `${plainText(label)} ${property.bonus}`;
              }).join(', ');
            })
          }];
        })
    }))
    .sort((a, b) => a.name.localeCompare(b.name));

  if (!normalizedHeroes.some((hero) => hero.abilities.length) || !normalizedItems.length) {
    throw new Error('Deadlock API catalog is incomplete');
  }
  return { heroes: normalizedHeroes, items: normalizedItems };
}

async function fetchAssets(resource) {
  const response = await fetch(`${API}/${resource}`, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(9000)
  });
  if (!response.ok) throw new Error(`Deadlock API ${resource} returned ${response.status}`);
  return response.json();
}

async function refreshCatalog(cache, key) {
  const [heroes, items] = await Promise.all([fetchAssets('heroes'), fetchAssets('items')]);
  const catalog = { ...normalizeCatalog(heroes, items), updatedAt: new Date().toISOString() };
  if (cache) {
    try {
      await cache.put(key, Response.json(catalog, {
        headers: { 'Cache-Control': `public, max-age=${RETAIN_SECONDS}` }
      }));
    } catch (error) {
      console.warn('Cloudlock cache write failed', error.message);
    }
  }
  return catalog;
}

function catalogResponse(catalog, status, method) {
  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': status === 'fresh' ? 'public, max-age=120' : 'no-store',
    'X-Content-Type-Options': 'nosniff'
  };
  return new Response(method === 'HEAD' ? null : JSON.stringify({ ...catalog, status }), { headers });
}

async function serveCatalog(request, context) {
  const key = new Request(new URL('/api/catalog-cache-v1', request.url));
  const cache = globalThis.caches?.default;
  let previous;
  try {
    previous = await (await cache?.match(key))?.json();
  } catch (error) {
    console.warn('Cloudlock cache read failed', error.message);
  }
  if (previous && Date.now() - Date.parse(previous.updatedAt) < FRESH_MS) {
    return catalogResponse(previous, 'fresh', request.method);
  }
  pendingRefresh ??= refreshCatalog(cache, key).finally(() => { pendingRefresh = undefined; });
  if (previous) {
    context.waitUntil(pendingRefresh.catch((error) => console.warn(error.message)));
    return catalogResponse(previous, 'cached', request.method);
  }
  try {
    return catalogResponse(await pendingRefresh, 'fresh', request.method);
  } catch (error) {
    console.warn('Cloudlock catalog refresh failed', error.message);
    return new Response(request.method === 'HEAD' ? null : JSON.stringify({
      error: 'Deadlock API data is temporarily unavailable. Try again shortly.'
    }), {
      status: 503,
      headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'Retry-After': '30' }
    });
  }
}

export default {
  fetch(request, env, context) {
    const { pathname } = new URL(request.url);
    if (pathname === '/api/catalog') {
      if (!['GET', 'HEAD'].includes(request.method)) {
        return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } });
      }
      return serveCatalog(request, context);
    }
    if (pathname.startsWith('/api/')) return new Response('Not found', { status: 404 });
    return env.ASSETS.fetch(request);
  }
};
