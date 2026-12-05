import type { NextRequest } from "next/server";
import { apiAuth, handle, intParam, json, withEntries } from "@/lib/api/server";
import { DECADES, SORTS } from "@/lib/discover";
import { discoverTitles, getGenres } from "@/lib/tmdb-browse";

/** Discover: browse by type, genre, decade and sort. Same filters as src/app/discover/page.tsx. */
export async function GET(request: NextRequest) {
  return handle(async () => {
    const sp = request.nextUrl.searchParams;
    const mediaType = sp.get("type") === "tv" ? "tv" : "movie";
    const genres = await getGenres(mediaType).catch(() => []);
    const genreId = intParam(sp.get("genre"));
    const genre = genres.some((g) => g.id === genreId) ? genreId : undefined;
    const decadeRaw = intParam(sp.get("decade"));
    const decade = decadeRaw && DECADES.includes(decadeRaw) ? decadeRaw : undefined;
    const sort = SORTS.find((s) => s.value === sp.get("sort"))?.value ?? "popular";
    const page = intParam(sp.get("page"), { max: 500 }) ?? 1;

    const [auth, result] = await Promise.all([
      apiAuth(request),
      discoverTitles({ mediaType, genre, decade, sort, page }).catch(() => null),
    ]);
    if (!result) return json({ ok: false, reason: "error", message: "Couldn't load titles right now." }, 502);
    return json({
      genres: genres.map((g) => ({ id: g.id, name: g.name })),
      decades: DECADES,
      sorts: SORTS,
      items: await withEntries(auth?.user.id, result.items),
      totalPages: result.totalPages,
    });
  });
}
