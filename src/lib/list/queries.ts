import "server-only";
import { and, asc, count, desc, eq, sql } from "drizzle-orm";
import { io } from "next/cache";
import { db, schema } from "@/db";
import type { ListStatus } from "./labels";

/** Reads for the signed-in user's list. Callers pass the verified user id from getUser(). */

export type EntrySummary = {
  status: ListStatus;
  score: number | null;
  episodesWatched: number;
  favorite: boolean;
  /** Private: only ever sent to the entry's owner. */
  notes: string | null;
};

export async function getEntry(userId: string, titleId: number): Promise<EntrySummary | null> {
  await io();
  const [row] = await db
    .select({
      status: schema.listEntries.status,
      score: schema.listEntries.score,
      episodesWatched: schema.listEntries.episodesWatched,
      favorite: schema.listEntries.favorite,
      notes: schema.listEntries.notes,
    })
    .from(schema.listEntries)
    .where(and(eq(schema.listEntries.userId, userId), eq(schema.listEntries.titleId, titleId)))
    .limit(1);
  return row ?? null;
}

/** Main-season episode total per title (specials excluded). */
const totalEpisodesSql = sql<number>`coalesce((select sum(${schema.seasons.episodeCount}) from ${schema.seasons} where ${schema.seasons.titleId} = ${schema.titles.id} and ${schema.seasons.seasonNumber} > 0), 0)::int`;

/**
 * The current episode as TMDB numbers it, for labels (same rule as `labelOf` in progress.ts):
 * progress_episode is a place in the season, but some seasons don't start at E1
 * (One Piece's Egghead season is E1089–E1155). Until the season's episodes are saved, the place itself.
 */
const progressEpisodeLabelSql = sql<number | null>`(${schema.listEntries.progressEpisode} + coalesce((select min(e.episode_number) - 1 from ${schema.episodes} e join ${schema.seasons} s on s.id = e.season_id where s.title_id = ${schema.titles.id} and s.season_number = ${schema.listEntries.progressSeason}), 0))::int`;

export async function getListRows(userId: string, status: ListStatus) {
  await io();
  return db
    .select({
      titleId: schema.titles.id,
      mediaType: schema.titles.mediaType,
      tmdbId: schema.titles.tmdbId,
      name: schema.titles.name,
      year: schema.titles.year,
      posterPath: schema.titles.posterPath,
      backdropPath: schema.titles.backdropPath, // The Android app's Continue watching cards.
      status: schema.listEntries.status,
      score: schema.listEntries.score,
      episodesWatched: schema.listEntries.episodesWatched,
      progressSeason: schema.listEntries.progressSeason,
      progressEpisode: progressEpisodeLabelSql,
      totalEpisodes: totalEpisodesSql,
      updatedAt: schema.listEntries.updatedAt,
    })
    .from(schema.listEntries)
    .innerJoin(schema.titles, eq(schema.titles.id, schema.listEntries.titleId))
    .where(and(eq(schema.listEntries.userId, userId), eq(schema.listEntries.status, status)))
    .orderBy(desc(schema.listEntries.updatedAt));
}

export async function getStatusCounts(userId: string) {
  await io();
  const rows = await db
    .select({ status: schema.listEntries.status, n: count() })
    .from(schema.listEntries)
    .where(eq(schema.listEntries.userId, userId))
    .groupBy(schema.listEntries.status);
  const counts: Record<ListStatus, number> = { watching: 0, completed: 0, on_hold: 0, dropped: 0, plan_to_watch: 0 };
  for (const r of rows) counts[r.status] = r.n;
  return counts;
}

/** Shows the user is watching, for "Continue watching". */
export async function getContinueWatching(userId: string, limit = 8) {
  const rows = await getListRows(userId, "watching");
  return rows.filter((r) => r.mediaType === "tv").slice(0, limit);
}

