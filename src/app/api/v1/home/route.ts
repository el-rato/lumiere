import type { NextRequest } from "next/server";
import { apiAuth, handle, json, withEntries } from "@/lib/api/server";
import { getContinueWatching } from "@/lib/list/queries";
import { getHomeRow, getRanking } from "@/lib/tmdb-browse";
import { withWorldScores } from "@/lib/titles/rankings";

/** Home screen: Continue watching (signed in), Trending, Popular shows, In theaters. Same data as src/app/page.tsx. */
export async function GET(request: NextRequest) {
  return handle(async () => {
    const auth = await apiAuth(request);
    const userId = auth?.user.id ?? null;
    const [continueWatching, trending, popularTv, playing] = await Promise.all([
      userId ? getContinueWatching(userId, 12) : Promise.resolve(null),
      getRanking("popular").catch(() => null),
      getHomeRow("popular_tv").catch(() => []),
      getHomeRow("now_playing").catch(() => []),
    ]);
    const trendingTop = await withWorldScores(trending?.items.slice(0, 10) ?? []);
    const shown = new Set(trendingTop.map((t) => `${t.mediaType}:${t.tmdbId}`));
    return json({
      signedIn: Boolean(userId),
      continueWatching,
      trending: await withEntries(userId, trendingTop),
      popularShows: await withEntries(userId, await withWorldScores(popularTv.slice(0, 10))),
      inTheaters: await withEntries(
        userId,
        playing.filter((t) => !shown.has(`${t.mediaType}:${t.tmdbId}`)),
      ),
    });
  });
}
