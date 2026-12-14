import "server-only";
import { and, asc, eq, getTableColumns, inArray, isNotNull, isNull, lt, or, sql } from "drizzle-orm";
import { io } from "next/cache";
import { db, schema } from "@/db";
import { TmdbError, tmdbFetch, type MediaType } from "@/lib/tmdb";
import type { TmdbGenre, TmdbListItem, TmdbMovieDetails, TmdbPage, TmdbTvDetails, TmdbTvSeasonDetails } from "@/lib/tmdb-types";

/**
 * Copies titles from TMDB into our database. Pages read from the database;
 * only these functions (first view of an unknown title, scheduled jobs) call TMDB.
 */

type TitleRow = typeof schema.titles.$inferSelect;
type ListName = (typeof schema.tmdbListName.enumValues)[number];

/** How long a saved title is considered fresh before it's refreshed from TMDB. */
const FRESH_FOR_MS = {
  airing: 24 * 60 * 60 * 1000,
  default: 30 * 24 * 60 * 60 * 1000,
  /** No English description yet (common for new non-English releases): check again soon. */
  missingOverview: 3 * 24 * 60 * 60 * 1000,
};

const needsEnglishOverview = (t: Pick<TitleRow, "overview" | "overviewLanguage">) => !t.overview || t.overviewLanguage !== null;

type Translation = { iso_639_1: string; iso_3166_1: string; data?: { overview?: string } };

/**
 * TMDB only returns an English overview when someone has written one. When it's
 * missing, use another English region's text, then the original language's, then any.
 */
async function overviewFor(mediaType: MediaType, tmdbId: number, english: string, originalLanguage: string) {
  if (english.trim()) return { overview: english.trim(), overviewLanguage: null };
  const res = await tmdbFetch<{ translations: Translation[] }>(`/${mediaType}/${tmdbId}/translations`).catch(() => null);
  const withText = (res?.translations ?? []).filter((t) => t.data?.overview?.trim());
  const pick =
    withText.find((t) => t.iso_639_1 === "en") ??
    withText.find((t) => t.iso_639_1 === originalLanguage) ??
    withText[0];
  if (!pick) return { overview: null, overviewLanguage: null };
  return { overview: pick.data!.overview!.trim(), overviewLanguage: pick.iso_639_1 === "en" ? null : pick.iso_639_1 };
}

export function isStale(title: Pick<TitleRow, "cachedAt" | "tvStatus" | "overview" | "overviewLanguage">, now = Date.now()) {
  const maxAge =
    title.tvStatus === "airing"
      ? FRESH_FOR_MS.airing
      : needsEnglishOverview(title)
        ? FRESH_FOR_MS.missingOverview
        : FRESH_FOR_MS.default;
  return now - title.cachedAt.getTime() > maxAge;
}

const yearOf = (date: string | null | undefined) => (date ? Number(date.slice(0, 4)) || null : null);
const dateOrNull = (date: string | null | undefined) => (date ? date : null);
const decadeOf = (year: number | null) => (year ? Math.floor(year / 10) * 10 : null);

/** Fetch one title from TMDB and save it (title, seasons, recommendation features). Returns the saved row, or null if TMDB has no such title. */
export async function importTitle(mediaType: MediaType, tmdbId: number): Promise<TitleRow | null> {
  try {
    return mediaType === "movie" ? await importMovie(tmdbId) : await importTv(tmdbId);
  } catch (e) {
    if (e instanceof TmdbError && e.status === 404) return null;
    throw e;
  }
}

