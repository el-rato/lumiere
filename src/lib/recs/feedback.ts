import "server-only";
import { z } from "zod";
import { limitWrite, type ActionResult } from "@/lib/list/mutations";
import { FEEDBACK_ACTIONS, saveFeedback } from "./engine";

/** Feedback on a pick, for one verified user. Shared by the website action and the app API. */
export async function recFeedback(userId: string, titleId: unknown, action: unknown): Promise<ActionResult> {
  const id = z.number().int().positive().safeParse(titleId);
  const act = z.enum(FEEDBACK_ACTIONS).safeParse(action);
  if (!id.success || !act.success) return { ok: false, reason: "error", message: "Couldn't save that. Try again." };
  const limited = await limitWrite(userId);
  if (limited) return limited;
  await saveFeedback(userId, id.data, act.data);
  return { ok: true };
}
