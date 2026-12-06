import "server-only";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { asc, eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { limit, type FormState } from "./mutations";

/**
 * "Download your data" and "Delete your account", for one already-verified user.
 * Shared by the website (Settings > Account) and the app API (/api/v1/me/export, /api/v1/me/delete).
 * See the privacy policy (src/app/privacy/page.tsx): keep the two in step.
 */

const BUCKET = "profile-images";

/** Everything we keep about the user, as plain JSON. */
export async function exportData(user: User) {
  const userId = user.id;
  const [profile] = await db
    .select({
      username: schema.profiles.username,
      bio: schema.profiles.bio,
      avatarUrl: schema.profiles.avatarUrl,
      bannerUrl: schema.profiles.bannerUrl,
      visibility: schema.profiles.visibility,
      region: schema.profiles.region,
      autoPlanOnWatchlistAdd: schema.profiles.autoPlanOnWatchlistAdd,
      createdAt: schema.profiles.createdAt,
    })
    .from(schema.profiles)
    .where(eq(schema.profiles.id, userId))
    .limit(1);

  const titleCols = {
    mediaType: schema.titles.mediaType,
    tmdbId: schema.titles.tmdbId,
    name: schema.titles.name,
    year: schema.titles.year,
  };

  const [list, seasonScores, watchlists, watchlistItems, reviews, feedback, services] = await Promise.all([
    db
      .select({
        ...titleCols,
        status: schema.listEntries.status,
        score: schema.listEntries.score,
        episodesWatched: schema.listEntries.episodesWatched,
        rewatching: schema.listEntries.rewatching,
        rewatchCount: schema.listEntries.rewatchCount,
        startedOn: schema.listEntries.startedOn,
        finishedOn: schema.listEntries.finishedOn,
        favorite: schema.listEntries.favorite,
        notes: schema.listEntries.notes,
        addedAt: schema.listEntries.createdAt,
        updatedAt: schema.listEntries.updatedAt,
      })
      .from(schema.listEntries)
      .innerJoin(schema.titles, eq(schema.titles.id, schema.listEntries.titleId))
      .where(eq(schema.listEntries.userId, userId))
      .orderBy(asc(schema.listEntries.createdAt)),
    db
      .select({ ...titleCols, season: schema.seasons.seasonNumber, score: schema.seasonScores.score })
      .from(schema.seasonScores)
      .innerJoin(schema.seasons, eq(schema.seasons.id, schema.seasonScores.seasonId))
      .innerJoin(schema.titles, eq(schema.titles.id, schema.seasons.titleId))
      .where(eq(schema.seasonScores.userId, userId)),
    db
      .select({
        id: schema.watchlists.id,
        name: schema.watchlists.name,
        description: schema.watchlists.description,
        visibility: schema.watchlists.visibility,
        createdAt: schema.watchlists.createdAt,
      })
      .from(schema.watchlists)
      .where(eq(schema.watchlists.userId, userId))
      .orderBy(asc(schema.watchlists.createdAt)),
    db
      .select({ watchlistId: schema.watchlistItems.watchlistId, ...titleCols, note: schema.watchlistItems.note, addedAt: schema.watchlistItems.addedAt })
      .from(schema.watchlistItems)
      .innerJoin(schema.watchlists, eq(schema.watchlists.id, schema.watchlistItems.watchlistId))
      .innerJoin(schema.titles, eq(schema.titles.id, schema.watchlistItems.titleId))
      .where(eq(schema.watchlists.userId, userId))
      .orderBy(asc(schema.watchlistItems.position)),
    db
      .select({ ...titleCols, body: schema.reviews.body, createdAt: schema.reviews.createdAt, updatedAt: schema.reviews.updatedAt })
      .from(schema.reviews)
      .innerJoin(schema.titles, eq(schema.titles.id, schema.reviews.titleId))
      .where(eq(schema.reviews.userId, userId)),
    db
      .select({ ...titleCols, action: schema.recFeedback.action, createdAt: schema.recFeedback.createdAt })
      .from(schema.recFeedback)
      .innerJoin(schema.titles, eq(schema.titles.id, schema.recFeedback.titleId))
      .where(eq(schema.recFeedback.userId, userId)),
    db
      .select({ providerId: schema.userServices.providerId, region: schema.userServices.region })
      .from(schema.userServices)
      .where(eq(schema.userServices.userId, userId)),
  ]);

  return {
    exportedAt: new Date().toISOString(),
    about: "Everything Lumiere keeps about your account. Titles are identified by TMDB id and type (movie or tv).",
    account: {
      email: user.email ?? null,
      signInMethods: [...new Set((user.identities ?? []).map((i) => i.provider))],
      createdAt: user.created_at,
    },
    profile: profile ?? null,
    list,
    seasonScores,
    watchlists: watchlists.map((w) => ({
      ...w,
      items: watchlistItems
        .filter((i) => i.watchlistId === w.id)
        .map((i) => ({ mediaType: i.mediaType, tmdbId: i.tmdbId, name: i.name, year: i.year, note: i.note, addedAt: i.addedAt })),
    })),
    reviews,
    recommendationFeedback: feedback,
    streamingServices: services,
  };
}

/** Lowercase, so "Typing the username" isn't fussy about capitals. */
const norm = (s: unknown) => (typeof s === "string" ? s.trim().toLowerCase() : "");

/**
 * Deletes the account for good: pictures first (with the user's own storage client, since storage
 * policies only let them touch their own folder), then the Supabase auth user, which cascades to the
 * profile and everything hanging off it. `confirm` must be the username (or "delete" without one).
 */
export async function deleteAccount(userId: string, storage: SupabaseClient, confirm: unknown): Promise<FormState> {
  const limited = await limit(userId);
  if (limited) return limited;
  const [profile] = await db
    .select({ username: schema.profiles.username })
    .from(schema.profiles)
    .where(eq(schema.profiles.id, userId))
    .limit(1);
  const expected = norm(profile?.username ?? "delete");
  if (norm(confirm) !== expected) {
    return { error: profile?.username ? `Type your username, ${profile.username}, to confirm.` : 'Type "delete" to confirm.' };
  }

  try {
    const { data: files } = await storage.storage.from(BUCKET).list(userId, { limit: 100 });
    if (files?.length) await storage.storage.from(BUCKET).remove(files.map((f) => `${userId}/${f.name}`));
  } catch {
    // Pictures are public anyway and named by user id; the account still goes.
  }

  // Our database role may delete Supabase users; sessions, identities and our own rows cascade.
  await db.execute(sql`delete from auth.users where id = ${userId}`);
  return { ok: "Your account has been deleted." };
}
