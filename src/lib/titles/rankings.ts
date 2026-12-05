import "server-only";
import { and, asc, count, eq, gte, isNotNull, lte, sql } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { db, schema } from "@/db";
import { tmdbFetch, type MediaType } from "@/lib/tmdb";
import type { TmdbPage } from "@/lib/tmdb-types";
import type { ExtRating } from "./ext-rating";

/**
 * Our own Top Movies / Top TV. Scores come from outside sites (saved on titles by
 * ratings.ts) blended with our users' scores; the blend and the ranks are worked
 * out in SQL by public.rebuild_title_stats() (drizzle/0010), nightly.
 *
 * Which titles can be ranked: everything in our database, plus the most-voted
 * titles on TMDB, which `seedRankingCandidates` adds weekly as light rows
 * (list data only, cachedAt = 0). The hourly ratings job then gives them outside
 * scores, and their full details are imported on first view or by refresh-stale.
 */

export const RANKINGS_TAG = "rankings";

type DiscoverItem = {
  id: number;
  title?: string;
  name?: string;
  original_title?: string;
  original_name?: string;
  original_language?: string;
  overview?: string;
  release_date?: string;
  first_air_date?: string;
  poster_path: string | null;
  backdrop_path: string | null;
  genre_ids?: number[];
  popularity?: number;
  vote_average?: number;
  vote_count?: number;
  adult?: boolean;
};

const PAGES: Record<MediaType, number> = { movie: 150, tv: 75 }; // 20 a page: 3,000 movies, 1,500 shows

/** Weekly job: the most-voted movies and shows on TMDB, saved as ranking candidates. About 225 TMDB requests. */
export async function seedRankingCandidates() {
  const result: Record<string, number> = {};
  for (const mediaType of ["movie", "tv"] as const) {
    const pages = Array.from({ length: PAGES[mediaType] }, (_, i) => i + 1);
    let saved = 0;
    let failed = 0;
    // A few pages at a time keeps us well under TMDB's rate limit.
    for (let i = 0; i < pages.length; i += 4) {
      const batch = await Promise.allSettled(
        pages.slice(i, i + 4).map((page) =>
          tmdbFetch<TmdbPage<DiscoverItem>>(`/discover/${mediaType}`, {
            page,
            sort_by: "vote_count.desc",
            include_adult: "false",
          }),
        ),
      );
      const rows = batch.flatMap((r) => {
        if (r.status === "rejected") {
          failed++;
          return [];
        }
        return r.value.results.filter((x) => !x.adult).map((x) => toRow(mediaType, x));
      });
      if (!rows.length) continue;
      await db
        .insert(schema.titles)
        .values(rows)
        .onConflictDoUpdate({
          target: [schema.titles.mediaType, schema.titles.tmdbId],
          // Only the numbers that move: an existing row keeps its full details.
          set: {
            tmdbVoteAverage: sql`excluded.tmdb_vote_average`,
            tmdbVoteCount: sql`excluded.tmdb_vote_count`,
            tmdbPopularity: sql`excluded.tmdb_popularity`,
          },
        });
      saved += rows.length;
    }
    result[mediaType] = saved;
    if (failed) result[`${mediaType}FailedPages`] = failed;
  }
  return result;
}

function toRow(mediaType: MediaType, x: DiscoverItem): typeof schema.titles.$inferInsert {
  const date = (mediaType === "movie" ? x.release_date : x.first_air_date) || null;
  return {
    mediaType,
    tmdbId: x.id,
    name: (mediaType === "movie" ? x.title : x.name) ?? "Untitled",
    originalName: (mediaType === "movie" ? x.original_title : x.original_name) ?? null,
    originalLanguage: x.original_language ?? null,
    overview: x.overview || null,
    year: date ? Number(date.slice(0, 4)) || null : null,
    releaseDate: date,
    posterPath: x.poster_path,
    backdropPath: x.backdrop_path,
    genreIds: x.genre_ids ?? [],
    tmdbPopularity: x.popularity ?? null,
    tmdbVoteAverage: x.vote_average ?? null,
    tmdbVoteCount: x.vote_count ?? null,
    adult: false,
    // Not a full import yet: the title page and refresh-stale fill in the rest.
    cachedAt: new Date(0),
  };
}

/** Recompute scores and ranks (pure SQL). Also run nightly by pg_cron directly. */
export async function rebuildRankings() {
  const rows = await db.execute<{ rebuilt: number }>(sql`select public.rebuild_title_stats() as rebuilt`);
  return { rebuilt: Number(rows[0]?.rebuilt ?? 0) };
}

