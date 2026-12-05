"use server";

import { refresh } from "next/cache";
import { headers } from "next/headers";
import { getUser } from "@/lib/auth";
import * as list from "@/lib/list/mutations";
import type { EpisodeRow } from "@/lib/titles/import";

/**
 * The website's list controls. Each action re-checks the user with Supabase,
 * then runs the shared logic in src/lib/list/mutations.ts (the app API uses the
 * same functions) and returns a small result instead of throwing, so the UI can
 * react (e.g. send a signed-out visitor to sign in).
 */

export type ActionResult = list.ActionResult;

async function run(fn: (userId: string) => Promise<ActionResult>): Promise<ActionResult> {
  const user = await getUser();
  if (!user) return { ok: false, reason: "signin", message: "Sign in to save this." };
  const result = await fn(user.id);
  if (result.ok) refresh();
  return result;
}

export async function setStatus(titleId: number, status: string) {
  return run((u) => list.setStatus(u, titleId, status));
}

export async function quickStatus(mediaType: string, tmdbId: number, status: string) {
  return run((u) => list.quickStatus(u, mediaType, tmdbId, status));
}

export async function setScore(titleId: number, score: number | null) {
  return run((u) => list.setScore(u, titleId, score));
}

export async function addEpisode(titleId: number) {
  return run((u) => list.addEpisode(u, titleId));
}

export async function setEpisodesWatched(titleId: number, watched: number) {
  return run((u) => list.setEpisodesWatched(u, titleId, watched));
}

export async function setEpisodeWatched(titleId: number, season: number, episode: number, watched: boolean) {
  return run((u) => list.setEpisodeWatched(u, titleId, season, episode, watched));
}

export async function markSeasonWatched(titleId: number, season: number) {
  return run((u) => list.markSeasonWatched(u, titleId, season));
}

export async function getSeasonEpisodes(
  titleId: number,
  season: number,
): Promise<{ ok: true; episodes: EpisodeRow[] } | { ok: false; message: string }> {
  return list.seasonEpisodes(titleId, season, async () => {
    const user = await getUser();
    const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
    return user?.id ?? `ip:${ip}`;
  });
}

export async function setNotes(titleId: number, notes: string) {
  return run((u) => list.setNotes(u, titleId, notes));
}

export async function setFavorite(titleId: number, favorite: boolean) {
  return run((u) => list.setFavorite(u, titleId, favorite));
}

export async function removeFromList(titleId: number) {
  return run((u) => list.removeFromList(u, titleId));
}

export async function toggleWatchlistItem(watchlistId: number, titleId: number) {
  return run((u) => list.toggleWatchlistItem(u, watchlistId, titleId));
}

export async function createWatchlist(name: string, titleId?: number) {
  return run(async (u) => {
    const r = await list.createWatchlist(u, name, titleId);
    return r.ok ? { ok: true } : r;
  });
}

export async function deleteWatchlist(watchlistId: number) {
  return run((u) => list.deleteWatchlist(u, watchlistId));
}
