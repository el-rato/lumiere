import "server-only";
import { and, desc, eq, isNotNull, sql } from "drizzle-orm";
import { io } from "next/cache";
import { db, schema } from "@/db";

/**
 * "Getting started": well-known titles a new user has probably seen, to rate quickly so
 * recommendations have something to go on. The most-voted titles we rank, movies and shows mixed.
 */
export async function getStarterTitles(userId: string, count = 30) {
  await io();
  const rows = await db
    .select({
      titleId: schema.titles.id,
      mediaType: schema.titles.mediaType,
      tmdbId: schema.titles.tmdbId,
      name: schema.titles.name,
      year: schema.titles.year,
      posterPath: schema.titles.posterPath,
      votes: schema.titleStats.worldVotes,
    })
    .from(schema.titleStats)
    .innerJoin(schema.titles, eq(schema.titles.id, schema.titleStats.titleId))
    .where(
      and(
        isNotNull(schema.titles.posterPath),
        eq(schema.titles.adult, false),
        // Recent-ish and well known: older classics are less likely to be seen.
        sql`coalesce(${schema.titles.year}, 0) >= 1990`,
        sql`not exists (select 1 from ${schema.listEntries} e where e.user_id = ${userId} and e.title_id = ${schema.titles.id})`,
      ),
    )
    .orderBy(desc(schema.titleStats.worldVotes))
    .limit(count * 2);

  // About two movies for every show, interleaved, so the grid isn't all one kind.
  const movies = rows.filter((r) => r.mediaType === "movie");
  const shows = rows.filter((r) => r.mediaType === "tv");
  const out: typeof rows = [];
  while (out.length < count && (movies.length || shows.length)) {
    for (const r of [movies.shift(), movies.shift(), shows.shift()]) if (r && out.length < count) out.push(r);
  }
  return out.map((r) => ({
    titleId: r.titleId,
    mediaType: r.mediaType,
    tmdbId: r.tmdbId,
    name: r.name,
    year: r.year,
    posterPath: r.posterPath,
  }));
}

/** How many titles the user has scored: Getting started aims for 10. */
export async function getScoredCount(userId: string) {
  await io();
  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(schema.listEntries)
    .where(and(eq(schema.listEntries.userId, userId), isNotNull(schema.listEntries.score)));
  return row?.n ?? 0;
}
