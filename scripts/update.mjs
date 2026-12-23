import { readFile, writeFile } from 'node:fs/promises';
import { normalizeCatalog, statsChanged } from '../src/catalog.js';

const API = 'https://api.deadlock-api.com/v1/assets';
const catalogFile = new URL('../data/catalog.json', import.meta.url);

async function get(path) {
  const response = await fetch(`${API}/${path}`, { signal: AbortSignal.timeout(60000) });
  if (!response.ok) throw new Error(`Deadlock API ${path} returned ${response.status}`);
  return response.json();
}

const previous = JSON.parse(await readFile(catalogFile, 'utf8'));
const { client_version: gameBuild } = await get('steam-info');
if (!Number.isSafeInteger(gameBuild)) throw new Error('Deadlock API did not give a game build');

if (gameBuild === previous.gameBuild && !process.argv.includes('--force')) {
  console.log(`Stats are from the current game build, ${gameBuild}`);
} else {
  // Naming the build avoids pairing a new build number with older cached data.
  const [heroes, items] = await Promise.all(['heroes', 'items'].map((name) => get(`${name}?client_version=${gameBuild}`)));
  const next = normalizeCatalog(heroes, items);
  if (statsChanged(previous, next)) {
    await writeFile(catalogFile, JSON.stringify({ gameBuild, updatedAt: new Date().toISOString(), ...next }, null, 1) + '\n');
    console.log(`Game build ${gameBuild} changed the stats`);
  } else {
    console.log(`Game build ${gameBuild} has the same stats as build ${previous.gameBuild}`);
  }
}
