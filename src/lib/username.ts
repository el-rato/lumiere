import "server-only";
import { and, eq, ne, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";

export const usernameSchema = z
  .string()
  .trim()
  .regex(/^[A-Za-z0-9_]{3,20}$/, "3–20 characters: letters, numbers and underscores only.");

/** Give `userId` this username. Returns an error message, or null when saved. */
export async function claimUsername(userId: string, username: string): Promise<string | null> {
  const [taken] = await db
    .select({ id: schema.profiles.id })
    .from(schema.profiles)
    .where(and(sql`lower(${schema.profiles.username}) = lower(${username})`, ne(schema.profiles.id, userId)))
    .limit(1);
  if (taken) return "That username is taken.";

  try {
    await db.update(schema.profiles).set({ username }).where(eq(schema.profiles.id, userId));
  } catch (e) {
    // Unique index race: someone took it between the check and the update.
    if (typeof e === "object" && e && "code" in e && e.code === "23505") return "That username is taken.";
    throw e;
  }
  return null;
}
