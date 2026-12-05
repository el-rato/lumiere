"use server";

import { and, asc, eq, max, sql } from "drizzle-orm";
import { refresh } from "next/cache";
import { z } from "zod";
import { db, schema } from "@/db";
import { getUser } from "@/lib/auth";
import { LIST_STATUSES } from "@/lib/list/labels";
import { positionOf, totalEpisodes } from "@/lib/list/progress";
import { importTitle } from "@/lib/titles/import";
import { enforceRateLimit, RateLimitError } from "@/lib/ratelimit";

/**
 * Every list change goes through here. Each action re-checks the user on the
 * server and returns a small result instead of throwing, so the UI can react
 * (e.g. send a signed-out visitor to sign in).
 */

export type ActionResult = { ok: true } | { ok: false; reason: "signin" | "error"; message: string };

const titleIdSchema = z.number().int().positive();
const today = () => new Date().toISOString().slice(0, 10);

async function begin(): Promise<{ userId: string } | ActionResult> {
  const user = await getUser();
  if (!user) return { ok: false, reason: "signin", message: "Sign in to save this." };
  try {
    await enforceRateLimit("write", user.id);
  } catch (e) {
    if (e instanceof RateLimitError) return { ok: false, reason: "error", message: e.message };
    throw e;
  }
  return { userId: user.id };
}

