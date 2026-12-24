import "server-only";
import { and, asc, eq, max, sql } from "drizzle-orm";
import { after } from "next/server";
import { z } from "zod";
import { db, schema } from "@/db";
import { LIST_STATUSES } from "@/lib/list/labels";
import { airedCount, episodeOrdinal, episodesBefore, nextProgress, positionOf, totalEpisodes } from "@/lib/list/progress";
import { getOrImportEpisodes, importTitle, type EpisodeRow } from "@/lib/titles/import";
import { enforceRateLimit, RateLimitError } from "@/lib/ratelimit";

/**
 * Every list change, for one already-verified user. Used by the website's server
 * actions (src/app/actions/list.ts) and the app API (src/app/api/v1). Callers check
 * the user with Supabase first; these validate input, rate limit and return a small
 * result instead of throwing.
 */

export type ActionResult = { ok: true } | { ok: false; reason: "signin" | "error"; message: string };

const titleIdSchema = z.number().int().positive();
const seasonSchema = z.number().int().min(1).max(1000);
const episodeSchema = z.number().int().min(1).max(10_000);
const today = () => new Date().toISOString().slice(0, 10);

const ok = (): ActionResult => ({ ok: true });
const fail = (message = "Couldn't save that. Try again."): ActionResult => ({ ok: false, reason: "error", message });

/** Rate limit a write. Returns a result to send back when over the limit. */
export async function limitWrite(userId: string): Promise<ActionResult | null> {
  try {
    await enforceRateLimit("write", userId);
    return null;
  } catch (e) {
    if (e instanceof RateLimitError) return fail(e.message);
    throw e;
  }
}

export async function loadTitle(titleId: number) {
  const [title] = await db
    .select({ id: schema.titles.id, mediaType: schema.titles.mediaType, tvStatus: schema.titles.tvStatus })
    .from(schema.titles)
    .where(eq(schema.titles.id, titleId))
    .limit(1);
  if (!title) return null;
  const seasons =
    title.mediaType === "tv"
      ? await db
          .select({ seasonNumber: schema.seasons.seasonNumber, episodeCount: schema.seasons.episodeCount })
          .from(schema.seasons)
          .where(eq(schema.seasons.titleId, titleId))
          .orderBy(asc(schema.seasons.seasonNumber))
      : [];
  return { ...title, seasons };
}

export async function getEntryRow(userId: string, titleId: number): Promise<typeof schema.listEntries.$inferSelect | null> {
  const [row] = await db
    .select()
    .from(schema.listEntries)
    .where(and(eq(schema.listEntries.userId, userId), eq(schema.listEntries.titleId, titleId)))
    .limit(1);
  return row ?? null;
}

type EntryValues = Partial<typeof schema.listEntries.$inferInsert> & { status: (typeof LIST_STATUSES)[number] };

export async function saveEntry(userId: string, titleId: number, values: EntryValues) {
  await db
    .insert(schema.listEntries)
    .values({ userId, titleId, ...values })
    .onConflictDoUpdate({ target: [schema.listEntries.userId, schema.listEntries.titleId], set: values });
  // Recommendations are rebuilt on the next page load.
  await db
    .insert(schema.userTaste)
    .values({ userId, dirty: true })
    .onConflictDoUpdate({ target: schema.userTaste.userId, set: { dirty: true } });
}

export function progressFields(seasons: { seasonNumber: number; episodeCount: number }[], watched: number) {
  const pos = positionOf(seasons, watched);
  return { episodesWatched: watched, progressSeason: pos?.season ?? null, progressEpisode: pos?.episode ?? null };
}

export async function setStatus(userId: string, titleId: unknown, status: unknown): Promise<ActionResult> {
  const id = titleIdSchema.safeParse(titleId);
  const st = z.enum(LIST_STATUSES).safeParse(status);
  if (!id.success || !st.success) return fail();
  return (await limitWrite(userId)) ?? applyStatus(userId, id.data, st.data);
}

