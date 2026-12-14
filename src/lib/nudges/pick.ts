import "server-only";
import { and, eq, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import { getTitleExtras } from "@/lib/tmdb-browse";
import { tmdbImage } from "@/lib/tmdb-image";
import { line } from "./copy";

/**
 * Picks tonight's nudge for the Android app (it checks in the evening, on the phone, and decides
 * when to show it). First a new episode of a show the user is watching, else a coin flip between a
 * show they stalled on and something from their Plan to Watch. `skip` holds the keys of recent nudges.
 */

export type Nudge = { key: string; title: string; body: string; path: string; image: string | null };

type Row = Awaited<ReturnType<typeof candidates>>[number];

const DAY_MS = 24 * 60 * 60 * 1000;

export async function pickNudge(userId: string, skip: ReadonlySet<string>): Promise<Nudge | null> {
  const profile = (
    await db.select({ region: schema.profiles.region }).from(schema.profiles).where(eq(schema.profiles.id, userId))
  ).at(0);
  if (profile === undefined) return null;
  const rows = (await candidates(userId)).toSorted(() => Math.random() - 0.5);
  const fresh = <T extends { key: string }>(list: T[]) => list.find((x) => !skip.has(x.key)) ?? null;

  const episode = fresh(rows.flatMap(newEpisode));
  if (episode) return nudge(episode.row, episode.key, line("newEpisode", { name: episode.row.name }));
  const stall = fresh(rows.flatMap(stalled));
  const plan = fresh(rows.filter((r) => r.status === "plan_to_watch").map((row) => ({ row, key: `plan:${row.titleId}` })));
  if (stall && (!plan || Math.random() < 0.5)) {
    return nudge(stall.row, stall.key, line("stalled", { name: stall.row.name, where: stall.where, weeks: stall.weeks }));
  }
  return plan && nudge(plan.row, plan.key, await planLine(plan.row, profile.region));
}

function candidates(userId: string) {
  return db
    .select({
      titleId: schema.titles.id,
      mediaType: schema.titles.mediaType,
      tmdbId: schema.titles.tmdbId,
      name: schema.titles.name,
      posterPath: schema.titles.posterPath,
      backdropPath: schema.titles.backdropPath,
      runtime: schema.titles.runtime,
      numberOfEpisodes: schema.titles.numberOfEpisodes,
      lastEpisodeAirDate: schema.titles.lastEpisodeAirDate,
      status: schema.listEntries.status,
      episodesWatched: schema.listEntries.episodesWatched,
      progressSeason: schema.listEntries.progressSeason,
      progressEpisode: schema.listEntries.progressEpisode,
      updatedAt: schema.listEntries.updatedAt,
    })
    .from(schema.listEntries)
    .innerJoin(schema.titles, eq(schema.titles.id, schema.listEntries.titleId))
    .where(and(eq(schema.listEntries.userId, userId), inArray(schema.listEntries.status, ["watching", "plan_to_watch"])))
    .limit(500);
}

/** A show they're watching that aired an episode in the last 3 days, which they haven't caught up to. */
function newEpisode(row: Row) {
  const aired = row.lastEpisodeAirDate;
  if (row.status !== "watching" || aired === null || Date.now() - Date.parse(aired) > 3 * DAY_MS) return [];
  if (row.episodesWatched >= (row.numberOfEpisodes ?? 0)) return [];
  return [{ row, key: `ep:${row.titleId}:${aired}` }];
}

/** A show they started but haven't touched in 2+ weeks. */
function stalled(row: Row) {
  const days = (Date.now() - row.updatedAt.getTime()) / DAY_MS;
  if (row.status !== "watching" || row.mediaType !== "tv" || row.episodesWatched === 0 || days < 14) return [];
  const where =
    row.progressSeason !== null && row.progressEpisode !== null ? `S${row.progressSeason} E${row.progressEpisode}` : `episode ${row.episodesWatched}`;
  return [{ row, key: `stalled:${row.titleId}`, where, weeks: String(Math.floor(days / 7)) }];
}

/** Where it streams if we can tell, else how short it is, else a general line. */
async function planLine(row: Row, region: string) {
  const extras = await getTitleExtras(row.mediaType, row.tmdbId, region).catch(() => null);
  const provider = extras?.providers?.stream[0]?.name;
  if (provider !== undefined) return line("streaming", { name: row.name, provider });
  if (row.runtime !== null && row.runtime <= 110) return line("planShort", { name: row.name, runtime: hoursAndMinutes(row.runtime) });
  return line("plan", { name: row.name });
}

function hoursAndMinutes(minutes: number) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

function nudge(row: Row, key: string, text: { title: string; body: string }): Nudge {
  return {
    key,
    ...text,
    path: `/${row.mediaType}/${row.tmdbId}`,
    image: tmdbImage(row.backdropPath ?? row.posterPath, "w780"),
  };
}
