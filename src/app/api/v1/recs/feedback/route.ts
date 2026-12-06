import type { NextRequest } from "next/server";
import { apiAuth, body, handle, result, signedOut } from "@/lib/api/server";
import { recFeedback } from "@/lib/recs/feedback";

/** POST { titleId, action: not_interested | already_seen | more_like_this }. */
export async function POST(request: NextRequest) {
  return handle(async () => {
    const auth = await apiAuth(request);
    if (!auth) return signedOut();
    const b = await body(request);
    return result(await recFeedback(auth.user.id, b.titleId, b.action));
  });
}
