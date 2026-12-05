"use server";

import { refresh } from "next/cache";
import { getUser } from "@/lib/auth";
import type { ActionResult } from "@/lib/list/mutations";
import { recFeedback as save } from "@/lib/recs/feedback";

/** Not interested / Already seen / More like this, from a pick on the website. */
export async function recFeedback(titleId: number, action: string): Promise<ActionResult> {
  const user = await getUser();
  if (!user) return { ok: false, reason: "signin", message: "Sign in to do that." };
  const result = await save(user.id, titleId, action);
  if (result.ok) refresh();
  return result;
}
