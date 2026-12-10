# Scorekeeper

Phone-first scorekeeping for card games. Next.js (App Router). Scores are stored in the browser (localStorage) for now.

```sh
npm install
npm run dev      # http://localhost:3000, or the next free port; check the output
npm test         # scoring rules (vitest)
npm run lint     # ESLint, including the Safari 15 API checks
npm run build
npm start        # production server; also falls forward if the port is taken (scripts/start.mjs)
```

Deploys to Vercel with no configuration.

## Layout

- `src/app/` — routes: `/`, `/new/[gameType]`, `/game?id=…`. All pre-rendered at build time (needed for offline). Thin pages that render screens.
- `src/screens/` — Home, New game (player names), Game shell.
- `src/core/` — game-agnostic model and storage
  - `types.ts` — `GameRecord` / `Round` / `Player`. Game-specific data lives in `settings` and `round.data`.
  - `store.ts` — `GameStore` interface + localStorage implementation. Hooks return `null` while loading (server render / hydration).
  - `mutations.ts` — every change is a named, pure operation (addRound, updateRound, …).
  - `identity.ts` — per-device author id stamped on every write.
- `src/games/<game>/` — one self-contained module per game: `rules.ts` (pure scoring + tests), settings form, play screen. Registered in `src/games/registry.ts`.

## Offline

`public/sw.js` caches every page and asset on first visit, so the app opens with no connection (game data is already local). It's registered by `src/app/ServiceWorker.tsx` in production builds only. Each deploy gets a fresh cache, versioned by the Vercel commit SHA. A new version takes effect the next time the app is fully closed and reopened.

Keep every route static. A route rendered on the server at request time can't be served offline for URLs the worker hasn't seen. New pages also need adding to `OFFLINE_ROUTES`; game setup pages are added automatically from `GAME_TYPE_IDS`.

## Browser support: Safari 15

Every change must work on Safari 15.0 (iOS 15), per `browserslist` in `package.json`, so older iPhones keep working. Same baseline as 4-Play (word-tiles).

- TypeScript and SWC downlevel syntax, but not runtime APIs. Next.js only polyfills a few (`Array#at`, `Object.hasOwn`, `Object.fromEntries`; see `node_modules/next/dist/build/polyfills/polyfill-module.js`).
- Don't use APIs newer than Safari 15.0 in `src/` or `public/sw.js`, e.g. `String#at`, `findLast`, `toSorted`, `structuredClone`, `Object.groupBy`, regex lookbehind, `scrollTo({ behavior: 'instant' })` (throws; set `scrollLeft` instead). Feature-detect with a fallback when needed (as `src/core/ids.ts` does for `crypto.randomUUID`). Check MDN's compatibility table for anything ES2022 or later, and for CSS (`:has()`, container queries, `svh`/`dvh` need a fallback; `mask-image` needs the `-webkit-` prefix before 15.4; `overscroll-behavior` needs Safari 16).
- `npm run lint` flags the common ones (see `eslint.config.mjs`). The check matches method names without types, so a safe call that shares a name (`Array#at`) needs a different spelling. If you need a new API, add it to that list and use a fallback.

## Adding a game

Add its id to `GAME_TYPE_IDS` in `src/core/types.ts`, create `src/games/<id>/` exporting a `GameDefinition` (see `games/types.ts`), and add it to `src/games/registry.ts`.

## Toward multi-device sync

Already in place: UUIDs on every entity, per-round records with `updatedAt`/`updatedBy`, mutations as discrete operations, and a storage interface with subscribe/notify. To sync: add route handlers under `src/app/api/` backed by a database, implement `GameStore` against them (keeping the local cache for offline use), merge rounds by id, and resolve same-round edits last-write-wins.
