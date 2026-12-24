<p align="center">
  <img src="brand/lumiere-logo-512.png" alt="" width="88" height="88" />
</p>

<h1 align="center">Lumiere</h1>

<p align="center">
  A tracker for the movies and shows you watch.<br />
  Think MyAnimeList, but for everything that isn't anime.
</p>

<p align="center">
  <a href="#features">Features</a> ·
  <a href="#screenshots">Screenshots</a> ·
  <a href="#android-app">Android app</a> ·
  <a href="#how-it-works">How it works</a> ·
  <a href="#running-it-locally">Running it locally</a>
</p>

<p align="center">
  <img src="docs/screenshots/title-tv.jpg" alt="The Breaking Bad page on Lumiere, with scores from IMDb, Rotten Tomatoes, Metacritic and TMDB, status buttons and episode progress" width="900" />
</p>

## About

Lumiere is a place to keep track of what you watch. Mark a movie or show as Watching, Completed, On Hold, Dropped or Plan to Watch, give it a score out of 10, and tick off episodes as you go. Once it knows what you like, it suggests what to watch next and tells you why.

It's made for regular viewers, not critics. There are no long-form reviews or film-theory tags, just your list, your scores and a quick way to find something good for tonight.

## Features

**Your list.** Every title has a status, a score from 1 to 10 and, for shows, episode progress. A show is one entry with its episodes inside it, not a separate entry per season, but you can still score seasons on their own. Movies keep it short: Watched, Plan to Watch or Dropped.

**Watchlists.** Make your own lists ("Halloween", "Watch with the family") on top of your status list. Adding a title to a watchlist also puts it in Plan to Watch, unless you turn that off.

**Recommendations.** Home has *What to watch tonight*, which mixes new picks with things you've already saved, and *Because you liked…* rows. Each pick comes with a one-line reason, plus buttons for Not interested, Already seen and More like this.

**Finding things.** Search is in the top bar on every page (press `/` or `Ctrl+K`). Discover is organized by theme, like *Lost in space* or *Whodunits*. Rankings has Top Movies, Top TV, Most Popular and Airing Now.

**Title pages.** Scores from IMDb, Rotten Tomatoes, Metacritic, Letterboxd and TMDB side by side, where to stream, rent or buy it in your country, cast, seasons and episodes, reviews and similar titles.

**Accounts.** Sign in with Google, Discord or an email link. You can add a password later if you want one. Everything can be browsed without an account, and you're only asked to sign in when you save something. Profiles have a picture, banner, bio and stats, and can be public or private. You can download all your data or delete your account from Settings.

## Screenshots

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/home.jpg" alt="Home page with trending movies and popular shows" /></td>
    <td width="50%"><img src="docs/screenshots/discover.jpg" alt="Discover page showing the Lost in space theme" /></td>
  </tr>
  <tr>
    <td align="center">Home</td>
    <td align="center">Discover, browsing by theme</td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/title-movie.jpg" alt="Dune: Part Two page showing where to stream and rent it" /></td>
    <td width="50%"><img src="docs/screenshots/rankings.jpg" alt="Top Movies ranking with blended scores" /></td>
  </tr>
  <tr>
    <td align="center">A movie page, with where to watch it</td>
    <td align="center">Rankings</td>
  </tr>
  <tr>
    <td colspan="2"><img src="docs/screenshots/search.jpg" alt="Search results for dune" /></td>
  </tr>
  <tr>
    <td colspan="2" align="center">Search</td>
  </tr>
</table>

On a phone the top bar becomes a bottom tab bar, within reach of your thumb:

<p align="center">
  <img src="docs/screenshots/mobile-home.jpg" alt="Home on a phone" width="250" />
  &nbsp;
  <img src="docs/screenshots/mobile-title.jpg" alt="A title page on a phone" width="250" />
  &nbsp;
  <img src="docs/screenshots/mobile-discover.jpg" alt="Discover on a phone" width="250" />
