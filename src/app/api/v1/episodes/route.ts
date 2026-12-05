import type { NextRequest } from "next/server";
import { apiAuth, handle, intParam, json } from "@/lib/api/server";
import { seasonEpisodes } from "@/lib/list/mutations";

/** One season's episodes: /api/v1/episodes?titleId=12&season=2 (our title id). Asks TMDB only the first time, rate limited. */
export async function GET(request: NextRequest) {
  return handle(async () => {
    const sp = request.nextUrl.searchParams;
    const res = await seasonEpisodes(intParam(sp.get("titleId")), intParam(sp.get("season"), { max: 1000 }), async () => {
      const auth = await apiAuth(request);
      const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
      return auth?.user.id ?? `ip:${ip}`;
    });
    return json(res, res.ok ? 200 : 422);
  });
}
