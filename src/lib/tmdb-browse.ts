import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { tmdbFetch, type MediaType } from "@/lib/tmdb";
import type { TmdbGenre, TmdbPage } from "@/lib/tmdb-types";

/**
 * Browsing data straight from TMDB: search, discover, ranking lists and the
 * extras on a title page (cast, where to watch, similar). Every function here
 * is wrapped in "use cache", so TMDB is asked at most once per cache period
 * for the same input, never on every page view. Title details themselves are
 * saved to our database by src/lib/titles/import.ts.
 */

export type BrowseItem = {
  mediaType: MediaType;
  tmdbId: number;
  name: string;
  year: number | null;
  posterPath: string | null;
  backdropPath: string | null;
  overview: string;
  originalLanguage: string | null;
  releaseDate: string | null;
  voteAverage: number;
  voteCount: number;
};

type RawItem = {
  id: number;
  media_type?: string;
  title?: string;
  name?: string;
  release_date?: string;
  first_air_date?: string;
  poster_path: string | null;
  backdrop_path?: string | null;
  overview?: string;
  original_language?: string;
  vote_average?: number;
  vote_count?: number;
  adult?: boolean;
};

function toItem(r: RawItem, fallbackType?: MediaType): BrowseItem | null {
  const mediaType = (r.media_type ?? fallbackType) as MediaType | undefined;
  if (mediaType !== "movie" && mediaType !== "tv") return null;
  if (r.adult) return null;
  const date = r.release_date || r.first_air_date;
  return {
    mediaType,
    tmdbId: r.id,
    name: r.title ?? r.name ?? "Untitled",
    year: date ? Number(date.slice(0, 4)) || null : null,
    posterPath: r.poster_path,
    backdropPath: r.backdrop_path ?? null,
    overview: r.overview ?? "",
    originalLanguage: r.original_language ?? null,
    releaseDate: date || null,
    voteAverage: r.vote_average ?? 0,
    voteCount: r.vote_count ?? 0,
  };
}

const items = (results: RawItem[], type?: MediaType) =>
  results.map((r) => toItem(r, type)).filter((x): x is BrowseItem => x !== null);

// ---------------------------------------------------------------------------

export async function searchTitles(query: string, page = 1) {
  "use cache";
  cacheLife("hours");
  const res = await tmdbFetch<TmdbPage<RawItem & { known_for_department?: string; profile_path?: string | null }>>(
    "/search/multi",
    { query, page, include_adult: "false" },
  );
  const people = res.results
    .filter((r) => r.media_type === "person")
    .slice(0, 8)
    .map((p) => ({ id: p.id, name: p.name ?? "", department: p.known_for_department ?? "", profilePath: p.profile_path ?? null }));
  return { titles: items(res.results), people, totalPages: res.total_pages };
}

export async function getGenres(mediaType: MediaType) {
  "use cache";
  cacheLife("weeks");
  const res = await tmdbFetch<{ genres: TmdbGenre[] }>(`/genre/${mediaType}/list`);
  return res.genres;
}

export type DiscoverFilters = {
  mediaType: MediaType;
  genre?: number;
  decade?: number;
  sort: "popular" | "top" | "new";
  page: number;
};

/**
 * The "Most popular" view rotates once a day (UTC): the first DAILY_POOL_PAGES
 * pages are a shuffle of that many TMDB pages of popular titles, reshuffled
 * with a new seed each day, so page 1 shows a different mix every day. Later
 * pages follow TMDB's order. "Highest rated" and "Newest" keep their order.
 */
const DAILY_POOL_PAGES = 10;

export async function discoverTitles(f: DiscoverFilters) {
  const day = new Date().toISOString().slice(0, 10);
  if (f.sort === "popular" && f.page <= DAILY_POOL_PAGES) {
    const pool = await dailyDiscoverPool({ mediaType: f.mediaType, genre: f.genre, decade: f.decade }, day);
    const poolPages = Math.ceil(pool.items.length / 20);
    if (f.page <= poolPages) {
      return {
        items: pool.items.slice((f.page - 1) * 20, f.page * 20),
        totalPages: Math.max(pool.totalPages, poolPages),
      };
    }
  }
  return discoverPage(f, day);
}

type DiscoverQuery = Omit<DiscoverFilters, "page">;

function discoverParams(f: DiscoverQuery, page: number, day: string) {
  const dateField = f.mediaType === "movie" ? "primary_release_date" : "first_air_date";
  const params: Record<string, string | number | undefined> = {
    page,
    include_adult: "false",
    with_genres: f.genre,
    sort_by: f.sort === "top" ? "vote_average.desc" : f.sort === "new" ? `${dateField}.desc` : "popularity.desc",
    "vote_count.gte": f.sort === "top" ? 500 : f.sort === "new" ? 20 : 50,
    [`${dateField}.lte`]: day,
  };
  if (f.decade) {
    const end = `${f.decade + 9}-12-31`;
    params[`${dateField}.gte`] = `${f.decade}-01-01`;
    params[`${dateField}.lte`] = end < day ? end : day;
  }
  return params;
}

async function discoverPage(f: DiscoverFilters, day: string) {
  "use cache";
  cacheLife("hours");
  const res = await tmdbFetch<TmdbPage<RawItem>>(`/discover/${f.mediaType}`, discoverParams(f, f.page, day));
  return { items: items(res.results, f.mediaType), totalPages: Math.min(res.total_pages, 500) };
}

