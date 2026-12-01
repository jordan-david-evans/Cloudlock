import { test } from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/worker.js';
import { SITE, heroDirectory, heroPage, heroRoutes, sitemap } from '../src/seo.js';

const heroes = [
  { id: 4, name: 'Lady Geist', base: { max_health: 700 }, abilities: [{ name: 'Essence Bomb', ranks: [] }] },
  { id: 5, name: 'Lady Géist', base: { max_health: 750 }, abilities: [] }
];

test('hero links, canonical metadata and sitemap share stable, unique paths', () => {
  const routes = heroRoutes(heroes);
  assert.equal(routes.find(({ hero }) => hero.id === 4).path, '/heroes/lady-geist');
  assert.equal(routes.find(({ hero }) => hero.id === 5).path, '/heroes/lady-geist-5');
  for (const entry of routes) {
    assert.ok(heroDirectory(routes).includes(`href="${entry.path}"`));
    assert.ok(sitemap(routes).includes(`<loc>${SITE}${entry.path}</loc>`));
    assert.ok(heroPage(entry).includes(`rel="canonical" href="${SITE}${entry.path}"`));
    assert.ok(heroPage(entry).includes(`href="/?hero=${entry.hero.id}"`));
  }
  assert.match(heroPage(routes.find(({ hero }) => hero.id === 4)), /Essence Bomb/);
});

test('canonical redirects preserve query strings and the legacy planner stays usable without indexing', async () => {
  const old = 'https://cloudlock.jordanevanspersonal.workers.dev';
  const env = { ASSETS: { fetch: () => new Response('<h1>Deadlock Build Planner</h1>') } };
  const home = await worker.fetch(new Request(old + '/?hero=4'), env);
  assert.equal(home.headers.get('X-Robots-Tag'), 'noindex');
  assert.match(await home.text(), /Deadlock Build Planner/);
  const alias = await worker.fetch(new Request(old + '/heroes/?ref=example'), env);
  assert.equal(alias.status, 301);
  assert.equal(alias.headers.get('Location'), SITE + '/heroes?ref=example');
  const insecure = await worker.fetch(new Request('http://deadlock-build.com/index.html?hero=4'), env);
  assert.equal(insecure.headers.get('Location'), SITE + '/?hero=4');
});
