import "server-only";
import { eq, sql } from "drizzle-orm";
import { cache } from "react";
import { db, schema } from "@/db";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * The signed-in Supabase user, verified with Supabase's auth server
 * (getUser), or null. Cached per request.
 */
export const getUser = cache(async () => {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;
  return data.user;
});

/** The signed-in user's profile row, or null. */
export const getProfile = cache(async () => {
  const user = await getUser();
  if (!user) return null;
  const [profile] = await db.select().from(schema.profiles).where(eq(schema.profiles.id, user.id)).limit(1);
  return profile ?? null;
});

export class UnauthorizedError extends Error {
  constructor() {
    super("You need to sign in to do that.");
    this.name = "UnauthorizedError";
  }
}

/** Use at the top of every server action / route that writes data. */
export async function requireUser() {
  const user = await getUser();
  if (!user) throw new UnauthorizedError();
  return user;
}

/** Only allow redirects to paths on our own site (prevents open redirects). */
export function safeNextPath(next: string | null | undefined, fallback = "/") {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback;
  return next;
}

/** Supabase doesn't say whether a password is set, so look at the auth row directly (server only). */
export async function hasPassword(userId: string) {
  const rows = await db.execute<{ has: boolean }>(
    sql`select coalesce(encrypted_password, '') <> '' as has from auth.users where id = ${userId}`,
  );
  return Boolean(rows[0]?.has);
}
