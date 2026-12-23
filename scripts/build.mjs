import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { sitePages } from '../src/pages.js';

const root = new URL('../', import.meta.url);
const dist = new URL('dist/', root);
const catalog = JSON.parse(await readFile(new URL('data/catalog.json', root), 'utf8'));
const purchases = JSON.parse(await readFile(new URL('data/purchases.json', root), 'utf8'));
const pages = Object.entries(sitePages(catalog, purchases));

await rm(dist, { recursive: true, force: true });
await cp(new URL('public/', root), dist, { recursive: true });
for (const [name, content] of pages) {
  const file = new URL(name, dist);
  await mkdir(new URL('.', file), { recursive: true });
  await writeFile(file, content);
}
console.log(`Built ${pages.length} files from game build ${catalog.gameBuild}`);
