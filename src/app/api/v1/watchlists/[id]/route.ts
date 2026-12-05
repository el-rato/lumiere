import type { NextRequest } from "next/server";
import { apiAuth, badRequest, handle, intParam, json, notFound, result, signedOut } from "@/lib/api/server";
import { deleteWatchlist } from "@/lib/list/mutations";
import { getWatchlistItems } from "@/lib/list/queries";

/** One of your watchlists with its titles (GET), or delete it (DELETE). */
export async function GET(request: NextRequest, ctx: RouteContext<"/api/v1/watchlists/[id]">) {
  return handle(async () => {
    const auth = await apiAuth(request);
    if (!auth) return signedOut();
    const id = intParam((await ctx.params).id);
    if (!id) return badRequest();
    const data = await getWatchlistItems(auth.user.id, id);
    if (!data) return notFound("Watchlist not found. It may have been deleted.");
    return json({
      list: { id: data.list.id, name: data.list.name, description: data.list.description, visibility: data.list.visibility },
      items: data.items,
    });
  });
}

export async function DELETE(request: NextRequest, ctx: RouteContext<"/api/v1/watchlists/[id]">) {
  return handle(async () => {
    const auth = await apiAuth(request);
    if (!auth) return signedOut();
    return result(await deleteWatchlist(auth.user.id, intParam((await ctx.params).id)));
  });
}