</p>

## Android app

There's a native Android app, written in Flutter, with every screen the website has. Download the APK from the [latest release](https://github.com/el-rato/lumiere/releases/latest). On iPhone and desktop you can install the website as an app from your browser instead.

The app's source is in [`mobile/`](mobile/), and it talks to the website through a small JSON API under `/api/v1`.

## Browser extension

An extension for Chrome, Edge, Firefox and similar browsers marks what you watch on Netflix, Prime Video, JioHotstar and Apple TV, so you don't have to. It isn't in the browser stores yet; [`extension/`](extension/) explains how to build and add it.

## How it works

| | |
|---|---|
| Website | Next.js 16 (App Router) and TypeScript, hosted on Vercel |
| Database | Supabase Postgres with pgvector, queried through Drizzle |
| Sign-in | Supabase Auth, with Resend sending the emails |
| Styling | Tailwind, with our own components |
| Title data | TMDB, plus MDBList for outside scores |
| Background jobs | Supabase pg_cron |
| Rate limits | Upstash Redis |
| Android | Flutter |

A few parts that work differently from what you might expect:

- **Pages don't wait on TMDB.** The first time anyone opens a title, its details are saved to the database. After that, pages read from the database and scheduled jobs keep the data fresh.
- **Recommendations don't need a paid AI service.** Each title is turned into a list of 512 numbers based on its genres, keywords, director, main cast, decade and language. Your taste is worked out from the titles you've scored, and the closest matches become your picks. It all runs inside Postgres with pgvector.
- **Rankings mix outside scores with ours.** A nightly job blends audience scores from IMDb and other sites with scores from people on Lumiere.
- **The database is closed to the browser.** Row Level Security is on for every table with no public policies, and every change is checked on the server.

The full design (data model, how picks are scored, navigation rules) is in [SPEC.md](SPEC.md).

### Project layout

```
src/app/            pages, server actions and API routes
src/app/api/v1/     JSON API used by the Android app
src/app/api/cron/   scheduled jobs
src/components/     shared UI components
src/db/             database schema (Drizzle)
src/lib/            TMDB access, title import, lists, recommendations
drizzle/            database migrations
mobile/             Android app (Flutter)
```

## Running it locally

You'll need Node.js, a free Supabase project and a TMDB API token.

```powershell
npm install
Copy-Item .env.example .env.local
```

