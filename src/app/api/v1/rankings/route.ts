import type { NextRequest } from "next/server";
import { apiAuth, handle, intParam, json, withEntries } from "@/lib/api/server";
import { DECADES } from "@/lib/discover";
import { getRanking } from "@/lib/tmdb-browse";
import { getRankedTitles, getRankingGenres, RANKING_PAGE_SIZE, withWorldScores } from "@/lib/titles/rankings";
import { isUnreleased, todayIso, UNRELEASED_LABEL } from "@/lib/titles/release";

/** Rankings, same lists as src/app/rankings/page.tsx: our Top Movies / Top TV, and TMDB's Most Popular / Airing Now. */
const LISTS = [
  { value: "top_movies", label: "Top Movies", ours: "movie" },
  { value: "top_tv", label: "Top TV", ours: "tv" },
  { value: "popular", label: "Most Popular", ours: null },
  { value: "airing", label: "Airing Now", ours: null },
] as const;

const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });

export async function GET(request: NextRequest) {
  return handle(async () => {
    const sp = request.nextUrl.searchParams;
    const current = LISTS.find((l) => l.value === sp.get("list")) ?? LISTS[0];
    const auth = await apiAuth(request);
    const userId = auth?.user.id;
    const lists = LISTS.map(({ value, label }) => ({ value, label }));

    if (current.ours) {
      const page = intParam(sp.get("page"), { max: 250 }) ?? 1;
      const genre = intParam(sp.get("genre"));
      const decadeRaw = intParam(sp.get("decade"));
      const decade = decadeRaw && DECADES.includes(decadeRaw) ? decadeRaw : undefined;
      const [res, genres] = await Promise.all([
        getRankedTitles({ mediaType: current.ours, genre, decade, page }).catch(() => null),
        getRankingGenres(current.ours).catch(() => []),
      ]);
      if (!res) return json({ ok: false, reason: "error", message: "Couldn't load this ranking." }, 502);
      const genreName = new Map(genres.map((g) => [g.id, g.name]));
      const items = res.items.map((t, i) => ({
        rank: (page - 1) * RANKING_PAGE_SIZE + i + 1,
        mediaType: t.mediaType,
        tmdbId: t.tmdbId,
        name: t.name,
        year: t.year,
        posterPath: t.posterPath,
        backdropPath: t.backdropPath, // The app's artwork cards for the top three.
        genres: t.genreIds.map((g) => genreName.get(g)).filter((g): g is string => Boolean(g)).slice(0, 2),
        overview: null,
        score: t.score / 10,
        scoreNote:
          t.scoredCount > 0
            ? `${compact.format(t.scoredCount)} rated here`
            : t.members > 0
              ? `${compact.format(t.members)} on lists`
              : "out of 10",
        ratings: t.extRatings ?? [],
      }));
      return json({
        list: current.value,
        lists,
        ours: true,
        filters: { genres: genres.map((g) => ({ id: g.id, name: g.name })), decades: DECADES },
        items: await withEntries(userId, items),
        totalPages: res.totalPages,
      });
    }

    const page = intParam(sp.get("page"), { max: 50 }) ?? 1;
    const tmdb = await getRanking(current.value as "popular" | "airing", page).catch(() => null);
    if (!tmdb) return json({ ok: false, reason: "error", message: "Couldn't load this ranking." }, 502);
    const scored = await withWorldScores(tmdb.items);
    const today = todayIso();
    const items = scored.map((t, i) => {
      const unreleased = isUnreleased(t, today);
      return {
      rank: (page - 1) * RANKING_PAGE_SIZE + i + 1,
      mediaType: t.mediaType,
      tmdbId: t.tmdbId,
      name: t.name,
      year: t.year,
      posterPath: t.posterPath,
      backdropPath: t.backdropPath,
      genres: [t.mediaType === "movie" ? "Movie" : "TV"],
      overview: t.overview || null,
      releaseDate: t.releaseDate,
      score: !unreleased && t.voteAverage > 0 ? t.voteAverage : null,
      scoreNote: unreleased ? UNRELEASED_LABEL : t.voteCount > 0 ? `${t.voteCount.toLocaleString("en-US")} votes` : "New",
      ratings: [],
      };
    });
    return json({
      list: current.value,
      lists,
      ours: false,
      filters: null,
      items: await withEntries(userId, items),
      totalPages: tmdb.totalPages,
    });
  });
}