async function loadTitle(titleId: number) {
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

async function getEntryRow(userId: string, titleId: number) {
  const [row] = await db
    .select()
    .from(schema.listEntries)
    .where(and(eq(schema.listEntries.userId, userId), eq(schema.listEntries.titleId, titleId)))
    .limit(1);
  return row ?? null;
}

type EntryValues = Partial<typeof schema.listEntries.$inferInsert> & { status: (typeof LIST_STATUSES)[number] };

async function saveEntry(userId: string, titleId: number, values: EntryValues) {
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

function progressFields(seasons: { seasonNumber: number; episodeCount: number }[], watched: number) {
  const pos = positionOf(seasons, watched);
  return { episodesWatched: watched, progressSeason: pos?.season ?? null, progressEpisode: pos?.episode ?? null };
}

function done(): ActionResult {
  refresh();
  return { ok: true };
}

const fail = (message = "Couldn't save that. Try again."): ActionResult => ({ ok: false, reason: "error", message });

export async function setStatus(titleId: number, status: string): Promise<ActionResult> {
  const id = titleIdSchema.safeParse(titleId);
  const st = z.enum(LIST_STATUSES).safeParse(status);
  if (!id.success || !st.success) return fail();
  const ctx = await begin();
  if ("ok" in ctx) return ctx;
  return applyStatus(ctx.userId, id.data, st.data);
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
  if (status === "watching" && !existing?.startedOn) values.startedOn = today();
  await saveEntry(userId, title.id, values);
  return done();
}

/**
 * Status straight from a poster card, which only knows the TMDB id. A title
 * nobody has opened yet is imported first (a write, so it's rate limited).
 */
export async function quickStatus(mediaType: string, tmdbId: number, status: string): Promise<ActionResult> {
  const mt = z.enum(["movie", "tv"]).safeParse(mediaType);
  const tid = titleIdSchema.safeParse(tmdbId);
  const st = z.enum([...LIST_STATUSES, "remove"]).safeParse(status);
  if (!mt.success || !tid.success || !st.success) return fail();
  const ctx = await begin();
  if ("ok" in ctx) return ctx;

  const [existing] = await db
    .select({ id: schema.titles.id })
    .from(schema.titles)
    .where(and(eq(schema.titles.mediaType, mt.data), eq(schema.titles.tmdbId, tid.data)))
    .limit(1);
  if (st.data === "remove") {
    if (existing) {
      await db
        .delete(schema.listEntries)
        .where(and(eq(schema.listEntries.userId, ctx.userId), eq(schema.listEntries.titleId, existing.id)));
    }
    return done();
  }
  const title = existing ?? (await importTitle(mt.data, tid.data).catch(() => null));
  if (!title) return fail("Couldn't find that title. Try again.");
  return applyStatus(ctx.userId, title.id, st.data);
}

export async function setScore(titleId: number, score: number | null): Promise<ActionResult> {
  const id = titleIdSchema.safeParse(titleId);
  const sc = z.number().int().min(1).max(10).nullable().safeParse(score);
  if (!id.success || !sc.success) return fail();
  const ctx = await begin();
  if ("ok" in ctx) return ctx;

  const existing = await getEntryRow(ctx.userId, id.data);
  if (existing) {
    await saveEntry(ctx.userId, id.data, { status: existing.status, score: sc.data });
  } else {
    // Scoring something not on the list yet means you've seen it.
    const title = await loadTitle(id.data);
    if (!title) return fail();
    await saveEntry(ctx.userId, id.data, {
      status: "completed",
      score: sc.data,
      finishedOn: today(),
      ...(title.mediaType === "tv" ? progressFields(title.seasons, totalEpisodes(title.seasons)) : {}),
    });
  }
  return done();
}

/** +1 episode. Finishing the last episode of an ended show marks it Completed. */
export async function addEpisode(titleId: number): Promise<ActionResult> {
  const id = titleIdSchema.safeParse(titleId);
  if (!id.success) return fail();
  const ctx = await begin();
  if ("ok" in ctx) return ctx;

  const title = await loadTitle(id.data);
  if (!title || title.mediaType !== "tv") return fail();
  const existing = await getEntryRow(ctx.userId, title.id);
  const total = totalEpisodes(title.seasons);
  const watched = Math.min((existing?.episodesWatched ?? 0) + 1, total || Number.MAX_SAFE_INTEGER);
  const finished = total > 0 && watched >= total && title.tvStatus === "ended";

  await saveEntry(ctx.userId, title.id, {
    status: finished ? "completed" : "watching",
    ...progressFields(title.seasons, watched),
    startedOn: existing?.startedOn ?? today(),
    ...(finished ? { finishedOn: today() } : {}),
  });
  return done();
}

/** Set progress directly (e.g. "watched up to here" on an episode). */
export async function setEpisodesWatched(titleId: number, watched: number): Promise<ActionResult> {
  const id = titleIdSchema.safeParse(titleId);
  const n = z.number().int().min(0).max(100_000).safeParse(watched);
  if (!id.success || !n.success) return fail();
  const ctx = await begin();
  if ("ok" in ctx) return ctx;

  const title = await loadTitle(id.data);
  if (!title || title.mediaType !== "tv") return fail();
  const existing = await getEntryRow(ctx.userId, title.id);
  const total = totalEpisodes(title.seasons);
  const value = total ? Math.min(n.data, total) : n.data;
  const finished = total > 0 && value >= total && title.tvStatus === "ended";
  await saveEntry(ctx.userId, title.id, {
    status: finished ? "completed" : existing?.status === "completed" || !existing ? "watching" : existing.status,
    ...progressFields(title.seasons, value),
    startedOn: existing?.startedOn ?? today(),
  });
  return done();
}

export async function removeFromList(titleId: number): Promise<ActionResult> {
  const id = titleIdSchema.safeParse(titleId);
  if (!id.success) return fail();
  const ctx = await begin();
  if ("ok" in ctx) return ctx;
  await db
    .delete(schema.listEntries)
    .where(and(eq(schema.listEntries.userId, ctx.userId), eq(schema.listEntries.titleId, id.data)));
  return done();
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

export async function toggleWatchlistItem(watchlistId: number, titleId: number): Promise<ActionResult> {
  const wl = titleIdSchema.safeParse(watchlistId);
  const id = titleIdSchema.safeParse(titleId);
  if (!wl.success || !id.success) return fail();
  const ctx = await begin();
  if ("ok" in ctx) return ctx;
  if (!(await ownsWatchlist(ctx.userId, wl.data))) return fail();

  const removed = await db
    .delete(schema.watchlistItems)
    .where(and(eq(schema.watchlistItems.watchlistId, wl.data), eq(schema.watchlistItems.titleId, id.data)))
    .returning({ titleId: schema.watchlistItems.titleId });
  if (removed.length === 0) await addToWatchlist(ctx.userId, wl.data, id.data);
  return done();
}

const nameSchema = z.string().trim().min(1, "Give it a name.").max(80, "Keep it under 80 characters.");

export async function createWatchlist(name: string, titleId?: number): Promise<ActionResult> {
  const parsed = nameSchema.safeParse(name);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message);
  const ctx = await begin();
  if ("ok" in ctx) return ctx;

  const [{ n }] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(schema.watchlists)
    .where(eq(schema.watchlists.userId, ctx.userId));
  if (n >= 100) return fail("You can have up to 100 watchlists.");

  const [list] = await db
    .insert(schema.watchlists)
    .values({ userId: ctx.userId, name: parsed.data })
    .returning({ id: schema.watchlists.id });
  if (titleId && titleIdSchema.safeParse(titleId).success) await addToWatchlist(ctx.userId, list.id, titleId);
  return done();
}

export async function deleteWatchlist(watchlistId: number): Promise<ActionResult> {
  const wl = titleIdSchema.safeParse(watchlistId);
  if (!wl.success) return fail();
  const ctx = await begin();
  if ("ok" in ctx) return ctx;
  await db
    .delete(schema.watchlists)
    .where(and(eq(schema.watchlists.id, wl.data), eq(schema.watchlists.userId, ctx.userId)));
  return done();
}
