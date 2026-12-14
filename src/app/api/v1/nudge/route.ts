import type { NextRequest } from "next/server";
import { handle, json, signedOut } from "@/lib/api/server";
import { pickNudge } from "@/lib/nudges/pick";
import { nudgeTokenUser } from "@/lib/nudges/token";

/**
 * Tonight's nudge for the Android app's background check: { nudge: { key, title, body, path, image } | null }.
 * Auth is the narrow nudge token (`X-Nudge-Token`, from /api/v1/nudge/token), not the Supabase session.
 * `?skip=key1,key2` lists recent nudges so the same one doesn't come back.
 */
export async function GET(request: NextRequest) {
  return handle(async () => {
    const userId = nudgeTokenUser(request.headers.get("x-nudge-token") ?? "");
    if (userId === null) return signedOut();
    const skip = new Set((request.nextUrl.searchParams.get("skip") ?? "").split(",").slice(0, 50));
    return json({ nudge: await pickNudge(userId, skip) });
  });
}