async function importMovie(tmdbId: number) {
  const m = await tmdbFetch<TmdbMovieDetails>(`/movie/${tmdbId}`, { append_to_response: "keywords,credits" });
  const year = yearOf(m.release_date);
  const values = {
    mediaType: "movie" as const,
    tmdbId: m.id,
    name: m.title,
    originalName: m.original_title,
    originalLanguage: m.original_language,
    ...(await overviewFor("movie", m.id, m.overview, m.original_language)),
    year,
    releaseDate: dateOrNull(m.release_date),
    posterPath: m.poster_path,
    backdropPath: m.backdrop_path,
    genreIds: m.genres.map((g) => g.id),
    runtime: m.runtime || null,
    episodeRuntime: null,
    tvStatus: null,
    numberOfSeasons: null,
    numberOfEpisodes: null,
    lastEpisodeAirDate: null,
    tmdbPopularity: m.popularity,
    imdbId: m.imdb_id || null,
    tmdbVoteAverage: m.vote_average ?? null,
    tmdbVoteCount: m.vote_count ?? null,
    adult: m.adult,
    cachedAt: new Date(),
  };

  return db.transaction(async (tx) => {
    const [title] = await upsertTitle(tx, values);
    await upsertFeatures(tx, title.id, {
      genreIds: values.genreIds,
      keywordIds: m.keywords?.keywords.map((k) => k.id) ?? [],
      directorIds: m.credits?.crew.filter((c) => c.job === "Director").map((c) => c.id) ?? [],
      creatorIds: [],
      topCastIds: topCast(m.credits?.cast),
      decade: decadeOf(year),
      originalLanguage: m.original_language,
    });
    return title;
  });
}

/** Typical episode length and when the latest episode aired. */
function latestEpisode(t: TmdbTvDetails) {
  const last = t.last_episode_to_air;
  return {
    episodeRuntime: t.episode_run_time[0] ?? last?.runtime ?? null,
    lastEpisodeAirDate: dateOrNull(last?.air_date),
  };
}

async function importTv(tmdbId: number) {
  const t = await tmdbFetch<TmdbTvDetails>(`/tv/${tmdbId}`, { append_to_response: "keywords,credits,external_ids" });
  const year = yearOf(t.first_air_date);
  const airing = t.in_production || ["Returning Series", "In Production", "Planned", "Pilot"].includes(t.status);
  const values = {
    mediaType: "tv" as const,
    tmdbId: t.id,
    name: t.name,
    originalName: t.original_name,
    originalLanguage: t.original_language,
    ...(await overviewFor("tv", t.id, t.overview, t.original_language)),
    year,
    releaseDate: dateOrNull(t.first_air_date),
    posterPath: t.poster_path,
    backdropPath: t.backdrop_path,
    genreIds: t.genres.map((g) => g.id),
    runtime: null,
    tvStatus: airing ? ("airing" as const) : ("ended" as const),
    numberOfSeasons: t.number_of_seasons,
    numberOfEpisodes: t.number_of_episodes,
    ...latestEpisode(t),
    tmdbPopularity: t.popularity,
    imdbId: t.external_ids?.imdb_id || null,
    tmdbVoteAverage: t.vote_average ?? null,
    tmdbVoteCount: t.vote_count ?? null,
    adult: t.adult,
    cachedAt: new Date(),
  };

  return db.transaction(async (tx) => {
    const [title] = await upsertTitle(tx, values);
    // Season 0 is "Specials" on TMDB; it's saved but not counted towards progress.
    if (t.seasons.length > 0) {
      await tx
        .insert(schema.seasons)
        .values(
          t.seasons.map((s) => ({
            titleId: title.id,
            seasonNumber: s.season_number,
            name: s.name,
            episodeCount: s.episode_count,
            airDate: dateOrNull(s.air_date),
          })),
        )
        .onConflictDoUpdate({
          target: [schema.seasons.titleId, schema.seasons.seasonNumber],
          set: {
            name: sql`excluded.name`,
            episodeCount: sql`excluded.episode_count`,
            airDate: sql`excluded.air_date`,
          },
        });
    }
    await upsertFeatures(tx, title.id, {
      genreIds: values.genreIds,
      keywordIds: t.keywords?.results.map((k) => k.id) ?? [],
      directorIds: [],
      creatorIds: t.created_by.map((c) => c.id),
      topCastIds: topCast(t.credits?.cast),
      decade: decadeOf(year),
      originalLanguage: t.original_language,
    });
    return title;
  });
}

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

