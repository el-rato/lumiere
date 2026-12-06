import "server-only";
import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { publicEnv } from "@/env";
import { getEntriesForTmdb } from "@/lib/list/queries";
import type { ListStatus } from "@/lib/list/labels";
import { isUnreleased, todayIso } from "@/lib/titles/release";

/**
 * Helpers for the app API (src/app/api/v1), used by the Android app.
 *
 * The app signs in with Supabase Auth itself and sends the access token as
 * `Authorization: Bearer <token>`. Every request re-verifies it with Supabase
 * (auth.getUser), never trusting the token's contents on their own. The API
 * reads and writes through the same server code as the website.
 */

export type ApiAuth = { user: User; supabase: SupabaseClient };

/** The verified user behind the request's bearer token, or null (no token, expired, revoked). */
export async function apiAuth(request: NextRequest): Promise<ApiAuth | null> {
  const header = request.headers.get("authorization") ?? "";
  const match = /^Bearer\s+(\S+)$/i.exec(header);
  if (!match) return null;
  const token = match[1];
  const env = publicEnv();
  // A client acting as this user: storage uploads go through their own token, so
  // storage policies still only let them write to their own folder.
  const supabase = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data.user) return null;
  return { user: data.user, supabase };
}

const NO_STORE = { "Cache-Control": "private, no-store" };

export function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: NO_STORE });
}

export function signedOut() {
  return json({ ok: false, reason: "signin", message: "Sign in to do that." }, 401);
}

export function badRequest(message = "That request didn't look right.") {
  return json({ ok: false, reason: "error", message }, 400);
}

export function notFound(message = "Not found.") {
  return json({ ok: false, reason: "error", message }, 404);
}

/** A write's result: 200 when it worked, 422 with the message otherwise. */
export function result<T extends { ok: boolean }>(r: T) {
  return json(r, r.ok ? 200 : 422);
}

/** Runs a handler, turning unexpected errors into a plain JSON 500. */
export async function handle(fn: () => Promise<Response>): Promise<Response> {
  try {
    return await fn();
  } catch (e) {
    console.error("api/v1:", e);
    return json({ ok: false, reason: "error", message: "Something went wrong. Try again in a moment." }, 500);
  }
}

/** Reads a JSON body as an object; anything else becomes {}. */
export async function body(request: NextRequest): Promise<Record<string, unknown>> {
  const data = await request.json().catch(() => null);
  return data && typeof data === "object" && !Array.isArray(data) ? (data as Record<string, unknown>) : {};
}

export function intParam(value: string | null, { min = 1, max = 1_000_000 } = {}) {
  if (!value || !/^\d{1,9}$/.test(value)) return undefined;
  const n = Number(value);
  return n >= min && n <= max ? n : undefined;
}

/**
 * Adds the viewer's own status and score to each title (for badges on poster
 * cards), and drops the outside score from titles that aren't out yet (the
 * app hides a missing score; see src/lib/titles/release.ts).
 */
export async function withEntries<T extends { mediaType: "movie" | "tv"; tmdbId: number }>(
  userId: string | null | undefined,
  items: T[],
): Promise<(T & { entry: { status: ListStatus; score: number | null } | null; unreleased: boolean })[]> {
  const map = userId ? await getEntriesForTmdb(userId, items).catch(() => new Map()) : new Map();
  const today = todayIso();
  return items.map((i) => {
    const unreleased = isUnreleased(i as { releaseDate?: string | null; year?: number | null }, today);
    const hidden = unreleased && "voteAverage" in i ? { voteAverage: null } : {};
    return { ...i, ...hidden, entry: map.get(`${i.mediaType}:${i.tmdbId}`) ?? null, unreleased };
  });
}
