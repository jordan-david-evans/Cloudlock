import { calculateStats } from '../public/analysis.js';

export const SITE = 'https://deadlock-build.com';
const BRAND = 'Deadlock Build';
const CARD = SITE + '/deadlock-build-card.jpg';
const number = new Intl.NumberFormat('en', { maximumFractionDigits: 2 });

export function escape(value) {
  const chars = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  return String(value ?? '').replace(/[&<>"']/g, (char) => chars[char]);
}

export function image(src, classes, extras = '') {
  return src ? `<img class="${classes}" src="${escape(src)}" alt="" decoding="async" ${extras}>` : '';
}

export function amount(value, unit = '') {
  return number.format(value) + unit;
}

function slug(name) {
  return name.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/[’']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

export function heroRoutes(heroes) {
  const used = new Set();
  return [...heroes].sort((a, b) => a.id - b.id).map((hero) => {
    const base = slug(hero.name) || `hero-${hero.id}`;
    let key = base;
    while (used.has(key)) key += `-${hero.id}`;
    used.add(key);
    return { hero, path: `/heroes/${key}` };
  }).sort((a, b) => a.hero.name.localeCompare(b.hero.name));
}

export function layout({ title, heading, description, path, content, crumbs, section = 'heroes', script = '', robots = 'max-image-preview:large' }) {
  const navLink = (href, label, key) => `<a href="${href}"${section === key ? ' class="nav-current"' : ''}>${label}</a>`;
  const canonical = path ? SITE + path : '';
  const breadcrumb = crumbs && JSON.stringify({
    '@context': 'https://schema.org', '@type': 'BreadcrumbList',
    itemListElement: crumbs.map(([name, url], index) => ({
      '@type': 'ListItem', position: index + 1, name, item: SITE + url
    }))
  }).replace(/</g, '\\u003c');
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#151813">
  <title>${escape(title)} | ${BRAND}</title>
  <meta name="description" content="${escape(description)}">
  <meta name="robots" content="${robots}">
  ${canonical ? `<link rel="canonical" href="${canonical}">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="${BRAND}">
  <meta property="og:title" content="${escape(title)}">
  <meta property="og:description" content="${escape(description)}">
  <meta property="og:url" content="${canonical}">
  <meta property="og:image" content="${CARD}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="Deadlock Build, the Deadlock hero build planner and item calculator">
  <meta name="twitter:card" content="summary_large_image">` : ''}
  ${breadcrumb ? `<script type="application/ld+json">${breadcrumb}</script>` : ''}
  <link rel="icon" href="/favicon.png" type="image/png">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@600;700;800&amp;family=DM+Sans:wght@400;500;600;700&amp;family=IBM+Plex+Mono:wght@400;500;600&amp;display=swap" rel="stylesheet">
  <link rel="stylesheet" href="/styles.css">
  ${script ? `<script type="module" src="${script}"></script>` : ''}
</head>
<body class="reference-body">
  <a class="skip-link" href="#main">Skip to main content</a>
  <header class="topbar">
    <div class="shell topbar-content">
      <a class="brand" href="/" aria-label="Deadlock Build home"><span class="brand-mark" aria-hidden="true"><i></i></span><span>DEADLOCK BUILD</span></a>
      <nav aria-label="Main navigation"><a href="/">Build planner</a>${navLink('/heroes', 'Heroes', 'heroes')}${navLink('/stats', 'Stats', 'stats')}</nav>
    </div>
  </header>
  <main class="shell reference" id="main">
    ${crumbs ? `<nav class="crumbs" aria-label="Breadcrumb"><ol>
      ${crumbs.map(([name, href], index) => index === crumbs.length - 1
      ? `<li aria-current="page">${escape(name)}</li>` : `<li><a href="${href}">${escape(name)}</a></li>`).join('')}
    </ol></nav>` : ''}
    <h1>${escape(heading)}<span>.</span></h1>
    ${content}
  </main>
  <footer class="shell footer"><span>Deadlock Build · An unofficial tool for Valve’s Deadlock</span>
    <a href="https://api.deadlock-api.com/docs">Data from Deadlock API</a>
  </footer>
</body>
</html>`;
}

export function heroDirectory(routes) {
  const title = 'Deadlock Heroes, Base Stats & Abilities';
  return layout({
    title, heading: 'Deadlock Heroes', path: '/heroes',
    description: 'Browse playable Deadlock heroes, check their starting stats and ability upgrades, and open the item and ability build planner for any hero.',
    crumbs: [['Build planner', '/'], ['Heroes', '/heroes']],
    content: `<p class="reference-lead">Look up a hero’s starting stats and ability upgrades, then open their build planner to test items and soul costs.</p>
      <ul class="hero-directory">${routes.map(({ hero, path }) => `
        <li><a class="panel directory-card" href="${path}">
          ${image(hero.portrait, 'directory-portrait', 'width="56" height="56" loading="lazy"')}
          <span><strong>${escape(hero.name)}</strong>${hero.role ? `<small>${escape(hero.role)}</small>` : ''}</span>
        </a></li>`).join('')}</ul>`
  });
}

function statList(rows) {
  return `<dl class="stats reference-stats">${rows.map(([label, value, standing]) =>
    `<div><dt>${escape(label)}</dt><dd>${escape(value)}${standing
      ? ` <a href="${standing.path}" title="${escape(standing.title)}">${standing.text}</a>` : ''}</dd></div>`).join('')}</dl>`;
}

function abilities(hero) {
  return hero.abilities.map((ability) => {
    const properties = (ability.stats ?? []).filter((stat) => stat.amount != null && stat.amount !== 0)
      .map((stat) => [stat.label, stat.value]);
    return `<li class="panel reference-ability">
      <div class="reference-ability-heading">${image(ability.image, 'ability-icon', 'width="34" height="34" loading="lazy"')}
        <h3>${escape(ability.name)}</h3></div>
      ${ability.description ? `<p>${escape(ability.description)}</p>` : ''}
      ${properties.length ? `<details><summary>Base ability stats</summary>${statList(properties)}</details>` : ''}
      ${ability.ranks.length ? `<details><summary>Ability rank upgrades</summary><ol>
        ${ability.ranks.map((rank) => `<li>${escape(rank || 'See the ability in the planner.')}</li>`).join('')}
      </ol></details>` : ''}
    </li>`;
  }).join('');
}

export function heroPage({ hero, path }, standings = {}, itemsPath = '') {
  const { values } = calculateStats(hero);
  const list = [
    ['Max health', 'health'], ['Weapon DPS', 'weaponDps', ' /s'],
    ['Bullet damage', 'bulletDamage'], ['Magazine', 'ammo'],
    ['Move speed', 'move', ' m/s'], ['Sprint speed', 'sprint', ' m/s'],
    ['Health regen', 'regen', ' /s'], ['Stamina', 'stamina'],
    ['Bullet resist', 'bulletResist', '%'], ['Spirit resist', 'spiritResist', '%']
  ].filter(([, key]) => Number.isFinite(values[key]))
    .map(([label, key, unit]) => [label, amount(values[key], unit), standings[key]]);
  const lead = hero.role ? `<p class="reference-lead">${escape(hero.role)}</p>` : '';
  return layout({
    title: `${hero.name} Build Planner, Stats & Abilities`,
    heading: `${hero.name} Build Planner`, path,
    description: `Plan a ${hero.name} build in Deadlock. Check ${hero.name}’s base stats and ability upgrades, then compare item bonuses, purchase order and soul costs.`,
    crumbs: [['Build planner', '/'], ['Heroes', '/heroes'], [hero.name, path]],
    content: `<section class="panel reference-hero">
      <div>${lead}<p>Compare early, mid and late game purchases and see how they change ${escape(hero.name)}’s stats and soul budget.</p>
      <a class="button primary" href="/?hero=${hero.id}">Build ${escape(hero.name)}</a>${
    itemsPath ? ` <a class="button outline" href="${itemsPath}">Best items for ${escape(hero.name)}</a>` : ''}</div>
      ${image(hero.artwork || hero.portrait, 'reference-art', 'width="220" height="220"')}
    </section>
    <section class="panel reference-section" aria-labelledby="base-title">
      <h2 id="base-title">${escape(hero.name)} Base Stats</h2>
      <p>Starting values at level 1, before items or boons. Weapon DPS assumes every projectile hits before falloff.</p>
      ${statList(list)}
    </section>
    <section class="reference-section" aria-labelledby="ability-title">
      <h2 id="ability-title">${escape(hero.name)} Abilities</h2>
      <ul class="reference-abilities">${abilities(hero)}</ul>
    </section>`
  });
}

export function sitemap(routes, extra = [], updatedAt, dates = {}) {
  const paths = ['/', '/heroes', ...routes.map(({ path }) => path), ...extra];
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${paths
    .map((path) => `  <url><loc>${SITE}${path}</loc>${
      updatedAt && path !== '/' ? `<lastmod>${dates[path] ?? updatedAt}</lastmod>` : ''}</url>`).join('\n')}\n</urlset>\n`;
}

export function missingPage() {
  return layout({
    title: 'Page not found', heading: 'Page not found',
    description: 'Plan a Deadlock build or browse heroes and stat rankings.',
    robots: 'noindex',
    content: '<p class="reference-lead">There’s no page at this address. Try the <a href="/">build planner</a>, <a href="/heroes">heroes</a> or <a href="/stats">stat rankings</a>.</p>'
  });
}

export function missingHero() {
  return layout({
    title: 'Hero unavailable', heading: 'Hero unavailable',
    description: 'Browse the current Deadlock roster to find another hero.',
    robots: 'noindex',
    content: '<p class="reference-lead">This hero isn’t in the current roster. <a href="/heroes">Browse playable Deadlock heroes</a>.</p>'
  });
}

export function missingRanking() {
  return layout({
    title: 'Ranking unavailable', heading: 'Ranking unavailable', section: 'stats',
    description: 'Browse the current Deadlock stat rankings.',
    robots: 'noindex',
    content: '<p class="reference-lead">There’s no ranking at this address. <a href="/stats">Browse Deadlock stat rankings</a>.</p>'
  });
}
