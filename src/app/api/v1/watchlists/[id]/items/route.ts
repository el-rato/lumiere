import type { NextRequest } from "next/server";
import { apiAuth, body, handle, intParam, result, signedOut } from "@/lib/api/server";
import { toggleWatchlistItem } from "@/lib/list/mutations";

/** Add a title to the watchlist, or take it off if it's there: POST { titleId }. */
export async function POST(request: NextRequest, ctx: RouteContext<"/api/v1/watchlists/[id]/items">) {
  return handle(async () => {
    const auth = await apiAuth(request);
    if (!auth) return signedOut();
    const b = await body(request);
    return result(await toggleWatchlistItem(auth.user.id, intParam((await ctx.params).id), b.titleId));
  });
}