async function applyStatus(userId: string, titleId: number, status: (typeof LIST_STATUSES)[number]) {
  const title = await loadTitle(titleId);
  if (!title) return fail();
  if (title.mediaType === "movie" && (status === "watching" || status === "on_hold")) return fail();
  const existing = await getEntryRow(userId, title.id);

  const values: EntryValues = { status };
  if (status === "completed") {
    values.finishedOn = existing?.finishedOn ?? today();
    if (title.mediaType === "tv") Object.assign(values, progressFields(title.seasons, totalEpisodes(title.seasons)));
  }
  // Plan to Watch means not started: clear watched episodes (scores and dates stay).
  if (status === "plan_to_watch" && title.mediaType === "tv") Object.assign(values, progressFields(title.seasons, 0));
  if (status === "watching" && !existing?.startedOn) values.startedOn = today();
  await saveEntry(userId, title.id, values);
  return ok();
}

/**
 * Status straight from a poster card, which only knows the TMDB id. A title
 * nobody has opened yet is imported first (a write, so it's rate limited).
 */
export async function quickStatus(userId: string, mediaType: unknown, tmdbId: unknown, status: unknown): Promise<ActionResult> {
  const mt = z.enum(["movie", "tv"]).safeParse(mediaType);
  const tid = titleIdSchema.safeParse(tmdbId);
  const st = z.enum([...LIST_STATUSES, "remove"]).safeParse(status);
  if (!mt.success || !tid.success || !st.success) return fail();
  const limited = await limitWrite(userId);
  if (limited) return limited;

  const [existing] = await db
    .select({ id: schema.titles.id })
    .from(schema.titles)
    .where(and(eq(schema.titles.mediaType, mt.data), eq(schema.titles.tmdbId, tid.data)))
    .limit(1);
  if (st.data === "remove") {
    if (existing) {
      await db
        .delete(schema.listEntries)
        .where(and(eq(schema.listEntries.userId, userId), eq(schema.listEntries.titleId, existing.id)));
    }
    return ok();
  }
  const title = existing ?? (await importTitle(mt.data, tid.data).catch(() => null));
  if (!title) return fail("Couldn't find that title. Try again.");
  return applyStatus(userId, title.id, st.data);
}

export async function setScore(userId: string, titleId: unknown, score: unknown): Promise<ActionResult> {
  const id = titleIdSchema.safeParse(titleId);
  const sc = z.number().int().min(1).max(10).nullable().safeParse(score);
  if (!id.success || !sc.success) return fail();
  const limited = await limitWrite(userId);
  if (limited) return limited;

  const existing = await getEntryRow(userId, id.data);
  if (existing) {
    await saveEntry(userId, id.data, { status: existing.status, score: sc.data });
  } else {
    // Scoring something not on the list yet means you've seen it.
    const title = await loadTitle(id.data);
    if (!title) return fail();
    await saveEntry(userId, id.data, {
      status: "completed",
      score: sc.data,
      finishedOn: today(),
      ...(title.mediaType === "tv" ? progressFields(title.seasons, totalEpisodes(title.seasons)) : {}),
    });
  }
  return ok();
}

type LoadedTitle = NonNullable<Awaited<ReturnType<typeof loadTitle>>>;
type Entry = Awaited<ReturnType<typeof getEntryRow>>;

/** Saves a new episode count; the status follows `nextProgress` (src/lib/list/progress.ts). */
export async function saveProgress(userId: string, title: LoadedTitle, existing: Entry, watched: number) {
  const next = nextProgress(existing, { total: totalEpisodes(title.seasons), ended: title.tvStatus === "ended" }, watched);
  await saveEntry(userId, title.id, {
    status: next.status,
    ...progressFields(title.seasons, next.watched),
    startedOn: existing?.startedOn ?? (next.watched > 0 ? today() : null),
    ...(next.status === "completed" ? { finishedOn: existing?.finishedOn ?? today() } : {}),
  });
  saveEpisodesForLabels(userId, title, next.watched);
  return ok();
}

/**
 * After the response: save the episode lists for the season you're in and the next one, so
 * labels can use TMDB's numbering (src/lib/list/progress.ts `labelOf`). Only asks TMDB for a
 * season not saved yet, rate limited per user; failures just leave the plain numbers.
 */
