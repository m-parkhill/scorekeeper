# Scorekeeper

Phone-first scorekeeping for card games. Next.js (App Router). Scores are stored in the browser (localStorage) for now.

```sh
npm install
npm run dev      # http://localhost:3000, or the next free port; check the output
npm test         # unit tests (vitest), including the lockfile check
npm run lint     # ESLint, including the Safari 15 API checks
npm run typecheck
npm run build
npm start        # production server; also falls forward if the port is taken (scripts/start.mjs)
```

Deploys to Vercel with no configuration.

**CI.** `.github/workflows/test.yml` runs on every push and pull request: `npm ci`, `npm audit --omit=dev --audit-level=high`, lint, typecheck, unit tests and a production build. It needs no secrets. Actions are pinned by commit SHA; bump the SHA and its version comment together.

## Layout

- `src/app/` — routes: `/`, `/new/[gameType]`, `/game?id=…`. All pre-rendered at build time (needed for offline). Thin pages that render screens.
- `src/screens/` — Home, New game (player names), Game shell.
- `src/core/` — game-agnostic model and storage
  - `types.ts` — `GameRecord` / `Round` / `Player`. Game-specific data lives in `settings` and `round.data`.
  - `store.ts` — `GameStore` interface + localStorage implementation. Hooks return `null` while loading (server render / hydration).
  - `mutations.ts` — every change is a named, pure operation (addRound, updateRound, …).
  - `identity.ts` — per-device author id stamped on every write.
