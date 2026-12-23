import { heroDirectory, heroPage, heroRoutes, missingHero, missingPage, missingRanking, sitemap } from './seo.js';
import { buildRankings, heroStandings, rankingPaths, renderStats } from './rankings.js';

/** Returns every generated page as { file name: content }. */
export function sitePages(catalog) {
  const routes = heroRoutes(catalog.heroes);
  const rankings = buildRankings(catalog);
  const paths = rankingPaths(rankings, catalog);
  return {
    '404.html': missingPage(),
    'heroes.html': heroDirectory(routes),
    'heroes/404.html': missingHero(),
    'stats/404.html': missingRanking(),
    ...Object.fromEntries(routes.map((route) =>
      [`${route.path.slice(1)}.html`, heroPage(route, heroStandings(rankings, route.hero.id))])),
    ...Object.fromEntries(paths.map((path) => [`${path.slice(1)}.html`, renderStats(catalog, path)])),
    'sitemap.xml': sitemap(routes, paths, catalog.updatedAt),
    'catalog.json': JSON.stringify(catalog)
  };
}