export async function getWatchlists(userId: string, containingTitleId?: number) {
  await io();
  return db
    .select({
      id: schema.watchlists.id,
      name: schema.watchlists.name,
      visibility: schema.watchlists.visibility,
      itemCount: sql<number>`(select count(*) from ${schema.watchlistItems} where ${schema.watchlistItems.watchlistId} = ${schema.watchlists.id})::int`,
      containsTitle: containingTitleId
        ? sql<boolean>`exists (select 1 from ${schema.watchlistItems} where ${schema.watchlistItems.watchlistId} = ${schema.watchlists.id} and ${schema.watchlistItems.titleId} = ${containingTitleId})`
        : sql<boolean>`false`,
      posters: sql<(string | null)[]>`array(select t.poster_path from ${schema.watchlistItems} wi join ${schema.titles} t on t.id = wi.title_id where wi.watchlist_id = ${schema.watchlists.id} order by wi.position, wi.added_at limit 4)`,
    })
    .from(schema.watchlists)
    .where(eq(schema.watchlists.userId, userId))
    .orderBy(asc(schema.watchlists.createdAt));
}

export async function getWatchlistItems(userId: string, watchlistId: number) {
  await io();
  const [list] = await db
    .select()
    .from(schema.watchlists)
    .where(and(eq(schema.watchlists.id, watchlistId), eq(schema.watchlists.userId, userId)))
    .limit(1);
  if (!list) return null;
  const items = await db
    .select({
      titleId: schema.titles.id,
      mediaType: schema.titles.mediaType,
      tmdbId: schema.titles.tmdbId,
      name: schema.titles.name,
      year: schema.titles.year,
      posterPath: schema.titles.posterPath,
      status: schema.listEntries.status,
      episodesWatched: schema.listEntries.episodesWatched,
      totalEpisodes: totalEpisodesSql,
    })
    .from(schema.watchlistItems)
    .innerJoin(schema.titles, eq(schema.titles.id, schema.watchlistItems.titleId))
    .leftJoin(
      schema.listEntries,
      and(eq(schema.listEntries.titleId, schema.titles.id), eq(schema.listEntries.userId, userId)),
    )
    .where(eq(schema.watchlistItems.watchlistId, watchlistId))
    .orderBy(asc(schema.watchlistItems.position), asc(schema.watchlistItems.addedAt));
  return { list, items };
}

/** Profile stats for /u/[username]. */
export async function getProfileStats(userId: string) {
  await io();
  const [row] = await db
    .select({
      total: count(),
      completed: sql<number>`count(*) filter (where ${schema.listEntries.status} = 'completed')::int`,
      watching: sql<number>`count(*) filter (where ${schema.listEntries.status} = 'watching')::int`,
      planned: sql<number>`count(*) filter (where ${schema.listEntries.status} = 'plan_to_watch')::int`,
      onHold: sql<number>`count(*) filter (where ${schema.listEntries.status} = 'on_hold')::int`,
      dropped: sql<number>`count(*) filter (where ${schema.listEntries.status} = 'dropped')::int`,
      episodes: sql<number>`coalesce(sum(${schema.listEntries.episodesWatched}) filter (where ${schema.titles.mediaType} = 'tv'), 0)::int`,
      minutes: sql<number>`coalesce(sum(case
          when ${schema.titles.mediaType} = 'movie' and ${schema.listEntries.status} = 'completed' then coalesce(${schema.titles.runtime}, 0)
          when ${schema.titles.mediaType} = 'tv' then ${schema.listEntries.episodesWatched} * coalesce(${schema.titles.episodeRuntime}, 0)
          else 0 end), 0)::int`,
      meanScore: sql<number | null>`round(avg(${schema.listEntries.score})::numeric, 1)::float`,
    })
    .from(schema.listEntries)
    .innerJoin(schema.titles, eq(schema.titles.id, schema.listEntries.titleId))
    .where(eq(schema.listEntries.userId, userId));
  return row;
}

/** A backdrop for profiles without their own banner: their best-scored, then latest, title that has one. */
export async function getProfileBackdrop(userId: string) {
  await io();
  const [row] = await db
    .select({ backdropPath: schema.titles.backdropPath })
    .from(schema.listEntries)
    .innerJoin(schema.titles, eq(schema.titles.id, schema.listEntries.titleId))
    .where(and(eq(schema.listEntries.userId, userId), sql`${schema.titles.backdropPath} is not null`))
    .orderBy(sql`${schema.listEntries.score} desc nulls last`, desc(schema.listEntries.updatedAt))
    .limit(1);
  return row?.backdropPath ?? null;
}

