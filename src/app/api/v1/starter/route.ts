import type { NextRequest } from "next/server";
import { apiAuth, handle, json, signedOut } from "@/lib/api/server";
import { getScoredCount, getStarterTitles } from "@/lib/recs/starter";

/** GET: Getting started, well-known titles to rate, and how many the user has scored so far. */
export async function GET(request: NextRequest) {
  return handle(async () => {
    const auth = await apiAuth(request);
    if (!auth) return signedOut();
    const [titles, scored] = await Promise.all([getStarterTitles(auth.user.id), getScoredCount(auth.user.id)]);
    return json({ titles, scored, goal: 10 });
  });
}
