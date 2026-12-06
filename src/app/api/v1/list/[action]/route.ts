import type { NextRequest } from "next/server";
import { apiAuth, body, handle, notFound, result, signedOut } from "@/lib/api/server";
import * as list from "@/lib/list/mutations";

/**
 * List changes from the app: POST /api/v1/list/<action> with a JSON body.
 * Same rules as the website's controls (src/lib/list/mutations.ts).
 */
const ACTIONS: Record<string, (userId: string, b: Record<string, unknown>) => Promise<list.ActionResult>> = {
  status: (u, b) => list.setStatus(u, b.titleId, b.status),
  "quick-status": (u, b) => list.quickStatus(u, b.mediaType, b.tmdbId, b.status),
  score: (u, b) => list.setScore(u, b.titleId, b.score ?? null),
  "add-episode": (u, b) => list.addEpisode(u, b.titleId),
  "episodes-watched": (u, b) => list.setEpisodesWatched(u, b.titleId, b.watched),
  "episode-watched": (u, b) => list.setEpisodeWatched(u, b.titleId, b.season, b.episode, b.watched),
  "season-watched": (u, b) => list.markSeasonWatched(u, b.titleId, b.season),
  remove: (u, b) => list.removeFromList(u, b.titleId),
  notes: (u, b) => list.setNotes(u, b.titleId, b.notes),
  favorite: (u, b) => list.setFavorite(u, b.titleId, b.favorite),
};

export async function POST(request: NextRequest, ctx: RouteContext<"/api/v1/list/[action]">) {
  return handle(async () => {
    const { action } = await ctx.params;
    const run = ACTIONS[action];
    if (!run) return notFound();
    const auth = await apiAuth(request);
    if (!auth) return signedOut();
    return result(await run(auth.user.id, await body(request)));
  });
}
