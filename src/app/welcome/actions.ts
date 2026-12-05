"use server";

import { redirect } from "next/navigation";
import { requireUser, safeNextPath } from "@/lib/auth";
import { enforceRateLimit, RateLimitError } from "@/lib/ratelimit";
import { claimUsername, usernameSchema } from "@/lib/username";

export type UsernameState = { error?: string };

export async function setUsername(_prev: UsernameState, formData: FormData): Promise<UsernameState> {
  const user = await requireUser();
  const parsed = usernameSchema.safeParse(formData.get("username"));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };

  try {
    await enforceRateLimit("write", user.id);
  } catch (e) {
    if (e instanceof RateLimitError) return { error: e.message };
    throw e;
  }

  const error = await claimUsername(user.id, parsed.data);
  if (error) return { error };

  redirect(safeNextPath(formData.get("next")?.toString()));
}
