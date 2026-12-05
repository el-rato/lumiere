import "server-only";
import type { User } from "@supabase/supabase-js";
import { sql } from "drizzle-orm";
import { db } from "@/db";

/**
 * The account fields the data export lists, read straight from Supabase's auth tables (our
 * database role can read them). Used for app download links, where there's no session to ask.
 */
export async function createSupabaseAdminLookup(userId: string): Promise<Pick<User, "id" | "email" | "identities" | "created_at"> | null> {
  const rows = await db.execute<{ email: string | null; created_at: Date; providers: string[] | null }>(sql`
    select u.email, u.created_at, array(select i.provider from auth.identities i where i.user_id = u.id) as providers
    from auth.users u where u.id = ${userId}
  `);
  const row = rows[0];
  if (!row) return null;
  return {
    id: userId,
    email: row.email ?? undefined,
    created_at: new Date(row.created_at).toISOString(),
    identities: (row.providers ?? []).map((provider) => ({ provider }) as NonNullable<User["identities"]>[number]),
  };
}
