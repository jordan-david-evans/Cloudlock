import { heroDirectory, heroPage, heroRoutes, missingHero, missingPage, missingRanking, sitemap } from './seo.js';
import { HERO_ITEMS, bestItemsPath, buildRankings, heroStandings, rankingPaths, renderHeroItems, renderStats } from './rankings.js';

/** Returns every generated page as { file name: content }. */
export function sitePages(game, purchases) {
  const catalog = { ...game, purchases };
  const routes = heroRoutes(catalog.heroes);
  const rankings = buildRankings(catalog);
  const paths = rankingPaths(rankings, catalog);
  const itemRoutes = routes.filter(({ hero }) => purchases?.heroes[hero.id]);
  // These pages also change when the purchase data does.
  const latest = [catalog.updatedAt, purchases?.updatedAt].filter(Boolean).sort().at(-1);
  const dates = Object.fromEntries([HERO_ITEMS, ...itemRoutes.map(bestItemsPath)].map((path) => [path, latest]));
  return {
    '404.html': missingPage(),
    'heroes.html': heroDirectory(routes),
    'heroes/404.html': missingHero(),
    'stats/404.html': missingRanking(),
    ...Object.fromEntries(routes.map((route) =>
      [`${route.path.slice(1)}.html`, heroPage(route, heroStandings(rankings, route.hero.id), itemRoutes.includes(route) && bestItemsPath(route))])),
    ...Object.fromEntries(itemRoutes.map((route) => [`${bestItemsPath(route).slice(1)}.html`, renderHeroItems(catalog, route)])),
    ...Object.fromEntries(paths.map((path) => [`${path.slice(1)}.html`, renderStats(catalog, path)])),
    'sitemap.xml': sitemap(routes, [...paths, ...itemRoutes.map(bestItemsPath)], catalog.updatedAt, dates),
    'catalog.json': JSON.stringify(game)
  };
}
