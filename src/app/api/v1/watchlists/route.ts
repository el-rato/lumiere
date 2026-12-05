import type { NextRequest } from "next/server";
import { apiAuth, body, handle, json, result, signedOut } from "@/lib/api/server";
import { createWatchlist } from "@/lib/list/mutations";
import { getWatchlists } from "@/lib/list/queries";

/** Your watchlists (GET), or a new one (POST { name, titleId? }). */
export async function GET(request: NextRequest) {
  return handle(async () => {
    const auth = await apiAuth(request);
    if (!auth) return signedOut();
    return json({ watchlists: await getWatchlists(auth.user.id) });
  });
}

export async function POST(request: NextRequest) {
  return handle(async () => {
    const auth = await apiAuth(request);
    if (!auth) return signedOut();
    const b = await body(request);
    return result(await createWatchlist(auth.user.id, b.name, b.titleId));
  });
}