function saveEpisodesForLabels(userId: string, title: LoadedTitle, watched: number) {
  const seasons = new Set([watched, watched + 1].flatMap((n) => positionOf(title.seasons, n)?.season ?? []));
  const allow = async () => {
    await enforceRateLimit("episodes", userId);
    return true;
  };
  after(() => Promise.all([...seasons].map((s) => getOrImportEpisodes(title.id, s, allow).catch(() => null))));
}

async function beginTv(userId: string, titleId: number) {
  const limited = await limitWrite(userId);
  if (limited) return limited;
  const title = await loadTitle(titleId);
  if (!title || title.mediaType !== "tv") return fail();
  return { title, existing: await getEntryRow(userId, title.id) };
}

/** +1 episode. Finishing the last episode of an ended show marks it Completed. */
export async function addEpisode(userId: string, titleId: unknown): Promise<ActionResult> {
  const id = titleIdSchema.safeParse(titleId);
  if (!id.success) return fail();
  const ctx = await beginTv(userId, id.data);
  if ("ok" in ctx) return ctx;
  return saveProgress(userId, ctx.title, ctx.existing, (ctx.existing?.episodesWatched ?? 0) + 1);
}

/** Set progress directly, as a count of episodes watched. */
export async function setEpisodesWatched(userId: string, titleId: unknown, watched: unknown): Promise<ActionResult> {
  const id = titleIdSchema.safeParse(titleId);
  const n = z.number().int().min(0).max(100_000).safeParse(watched);
  if (!id.success || !n.success) return fail();
  const ctx = await beginTv(userId, id.data);
  if ("ok" in ctx) return ctx;
  return saveProgress(userId, ctx.title, ctx.existing, n.data);
}

/**
 * How many episodes in an episode is, or null if the show doesn't have it. `episode` is TMDB's episode
 * number, which isn't always 1–N within a season (One Piece numbers by overall count), so find its place
 * among the saved episodes. `allowImport` says whether TMDB may be asked for them.
 */
export async function placeInShow(
  title: LoadedTitle,
  { season, episode }: { season: number; episode: number },
  allowImport: () => Promise<boolean>,
): Promise<number | null> {
  const s = title.seasons.find((x) => x.seasonNumber === season);
  if (!s || s.episodeCount === 0) return null;
  const saved = (await getOrImportEpisodes(title.id, season, allowImport)) ?? [];
  const ordinal = saved.length > 0 ? episodeOrdinal(saved, episode) : episode;
  return ordinal === null ? null : episodesBefore(title.seasons, season) + Math.min(ordinal, s.episodeCount);
}

/**
 * Tick or untick one episode. Progress is a position, not a set of episodes:
 * ticking S2 E5 means everything up to and including it is watched; unticking
 * it moves progress back to the episode before it.
 */
export async function setEpisodeWatched(
  userId: string,
  titleId: unknown,
  season: unknown,
  episode: unknown,
  watched: unknown,
): Promise<ActionResult> {
  const id = titleIdSchema.safeParse(titleId);
  const sn = seasonSchema.safeParse(season);
  const ep = episodeSchema.safeParse(episode);
  if (!id.success || !sn.success || !ep.success || typeof watched !== "boolean") return fail();
  const ctx = await beginTv(userId, id.data);
  if ("ok" in ctx) return ctx;

  const position = await placeInShow(ctx.title, { season: sn.data, episode: ep.data }, async () => false);
  if (position === null) return fail();
  const current = ctx.existing?.episodesWatched ?? 0;
  const value = watched ? Math.max(current, position) : Math.min(current, position - 1);
  return saveProgress(userId, ctx.title, ctx.existing, value);
}

