# Lumiere

A MyAnimeList-style tracker for **movies and TV**, built for everyday viewers rather than film buffs (the opposite of Letterboxd's tone). Deployed on **Vercel**.

**[SPEC.md](SPEC.md) is the source of truth** for features, data model, recommendations, auth and navigation. Read the relevant section before building a feature, and update it when a decision changes.

@AGENTS.md

## Status
Working: sign-in (incl. optional password), settings (picture, banner, username, bio, email, password, privacy, region), title pages (status, score, +1, watchlists, cast, where to watch, similar), My List with watchlists, Search, Discover, Rankings, home and profile pages, "Get the app" page (`/app`: native Android app from GitHub Releases, PWA elsewhere), Android app (`mobile/`, Flutter, every website screen), privacy policy and terms (`/privacy`, `/terms`; contact email in `src/components/legal.tsx` — update both pages when data handling changes), recommendations (Home: For you, Because you liked X, What to watch tonight; `src/lib/recs/engine.ts`), getting-started ratings (`/welcome/rate`), reviews and status breakdown (title page Reviews tab), notes and favorites, fuller profile stats, download your data and delete your account (Settings > Account). Evening reminders in the Android app (`mobile/lib/nudges.dart`, picked by `src/lib/nudges/`, served by `/api/v1/nudge`; SPEC.md "Evening reminders"). Browser extension (`extension/`: Netflix, Prime Video, JioHotstar, Apple TV; not in any store yet). Not built yet: collaborative filtering, report a review. Setup steps for the external services are in [README.md](README.md).

## Next.js 16 specifics (this repo)
- `src/proxy.ts` replaces `middleware.ts` (renamed in Next 16). It only refreshes the Supabase session and redirects signed-out users from private pages.
- **Cache Components is on.** Anything that reads cookies, headers, `params`, `searchParams` or `usePathname()` must sit inside `<Suspense>` or the build fails. Pattern used here: a static page shell plus a small async child inside `<Suspense>` (see `src/app/sign-in/page.tsx`).
- Read the bundled docs in `node_modules/next/dist/docs/` before using an API you're unsure about.

## Layout
- `src/db/schema.ts` — all tables (RLS enabled, no policies). `src/db/index.ts` — lazy Drizzle client.
- `drizzle/` — migrations. `0000` extensions (pgvector, pg_trgm), `0001` tables, `0002` trigger creating `profiles` rows for new Supabase users. Generate new ones with `npm run db:generate`; hand-written SQL via `npx drizzle-kit generate --custom --name=...`.
- `src/env.ts` — validated env vars (`publicEnv()`, `serverEnv()`); `.env.example` lists them all.
- `src/lib/auth.ts` — `getUser()`, `getProfile()`, `requireUser()`, `safeNextPath()`. `src/lib/supabase/` — server, browser and proxy clients (auth only).
- `src/lib/tmdb.ts` (server-only fetch with retries), `src/lib/tmdb-image.ts` (CDN URLs), `src/lib/ratelimit.ts` (`enforceRateLimit`), `src/lib/recs/vectorizer.ts` (free feature hashing + switchable interface).
- `src/lib/tmdb-browse.ts` — search, discover, rankings, home rows and title-page extras straight from TMDB, every function behind `"use cache"`. `src/lib/list/` — list labels, progress math and read queries; writes are server actions in `src/app/actions/list.ts`. `src/components/ui.tsx` — page header, URL tabs, filter chips, pagination, empty state.
- `src/lib/titles/ratings.ts` — outside scores saved on `titles.ext_ratings`, refreshed after the response or by `refresh-ratings`; shown by `src/components/score-chips.tsx`. Never fetched while a page waits.
- `src/lib/titles/rankings.ts` — our Top Movies / Top TV: ranking candidates seeded from TMDB's most-voted titles as light rows (`cached_at` = epoch, fully imported on first view), scored by `public.rebuild_title_stats()` (`drizzle/0010`: outside audience scores blended with our users' scores) into `title_stats`. Most Popular and Airing Now are still live TMDB lists.
- `src/lib/titles/describe.ts` — fallback description when TMDB has no English overview (import tries other English regions, then the original language, stored in `titles.overview_language`). `src/lib/watch-links.ts` — where each Where-to-watch logo links (service search, else TMDB's watch page).
- `src/lib/titles/import.ts` — the only code that calls TMDB for titles: `importTitle`, `getOrImportTitle` (first view), list import and refresh jobs, plus page read helpers. Read functions start with `await io()` (Partial Prefetching).
- `src/components/title-page.tsx` — shared movie/TV page (hero + tabs: Seasons, Where to watch, Cast, More like this); `tabs.tsx` — accessible tabs kept in the URL hash; `poster-card.tsx` — poster grid.
- `src/app/api/cron/[job]/route.ts` — endpoints pg_cron calls with `Authorization: Bearer CRON_SECRET`; jobs: `import-lists` (daily), `refresh-airing` (every few hours), `refresh-stale` (daily), `refresh-ratings` (hourly, MDBList batch within a shared daily budget, `mdblist-budget.ts`), `seed-rankings` (weekly), `build-features` (nightly: recommendation IDF weights and title vectors), `rebuild-rankings` (nightly; pg_cron can call `public.rebuild_title_stats()` directly). Run locally with `npm run job -- <name>`.
- `src/app/settings/` — settings tabs; `actions.ts` holds every settings write (uploads are resized in the browser by `profile-images.tsx`, then checked by file signature on the server). `src/lib/username.ts` — shared username rules.
- `src/components/` — our own Tailwind components; nav destinations live in `nav-items.ts`.
- Installable app, see SPEC.md "Installable app". Android: `mobile/` (Flutter; `mobile/README.md`), released by `.github/workflows/android.yml` as a GitHub Release on an `android-v*` tag (the repo is public; /app links to the latest release), App Links verified by `public/.well-known/assetlinks.json`, signing key from `scripts/android-keystore.ps1` (kept outside the repo). Other devices (PWA): `src/app/manifest.ts`, `public/sw.js` + `public/offline.html` (bump `VERSION` in sw.js when they change), `src/lib/install-prompt.ts`. The page: `src/app/app/`.
- App API for the Android app: `src/app/api/v1/` (JSON; `Authorization: Bearer <Supabase access token>`, checked by `apiAuth` in `src/lib/api/server.ts` on every request). Writes call the shared logic in `src/lib/list/mutations.ts` and `src/lib/settings/mutations.ts`, which the website's server actions also wrap: change a rule there, not in an action or a route. `/auth/app` hands sign-in links to the app. Keep old endpoints working for a while when changing them (app updates lag the site).
- Browser extension: `extension/` (plain TypeScript bundled by esbuild; `extension/README.md`, SPEC.md "Browser extension"). One reader per streaming site in `extension/src/sites/`; the server side is `src/lib/watching/` behind `/api/v1/watching`. Don't publish it as a GitHub Release marked latest: `/app` links to the latest release's APK.
- `vercel.json` — pins server functions to Tokyo (`hnd1`), next to the Supabase database (ap-northeast-1). Keep them in the same region.

## Stack
Confirmed by the user:
- Next.js (App Router) + TypeScript, deployed on Vercel
- **Supabase** Postgres with **pgvector**; **Drizzle** ORM
- **Tailwind only** — no component library (no shadcn, Mantine, etc.); build our own accessible components
- TMDB API for all title data
- **MDBList API** for outside scores (IMDb, Rotten Tomatoes, Metacritic, Letterboxd); optional `MDBLIST_API_KEY`, free tier 1,000 requests/day
- **Supabase Auth** via `@supabase/ssr` (Google, Discord, magic links, optional passwords)
- **Supabase Storage** for profile pictures and banners (public `profile-images` bucket, owner-only writes)
- **Supabase pg_cron** for scheduled jobs (pg_net calls protected Vercel endpoints for TMDB jobs)
- **Resend** as custom SMTP for Supabase magic-link emails in production
- **Upstash Redis** for rate limits on writes
- **On-device notifications** for the Android app (WorkManager + flutter_local_notifications); no push service such as Firebase
- **Flutter** for the native Android app (`mobile/`), using the website's JSON API and Supabase Auth

Only record a tech choice here as decided after the user has confirmed it.

## Decisions that must not drift
- **Movies and TV.** A title is identified by `(media_type, tmdb_id)`, never `tmdb_id` alone: TMDB ids collide across movies and TV.
- **One list entry per show**, not per season. Episode progress lives on the entry; per-season scores are optional and separate.
- **Scores are integers 1–10.** Statuses: Watching / Completed / On Hold / Dropped / Plan to Watch (+ Rewatching flag). Movies hide Watching and On Hold and show Completed as "Watched".
- **Custom watchlists** are separate from status. Adding to a watchlist also adds the title as Plan to Watch if it isn't on the user's list (user setting can turn this off).
- **Recommendations are free by default:** in-house feature vectors (genres, keywords, director/creator, top cast, decade, language; TF-IDF weighted, hashed to 512 dims) in pgvector. A paid embeddings provider must stay switchable by env var (`RECS_VECTORIZER`, `RECS_BLEND`) through the single `Vectorizer` interface, stored in `title_embeddings`, never overwriting the free vectors.
- **Auth: Google, Discord and email magic links; a password is optional,** set in Settings (there's no password sign-up). Everything is readable signed out; sign-in is asked for only when the user saves something, and the action completes after sign-in.
- **Navigation:** 5 destinations max (Home, Discover, Rankings, My List, Profile), never more than 2 levels deep, status/score/+1/add-to-watchlist always one tap away, search from anywhere, filters and tabs kept in the URL. No mega-menus or hamburger menus. See SPEC.md "Navigation and UX".

## Rules for code
- **Never call TMDB (or MDBList) on a page view.** Title details: fetch once, save to our database, refresh later. Browse data (search, discover, rankings, cast, providers) may come from TMDB only through the `"use cache"` functions in `src/lib/tmdb-browse.ts`. Respect TMDB's rate limits.
- **Show TMDB attribution** (and JustWatch for where-to-watch data); it's required by their terms.
- **Load images straight from TMDB's image CDN**, not through Vercel's image optimization (it costs money at scale).
- Every write checks permissions on the server; never trust the client.
- Secrets live only in Vercel environment variables and a local `.env.local` that is never committed.
- Keep the UI friendly and plain-spoken: readable text sizes, no jargon, WCAG AA contrast, keyboard accessible, works at phone width.
- Database access goes through Drizzle on the server only. **Keep Row Level Security on for every table with no public policies**, so the browser-visible anon key can't touch our data. The one exception is Supabase Storage (`drizzle/0006`): signed-in users may write only to their own `profile-images/<user id>/` folder, uploaded from server actions with their own session. Never expose the service-role key or database URL to client code.
- Check the user with `supabase.auth.getUser()` on the server before every write, not just the session cookie.
- User data hangs off `profiles` (id = Supabase auth user id, cascade delete); don't create our own users or sessions tables.
- Recommendations are recomputed on the next page load after a rating and cached; pg_cron jobs handle nightly/periodic work in small batches.

## Simplicity
Asked for by the user: extreme simplicity, strictly typed code. Apply to every change, and to the code a change touches.
- **Question every abstraction before adding or keeping it.** A helper, wrapper, option, prop or file must pay for itself today, not for an imagined second use. Inline it if it has one caller. Delete flexibility nobody uses.
- **Aim for 2–4x fewer lines and branches than the first draft.** Write it, then cut: merge near-duplicate paths, remove defensive checks the types already rule out, drop fallbacks for cases that can't happen.
- **Model state as discriminated unions** (`{ kind: "ready"; items } | { kind: "error"; message }`), never as several optional fields or booleans that can disagree. Handle them with an exhaustive `switch` and no `default`.
- **Strict types, no escape hatches:** no `any`, no `!`, no `as` (except `as const`). Parse unknown input once at the edge (zod), then trust the types.
- **Flat code:** small functions, early returns, no nested ternaries.
- **Lint enforces this** (`eslint.config.mjs`): complexity ≤ 10, depth ≤ 3, ≤ 3 parameters, functions ≤ 60 lines, files ≤ 250 lines, plus the typed rules above. Old code that breaks them is listed in `eslint-suppressions.json`. New code may not add to it. When you fix old code, run `npx eslint --prune-suppressions` so the list only shrinks. Never raise a limit or add a suppression to make a change pass: simplify the code instead.
- Next step once the suppressions list is empty: turn on `noUncheckedIndexedAccess` in `tsconfig.json` (41 errors today).

## Environment
Development is on Windows; give shell commands in PowerShell.

## Open items
- Domain. (The name is **Lumiere**, chosen by the user; the repo folder and npm package keep `mymovielist`.)
- Monetization plan. Before any ads or payments: TMDB commercial license and Vercel Pro are needed.

## Commands
- `npm run dev` — dev server at http://localhost:3000 (needs `.env.local`)
- `npm run typecheck` — route types + `tsc`
- `npm run lint`
- `npm run build` — production build (works without env vars)
- `npm run extension` — build the browser extension into `extension/dist`
- `npm run db:generate` — create a migration from `src/db/schema.ts`
- `npm run db:migrate` — apply migrations to Supabase (uses `DIRECT_URL`)
- `npm run db:studio` — browse the database
- `npm run db:check` / `db:verify` / `tmdb:check` — read-only checks of connections, schema and the TMDB token
- `npm run job -- import-lists` — run a scheduled job against the dev server (or pass a base URL)

No test runner is set up yet.