- `src/account/` — optional wordspy.ca sign-in (see [Accounts](#accounts)).
- `src/games/<game>/` — one self-contained module per game: `rules.ts` (pure scoring + tests), settings form, play screen. Registered in `src/games/registry.ts`.

## Offline

`public/sw.js` caches every page and asset on first visit, so the app opens with no connection (game data is already local). It's registered by `src/app/ServiceWorker.tsx` in production builds only. Each deploy gets a fresh cache, versioned by the Vercel commit SHA. A new version takes effect the next time the app is fully closed and reopened.

Keep every route static. A route rendered on the server at request time can't be served offline for URLs the worker hasn't seen. New pages also need adding to `OFFLINE_ROUTES`; game setup pages are added automatically from `GAME_TYPE_IDS`.

## Accounts

Signing in is optional; everything works without an account. Scorekeeper uses the shared wordspy.ca accounts service (https://accounts.wordspy.ca, repo `wordspy-accounts`) through the client kit [`@wordspy/accounts`](https://github.com/m-parkhill/wordspy-accounts-kit) (v1.0.1).

- The Home screen header shows **Sign in** (a link to the accounts service's sign-in page, returning here), or your avatar and name linking to your account page. Signing out happens there. Both links carry the current page as `returnTo` (the kit's `<AccountButton/>` default), so the account page shows a link back here and signing out returns here. Any new link to the account page should do the same: use `<AccountButton/>` or `accountPageUrl()` from the kit (it defaults to the current page).
- `src/account/AccountEntry.tsx` loads `AccountMenu.tsx` with `next/dynamic` and `ssr: false`, so routes stay static and the kit stays out of the main bundle. If the chunk can't load or the kit throws, nothing is shown.
- Today the account is display-only. Nothing in `src/core/` knows about it, and no game data leaves the device.

**Offline.** The kit caches the last `/api/me` response in localStorage (`wordspy-accounts:me:v1`). With no connection, a previously signed-in player sees that profile with an "offline" badge until the session's `sessionExpiresAt`; after that it counts as signed out. It re-checks when the browser comes back online or the page becomes visible. Signed out and offline, nothing is shown (signing in needs the network). The cached profile is not proof of identity: a future server call must use `getAccountToken()`.

**Service worker.** `public/sw.js` only handles same-origin GET requests, so it never intercepts or caches anything from the accounts origin: `/api/me`, tokens and the sign-in pages always go to the network. Offline display comes from the kit's localStorage cache, not the worker. Because the account menu is a lazily loaded chunk that no page's HTML names, install also precaches chunks named inside other chunks, so the menu works offline straight after an install or update. Cache versioning is unchanged (`scorekeeper-<build>`, older caches dropped on activate). `src/account/sw.test.ts` covers all of this.

**Configuration.** `NEXT_PUBLIC_ACCOUNTS_URL` sets the accounts origin (default `https://accounts.wordspy.ca`; anything that isn't an http(s) URL falls back to it). It's inlined at build time, so set it before `npm run build` / `npm run dev`. The app sets no Content Security Policy today; if one is added, put this origin in `connect-src`. The accounts service must list this app's origin in `TRUSTED_ORIGINS` (production already includes `https://score.wordspy.ca`).

**Installing the kit.** It's installed from the GitHub release tarball for an exact tag, not as a git dependency:

```json
"@wordspy/accounts": "https://codeload.github.com/m-parkhill/wordspy-accounts-kit/tar.gz/refs/tags/v1.0.1"
```

The lockfile then pins that https URL with an `integrity` hash, so `npm ci` works on Vercel and in CI without an SSH key and npm never rewrites it to `git+ssh://`. To upgrade, change the tag in that URL and run `npm install` (e.g. `npm install @wordspy/accounts@https://codeload.github.com/m-parkhill/wordspy-accounts-kit/tar.gz/refs/tags/v1.0.2`), then check the kit's CHANGELOG. `npm update` won't move it: the URL is the version. `src/lockfile.test.ts` fails if any package resolves from git (`git+ssh`, `git+https`, `github:`) or the kit doesn't come from a `v<semver>` tag tarball with an integrity hash.

**Testing locally.**

- `npm test` mocks `/api/me` (signed in, signed out, offline with a cached profile, expired cache, 503) in `src/account/AccountMenu.test.tsx`, and checks the links carry `returnTo`. It resets the kit with `vi.resetModules()` (see `vitest.config.mts`); for resets without reloading modules, use `resetAccounts()` from `@wordspy/accounts/testing`, never the kit's internals.
- Against a real service: run `wordspy-accounts` locally against its local Docker database (never production), on e.g. port 3104 with `TRUSTED_ORIGINS` set to this app's local origin, `PASSKEY_RP_ID=localhost` and `COOKIE_DOMAIN` empty. Then:

  ```sh
  NEXT_PUBLIC_ACCOUNTS_URL=http://localhost:3104 npm run build
  npx next start -H localhost -p 3024   # the origin in TRUSTED_ORIGINS
  ```

  Use a production build to test offline (the service worker isn't registered in dev). In Chrome DevTools, Network → Offline, then reload: the profile should show with the "offline" badge. `localhost` ports are same-site, so the session cookie works across them.

## Browser support: Safari 15

Every change must work on Safari 15.0 (iOS 15), per `browserslist` in `package.json`, so older iPhones keep working. Same baseline as 4-Play (word-tiles).

- TypeScript and SWC downlevel syntax, but not runtime APIs. Next.js only polyfills a few (`Array#at`, `Object.hasOwn`, `Object.fromEntries`; see `node_modules/next/dist/build/polyfills/polyfill-module.js`).
- Don't use APIs newer than Safari 15.0 in `src/` or `public/sw.js`, e.g. `String#at`, `findLast`, `toSorted`, `structuredClone`, `Object.groupBy`, regex lookbehind, `scrollTo({ behavior: 'instant' })` (throws; set `scrollLeft` instead). Feature-detect with a fallback when needed (as `src/core/ids.ts` does for `crypto.randomUUID`). Check MDN's compatibility table for anything ES2022 or later, and for CSS (`:has()`, container queries, `svh`/`dvh` need a fallback; `mask-image` needs the `-webkit-` prefix before 15.4; `overscroll-behavior` needs Safari 16).
- `npm run lint` flags the common ones (see `eslint.config.mjs`). The check matches method names without types, so a safe call that shares a name (`Array#at`) needs a different spelling. If you need a new API, add it to that list and use a fallback.

## Adding a game

Add its id to `GAME_TYPE_IDS` in `src/core/types.ts`, create `src/games/<id>/` exporting a `GameDefinition` (see `games/types.ts`), and add it to `src/games/registry.ts`.

## Toward multi-device sync

Already in place: UUIDs on every entity, per-round records with `updatedAt`/`updatedBy`, mutations as discrete operations, and a storage interface with subscribe/notify. To sync: add route handlers under `src/app/api/` backed by a database, implement `GameStore` against them (keeping the local cache for offline use), merge rounds by id, and resolve same-round edits last-write-wins.

**Accounts and author ids.** Writes are stamped with a per-device author id (`src/core/identity.ts`), not the account, and that stays so for now: the account isn't linked to anything stored. When sync arrives, a signed-in device can register its author id with the server (a `device` row: author id → account id, sent with a fresh `getAccountToken()` JWT and verified server-side with `verifyAccountToken()`). Past and future writes from that device are then attributed to the account through that mapping, without rewriting stored rounds or changing their format. A player with several devices has several author ids mapped to one account; signing out stops new registrations but keeps the device's id. Never derive identity from the cached profile.
