import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { serverEnv } from "@/env";

/**
 * The app's nudge check runs in the background, where refreshing the Supabase session would race
 * the app's own refresh and could sign the user out. So the app keeps this narrow token instead:
 * it only reads tonight's nudge. Fetched fresh whenever the app opens signed in, forgotten on sign-out.
 */

const sign = (userId: string) => createHmac("sha256", serverEnv().CRON_SECRET).update(`nudge:${userId}`).digest("base64url");

export const nudgeToken = (userId: string) => `${userId}.${sign(userId)}`;

/** The user id the token was made for, or null if it's not one of ours. */
export function nudgeTokenUser(token: string): string | null {
  const [userId = "", signature = ""] = token.split(".");
  const expected = Buffer.from(sign(userId));
  const given = Buffer.from(signature);
  return given.length === expected.length && timingSafeEqual(given, expected) ? userId : null;
}