/** Everything up to the end of a season, or its last aired episode while it's still airing. Never moves progress back. */
export async function markSeasonWatched(userId: string, titleId: unknown, season: unknown): Promise<ActionResult> {
  const id = titleIdSchema.safeParse(titleId);
  const sn = seasonSchema.safeParse(season);
  if (!id.success || !sn.success) return fail();
  const ctx = await beginTv(userId, id.data);
  if ("ok" in ctx) return ctx;

  const s = ctx.title.seasons.find((x) => x.seasonNumber === sn.data);
  if (!s || s.episodeCount === 0) return fail();
  // Only episodes we've already saved: this never asks TMDB.
  const saved = await getOrImportEpisodes(ctx.title.id, sn.data, async () => false);
  const last = saved?.length ? airedCount(saved, today(), s.episodeCount) : s.episodeCount;
  const position = episodesBefore(ctx.title.seasons, sn.data) + last;
  return saveProgress(userId, ctx.title, ctx.existing, Math.max(ctx.existing?.episodesWatched ?? 0, position));
}

/**
 * A season's episodes, read when someone opens a season (never on page load).
 * Readable signed out; only the first open of a season asks TMDB, and that part
 * is rate limited by `rateKey` (the user id, or the visitor's IP).
 */
export async function seasonEpisodes(
  titleId: unknown,
  season: unknown,
  rateKey: () => Promise<string>,
): Promise<{ ok: true; episodes: EpisodeRow[] } | { ok: false; message: string }> {
  const id = titleIdSchema.safeParse(titleId);
  const sn = seasonSchema.safeParse(season);
  if (!id.success || !sn.success) return { ok: false, message: "Couldn't load these episodes." };
  try {
    const episodes = await getOrImportEpisodes(
      id.data,
      sn.data,
      async () => {
        await enforceRateLimit("episodes", await rateKey());
        return true;
      },
      // A month-old season (ratings may have moved): refetch after the response, never while someone waits.
      (task) => after(() => task().catch(() => {})),
    );
    if (!episodes) return { ok: false, message: "Couldn't find this season." };
    return { ok: true, episodes };
  } catch (e) {
    if (e instanceof RateLimitError) return { ok: false, message: e.message };
    return { ok: false, message: "Couldn't load these episodes. Try again in a moment." };
  }
}

export async function removeFromList(userId: string, titleId: unknown): Promise<ActionResult> {
  const id = titleIdSchema.safeParse(titleId);
  if (!id.success) return fail();
  const limited = await limitWrite(userId);
  if (limited) return limited;
  await db
    .delete(schema.listEntries)
    .where(and(eq(schema.listEntries.userId, userId), eq(schema.listEntries.titleId, id.data)));
  return ok();
}

// ---------------------------------------------------------------------------
// Notes and favorites
// ---------------------------------------------------------------------------

export const MAX_FAVORITES = 5;
const notesSchema = z.string().max(2000, "Keep notes under 2,000 characters.");

/** Private notes on a list entry (only the owner ever sees them). Empty text clears them. */
export async function setNotes(userId: string, titleId: unknown, notes: unknown): Promise<ActionResult> {
  const id = titleIdSchema.safeParse(titleId);
  const text = notesSchema.safeParse(typeof notes === "string" ? notes.replace(/\r\n/g, "\n").trim() : notes ?? "");
  if (!id.success) return fail();
  if (!text.success) return fail(text.error.issues[0]?.message);
  const limited = await limitWrite(userId);
  if (limited) return limited;
  const updated = await db
    .update(schema.listEntries)
    .set({ notes: text.data || null })
    .where(and(eq(schema.listEntries.userId, userId), eq(schema.listEntries.titleId, id.data)))
    .returning({ titleId: schema.listEntries.titleId });
  return updated.length ? ok() : fail("Add it to your list first.");
}

/** One of the user's (up to 5) favorites, shown on their profile. A title not on the list is added as Completed. */
export async function setFavorite(userId: string, titleId: unknown, favorite: unknown): Promise<ActionResult> {
  const id = titleIdSchema.safeParse(titleId);
  if (!id.success || typeof favorite !== "boolean") return fail();
  const limited = await limitWrite(userId);
  if (limited) return limited;
  const existing = await getEntryRow(userId, id.data);
  if (!favorite) {
    if (existing) await saveEntry(userId, id.data, { status: existing.status, favorite: false });
    return ok();
  }
  if (existing?.favorite) return ok();
  const [{ n }] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(schema.listEntries)
    .where(and(eq(schema.listEntries.userId, userId), eq(schema.listEntries.favorite, true)));
  if (n >= MAX_FAVORITES) return fail(`You can pick ${MAX_FAVORITES} favorites. Remove one first (on your profile or its page).`);
  if (existing) {
    await saveEntry(userId, id.data, { status: existing.status, favorite: true });
    return ok();
  }
  const title = await loadTitle(id.data);
  if (!title) return fail();
  await saveEntry(userId, id.data, {
    status: "completed",
    favorite: true,
    finishedOn: today(),
    ...(title.mediaType === "tv" ? progressFields(title.seasons, totalEpisodes(title.seasons)) : {}),
  });
  return ok();
}