export async function getRecentActivity(userId: string, limit = 12) {
  await io();
  return db
    .select({
      mediaType: schema.titles.mediaType,
      tmdbId: schema.titles.tmdbId,
      name: schema.titles.name,
      year: schema.titles.year,
      posterPath: schema.titles.posterPath,
      status: schema.listEntries.status,
      score: schema.listEntries.score,
    })
    .from(schema.listEntries)
    .innerJoin(schema.titles, eq(schema.titles.id, schema.listEntries.titleId))
    .where(eq(schema.listEntries.userId, userId))
    .orderBy(desc(schema.listEntries.updatedAt))
    .limit(limit);
}

export async function getProfileByUsername(username: string) {
  await io();
  const [row] = await db
    .select({
      id: schema.profiles.id,
      username: schema.profiles.username,
      avatarUrl: schema.profiles.avatarUrl,
      bannerUrl: schema.profiles.bannerUrl,
      bannerFocus: schema.profiles.bannerFocus,
      bio: schema.profiles.bio,
      visibility: schema.profiles.visibility,
      createdAt: schema.profiles.createdAt,
    })
    .from(schema.profiles)
    .where(sql`lower(${schema.profiles.username}) = lower(${username})`)
    .limit(1);
  return row ?? null;
}

/** The viewer's status/score for a batch of TMDB titles, keyed "movie:123", for poster cards. */
export async function getEntriesForTmdb(userId: string, items: { mediaType: "movie" | "tv"; tmdbId: number }[]) {
  await io();
  const map = new Map<string, { status: ListStatus; score: number | null }>();
  if (items.length === 0) return map;
  const pairs = sql.join(
    items.map((i) => sql`(${i.mediaType}::media_type, ${i.tmdbId}::int)`),
    sql`, `,
  );
  const rows = await db
    .select({
      mediaType: schema.titles.mediaType,
      tmdbId: schema.titles.tmdbId,
      status: schema.listEntries.status,
      score: schema.listEntries.score,
    })
    .from(schema.listEntries)
    .innerJoin(schema.titles, eq(schema.titles.id, schema.listEntries.titleId))
    .where(
      and(eq(schema.listEntries.userId, userId), sql`(${schema.titles.mediaType}, ${schema.titles.tmdbId}) in (${pairs})`),
    );
  for (const r of rows) map.set(`${r.mediaType}:${r.tmdbId}`, { status: r.status, score: r.score });
  return map;
}

/** The user's (up to 5) favorites, oldest pick first. */
export async function getFavorites(userId: string) {
  await io();
  return db
    .select({
      titleId: schema.titles.id,
      mediaType: schema.titles.mediaType,
      tmdbId: schema.titles.tmdbId,
      name: schema.titles.name,
      year: schema.titles.year,
      posterPath: schema.titles.posterPath,
      score: schema.listEntries.score,
    })
    .from(schema.listEntries)
    .innerJoin(schema.titles, eq(schema.titles.id, schema.listEntries.titleId))
    .where(and(eq(schema.listEntries.userId, userId), eq(schema.listEntries.favorite, true)))
    .orderBy(asc(schema.listEntries.createdAt))
    .limit(5);
}

/** How many titles the user gave each score, 1 to 10 (index 0 = score 1). */
export async function getScoreSpread(userId: string) {
  await io();
  const rows = await db
    .select({ score: schema.listEntries.score, n: count() })
    .from(schema.listEntries)
    .where(and(eq(schema.listEntries.userId, userId), sql`${schema.listEntries.score} is not null`))
    .groupBy(schema.listEntries.score);
  const spread = Array.from({ length: 10 }, () => 0);
  for (const r of rows) if (r.score) spread[r.score - 1] = r.n;
  return spread;
}

/** Genres the user watches most (anything started: not Plan to Watch), with how many titles each. */
export async function getTopGenres(userId: string, limit = 5) {
  await io();
  const rows = await db.execute<{ id: number; name: string; n: number }>(sql`
    select g.id, g.name, count(*)::int as n
    from ${schema.listEntries} e
    join ${schema.titles} t on t.id = e.title_id
    cross join lateral unnest(t.genre_ids) as gid
    join ${schema.genres} g on g.id = gid
    where e.user_id = ${userId} and e.status <> 'plan_to_watch'
    group by g.id, g.name
    order by n desc, g.name
    limit ${limit}
  `);
  return rows.map((r) => ({ id: Number(r.id), name: r.name, count: Number(r.n) }));
}
