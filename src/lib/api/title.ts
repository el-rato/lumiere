import "server-only";
import { eq } from "drizzle-orm";
import { after } from "next/server";
import { db, schema } from "@/db";
import { getEntry, getWatchlists } from "@/lib/list/queries";
import { getReviews, getStatusBreakdown } from "@/lib/reviews";
import { totalEpisodes } from "@/lib/list/progress";
import { getTitleExtras } from "@/lib/tmdb-browse";
import { fallbackDescription, languageName } from "@/lib/titles/describe";
import { getGenreNames, getOrImportTitle, getSeasons, refreshIfStale } from "@/lib/titles/import";
import { refreshRatingsIfStale } from "@/lib/titles/ratings";
import { isUnreleased } from "@/lib/titles/release";
import { watchLink } from "@/lib/watch-links";
import { withEntries } from "./server";

/**
 * Cast, where to watch and similar titles come live from TMDB (cached for days). The website streams
 * them in after the page shows; the app gets one response, so don't hold it longer than this. The
 * request keeps going and fills the cache, so the next visit has them (extrasLoaded tells the app).
 */
const EXTRAS_WAIT_MS = 6_000;

function withinBudget<T>(promise: Promise<T>, ms: number): Promise<T | null> {
  return Promise.race([promise, new Promise<null>((resolve) => setTimeout(() => resolve(null), ms))]);
}

/** Everything the app's title screen shows, in one response. Same sources as src/components/title-page.tsx. */
export async function titleDetail(mediaType: "movie" | "tv", tmdbId: number, userId: string | null) {
  const title = await getOrImportTitle(mediaType, tmdbId);
  if (!title || title.adult) return null;

  // Refresh old data from TMDB after the response is sent, like the website.
  after(() => refreshIfStale(title));
  after(() => refreshRatingsIfStale(title));

  const [profile] = userId
    ? await db.select({ region: schema.profiles.region }).from(schema.profiles).where(eq(schema.profiles.id, userId)).limit(1)
    : [];
  const region = profile?.region ?? "US";

  const extrasRequest = getTitleExtras(mediaType, tmdbId, region).catch(() => null);
  after(() => extrasRequest); // Keep the function alive until it lands in the cache.

  const [genres, seasons, entry, watchlists, extras, stats, breakdown, reviews] = await Promise.all([
    getGenreNames(title.genreIds),
    mediaType === "tv" ? getSeasons(title.id) : Promise.resolve([]),
    userId ? getEntry(userId, title.id) : Promise.resolve(null),
    userId ? getWatchlists(userId, title.id) : Promise.resolve([]),
    withinBudget(extrasRequest, EXTRAS_WAIT_MS),
    db
      .select({ rank: schema.titleStats.rank, weightedScore: schema.titleStats.weightedScore, members: schema.titleStats.members })
      .from(schema.titleStats)
      .where(eq(schema.titleStats.titleId, title.id))
      .limit(1)
      .then((r) => r[0] ?? null)
      .catch(() => null),
    getStatusBreakdown(title.id),
    getReviews(title.id, userId),
  ]);

  const providers = extras?.providers;
  const linkFor = (p: { id: number; name: string; logoPath: string | null }) => ({
    ...p,
    href: watchLink(p.name, title.name, providers?.link ?? null),
  });

  const unreleased = isUnreleased(title);
  return {
    id: title.id,
    mediaType,
    tmdbId,
    name: title.name,
    year: title.year,
    releaseDate: title.releaseDate,
    posterPath: title.posterPath,
    backdropPath: title.backdropPath,
    genres,
    runtime: title.runtime,
    episodeRuntime: title.episodeRuntime,
    tvStatus: title.tvStatus,
    numberOfSeasons: title.numberOfSeasons,
    totalEpisodes: totalEpisodes(seasons),
    imdbId: title.imdbId,
    overview: title.overview
      ? { text: title.overview, language: title.overviewLanguage ? languageName(title.overviewLanguage) : null }
      : {
          text: fallbackDescription({
            mediaType,
            originalLanguage: title.originalLanguage,
            genres,
            releaseDate: title.releaseDate,
            year: title.year,
            today: new Date().toISOString().slice(0, 10),
          }),
          language: null,
        },
    tagline: extras?.tagline ?? null,
    trailerKey: extras?.trailerKey ?? null,
    // Not out yet: no scores (early ones are hype votes, not reviews).
    unreleased,
    ratings: unreleased ? [] : (title.extRatings ?? []),
    tmdbRating: unreleased ? null : (extras?.rating ?? null),
    rank: stats?.rank ?? null,
    score: !unreleased && stats?.weightedScore != null ? stats.weightedScore / 10 : null,
    seasons: seasons
      .filter((s) => s.seasonNumber > 0)
      .map((s) => ({ seasonNumber: s.seasonNumber, name: s.name, episodeCount: s.episodeCount, airDate: s.airDate })),
    region,
    providers: providers
      ? {
          link: providers.link,
          stream: providers.stream.map(linkFor),
          rent: providers.rent.map(linkFor),
          buy: providers.buy.map(linkFor),
        }
      : null,
    extrasLoaded: extras !== null,
    cast: extras?.cast ?? [],
    similar: await withEntries(userId, extras?.similar ?? []),
    entry,
    /** How many people have it on their list, by status (added in app 2.2). */
    breakdown,
    reviews,
    watchlists: watchlists.map((w) => ({ id: w.id, name: w.name, itemCount: w.itemCount, containsTitle: w.containsTitle })),
  };
}
