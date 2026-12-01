# Cloudlock

Cloudlock is an unofficial browser-based build planner for standard Deadlock matches. Choose a hero, order item purchases by phase, plan ability unlocks and upgrades, and add notes. Save builds in your browser or share an editable snapshot by link.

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

Saved builds keep stable game IDs and fallback names so you can see which entries disappear from the available catalogue after a patch. Estimated soul costs account for components purchased earlier in the build. Builds stay in browser storage. Share links embed a snapshot in the URL fragment and include any build notes.