Fill in `.env.local` using the steps under [Setting up the services](#setting-up-the-services), then create the tables and start the server:

```powershell
npm run db:migrate
npm run dev
```

The site runs at http://localhost:3000. With it running, load genres and the trending lists from TMDB:

```powershell
npm run job -- import-lists
```

Any other title is saved the first time you open its page.

### Commands

| Command | What it does |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run build` | Make a production build |
| `npm run lint` | Lint |
| `npm run typecheck` | Type-check |
| `npm run db:generate` | Create a migration from `src/db/schema.ts` |
| `npm run db:migrate` | Apply migrations |
| `npm run db:studio` | Browse the database |
| `npm run db:check`, `db:verify`, `tmdb:check` | Check the database connection, schema and TMDB token |
| `npm run job -- <name>` | Run a scheduled job against the dev server |

## Setting up the services

### Supabase

1. Create a project at supabase.com.
2. **Project Settings > API**: copy the URL and the publishable (or anon) key into `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
3. **Connect** (top bar) > ORMs / connection strings: the transaction pooler (port 6543) goes in `DATABASE_URL`, the session pooler (port 5432) in `DIRECT_URL`.
4. **Authentication > URL Configuration**: set Site URL to your production URL, and add `http://localhost:3000/**` and your Vercel preview pattern (e.g. `https://*-YOUR-TEAM.vercel.app/**`) as Redirect URLs.
5. **Authentication > Sign In / Providers**: turn on Email (magic link), Google and Discord. Google and Discord each need a client ID and secret from Google Cloud Console or the Discord Developer Portal, using the callback URL Supabase shows.
6. **Authentication > Emails > SMTP Settings**: enter Resend's SMTP details. The built-in mailer is only for testing.
7. Optional: so magic links still work when opened in a different browser, change the link in the **Magic Link** email template to `{{ .RedirectTo }}&token_hash={{ .TokenHash }}&type=email`.

### TMDB

Create an account at themoviedb.org, go to **Settings > API** and copy the **API Read Access Token** into `TMDB_READ_ACCESS_TOKEN`.

### MDBList (optional)

Copy your key from mdblist.com > Preferences > API into `MDBLIST_API_KEY`. The free tier allows 1,000 requests a day, and the ratings job stays under that.

### Upstash

Create a Redis database at upstash.com and copy the REST URL and token into `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`. You can leave these empty locally, which turns rate limiting off. Production needs them.

### Resend

Create an account, verify your sending domain and put its SMTP details into Supabase (step 6 above).

### Vercel

Import the repository, add every variable from `.env.example` under **Project Settings > Environment Variables**, and deploy.

### Scheduled jobs

In production, Supabase's pg_cron runs the background jobs. Enable the `pg_cron` and `pg_net` extensions, save your `CRON_SECRET` in Vault as `cron_secret`, then run this in the SQL editor:

```sql
select cron.schedule('import-lists', '0 4 * * *', $$
  select net.http_post(
    url := 'https://YOUR-DOMAIN/api/cron/import-lists',
    headers := jsonb_build_object('Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret')),
    timeout_milliseconds := 300000
  ) $$);
select cron.schedule('refresh-airing', '0 */4 * * *', $$ select net.http_post(url := 'https://YOUR-DOMAIN/api/cron/refresh-airing', headers := jsonb_build_object('Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret'))) $$);
select cron.schedule('refresh-stale', '30 4 * * *', $$ select net.http_post(url := 'https://YOUR-DOMAIN/api/cron/refresh-stale', headers := jsonb_build_object('Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret'))) $$);
select cron.schedule('refresh-ratings', '15 * * * *', $$ select net.http_post(url := 'https://YOUR-DOMAIN/api/cron/refresh-ratings', headers := jsonb_build_object('Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret'))) $$);
select cron.schedule('seed-rankings', '0 3 * * 0', $$ select net.http_post(url := 'https://YOUR-DOMAIN/api/cron/seed-rankings', headers := jsonb_build_object('Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret')), timeout_milliseconds := 300000) $$);
select cron.schedule('rebuild-rankings', '45 5 * * *', $$ select public.rebuild_title_stats() $$);
select cron.schedule('build-features', '15 6 * * *', $$ select net.http_post(url := 'https://YOUR-DOMAIN/api/cron/build-features', headers := jsonb_build_object('Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret')), timeout_milliseconds := 300000) $$);
```

| Job | Runs | What it does |
|---|---|---|
| `import-lists` | Daily | Loads genres and the trending and popular lists |
| `refresh-airing` | Every 4 hours | Updates shows that are still airing |
| `refresh-stale` | Daily | Updates titles that haven't been refreshed in a while |
| `refresh-ratings` | Hourly | Updates outside scores, within MDBList's daily limit |
| `seed-rankings` | Weekly | Picks the titles that can appear in Top Movies and Top TV |
| `rebuild-rankings` | Nightly | Recalculates scores and ranks |
| `build-features` | Nightly | Rebuilds the data recommendations are based on |

## What's next

- "People who liked this also liked" recommendations, once there are enough scores to learn from
- Reporting a review

## Credits

Movie and TV data comes from [TMDB](https://www.themoviedb.org). This product uses the TMDB API but is not endorsed or certified by TMDB. Where-to-watch data is provided by JustWatch, and outside scores come from [MDBList](https://mdblist.com).