export type RankedTitle = {
  mediaType: MediaType;
  tmdbId: number;
  name: string;
  year: number | null;
  posterPath: string | null;
  backdropPath: string | null;
  genreIds: number[];
  extRatings: ExtRating[] | null;
  imdbId: string | null;
  score: number;
  criticScore: number | null;
  members: number;
  scoredCount: number;
};

export type RankingFilters = { mediaType: MediaType; genre?: number; decade?: number; page: number };

export const RANKING_PAGE_SIZE = 20;

/** One page of Top Movies or Top TV. Cached for an hour; the rebuild job refreshes it sooner. */
export async function getRankedTitles(f: RankingFilters) {
  "use cache";
  cacheLife("hours");
  cacheTag(RANKINGS_TAG);

  const where = and(
    eq(schema.titles.mediaType, f.mediaType),
    isNotNull(schema.titleStats.rank),
    f.genre ? sql`${f.genre} = any(${schema.titles.genreIds})` : undefined,
    f.decade ? gte(schema.titles.year, f.decade) : undefined,
    f.decade ? lte(schema.titles.year, f.decade + 9) : undefined,
  );
  const [rows, [{ total }]] = await Promise.all([
    db
      .select({
        mediaType: schema.titles.mediaType,
        tmdbId: schema.titles.tmdbId,
        name: schema.titles.name,
        year: schema.titles.year,
        posterPath: schema.titles.posterPath,
        backdropPath: schema.titles.backdropPath,
        genreIds: schema.titles.genreIds,
        extRatings: schema.titles.extRatings,
        imdbId: schema.titles.imdbId,
        score: schema.titleStats.weightedScore,
        criticScore: schema.titleStats.criticScore,
        members: schema.titleStats.members,
        scoredCount: schema.titleStats.scoredCount,
      })
      .from(schema.titleStats)
      .innerJoin(schema.titles, eq(schema.titles.id, schema.titleStats.titleId))
      .where(where)
      .orderBy(asc(schema.titleStats.rank))
      .limit(RANKING_PAGE_SIZE)
      .offset((f.page - 1) * RANKING_PAGE_SIZE),
    db
      .select({ total: count() })
      .from(schema.titleStats)
      .innerJoin(schema.titles, eq(schema.titles.id, schema.titleStats.titleId))
      .where(where),
  ]);
  return {
    items: rows.map((r) => ({ ...r, score: r.score ?? 0 })) as RankedTitle[],
    totalPages: Math.max(1, Math.ceil(total / RANKING_PAGE_SIZE)),
  };
}

type TitleKey = { mediaType: MediaType; tmdbId: number };

/** World scores (0–100, see drizzle/0010) for a batch of titles, keyed "movie:123". Titles we haven't stored or scored yet are left out. */
async function getWorldScores(items: TitleKey[]) {
  "use cache";
  cacheLife("hours");
  cacheTag(RANKINGS_TAG);

  if (items.length === 0) return {} as Record<string, number>;
  const pairs = sql.join(
    items.map((i) => sql`(${i.mediaType}::media_type, ${i.tmdbId}::int)`),
    sql`, `,
  );
  const rows = await db
    .select({ mediaType: schema.titles.mediaType, tmdbId: schema.titles.tmdbId, world: schema.titleStats.worldScore })
    .from(schema.titleStats)
    .innerJoin(schema.titles, eq(schema.titles.id, schema.titleStats.titleId))
    .where(and(isNotNull(schema.titleStats.worldScore), sql`(${schema.titles.mediaType}, ${schema.titles.tmdbId}) in (${pairs})`));
  return Object.fromEntries(rows.map((r) => [`${r.mediaType}:${r.tmdbId}`, r.world!]));
}

/**
 * Swaps each card's TMDB rating for our world score (out of 10). A title the
 * nightly rebuild hasn't scored yet keeps TMDB's number until then.
 */
export async function withWorldScores<T extends TitleKey & { voteAverage?: number }>(titles: T[]): Promise<T[]> {
  const scores = await getWorldScores(titles.map(({ mediaType, tmdbId }) => ({ mediaType, tmdbId }))).catch(
    () => ({}) as Record<string, number>,
  );
  return titles.map((t) => {
    const world = scores[`${t.mediaType}:${t.tmdbId}`];
    return world === undefined ? t : { ...t, voteAverage: world / 10 };
  });
}

/** Genres that appear in rankings, for the filter. */
export async function getRankingGenres(mediaType: MediaType) {
  "use cache";
  cacheLife("days");
  const rows = await db.execute<{ id: number; name: string }>(sql`
    select g.id, g.name from ${schema.genres} g
    where exists (
      select 1 from ${schema.titles} t join ${schema.titleStats} s on s.title_id = t.id
      where t.media_type = ${mediaType} and s.rank is not null and g.id = any(t.genre_ids)
    )
    order by g.name`);
  return [...rows];
}
