import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { serverEnv } from "@/env";

/**
 * A short-lived download link for "Download your data" from the Android app, which can't save
 * files itself: the browser opens it and saves the file. Signed with a key derived from
 * CRON_SECRET, so no new secret is needed; valid for 5 minutes, for one user.
 */

const TTL_MS = 5 * 60 * 1000;
const key = () => createHmac("sha256", serverEnv().CRON_SECRET).update("lumiere:export-link:v1").digest();
const sign = (payload: string) => createHmac("sha256", key()).update(payload).digest("base64url");

export function exportToken(userId: string, now = Date.now()) {
  const payload = `${now + TTL_MS}.${userId}`;
  return `${payload}.${sign(payload)}`;
}

/** The user id the token was made for, or null if it's wrong or expired. */
export function verifyExportToken(token: string | null, now = Date.now()) {
  const parts = token?.split(".") ?? [];
  if (parts.length !== 3) return null;
  const [exp, userId, mac] = parts;
  if (!/^\d+$/.test(exp) || Number(exp) < now || !/^[0-9a-f-]{36}$/.test(userId)) return null;
  const expected = Buffer.from(sign(`${exp}.${userId}`));
  const given = Buffer.from(mac);
  return expected.length === given.length && timingSafeEqual(expected, given) ? userId : null;
}