// ---------------------------------------------------------------------------
// Watchlists
// ---------------------------------------------------------------------------

async function ownsWatchlist(userId: string, watchlistId: number) {
  const [row] = await db
    .select({ id: schema.watchlists.id })
    .from(schema.watchlists)
    .where(and(eq(schema.watchlists.id, watchlistId), eq(schema.watchlists.userId, userId)))
    .limit(1);
  return Boolean(row);
}

async function addToWatchlist(userId: string, watchlistId: number, titleId: number) {
  const [{ last }] = await db
    .select({ last: max(schema.watchlistItems.position) })
    .from(schema.watchlistItems)
    .where(eq(schema.watchlistItems.watchlistId, watchlistId));
  await db
    .insert(schema.watchlistItems)
    .values({ watchlistId, titleId, position: (last ?? -1) + 1 })
    .onConflictDoNothing();

  // Adding to a watchlist also adds the title as Plan to Watch, unless the user turned that off.
  const [profile] = await db
    .select({ auto: schema.profiles.autoPlanOnWatchlistAdd })
    .from(schema.profiles)
    .where(eq(schema.profiles.id, userId))
    .limit(1);
  if (profile?.auto && !(await getEntryRow(userId, titleId))) {
    await saveEntry(userId, titleId, { status: "plan_to_watch" });
  }
}

export async function toggleWatchlistItem(userId: string, watchlistId: unknown, titleId: unknown): Promise<ActionResult> {
  const wl = titleIdSchema.safeParse(watchlistId);
  const id = titleIdSchema.safeParse(titleId);
  if (!wl.success || !id.success) return fail();
  const limited = await limitWrite(userId);
  if (limited) return limited;
  if (!(await ownsWatchlist(userId, wl.data))) return fail();

  const removed = await db
    .delete(schema.watchlistItems)
    .where(and(eq(schema.watchlistItems.watchlistId, wl.data), eq(schema.watchlistItems.titleId, id.data)))
    .returning({ titleId: schema.watchlistItems.titleId });
  if (removed.length === 0) await addToWatchlist(userId, wl.data, id.data);
  return ok();
}

const nameSchema = z.string().trim().min(1, "Give it a name.").max(80, "Keep it under 80 characters.");

export async function createWatchlist(
  userId: string,
  name: unknown,
  titleId?: unknown,
): Promise<ActionResult & { id?: number }> {
  const parsed = nameSchema.safeParse(name);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message);
  const limited = await limitWrite(userId);
  if (limited) return limited;

  const [{ n }] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(schema.watchlists)
    .where(eq(schema.watchlists.userId, userId));
  if (n >= 100) return fail("You can have up to 100 watchlists.");

  const [list] = await db
    .insert(schema.watchlists)
    .values({ userId, name: parsed.data })
    .returning({ id: schema.watchlists.id });
  const tid = titleIdSchema.safeParse(titleId);
  if (tid.success) await addToWatchlist(userId, list.id, tid.data);
  return { ok: true, id: list.id };
}

export async function deleteWatchlist(userId: string, watchlistId: unknown): Promise<ActionResult> {
  const wl = titleIdSchema.safeParse(watchlistId);
  if (!wl.success) return fail();
  const limited = await limitWrite(userId);
  if (limited) return limited;
  await db.delete(schema.watchlists).where(and(eq(schema.watchlists.id, wl.data), eq(schema.watchlists.userId, userId)));
  return ok();
}
