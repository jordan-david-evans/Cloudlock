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

The Worker serves the static site and exposes `GET /api/catalog`. It loads the latest hero, ability and item definitions from the public [Deadlock API](https://api.deadlock-api.com/docs). Requests refresh the catalogue after one hour. A Cloudflare location with a cached copy can keep serving it while the Worker retries an upstream failure. The cache retains entries for up to seven days. No Deadlock API key is required.

The same catalogue renders the public hero directory, hero reference pages, stat rankings and XML sitemap at [deadlock-build.com](https://deadlock-build.com/).

### Stat rankings

`/stats` links to a ranking page for each hero, weapon, item and ability stat, plus a hero stats spreadsheet. The pages are defined by the lists at the top of `src/rankings.js`. Add an entry there to publish a page; its directory card, related links and sitemap entry follow from it. Rankings with fewer than three rows, or where every row ties, are left out.

Each item stat also gets a `-per-soul` page when at least five items give it permanently. The `ECONOMY` list holds the soul economy tables: item value, investment bonuses, souls per level and hero gains per boon.

The server sends each table in its default order. `public/rankings.js` adds sorting and filtering. Items the API hasn't named yet are omitted.

Saved builds keep stable game IDs and fallback names so you can see which entries disappear from the available catalogue after a patch. Estimated soul costs account for components purchased earlier in the build. Builds stay in browser storage. Share links embed a snapshot in the URL fragment and include any build notes.
