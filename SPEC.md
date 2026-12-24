# Lumiere — Spec

A MyAnimeList-style tracker for **movies and TV**, built for everyday viewers rather than film buffs. Deployed on Vercel.

## Stack
All choices below confirmed by the user.

| Layer | Choice |
|---|---|
| Framework | Next.js (App Router) + TypeScript |
| Hosting | Vercel (Hobby for dev; Pro needed if monetized) |
| Data source | TMDB API (attribution required; commercial license needed before monetizing) |
| Database | Supabase Postgres, pgvector extension enabled; app connects through Supabase's connection pooler |
| ORM | Drizzle |
| Auth | Supabase Auth (`@supabase/ssr`) — Google, Discord, email magic link |
| UI | Tailwind only; our own components (menus, dialogs, tabs built in-house, accessibility included) |
| Jobs | Supabase pg_cron (+ pg_net to call our Vercel endpoints for jobs that need TMDB) |
| Email | Resend, as Supabase Auth's custom SMTP (magic links in production) |
| Rate limiting | Upstash Redis |
| Images | Served directly from TMDB CDN (no Vercel image optimization) |
| Android app | Flutter (native), talking to the website's JSON API |

## Core decisions
- **Media types:** movies and TV.
- **TV granularity:** one list entry **per show** (not per season). Optional per-season scores.
- **Scores:** 1–10 integer.
- **Statuses:** Watching / Completed / On Hold / Dropped / Plan to Watch, plus a Rewatching flag. Movies hide Watching and On Hold. Moving a show to Plan to Watch clears its watched episodes (the score stays); moving it to Completed marks every episode watched.
- **Title identity:** `(media_type, tmdb_id)` — TMDB ids collide across movies and TV.
- **Caching:** TMDB data is saved on first view and refreshed later; never fetched on every request.

## Data model
```
titles         id, media_type, tmdb_id, name, year, poster, backdrop, genres,
               runtime | episode_runtime, tv_status ('airing'|'ended'), cached_at
               UNIQUE (media_type, tmdb_id)
seasons        id, title_id, season_number, episode_count, air_date
episodes       id, season_id, episode_number, name, air_date, runtime   (lazy: saved the first time someone opens that season)
list_entries   user_id, title_id, status, score, progress_season, progress_episode,
               episodes_watched, started_on, finished_on, rewatches, notes, favorite
season_scores  user_id, season_id, score
reviews        id, user_id, title_id, body (≤500 chars), created_at, helpful_count
title_stats    title_id, mean_score, weighted_score, members, rank, popularity_rank
profiles       id (= auth.users.id, cascade delete), username, avatar, banner (+ focus), bio, role, visibility, region, created_at
               (accounts, sessions and emails live in Supabase's own auth schema)
watchlists     id, user_id, name, description, visibility ('private'|'unlisted'|'public'),
               cover_title_id, created_at, updated_at
watchlist_items  watchlist_id, title_id, position, note, added_at
               UNIQUE (watchlist_id, title_id)
title_features title_id, genre_ids[], keyword_ids[], director_ids[], creator_ids[], top_cast_ids[],
               decade, original_language, feature_vec vector(512)   (pgvector, built in-house, no paid API)
title_embeddings title_id, provider, model, dims, embedding vector, created_at   (empty until a paid provider is on)
               UNIQUE (title_id, provider, model)
user_taste     user_id, taste_vector vector, top_genres, top_people, dirty, updated_at
title_similar  title_id, similar_title_id, score, source ('tmdb'|'content'|'cf')
recs_cache     user_id, title_id, score, reason, row ('for_you'|'because_x'|...), generated_at
rec_feedback   user_id, title_id, action ('not_interested'|'already_seen'|'more_like_this'), created_at
user_services  user_id, provider_id, region          (streaming services the user has)
```

## Recommendations
Personal picks based on what the user rates, watches, drops and saves. Everything runs inside Postgres (pgvector on Supabase), so nothing needs a separate service.

