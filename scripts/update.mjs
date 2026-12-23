import { readFile, writeFile } from 'node:fs/promises';
import { normalizeCatalog, statsChanged } from '../src/catalog.js';

const API = 'https://api.deadlock-api.com/v1';
// Player habits drift between patches, so purchases are also refreshed when they reach this age.
const PURCHASE_DAYS = 14;
const purchasesFile = new URL('../data/purchases.json', import.meta.url);
const catalogFile = new URL('../data/catalog.json', import.meta.url);

async function get(path) {
  const response = await fetch(`${API}/${path}`, { signal: AbortSignal.timeout(60000) });
  if (!response.ok) throw new Error(`Deadlock API ${path} returned ${response.status}`);
  return response.json();
}

/** The share of each hero's matches in which players bought each item, over the API's default 30 days. */
async function readPurchases({ heroes, items }) {
  const matches = new Map((await get('analytics/hero-stats')).map((row) => [row.hero_id, row.matches]));
  const ids = new Set(items.map(({ id }) => id));
  const result = {};
  for (const { id } of heroes) {
    const played = matches.get(id);
    if (!(played >= 1000)) continue;
    const rows = await get(`analytics/item-stats?hero_id=${id}`);
    result[id] = { matches: played, items: Object.fromEntries(rows.filter((row) => ids.has(row.item_id))
      .map((row) => [row.item_id, Math.round(row.matches / played * 1000) / 1000]).filter(([, share]) => share > 0)) };
  }
  if (Object.keys(result).length < heroes.length / 2) throw new Error('Purchase data is missing for most heroes');
  return { updatedAt: new Date().toISOString(), heroes: result };
}

const force = process.argv.includes('--force');
const previous = JSON.parse(await readFile(catalogFile, 'utf8'));
const { client_version: gameBuild } = await get('assets/steam-info');
if (!Number.isSafeInteger(gameBuild)) throw new Error('Deadlock API did not give a game build');

let changed = force;
if (gameBuild === previous.gameBuild && !force) {
  console.log(`Stats are from the current game build, ${gameBuild}`);
} else {
  // Naming the build avoids pairing a new build number with older cached data.
  const [heroes, items] = await Promise.all(['heroes', 'items'].map((name) => get(`assets/${name}?client_version=${gameBuild}`)));
  const next = normalizeCatalog(heroes, items);
  if (statsChanged(previous, next)) {
    changed = true;
    await writeFile(catalogFile, JSON.stringify({ gameBuild, updatedAt: new Date().toISOString(), ...next }, null, 1) + '\n');
    console.log(`Game build ${gameBuild} changed the stats`);
  } else {
    console.log(`Game build ${gameBuild} has the same stats as build ${previous.gameBuild}`);
  }
}

let purchases;
try {
  purchases = JSON.parse(await readFile(purchasesFile, 'utf8'));
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}
const age = Date.now() - Date.parse(purchases?.updatedAt ?? 0);
if (changed || age > PURCHASE_DAYS * 24 * 60 * 60 * 1000) {
  try {
    const next = await readPurchases(JSON.parse(await readFile(catalogFile, 'utf8')));
    await writeFile(purchasesFile, JSON.stringify(next, null, 1) + '\n');
    console.log(`Updated purchases for ${Object.keys(next.heroes).length} heroes`);
  } catch (error) {
    // Slightly old purchases are better than holding back new game stats.
    console.warn(`Kept the previous purchase data: ${error.message}`);
  }
}