function upsertTitle(tx: Tx, values: typeof schema.titles.$inferInsert) {
  // The conflict key (media_type, tmdb_id) stays as it is; everything else is refreshed.
  const updatable: Partial<typeof schema.titles.$inferInsert> = { ...values };
  delete updatable.mediaType;
  delete updatable.tmdbId;
  return tx
    .insert(schema.titles)
    .values(values)
    .onConflictDoUpdate({ target: [schema.titles.mediaType, schema.titles.tmdbId], set: updatable })
    .returning();
}

/** Features for recommendations. The vector itself is built later by a job that knows the IDF weights. */
function upsertFeatures(tx: Tx, titleId: number, f: Omit<typeof schema.titleFeatures.$inferInsert, "titleId">) {
  return tx
    .insert(schema.titleFeatures)
    .values({ titleId, ...f })
    .onConflictDoUpdate({ target: schema.titleFeatures.titleId, set: f });
}

function topCast(cast: { id: number; order: number }[] | undefined) {
  return (cast ?? [])
    .toSorted((a, b) => a.order - b.order)
    .slice(0, 5)
    .map((c) => c.id);
}

/** Run `fn` over `items` with at most `limit` running at once (keeps us under TMDB's rate limit). */
async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<PromiseSettledResult<R>[]> {
  const results: PromiseSettledResult<R>[] = new Array(items.length);
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const i = next++;
      try {
        results[i] = { status: "fulfilled", value: await fn(items[i]) };
      } catch (reason) {
        results[i] = { status: "rejected", reason };
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

const IMPORT_CONCURRENCY = 6;

function errorMessage(e: unknown) {
  if (e instanceof Error) {
    const cause = e.cause instanceof Error ? `: ${e.cause.message}` : "";
    return `${e.message.split("\n")[0].slice(0, 200)}${cause}`;
  }
  return String(e);
}

// ---------------------------------------------------------------------------
// Reading titles for pages
// ---------------------------------------------------------------------------

/**
 * A title for its page: from our database, or imported from TMDB on its first view.
 * A stale title is returned as-is; call `refreshIfStale` after the response (see `after()`).
 */
export async function getOrImportTitle(mediaType: MediaType, tmdbId: number): Promise<TitleRow | null> {
  await io(); // request-time work (see src/lib/supabase/server.ts)
  const [existing] = await db
    .select()
    .from(schema.titles)
    .where(and(eq(schema.titles.mediaType, mediaType), eq(schema.titles.tmdbId, tmdbId)))
    .limit(1);
  // Ranking candidates are saved with only list data (cachedAt = 0): fill in the details on first view.
  if (existing && existing.cachedAt.getTime() === 0) return (await importTitle(mediaType, tmdbId).catch(() => null)) ?? existing;
  if (existing) return existing;
  return importTitle(mediaType, tmdbId);
}

export async function refreshIfStale(title: TitleRow) {
  if (isStale(title)) await importTitle(title.mediaType, title.tmdbId);
}

export async function getSeasons(titleId: number) {
  await io();
  return db
    .select({
      ...getTableColumns(schema.seasons),
      // For episode labels; null until someone opens the season (or makes progress in it).
      firstEpisode: sql<number | null>`(select min(e.episode_number)::int from ${schema.episodes} e where e.season_id = ${schema.seasons.id})`,
    })
    .from(schema.seasons)
    .where(eq(schema.seasons.titleId, titleId))
    .orderBy(asc(schema.seasons.seasonNumber));
}

export type EpisodeRow = {
  episodeNumber: number;
  name: string | null;
  airDate: string | null;
  runtime: number | null;
  /** TMDB's average out of 10; null when too few people have rated the episode to be meaningful. */
  rating: number | null;
  ratingVotes: number | null;
};

/** Episodes with fewer TMDB votes than this show no rating (a handful of votes is noise). */
export const EPISODE_RATING_MIN_VOTES = 5;

/** Episode ratings change slowly; refetch a season's episodes after this long (in the background). */
const EPISODES_FRESH_FOR_MS = 30 * 24 * 60 * 60 * 1000;

/**
 * One season's episodes, for when someone opens a season. Saved the first time
 * (TMDB is asked once per season) and fetched again while someone waits only
 * when the season has more episodes than we saved (an airing season) or was
 * saved before we stored ratings. Older than a month: shown as saved, and
 * refetched after the response for next time.
 * `allowImport` is checked only when TMDB would be asked, so callers can rate limit just that.
 */
export async function getOrImportEpisodes(
  titleId: number,
  seasonNumber: number,
  allowImport: () => Promise<boolean>,
  refreshLater?: (task: () => Promise<unknown>) => void,
): Promise<EpisodeRow[] | null> {
  const [season] = await db
    .select({
      id: schema.seasons.id,
      episodeCount: schema.seasons.episodeCount,
      fetchedAt: schema.seasons.episodesFetchedAt,
      tmdbId: schema.titles.tmdbId,
    })
    .from(schema.seasons)
    .innerJoin(schema.titles, eq(schema.titles.id, schema.seasons.titleId))
    .where(and(eq(schema.seasons.titleId, titleId), eq(schema.seasons.seasonNumber, seasonNumber), eq(schema.titles.mediaType, "tv")))
    .limit(1);
  if (!season) return null;

  const read = async (): Promise<EpisodeRow[]> => {
    const rows = await db
      .select({
        episodeNumber: schema.episodes.episodeNumber,
        name: schema.episodes.name,
        airDate: schema.episodes.airDate,
        runtime: schema.episodes.runtime,
        voteAverage: schema.episodes.voteAverage,
        voteCount: schema.episodes.voteCount,
      })
      .from(schema.episodes)
      .where(eq(schema.episodes.seasonId, season.id))
      .orderBy(asc(schema.episodes.episodeNumber));
    return rows.map(({ voteAverage, voteCount, ...e }) => {
      const rated = voteAverage != null && voteAverage > 0 && (voteCount ?? 0) >= EPISODE_RATING_MIN_VOTES;
      return { ...e, rating: rated ? Math.round(voteAverage * 10) / 10 : null, ratingVotes: rated ? voteCount : null };
    });
  };

  const saved = await read();
  const incomplete = saved.length < season.episodeCount || season.fetchedAt === null;
  const stale = season.fetchedAt !== null && Date.now() - season.fetchedAt.getTime() > EPISODES_FRESH_FOR_MS;

  if (!incomplete) {
    if (stale && refreshLater) refreshLater(async () => (await allowImport()) && importEpisodes(season, seasonNumber));
    return saved;
  }
  if (!(await allowImport())) return saved;
  return (await importEpisodes(season, seasonNumber)) ? read() : saved;
}

/** Saves one season's episodes and their ratings from TMDB. False when TMDB had nothing. */
async function importEpisodes(season: { id: number; tmdbId: number }, seasonNumber: number) {
  const data = await tmdbFetch<TmdbTvSeasonDetails>(`/tv/${season.tmdbId}/season/${seasonNumber}`).catch(() => null);
  const fetched = data?.episodes.filter((e) => e.episode_number > 0) ?? [];
  if (fetched.length === 0) return false;
  await db
    .insert(schema.episodes)
    .values(
      fetched.map((e) => ({
        seasonId: season.id,
        episodeNumber: e.episode_number,
        name: e.name || null,
        airDate: dateOrNull(e.air_date),
        runtime: e.runtime ?? null,
        voteAverage: e.vote_average ?? null,
        voteCount: e.vote_count ?? null,
      })),
    )
    .onConflictDoUpdate({
      target: [schema.episodes.seasonId, schema.episodes.episodeNumber],
      set: {
        name: sql`excluded.name`,
        airDate: sql`excluded.air_date`,
        runtime: sql`excluded.runtime`,
        voteAverage: sql`excluded.vote_average`,
        voteCount: sql`excluded.vote_count`,
      },
    });
  await db.update(schema.seasons).set({ episodesFetchedAt: new Date() }).where(eq(schema.seasons.id, season.id));
  return true;
}

export async function getGenreNames(ids: number[]) {
  if (ids.length === 0) return [];
  await io();
  const rows = await db.select().from(schema.genres).where(inArray(schema.genres.id, ids));
  const byId = new Map(rows.map((g) => [g.id, g.name]));
  return ids.map((id) => byId.get(id)).filter((n): n is string => Boolean(n));
}

/** Titles in one of the TMDB lists, in order. */
export async function getListTitles(list: ListName, limit = 20) {
  await io();
  return db
    .select({
      mediaType: schema.titles.mediaType,
      tmdbId: schema.titles.tmdbId,
      name: schema.titles.name,
      year: schema.titles.year,
      posterPath: schema.titles.posterPath,
    })
    .from(schema.tmdbLists)
    .innerJoin(schema.titles, eq(schema.titles.id, schema.tmdbLists.titleId))
    .where(and(eq(schema.tmdbLists.list, list), eq(schema.titles.adult, false)))
    .orderBy(asc(schema.tmdbLists.position))
    .limit(limit);
}

// ---------------------------------------------------------------------------
// Scheduled jobs
// ---------------------------------------------------------------------------

export async function importGenres() {
  const [movie, tv] = await Promise.all([
    tmdbFetch<{ genres: TmdbGenre[] }>("/genre/movie/list"),
    tmdbFetch<{ genres: TmdbGenre[] }>("/genre/tv/list"),
  ]);
  const all = new Map<number, string>();
  for (const g of [...movie.genres, ...tv.genres]) all.set(g.id, g.name);
  const rows = [...all].map(([id, name]) => ({ id, name }));
  await db
    .insert(schema.genres)
    .values(rows)
    .onConflictDoUpdate({ target: schema.genres.id, set: { name: sql`excluded.name` } });
  return rows.length;
}

const LIST_SOURCES: Record<ListName, { path: string; mediaType?: MediaType; pages: number }> = {
  trending_week: { path: "/trending/all/week", pages: 2 },
  popular_movies: { path: "/movie/popular", mediaType: "movie", pages: 1 },
  popular_tv: { path: "/tv/popular", mediaType: "tv", pages: 1 },
  now_playing_movies: { path: "/movie/now_playing", mediaType: "movie", pages: 1 },
  on_the_air_tv: { path: "/tv/on_the_air", mediaType: "tv", pages: 1 },
};

/**
 * Refresh genres and every TMDB list: fetch each list, import its titles
 * (skipping ones that are already fresh), then replace the list's rows.
 */
export async function importLists() {
  const genres = await importGenres();

  // 1. Collect list entries.
  const entries = new Map<ListName, { mediaType: MediaType; tmdbId: number }[]>();
  for (const [list, source] of Object.entries(LIST_SOURCES) as [ListName, (typeof LIST_SOURCES)[ListName]][]) {
    const items: { mediaType: MediaType; tmdbId: number }[] = [];
    for (let page = 1; page <= source.pages; page++) {
      const res = await tmdbFetch<TmdbPage<TmdbListItem>>(source.path, { page });
      for (const r of res.results) {
        const mediaType = source.mediaType ?? r.media_type;
        if (mediaType === "movie" || mediaType === "tv") items.push({ mediaType, tmdbId: r.id });
      }
    }
    entries.set(list, items);
  }

  // 2. Import each unique title unless we already have a fresh copy.
  const unique = new Map<string, { mediaType: MediaType; tmdbId: number }>();
  for (const items of entries.values()) for (const i of items) unique.set(`${i.mediaType}:${i.tmdbId}`, i);
  const existing = await db
    .select({
      id: schema.titles.id,
      mediaType: schema.titles.mediaType,
      tmdbId: schema.titles.tmdbId,
      cachedAt: schema.titles.cachedAt,
      tvStatus: schema.titles.tvStatus,
      overview: schema.titles.overview,
      overviewLanguage: schema.titles.overviewLanguage,
    })
    .from(schema.titles)
    .where(
      inArray(
        schema.titles.tmdbId,
        [...unique.values()].map((u) => u.tmdbId),
      ),
    );
  const ids = new Map<string, number>();
  for (const e of existing) if (!isStale(e)) ids.set(`${e.mediaType}:${e.tmdbId}`, e.id);

  const toImport = [...unique.entries()].filter(([key]) => !ids.has(key));
  const results = await mapLimit(toImport, IMPORT_CONCURRENCY, ([, i]) => importTitle(i.mediaType, i.tmdbId));
  const failed: { title: string; reason: string }[] = [];
  results.forEach((r, n) => {
    const [key] = toImport[n];
    if (r.status === "fulfilled" && r.value) ids.set(key, r.value.id);
    else failed.push({ title: key, reason: r.status === "fulfilled" ? "not found on TMDB" : errorMessage(r.reason) });
  });
  if (failed.length) console.error("importLists: some titles failed", failed);

  // 3. Replace each list's rows.
  await db.transaction(async (tx) => {
    for (const [list, items] of entries) {
      await tx.delete(schema.tmdbLists).where(eq(schema.tmdbLists.list, list));
      const seen = new Set<number>();
      const rows = items.flatMap((i, position) => {
        const titleId = ids.get(`${i.mediaType}:${i.tmdbId}`);
        if (!titleId || seen.has(titleId)) return [];
        seen.add(titleId);
        return [{ list, titleId, position }];
      });
      if (rows.length) await tx.insert(schema.tmdbLists).values(rows);
    }
  });

  return { genres, imported: toImport.length - failed.length, alreadyFresh: unique.size - toImport.length, failed };
}

/** Refresh airing shows whose data is over a day old, oldest first. Run every few hours. */
export async function refreshAiring(batchSize = 25) {
  const cutoff = new Date(Date.now() - FRESH_FOR_MS.airing);
  const due = await db
    .select({ mediaType: schema.titles.mediaType, tmdbId: schema.titles.tmdbId })
    .from(schema.titles)
    .where(and(eq(schema.titles.tvStatus, "airing"), lt(schema.titles.cachedAt, cutoff)))
    .orderBy(asc(schema.titles.cachedAt))
    .limit(batchSize);
  const results = await mapLimit(due, IMPORT_CONCURRENCY, (t) => importTitle(t.mediaType, t.tmdbId));
  return { refreshed: results.filter((r) => r.status === "fulfilled").length, failed: results.filter((r) => r.status === "rejected").length };
}

/**
 * Refresh any other title (movies, ended shows) older than 30 days, and titles
 * still without an English description after 3 days, oldest first. Run daily.
 */
export async function refreshStale(batchSize = 50) {
  const cutoff = new Date(Date.now() - FRESH_FOR_MS.default);
  const missingCutoff = new Date(Date.now() - FRESH_FOR_MS.missingOverview);
  const due = await db
    .select({ mediaType: schema.titles.mediaType, tmdbId: schema.titles.tmdbId })
    .from(schema.titles)
    .where(
      or(
        lt(schema.titles.cachedAt, cutoff),
        and(
          or(isNull(schema.titles.overview), isNotNull(schema.titles.overviewLanguage)),
          lt(schema.titles.cachedAt, missingCutoff),
        ),
      ),
    )
    .orderBy(asc(schema.titles.cachedAt))
    .limit(batchSize);
  const results = await mapLimit(due, IMPORT_CONCURRENCY, (t) => importTitle(t.mediaType, t.tmdbId));
  return { refreshed: results.filter((r) => r.status === "fulfilled").length, failed: results.filter((r) => r.status === "rejected").length };
}