**Taste signals**
- Scores, weighted against the user's own average (a 9 from someone who averages 6 counts for more than from someone who averages 8).
- Completed and Watching count as positive, Dropped as negative, Plan to Watch and watchlist adds as a small positive.
- Feedback buttons on every pick: Not interested, Already seen, More like this.
- Onboarding ratings give new users a starting point.

**How picks are made (hybrid)**
1. **Content match (free, no external API):** each title gets a 512-number feature vector built from TMDB data we already fetch: genres, keywords, director / show creator, top 5 cast, decade and original language. Rare features count more than common ones (TF-IDF weighting: "time loop" says more about taste than "drama"), and features are hashed into the fixed 512 slots. The user's taste vector is the weighted average of the titles they've rated; nearest neighbours by cosine similarity (pgvector) are candidates. Plot summaries are not used.
2. **TMDB recommendations:** TMDB's own "recommended" titles for the user's top-rated titles. Covers cold start and new users.
3. **Collaborative filtering (v1.1):** "people who rated X highly also rated Y highly", calculated from our own users' scores once there's enough data.

Candidates are then filtered (nothing already on the user's list or dismissed), scored, and lightly boosted for titles on the user's streaming services and for quality (weighted score). The final list is mixed so it isn't all one genre.

**Where picks show up**
- Home: **What to watch tonight**, the main picks row: the For you picks (new titles the user hasn't added) with titles from their own Plan to Watch and watchlists mixed in, two new picks then one saved title. Saved titles show where they're saved and the runtime; new picks show their reason and the feedback buttons. Plus **Because you liked X** rows.
- Title page: **If you like this** (similar titles).
- Every pick shows a one-line reason ("Because you rated Severance 9", "You like sci-fi thrillers").

**When it's computed**
- A rating, status change or feedback marks the user's taste as out of date.
- Picks are recomputed on the next page load if out of date, then cached in `recs_cache`, so they update right after a rating rather than waiting for a job.
- Picks are also recomputed once they're a day old. A user needs at least one liked title (a good score, Completed or Watching, a favorite or More like this); until then Home shows a "Rate a few titles" card linking to `/welcome/rate`.
- Title feature vectors are built on demand for seed and candidate titles that lack one (`ensureVectors`). The `build-features` cron job (`src/lib/recs/features.ts`, nightly) recalculates the IDF weights in SQL as the catalog grows and rebuilds vectors in batches.
- Code: `src/lib/recs/engine.ts` (`getRecs`, `computeRecs`, `saveFeedback`). Cached rows: For you (20, at most 5 per seed), up to 2 "Because you liked X" rows (only with 2+ seeds, never repeating For you), and tonight (up to 10 saved titles, best match first). `getRecs` mixes For you and tonight into `watchTonight`, which Home shows as What to watch tonight; `/api/v1/recs` also still returns `forYou` and `tonight` separately for older app versions.
- Total running cost of the engine: $0 beyond the database.

**Switching to a paid embeddings API later**
The engine is built so a paid provider can be turned on with configuration, not a rewrite.
- All vector building goes through one `Vectorizer` interface (`vectorize(title) → number[]`). Built in: `free-features` (the default above). A `text-embeddings` implementation (Voyage, OpenAI or similar, plot summary + keywords + genres) can be added as one file.
- Paid embeddings live in their own `title_embeddings` table with provider and model recorded, so free vectors are never overwritten and models can be swapped or compared.
- Settings by environment variable:
  - `RECS_VECTORIZER=free-features` (default) or `text-embeddings`
  - `RECS_BLEND=features:1.0` → e.g. `features:0.4,text:0.6` to mix both
  - `EMBEDDINGS_API_KEY`, `EMBEDDINGS_MODEL`
- A backfill script fills embeddings for the existing catalog in batches, under the provider's rate limits, and can be stopped and resumed. Until a title has a paid embedding, it falls back to its free vector.
- Turning the paid provider off again just means setting the variable back; nothing is deleted.

## Reviews, notes and favorites
- **Reviews:** one per user per title, 10–500 characters, needs a username, rate-limited. Shown on the title page's Reviews tab: the viewer's own first, then most helpful, then newest. Authors with a private profile are hidden from everyone else. "Helpful" votes (not on your own review). Authors delete their own; moderators and admins can delete any. Code: `src/lib/reviews.ts`.
- **Status breakdown:** the Reviews tab opens with how many people have the title on their list, per status, and our users' average score. Totals only, no names.
- **Notes:** private, up to 2,000 characters, on an existing list entry.
- **Favorites:** up to 5, shown first on the profile. Favoriting a title that isn't on the list adds it as Completed.
- **Profile stats:** days watched, episodes watched, average score, score spread (1–10), top 5 genres (titles not on Plan to Watch). Hidden with the rest of a private profile.

## Watchlists
Plan to Watch is the built-in watchlist: every title marked with that status. On top of it, users can create **their own named watchlists** (e.g. "Weekend binge", "Movies with mom", "Scary October").
- A watchlist can mix movies and TV shows.
- Create, rename, describe, delete; add or remove titles; drag to reorder; a short note per item.
- An **"Add to watchlist"** button on every title page and poster card, with a quick "New watchlist" option.
- Adding to a watchlist leaves the title's status alone. If the title isn't on the user's list yet, it's also added as Plan to Watch, which can be turned off in settings.
- Each item shows the user's progress (e.g. already watched, S2E5), so a watchlist doubles as a to-do list.
- Visibility: private by default; can be made unlisted (share by link) or public (shown on the profile).
- Filter and sort within a watchlist: by type, genre, runtime, where to watch, unwatched only.

## Login and auth
**Library:** Supabase Auth, used from Next.js through `@supabase/ssr` (session in cookies, read in server components, server actions and middleware). Free within Supabase's plan. Our own user data lives in `profiles`, keyed by the Supabase user id.

**Decision:** sign-in is Google, Discord and email magic links. A password is optional: users can set one in Settings and then sign in with email + password. There is no password sign-up, and "forgot password" is an email link followed by setting a new one in Settings. (Changed in December 2026; originally no passwords.)

**Ways to sign in**
- Google and Discord (one tap).
- Email magic link. Supabase's built-in mailer is only for development (very low sending limits); production sends through Resend as custom SMTP (free tier).
- Later: passkeys, Apple (needs a paid Apple developer account).

**Browsing without an account**
- Everything is readable signed out: title pages, rankings, public profiles and watchlists, search.
- Signing in is only needed to save something. The first time a signed-out user taps Add, Rate or +1, a small sign-in sheet opens; after sign-in the action they tapped is completed automatically and they're returned to the same page.

**First sign-in**
- Pick a username (unique, case-insensitive, 3–20 characters; profile lives at `/u/username`), then the rate-10-titles onboarding. Both skippable except the username.
- The same verified email via Google and magic link lands on the same account (Supabase links identities with the same verified email automatically).
- A database trigger creates the `profiles` row when a Supabase user is created; the username is filled in on first sign-in.

**Sessions**
- Supabase sessions: short-lived access token plus refresh token, kept in httpOnly cookies and refreshed by Next.js middleware. "Sign out everywhere" uses global sign-out.
- Middleware refreshes the session and redirects signed-out users away from private pages (settings, private lists); real permission checks happen in server code for every write, using `supabase.auth.getUser()` (verified with Supabase), never an unverified cookie.

**Security**
- The app reads and writes the database through Drizzle on the server only. **Row Level Security is switched on for every table with no public policies**, so Supabase's public API (the anon key) can't read or change our data even though that key is visible in the browser.
- The service-role key and database password are server-only secrets in Vercel environment variables, never shipped to the browser.
- Supabase's built-in rate limits on magic-link and sign-in requests, plus our own limits (Upstash) on writes.
- Preview deployments: Supabase accepts wildcard redirect URLs, so the Vercel preview domain pattern is added to its allowed list and previews can sign in directly.
- Roles: `user`, `moderator`, `admin` column on `profiles` for removing reviews and handling reports.

## Scheduled jobs
Run by **Supabase pg_cron**, which can run on any schedule for free.
- Pure database jobs run as SQL directly in pg_cron: nightly rankings rebuild (`title_stats`), recommendation feature weights.
- Jobs that need TMDB (refresh airing shows every few hours, new seasons, trending) are triggered by pg_cron calling a protected Vercel endpoint through pg_net, with a shared secret header (`CRON_SECRET`). Each run handles a small batch so it stays within Vercel's function time limit.

**Privacy and account control**
- Profile and each watchlist: public, unlisted or private.
- Download my data (one JSON file: account, profile, list with notes, season scores, watchlists, reviews, suggestion feedback) and delete my account (type the username to confirm; removes the user's pictures, then deletes the Supabase user and everything cascades from `profiles`). Both in Settings > Account and the app. The app can't save files, so it gets a signed 5-minute link to `/download-data` (`src/lib/settings/export-link.ts`). Code: `src/lib/settings/account.ts`.
- Minimum age 13; adult titles hidden by default.

## Navigation and UX
MyAnimeList and IMDb both bury things: mega-menus with dozens of links, cluttered title pages, tiny text, actions hidden under tabs and extra page loads. We do the opposite.

**Rules**
- **5 top-level destinations, no more:** Home, Discover, Rankings, My List, Profile. No mega-menus, no dropdowns full of links.
- **Never more than 2 levels deep.** Any page is reachable in 2 taps from the main nav.
- **The main actions are always one tap away:** set status, score, +1 episode, add to watchlist.
- **Search is everywhere:** one search box, `/` or `Ctrl+K` from any page.
- **Back always works:** filters, sorting, tabs and scroll position live in the URL, so back and shared links restore exactly what you saw.
- **Fast:** links are prefetched and list changes update instantly (optimistic), then save in the background.
- Ads, if ever added, never go between the nav and the content or inside the action bar.

**Layout**
- **Desktop:** one slim top bar: logo · Home · Discover · Rankings · My List · search (centre) · avatar menu (settings, profile, sign out).
- **Mobile:** bottom tab bar: Home · Discover · Search · Rankings · My List, within thumb reach; Profile is your picture at the top left of the header. No hamburger menu. As on iOS, the pill behind the current tab can be pressed and slid across the tabs (website and Android app): it lifts, follows the finger with a haptic tick at each tab, and springs onto the nearest tab on release, opening it; taps spring it across too. Tabs stay plain links/buttons for keyboards and screen readers.

**Search**
- Instant results as you type, grouped: Movies, TV, People, Users, Your lists.
- Each result has a quick-add button, so you can add something without opening its page.
- Recent searches and trending titles show before you type.

**Poster cards (everywhere)**
- Show your status and score as a small badge.
- Hover (desktop) or long-press (mobile) opens quick actions: status, score, +1, add to watchlist.

**Title page**
- One scrolling page, no separate sub-pages. A sticky section bar jumps to: Overview · Episodes (TV) · Cast · Where to watch · Reviews · Similar.
- The action bar (status, score, progress/+1, add to watchlist) sits beside the poster and sticks to the top on scroll (to the bottom on mobile).
- Key facts in one line: year · runtime/seasons · genres · site score · rank.
- **Episode tracking (TV):** the Seasons tab lists every season with its progress. Opening a season shows its episodes, each with a watched checkbox, plus **Mark season watched**. Progress is stored as a position (one counter per show, no per-episode rows), so:
  - Ticking an episode marks it and every episode before it as watched; unticking one moves progress back to the episode before it. The tab says this in plain words.
  - Mark season watched goes up to the season's last aired episode and never moves progress back. Episodes that haven't aired can't be ticked.
  - The same status rules apply to +1, the checkboxes and Mark season watched: not on your list yet (or Plan to Watch, On Hold, Dropped) and moving forward → Watching; the last episode of an ended show → Completed; a Completed show that's still airing stays Completed when caught up; moving back takes Completed to Watching.
  - Signed out, ticking asks to sign in and the tick is finished after sign-in.
  - Episode lists are fetched from TMDB only when someone opens a season whose episodes we haven't saved (or that has gained episodes since), rate limited per user or IP; never on page load.

**My List**
- One page with tabs: Watching · Completed · On Hold · Dropped · Plan to Watch · Watchlists.
- Filter chips (movie/TV, genre, score, year, where to watch), grid or compact list view.
- Edit score and progress right in the row, no pop-up forms.

**Home (signed in)**
- Continue watching (with +1 buttons) → Up next (v1.1) → For You → Because you liked X → Trending.
- Signed out: trending, top rated, airing this season, and a sign-up prompt.

**Discover**
Website and app differ here, on purpose (decided by the user):
- **Website: themes only.** Don't port this to the app.
- **Android app: filters and grid only** (`/api/v1/discover`, `discoverTitles`). Don't bring the filters or grid back to the website.

Website:
- Opens on a **theme**: a named mood such as "Adrenaline · Action and adventure", "Heists and cons" or "Korean wave". Themes live in the **`discover_themes` table** (seeded by `drizzle/0013`), not in code, so they can be added, edited or hidden (`active = false`) in Drizzle Studio or Supabase without a deploy; the site picks changes up within the hour. Each has a TMDB discover query for movies and one for TV (either may be null): any of some genres, none of others, any of some TMDB keywords, original language, year range, minimum TMDB score, maximum runtime. Seasonal themes list the months they show in (Holiday cheer in Nov–Dec, Spooky season in October, …). With no theme picked, the theme of the day (UTC) shows. The theme lives in the URL (`?theme=`); any active theme opens from a link, in season or not.
- **Today's themes** (`src/lib/discover-themes.ts`): 12 buttons under the carousel, a different set every day from the in-season pool (about 50 themes): seasonal ones first, then up to 3 matching the signed-in viewer's favourite genres (from the recommendations engine's `user_taste.top_genres`), then the day's rotation. A theme opened from a link is added if it isn't in today's set.
- **Featured carousel:** one title shown wide (its backdrop) with the next posters beside it, and its details underneath (type, year, genres, score, description) with Where to watch and the add-to-list button; the title links to its page. Titles come from `getThemeTitles` (cached TMDB discover, reshuffled daily). Previous/next buttons move it, clicking a poster features it; nothing auto-advances and no trailer autoplays (a trailer would also send visitors to YouTube, which the privacy policy doesn't cover).
- **For You** button: the same carousel filled with the user's recommendation picks, with the reason for each. Signed out it asks to sign in; with too few ratings it links to `/welcome/rate`. **Surprise me** jumps to another in-season theme at random, from the whole pool.

Android app:
- Browse by genre, decade and sort; movies or TV.
- The default "Most popular" view rotates daily (UTC): its first 10 pages are a fresh shuffle each day of the ~200 most popular titles matching the filters, the same for everyone that day. Later pages, "Highest rated" and "Newest" keep TMDB's order.

**Rankings**
- Tabs: Top Movies · Top TV · Most Popular · Airing This Season, with genre and year filters.

**Accessibility**
- Readable text sizes, full keyboard navigation, visible focus, alt text on posters, WCAG AA contrast, light and dark themes. The look is Apple-style **Liquid Glass**, kept minimal: one sans-serif typeface, no texture or ornament, pure black (dark) or soft grey-white (light), no colour accent. Cards are faint tints; floating chrome (the header and the phone tab bar as floating capsules, menus, controls over images) is clear glass you can plainly see through: a blurred, colour-boosted backdrop, a light sheen from the top, a bright rim and a soft shadow. Text on glass is always the full text colour (never grey), and the glass partly dims (dark) or lifts (light) what's behind: enough that the text keeps AA contrast even over a white (or black) poster, little enough that the colour shows through. Solid when the system asks for reduced transparency. Buttons are capsules.

## Installable app
Downloaded from the website itself; no app store yet. `/app` ("Get the app", linked from the footer):
- **Android: a native Flutter app**, `Lumiere.apk` (`mobile/`, see `mobile/README.md`). Every screen of the website rebuilt natively (Material, bottom tab bar, the same Liquid Glass theme and status colours), not the website in a browser frame. It reads and writes only through the website's **app API** (`src/app/api/v1`): JSON, the user's Supabase access token as `Authorization: Bearer`, verified with `auth.getUser` on every request, and the same server functions as the website's actions (`src/lib/list/mutations.ts`, `src/lib/settings/mutations.ts`), so permissions, validation and rate limits live in one place. Sign-in happens in the app with Supabase Auth (Google, Discord, email link, optional password); links return to `/auth/app`, which Android opens in the app (App Link verified by `public/.well-known/assetlinks.json`) or which forwards to `app.lumiere.android://login-callback`. Website links (`/movie/…`, `/tv/…`, `/u/…`) open the matching screen. Same app id (`app.lumiere.android`) and signing key as the earlier Trusted Web Activity, so it installs as an update. GitHub Actions (`.github/workflows/android.yml`) builds and signs it when an `android-v<version>` tag is pushed and publishes it as a GitHub Release (the repo is public); the page's button always points at the latest release's `Lumiere.apk`. Sideloaded, so Android asks once to allow installs from the browser. Signing key lives outside the repo (`scripts/android-keystore.ps1`) and must be kept: updates need the same key. Old API endpoints stay working for a while after a change, since people update the app later than the site.
- **iPhone/iPad and computers: Progressive Web App.** Apple doesn't allow installing apps from a website. One **Install Lumiere** button where the browser offers it (Chrome, Edge), otherwise the steps for the visitor's device (iPhone/iPad Safari: Share → Add to Home Screen; Mac Safari: File → Add to Dock; Firefox desktop: use Chrome or Edge).
- Manifest: `src/app/manifest.ts`, icons in `public/icons/` (rendered from `src/app/icon.svg`; maskable versions keep the logo in the 80% safe zone).
- Service worker `public/sw.js` is minimal on purpose: it caches only `offline.html` and an icon, and shows that page when a page load fails offline. It never caches pages or user data. Registered in production only (`src/components/app-registration.tsx`).
- Later, if wanted: Google Play (same Flutter project, `flutter build appbundle`), an iPhone build of the same Flutter app (needs an Apple developer account), desktop installers (Tauri was the preferred wrapper). When the domain changes, update `mobile/config/app.json` and `mobile/android/gradle.properties` and ship a new APK.

## Browser extension
Keeps the list up to date without typing, on computers (`extension/`, see `extension/README.md`). Chosen by the user (Dec 2026): works in any browser, and covers **Netflix, Prime Video, JioHotstar and Apple TV**.
- **Marking:** at 90% of a movie (30+ minutes long) or episode (4+ minutes), after at least 2 minutes of real playback, it marks it watched and shows a message with **Undo**, which restores the entry as it was. Finishing a movie or show asks for a 1–10 score. A switch in the popup turns automatic marking off.
- **Saying so:** a few seconds into playback it shows "Lumiere is tracking FBI S1 E4" for 5 seconds, so you know it works. If it isn't sure of the title, it asks then rather than at the end. It never replaces a question that's still showing.
- **Matching** (server, `src/lib/watching/match.ts`): only an exact name counts, and if another title with the same name has an audience of its own (The Night Manager, Drishyam) it asks. The answer is remembered in the browser; "None of these" stops tracking that title.
- **Skipped episodes:** progress is a position, so marking an episode marks the ones before it. More than 2 skipped: ask first. Never moves progress back. If the site numbers seasons differently from TMDB, it says so instead of guessing.
- **Popup:** what's playing in the open tab with status, score and +1; "Wrong title?" searches for the right one and remembers it; search to add anything by hand.
- **Sign-in:** its own Supabase session (Google or email link, PKCE), returning to `/auth/extension`. Sharing the website's session would sign one of them out when tokens refresh. A sign-in link is only used if sign-in was started in the extension.
- **Permissions:** the four streaming sites, our site and storage. It never reads other pages.
- **Limits:** TVs and phone apps are out of reach. Streaming sites change their pages, so readers will need fixing now and then.
- Later, if wanted: store listings (Chrome Web Store, Edge Add-ons, Firefox Add-ons), other services, importing Netflix's viewing history file.

## Evening reminders (Android app)
Swiggy-style nudges about the user's own list, decided by the user (Dec 2026): **on the phone only, no push service** (no Firebase), up to **3 a week**, never two days in a row.
- **When:** WorkManager wakes the app about hourly (`mobile/lib/nudges.dart`); between 7 and 9 pm local time, if allowed, it asks `GET /api/v1/nudge` and shows one notification (backdrop picture, tap opens the title). Phones with aggressive battery savers may skip some evenings; that's accepted.
- **What** (server, `src/lib/nudges/pick.ts`): first a **new episode** of a show they're Watching (`titles.last_episode_air_date` in the last 3 days, not caught up); otherwise a coin flip between a **stalled show** (Watching, untouched 2+ weeks) and a **Plan to Watch** pick, whose line says **where it streams** in their region if TMDB knows, else how short it is (movies up to 1h 50m), else a general line. The app sends recent nudge keys as `skip` so nothing repeats soon.
- **Words:** `src/lib/nudges/copy.ts`, several playful lines per kind, picked at random. Changing them needs no app release.
- **Auth:** the background check never touches the Supabase session (a background refresh would race the app's own and could sign the user out). The app fetches a narrow **nudge token** (`GET /api/v1/nudge/token`, HMAC of the user id) whenever it opens signed in, stores it on the phone, sends it as `X-Nudge-Token`, and forgets it on sign-out. It can only read tonight's nudge.
- **Control:** Settings > Preferences > Notifications > Evening reminders (on by default, stored on the phone). Android 13+ asks for notification permission once after sign-in. Android's own per-app notification settings also work (channel "Evening reminders").
- Later, if wanted: the same nudges for the website/PWA via Web Push.

## v1 scope
- Title pages: poster, synopsis, cast, trailer, where to watch, site score, status breakdown, short reviews.
- List management: add/update status, score, notes; TV **+1 episode** button, per-episode watched checkboxes inside each season, and mark a season watched.
- Rankings: Top Movies, Top TV, Most Popular, Airing This Season. Top lists use our own score, rebuilt nightly: audience scores from IMDb, TMDB, Rotten Tomatoes and Letterboxd (weighted by votes), blended with our users' average, which counts as much as the outside score once a title has 100 ratings here. Ranked when out, with 25,000+ outside votes (movies) / 5,000+ (TV), or 25 ratings here. Most Popular and Airing This Season come from TMDB while the site is small.
- Profiles: public list with filters/sorting, stats (counts, days watched, mean score, score spread, top genres), 5 favorites, recent activity.
- Custom watchlists (see Watchlists above).
- Recommendations: content match + TMDB recommendations, feedback buttons, reasons, "my streaming services" setting.
- Onboarding: rate ~10 well-known titles quickly.
- Imports: IMDb and Letterboxd CSV.

## v1.1
- Up Next / airing calendar on home page.
- Auto-move Completed → Watching when a new season airs, with a notice.
- TV Time and Trakt imports.
- Collaborative filtering added to recommendations once there's enough rating data.

## Later
Follows and friends feed, shared/collaborative watchlists, liking or copying other people's watchlists, "friends who liked this" in recommendations, comments and forums.

## Open items
- Domain. (Name decided: Lumiere.)
- Monetization plan (affects TMDB license and Vercel plan).