/** One day's shuffled pool of popular titles. `day` is part of the cache key, so it changes daily. */
async function dailyDiscoverPool(f: Omit<DiscoverQuery, "sort">, day: string) {
  "use cache";
  cacheLife("days");
  const q: DiscoverQuery = { ...f, sort: "popular" };
  const path = `/discover/${f.mediaType}`;
  const first = await tmdbFetch<TmdbPage<RawItem>>(path, discoverParams(q, 1, day));
  const pages = Math.min(first.total_pages, DAILY_POOL_PAGES);
  const rest = await Promise.all(
    Array.from({ length: pages - 1 }, (_, i) =>
      tmdbFetch<TmdbPage<RawItem>>(path, discoverParams(q, i + 2, day)).catch(() => null),
    ),
  );
  const seen = new Set<number>();
  const pool = [first, ...rest]
    .flatMap((p) => (p ? items(p.results, f.mediaType) : []))
    .filter((it) => !seen.has(it.tmdbId) && seen.add(it.tmdbId));
  shuffle(pool, seededRandom(`${day}:${f.mediaType}:${f.genre ?? ""}:${f.decade ?? ""}`));
  return { items: pool, totalPages: Math.min(first.total_pages, 500) };
}

/** Small deterministic PRNG (mulberry32) seeded from a string, so a day's order is the same for everyone. */
function seededRandom(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(arr: T[], rand: () => number) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
}

export type RankingList = "top_movies" | "top_tv" | "popular" | "airing";

// "Top" lists only count titles with plenty of votes, so a new show with a few
// hundred perfect scores doesn't jump to #1.
const RANKING_SOURCES: Record<RankingList, { path: string; type?: MediaType; params?: Record<string, string | number> }> = {
  top_movies: { path: "/discover/movie", type: "movie", params: { sort_by: "vote_average.desc", "vote_count.gte": 5000 } },
  top_tv: { path: "/discover/tv", type: "tv", params: { sort_by: "vote_average.desc", "vote_count.gte": 3000 } },
  popular: { path: "/trending/all/week" },
  airing: { path: "/tv/on_the_air", type: "tv" },
};

export async function getRanking(list: RankingList, page = 1) {
  "use cache";
  cacheLife("hours");
  const source = RANKING_SOURCES[list];
  const res = await tmdbFetch<TmdbPage<RawItem>>(source.path, { ...source.params, include_adult: "false", page });
  return { items: items(res.results, source.type), totalPages: Math.min(res.total_pages, 50) };
}

export async function getHomeRow(row: "popular_movies" | "popular_tv" | "now_playing") {
  "use cache";
  cacheLife("hours");
  const path = row === "popular_movies" ? "/movie/popular" : row === "popular_tv" ? "/tv/popular" : "/movie/now_playing";
  const res = await tmdbFetch<TmdbPage<RawItem>>(path);
  return items(res.results, row === "popular_tv" ? "tv" : "movie");
}

// ---------------------------------------------------------------------------
// Title page extras
// ---------------------------------------------------------------------------

export type TitleExtras = {
  cast: { id: number; name: string; character: string; profilePath: string | null }[];
  providers: { link: string | null; stream: Provider[]; rent: Provider[]; buy: Provider[] } | null;
  similar: BrowseItem[];
  trailerKey: string | null;
  tagline: string | null;
  /** TMDB's average (0-10) and how many votes it's based on. */
  rating: { average: number; votes: number } | null;
};
type Provider = { id: number; name: string; logoPath: string | null };
type RawProvider = { provider_id: number; provider_name: string; logo_path: string | null };

export async function getTitleExtras(mediaType: MediaType, tmdbId: number, region: string): Promise<TitleExtras> {
  "use cache";
  cacheLife("days");
  cacheTag(`title-extras:${mediaType}:${tmdbId}`);
  const res = await tmdbFetch<{
    tagline?: string;
    vote_average?: number;
    vote_count?: number;
    credits?: { cast: { id: number; name: string; character?: string; profile_path: string | null; order: number }[] };
    aggregate_credits?: {
      cast: { id: number; name: string; roles?: { character: string }[]; profile_path: string | null; order: number }[];
    };
    "watch/providers"?: {
      results: Record<string, { link?: string; flatrate?: RawProvider[]; rent?: RawProvider[]; buy?: RawProvider[] }>;
    };
    recommendations?: { results: RawItem[] };
    videos?: { results: { key: string; site: string; type: string; official: boolean }[] };
  }>(`/${mediaType}/${tmdbId}`, {
    append_to_response: `${mediaType === "tv" ? "aggregate_credits" : "credits"},watch/providers,recommendations,videos`,
  });

  const rawCast =
    mediaType === "tv"
      ? (res.aggregate_credits?.cast ?? []).map((c) => ({ ...c, character: c.roles?.[0]?.character ?? "" }))
      : (res.credits?.cast ?? []).map((c) => ({ ...c, character: c.character ?? "" }));
  const cast = rawCast
    .toSorted((a, b) => a.order - b.order)
    .slice(0, 18)
    .map((c) => ({ id: c.id, name: c.name, character: c.character, profilePath: c.profile_path }));

  const p = res["watch/providers"]?.results[region];
  const mapP = (list?: RawProvider[]) =>
    (list ?? []).map((x) => ({ id: x.provider_id, name: x.provider_name, logoPath: x.logo_path }));
  const providers = p ? { link: p.link ?? null, stream: mapP(p.flatrate), rent: mapP(p.rent), buy: mapP(p.buy) } : null;

  const videos = res.videos?.results ?? [];
  const trailer =
    videos.find((v) => v.site === "YouTube" && v.type === "Trailer" && v.official) ??
    videos.find((v) => v.site === "YouTube" && v.type === "Trailer");

  return {
    cast,
    providers,
    similar: items(res.recommendations?.results ?? [], mediaType).slice(0, 20),
    trailerKey: trailer?.key ?? null,
    tagline: res.tagline?.trim() || null,
    rating: res.vote_count && res.vote_average ? { average: res.vote_average, votes: res.vote_count } : null,
  };
}
