import "server-only";
import { and, desc, eq, isNull, lt, or, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { serverEnv } from "@/env";
import type { MediaType } from "@/lib/tmdb";
import type { ExtRating } from "./ext-rating";
import { reserve, settle, usage, type Spender } from "./mdblist-budget";

/**
 * Scores from IMDb, Rotten Tomatoes, Metacritic, Letterboxd and Trakt, via
 * MDBList (api.mdblist.com, free tier: 1,000 requests a day per account). Like
 * TMDB data, they're saved on the title and refreshed later, never fetched while
 * a page waits. Every request goes through the shared daily budget in
 * mdblist-budget.ts:
 * - a title page with missing or old scores looks them up after the response
 *   (`after()`) while page views still have budget; otherwise it only marks the
 *   title as wanted (`ext_ratings_wanted_at`),
 * - the `refresh-ratings` job (hourly) fills wanted titles first, then other
 *   missing or old ones: 200 per request, at most 2 requests a run.
 * Without MDBLIST_API_KEY all of this does nothing and the scores just don't show.
 */

const BASE = "https://api.mdblist.com";
const DAY = 24 * 60 * 60 * 1000;

/** Sources we keep, in display order. */
export const SOURCES = ["imdb", "tomatoes", "popcorn", "metacritic", "letterboxd", "trakt"] as const;

type TitleRef = {
  id: number;
  mediaType: MediaType;
  tmdbId: number;
  releaseDate: string | null;
  extRatingsAt: Date | null;
  extRatingsWantedAt: Date | null;
};

/** Newer titles' scores move faster, so check them weekly; older ones monthly. */
export function ratingsStale(t: Pick<TitleRef, "releaseDate" | "extRatingsAt">, now = Date.now()) {
  if (!t.extRatingsAt) return true;
  const recent = t.releaseDate && now - Date.parse(t.releaseDate) < 365 * DAY;
  return now - t.extRatingsAt.getTime() > (recent ? 7 : 30) * DAY;
}

type RawRating = { source?: string; value?: number | null; score?: number | null; votes?: number | null; url?: unknown };
type RawItem = {
  ids?: { tmdb?: number; imdb?: string };
  tmdb_id?: number;
  tmdbid?: number;
  imdb_id?: string;
  imdbid?: string;
  ratings?: RawRating[];
};

// MDBList gives site paths ("/m/fight_club"), not full links.
const SITE: Record<string, (path: string, m: MediaType) => string> = {
  tomatoes: (p) => `https://www.rottentomatoes.com${p}`,
  popcorn: (p) => `https://www.rottentomatoes.com${p}`,
  metacritic: (p, m) => `https://www.metacritic.com/${m === "movie" ? "movie" : "tv"}${p}`,
  letterboxd: (p) => `https://letterboxd.com${p}`,
};
function fullUrl(source: string, url: unknown, m: MediaType) {
  if (typeof url !== "string" || !url.startsWith("/") || !SITE[source]) return null;
  return SITE[source](url, m);
}

function parse(item: RawItem, mediaType: MediaType): { imdbId: string | null; ratings: ExtRating[] } {
  const ratings: ExtRating[] = [];
  for (const r of item.ratings ?? []) {
    const source = r.source?.toLowerCase();
    if (!source || !(SOURCES as readonly string[]).includes(source)) continue;
    // `value` is in the source's own scale; `score` is MDBList's 0–100 version. Skip empty ones.
    let value = typeof r.value === "number" && r.value > 0 ? r.value : null;
    if (value === null) continue;
    // Letterboxd is out of 5, but MDBList's batch lookup sends it out of 10.
    if (source === "letterboxd" && value > 5) value = Math.round(value * 5) / 10;
    ratings.push({ source, value, votes: typeof r.votes === "number" && r.votes > 0 ? r.votes : null, url: fullUrl(source, r.url, mediaType) });
  }
  ratings.sort((a, b) => SOURCES.indexOf(a.source as never) - SOURCES.indexOf(b.source as never));
  const imdbId = item.ids?.imdb ?? item.imdb_id ?? item.imdbid ?? null;
  return { imdbId: imdbId && /^tt\d+$/.test(imdbId) ? imdbId : null, ratings };
}

const tmdbIdOf = (item: RawItem) => item.ids?.tmdb ?? item.tmdb_id ?? item.tmdbid;
const kind = (m: MediaType) => (m === "movie" ? "movie" : "show");

/** Sends one request if the budget allows. Returns null when it wasn't sent or was refused (429). */
async function call(spender: Spender, path: string, init?: RequestInit): Promise<unknown | null> {
  const key = serverEnv().MDBLIST_API_KEY;
  if (!key || !(await reserve(spender))) return null;
  const res = await fetch(`${BASE}${path}?apikey=${encodeURIComponent(key)}`, {
    ...init,
    signal: AbortSignal.timeout(15_000),
    cache: "no-store",
  });
  await settle(res);
  if (res.status === 429) return null;
  if (res.status === 404) return {};
  if (!res.ok) throw new Error(`MDBList ${res.status} for ${path}`);
  return res.json();
}

async function save(titleId: number, parsed: { imdbId: string | null; ratings: ExtRating[] } | null) {
  await db
    .update(schema.titles)
    .set({
      extRatingsAt: new Date(),
      extRatingsWantedAt: null,
      ...(parsed ? { extRatings: parsed.ratings, ...(parsed.imdbId ? { imdbId: parsed.imdbId } : {}) } : {}),
    })
    .where(eq(schema.titles.id, titleId));
}

/** The batch job's save: one UPDATE for the whole batch instead of one per title. */
async function saveMany(rows: { id: number; parsed: { imdbId: string | null; ratings: ExtRating[] } | null }[]) {
  if (!rows.length) return;
  const values = sql.join(
    rows.map(
      (r) =>
        sql`(${r.id}::int, ${r.parsed ? JSON.stringify(r.parsed.ratings) : null}::jsonb, ${r.parsed?.imdbId ?? null}::varchar)`,
    ),
    sql`, `,
  );
  await db.execute(sql`
    update ${schema.titles} as t set
      ext_ratings = coalesce(v.ratings, t.ext_ratings),
      imdb_id = coalesce(v.imdb, t.imdb_id),
      ext_ratings_at = now(),
      ext_ratings_wanted_at = null
    from (values ${values}) as v(id, ratings, imdb)
    where t.id = v.id`);
}

/** True when a title page will look up scores in the background (so it's worth re-fetching the page once). */
export function ratingsLookupStarts(t: Pick<TitleRef, "releaseDate" | "extRatingsAt">) {
  return Boolean(serverEnv().MDBLIST_API_KEY) && ratingsStale(t);
}

/**
 * For `after()` on a title page. Looks the title up if page views still have
 * budget today; otherwise queues it for the next batch. Never throws.
 */
export async function refreshRatingsIfStale(t: TitleRef) {
  if (!serverEnv().MDBLIST_API_KEY || !ratingsStale(t)) return;
  try {
    const body = (await call("page", `/tmdb/${kind(t.mediaType)}/${t.tmdbId}`)) as RawItem | null;
    if (body) return await save(t.id, body.ratings ? parse(body, t.mediaType) : null);
    // Not sent (budget) or refused: let the batch job pick it up. One write, not one per view.
    if (!t.extRatingsWantedAt) {
      await db.update(schema.titles).set({ extRatingsWantedAt: new Date() }).where(eq(schema.titles.id, t.id));
    }
  } catch (e) {
    console.error("[ratings]", e instanceof Error ? e.message : e);
  }
}

/** Hourly job: titles people looked at first, then other missing or old ones, popular first. 200 per request. */
export async function refreshRatings(batchSize = 200) {
  if (!serverEnv().MDBLIST_API_KEY) return { skipped: "MDBLIST_API_KEY is not set" };
  const result: Record<string, number> = {};
  for (const mediaType of ["movie", "tv"] as const) {
    const due = await db
      .select({
        id: schema.titles.id,
        mediaType: schema.titles.mediaType,
        tmdbId: schema.titles.tmdbId,
        releaseDate: schema.titles.releaseDate,
        extRatingsAt: schema.titles.extRatingsAt,
        extRatingsWantedAt: schema.titles.extRatingsWantedAt,
      })
      .from(schema.titles)
      .where(
        and(
          eq(schema.titles.mediaType, mediaType),
          eq(schema.titles.adult, false),
          or(
            isNull(schema.titles.extRatingsAt),
            lt(schema.titles.extRatingsAt, sql`now() - interval '7 days'`),
          ),
        ),
      )
      .orderBy(
        sql`${schema.titles.extRatingsWantedAt} asc nulls last`,
        sql`${schema.titles.extRatingsAt} asc nulls first`,
        // Ranking candidates: the most-voted first, so the top of the rankings fills in first.
        sql`${schema.titles.tmdbVoteCount} desc nulls last`,
        desc(schema.titles.tmdbPopularity),
      )
      .limit(batchSize * 3);
    const batch = due.filter((t) => ratingsStale(t)).slice(0, batchSize);
    if (!batch.length) continue;

    // A batch lookup counts as one request.
    const body = await call("job", `/tmdb/${kind(mediaType)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids: batch.map((t) => t.tmdbId) }),
    });
    if (!Array.isArray(body)) {
      result.stopped = 1; // out of budget or refused
      break;
    }
    const byTmdb = new Map<number, RawItem>();
    for (const item of body as RawItem[]) {
      const id = tmdbIdOf(item);
      if (typeof id === "number") byTmdb.set(id, item);
    }
    await saveMany(
      batch.map((t) => {
        const item = byTmdb.get(t.tmdbId);
        return { id: t.id, parsed: item?.ratings ? parse(item, mediaType) : null };
      }),
    );
    result[mediaType] = batch.length;
  }
  return { ...result, budget: await usage() };
}

