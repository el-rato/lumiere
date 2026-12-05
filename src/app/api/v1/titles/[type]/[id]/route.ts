import type { NextRequest } from "next/server";
import { apiAuth, badRequest, handle, intParam, json, notFound } from "@/lib/api/server";
import { titleDetail } from "@/lib/api/title";

/** A movie or show by TMDB id: /api/v1/titles/movie/550. Imported from TMDB on its first view, like the website. */
export async function GET(request: NextRequest, ctx: RouteContext<"/api/v1/titles/[type]/[id]">) {
  return handle(async () => {
    const { type, id } = await ctx.params;
    const tmdbId = intParam(id, { max: 999_999_999 });
    if ((type !== "movie" && type !== "tv") || !tmdbId) return badRequest();
    const auth = await apiAuth(request);
    const detail = await titleDetail(type, tmdbId, auth?.user.id ?? null);
    return detail ? json(detail) : notFound("We couldn't find that title.");
  });
}
