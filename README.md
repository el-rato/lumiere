# Lumiere

Track the movies and shows you watch, rate them, and find what to watch next. Built with Next.js, Supabase, Drizzle and Tailwind, deployed on Vercel. See [SPEC.md](SPEC.md) for the plan.

## Local setup

1. `npm install`
2. Copy `.env.example` to `.env.local` and fill it in (steps below).
3. `npm run db:migrate` to create the tables in Supabase.
4. `npm run dev` and open http://localhost:3000.

## Services to set up

### Supabase (database + sign-in)
1. Create a project at supabase.com.
2. **Project Settings > API**: copy the URL and the publishable (or anon) key into `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
3. **Connect** (top bar) > ORMs / connection strings: transaction pooler (port 6543) → `DATABASE_URL`; session pooler (port 5432) → `DIRECT_URL`.
4. **Authentication > URL Configuration**: Site URL = your production URL; Redirect URLs = `http://localhost:3000/**` and your Vercel preview pattern, e.g. `https://*-YOUR-TEAM.vercel.app/**`.
5. **Authentication > Sign In / Providers**: turn on Email (magic link), Google and Discord (each needs a client ID and secret from Google Cloud Console / Discord Developer Portal, with the callback URL Supabase shows).
6. **Authentication > Emails > SMTP Settings**: enter Resend's SMTP details (production; the built-in mailer is for testing only).
7. Optional, for magic links that work when opened in a different browser: edit the **Magic Link** email template so its link is `{{ .RedirectTo }}&token_hash={{ .TokenHash }}&type=email`.

### TMDB
Create an account at themoviedb.org, then **Settings > API** and copy the **API Read Access Token** into `TMDB_READ_ACCESS_TOKEN`.

### Upstash
Create a Redis database at upstash.com and copy the REST URL and token into `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN`. Locally these can stay empty (rate limiting is skipped); production requires them.

### Resend
Create an account, verify your sending domain, and use its SMTP credentials in Supabase (step 6 above).

### Vercel
Import the repository, add every variable from `.env.example` under Project Settings > Environment Variables, and deploy.

## Loading titles

With `npm run dev` running, load genres and the trending/popular lists from TMDB:

```
npm run job -- import-lists
```

Any other title is imported the first time someone opens its page.

In production, Supabase pg_cron runs the jobs. In the Supabase SQL editor (after enabling the `pg_cron` and `pg_net` extensions, and saving the secret in Vault as `cron_secret`):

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

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Dev server |
| `npm run build` | Production build |
| `npm run lint` / `npm run typecheck` | Checks |
| `npm run db:generate` | New migration from `src/db/schema.ts` |
| `npm run db:migrate` | Apply migrations |
| `npm run db:studio` | Browse the database |
