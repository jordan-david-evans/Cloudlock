# Deadlock Build

Deadlock Build is an unofficial browser-based build planner for standard Deadlock matches. Choose a hero, order item purchases by phase, plan ability unlocks and upgrades, and add notes. Save builds in your browser or share an editable snapshot by link.

Drag the handles to reorder purchases and ability steps with a mouse or touch. Tap or keyboard-activate a handle to open its move menu. Build stats compare the selected phase with the hero's starting stats. Enter souls earned to include boons and compare purchases with your budget. The economy panel shows component credit and investment breakpoints, and each item's details show its estimated impact at that point in the plan.

The stat estimates use the hero and item data from the API. Conditional bonuses, triggered effects, ally buffs and target debuffs are described separately. Weapon DPS assumes full hits before falloff. Use the ability inspector to compare exposed ability properties at different ranks.

## Development

Use Node.js 22 or newer with npm.

```sh
npm ci
npm run dev
npm test
```

## Cloudflare Workers

```sh
npx wrangler login
npm run deploy
```

Every page is a static file. `npm run build` renders them into `dist/` from `data/catalog.json`, and `npm run deploy` runs that build first. The Worker only handles redirects to the main address. Pull the latest `main` before a manual deploy, or you can publish older stats.

### Game updates

Cloudflare builds and publishes every push to `main`. `.github/workflows/update-stats.yml` checks the public [Deadlock API](https://api.deadlock-api.com/docs) once a day. No API key is required.

1. It asks for the current game build number and stops if the site already uses that build.
2. For a new build it downloads the hero and item data and compares it with `data/catalog.json`.
3. If a stat changed, it runs the tests and commits the new data, which publishes the site. Each commit shows what the patch changed.

The same job refreshes `data/purchases.json`, the share of each hero's matches in which players bought each item. It does this when stats change or the file is 14 days old.

To check straight after a patch, open the workflow in the repository's Actions tab and choose **Run workflow**. GitHub pauses scheduled workflows after 60 days without repository activity; turn it back on from the same page.

To update by hand, run `npm run update`. After changing `src/catalog.js`, run `npm run update -- --force` to rebuild the data from the same game build. An update that would remove more than a fifth of heroes or items is refused.

The same data renders the hero directory, hero pages, stat rankings and XML sitemap at [deadlock-build.com](https://deadlock-build.com/).

### Stat rankings

`/stats` links to a ranking page for each hero, weapon, item and ability stat, plus a hero stats spreadsheet. The pages are defined by the lists at the top of `src/rankings.js`. Add an entry there to publish a page; its directory card, related links and sitemap entry follow from it. Rankings with fewer than three rows, or where every row ties, are left out.

Each item stat also gets a `-per-soul` page when at least five items give it permanently. The `ECONOMY` list holds the soul economy tables: best value items, item value, investment bonuses, souls per level and hero gains per boon.

`/stats/best-value-items` scores each item on all its always-on stats. `src/value.js` finds the cheapest mix of other items that gives at least the same stats, using a small linear program, and divides that by the item's cost. No stat weights are chosen by hand.

### Best items by hero

`/heroes/<hero>/best-items` shows two views side by side: what that hero's players buy, and what each item adds to the hero's gun, abilities and toughness. `src/hero-items.js` works out the gains. They cover stats only, and in testing they matched real purchases poorly, so don't present them alone as the best items. Heroes with fewer than 1,000 recent matches get no page.

The build writes each table in its default order. `public/rankings.js` adds sorting and filtering. Items the API hasn't named yet are omitted.

Saved builds keep stable game IDs and fallback names so you can see which entries disappear from the available catalogue after a patch. Estimated soul costs account for components purchased earlier in the build. Builds stay in browser storage. Share links embed a snapshot in the URL fragment and include any build notes.
