import type { NextRequest } from "next/server";
import { apiAuth, body, handle, notFound, result, signedOut } from "@/lib/api/server";
import { markWatched, matchTitle, undoWatched } from "@/lib/watching/track";

/**
 * For the browser extension (extension/): POST /api/v1/watching/<action>.
 * match: which title a streaming site means. watched: mark a movie or episode. undo: put the entry back.
 */
const ACTIONS = new Map<string, (userId: string, input: unknown) => Promise<{ ok: boolean }>>([
  ["match", matchTitle],
  ["watched", markWatched],
  ["undo", undoWatched],
]);

export async function POST(request: NextRequest, ctx: RouteContext<"/api/v1/watching/[action]">) {
  return handle(async () => {
    const run = ACTIONS.get((await ctx.params).action);
    if (!run) return notFound();
    const auth = await apiAuth(request);
    if (!auth) return signedOut();
    return result(await run(auth.user.id, await body(request)));
  });
}
