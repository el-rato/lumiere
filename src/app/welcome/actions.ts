"use server";

import { and, eq, ne, sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db, schema } from "@/db";
import { requireUser, safeNextPath } from "@/lib/auth";
import { enforceRateLimit, RateLimitError } from "@/lib/ratelimit";

export type UsernameState = { error?: string };

const usernameSchema = z
  .string()
  .trim()
  .regex(/^[A-Za-z0-9_]{3,20}$/, "3–20 characters: letters, numbers and underscores only.");

export async function setUsername(_prev: UsernameState, formData: FormData): Promise<UsernameState> {
  const user = await requireUser();
  const parsed = usernameSchema.safeParse(formData.get("username"));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };
  const username = parsed.data;

  try {
    await enforceRateLimit("write", user.id);
  } catch (e) {
    if (e instanceof RateLimitError) return { error: e.message };
    throw e;
  }

  const [taken] = await db
    .select({ id: schema.profiles.id })
    .from(schema.profiles)
    .where(and(sql`lower(${schema.profiles.username}) = lower(${username})`, ne(schema.profiles.id, user.id)))
    .limit(1);
  if (taken) return { error: "That username is taken." };

  try {
    await db.update(schema.profiles).set({ username }).where(eq(schema.profiles.id, user.id));
  } catch (e) {
    // Unique index race: someone took it between the check and the update.
    if (typeof e === "object" && e && "code" in e && e.code === "23505") return { error: "That username is taken." };
    throw e;
  }

  redirect(safeNextPath(formData.get("next")?.toString()));
}
