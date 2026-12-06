import { cacheLife } from "next/cache";
import Link from "next/link";
import { Suspense } from "react";
import { Poster, titleHref, UnreleasedTag } from "@/components/poster-card";
import { EmptyState, PageHeader, Pagination, RankNumber, TabLinks, pageParam, param } from "@/components/ui";
import { RankingFilters } from "@/components/ranking-filters";
import { rankingHref } from "@/lib/ranking-href";
import { getRanking } from "@/lib/tmdb-browse";
import { fallbackDescription } from "@/lib/titles/describe";
import type { ExtRating } from "@/lib/titles/ext-rating";
import { isUnreleased } from "@/lib/titles/release";
import { getRankedTitles, getRankingGenres, RANKING_PAGE_SIZE, withWorldScores, type RankedTitle } from "@/lib/titles/rankings";

export const metadata = { title: "Rankings" };

// Top lists are our own (database, see src/lib/titles/rankings.ts); the other two are live from TMDB.
const LISTS = [
  { value: "top_movies", label: "Top Movies", ours: "movie" },
  { value: "top_tv", label: "Top TV", ours: "tv" },
  { value: "popular", label: "Most Popular", ours: null },
  { value: "airing", label: "Airing Now", ours: null },
] as const;
type ListValue = (typeof LISTS)[number]["value"];

async function getToday() {
  "use cache";
  cacheLife("hours");
  return new Date().toISOString().slice(0, 10);
}

export default function RankingsPage({ searchParams }: PageProps<"/rankings">) {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Rankings" />
      <Suspense fallback={<RankSkeleton />}>
        <RankingBody searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function RankingBody({ searchParams }: Pick<PageProps<"/rankings">, "searchParams">) {
  const sp = await searchParams;
  const current = LISTS.find((l) => l.value === param(sp.list)) ?? LISTS[0];
  const tabs = (
    <TabLinks
      label="Ranking lists"
      tabs={LISTS.map((l) => ({ href: rankingHref({ list: l.value }), label: l.label, active: l.value === current.value }))}
    />
  );
  if (current.ours) {
    const genre = Number(param(sp.genre)) || undefined;
    const decade = Number(param(sp.decade)) || undefined;
    return (
      <>
        {tabs}
        <OurRanking list={current.value} mediaType={current.ours} genre={genre} decade={decade} page={pageParam(sp.page, 250)} />
      </>
    );
  }
  return (
    <>
      {tabs}
      <TmdbRanking list={current.value} page={pageParam(sp.page, 50)} />
    </>
  );
}

const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });

async function OurRanking({
  list,
  mediaType,
  genre,
  decade,
  page,
}: {
  list: ListValue;
  mediaType: "movie" | "tv";
  genre?: number;
  decade?: number;
  page: number;
}) {
  const [res, genres] = await Promise.all([
    getRankedTitles({ mediaType, genre, decade, page }).catch(() => null),
    getRankingGenres(mediaType).catch(() => []),
  ]);
  const state = { list, genre, decade };
  const genreName = new Map(genres.map((g) => [g.id, g.name]));

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <RankingFilters state={state} genres={genres} />
        <details className="group relative text-sm">
          <summary className="cursor-pointer list-none rounded-lg px-2 py-1 font-semibold text-muted hover:text-text">
            How it&apos;s ranked
          </summary>
          <p className="absolute right-0 z-20 mt-2 w-72 rounded-xl border border-line bg-surface p-3 text-muted shadow-xl">
            A blend of audience scores from IMDb, TMDB, Rotten Tomatoes and Letterboxd. As people here rate a title, their
            scores count more and more.
          </p>
        </details>
      </div>
      {!res ? (
        <EmptyState title="Couldn't load this ranking">Please try again in a minute.</EmptyState>
      ) : res.items.length === 0 ? (
        <EmptyState title="Nothing ranked here yet" />
      ) : (
        <>
          <ol className="flex flex-col gap-2">
            {res.items.map((t, i) => (
              <li key={`${t.mediaType}:${t.tmdbId}`}>
                <OurRow
                  title={t}
                  rank={(page - 1) * RANKING_PAGE_SIZE + i + 1}
                  genres={t.genreIds.map((g) => genreName.get(g)).filter(Boolean).slice(0, 2) as string[]}
                />
              </li>
            ))}
          </ol>
          <Pagination page={page} totalPages={res.totalPages} hrefFor={(p) => rankingHref(state, p)} />
        </>
      )}
    </>
  );
}

function pick(ratings: ExtRating[] | null, source: string) {
  return ratings?.find((r) => r.source === source)?.value ?? null;
}

function OurRow({ title: t, rank, genres }: { title: RankedTitle; rank: number; genres: string[] }) {
  const imdb = pick(t.extRatings, "imdb");
  const rt = pick(t.extRatings, "tomatoes");
  const meta = pick(t.extRatings, "metacritic");
  const letterboxd = pick(t.extRatings, "letterboxd");
  return (
    <Link
      href={titleHref(t)}
      className="group flex items-center gap-4 rounded-2xl border border-line bg-surface p-3 transition-colors hover:border-accent"
    >
      <RankNumber rank={rank} size="lg" />
      <Poster path={t.posterPath} name={t.name} sizes="64px" className="w-14 shrink-0 sm:w-16" />
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <span className="truncate text-lg font-bold group-hover:underline">{t.name}</span>
        <span className="truncate text-sm text-muted">{[t.year ?? "TBA", ...genres].join(" · ")}</span>
        <span className="flex flex-wrap gap-1.5 text-xs font-bold">
          {imdb !== null && (
            <span className="rounded-md bg-[#f5c518] px-1.5 py-0.5 text-black">
              IMDb {imdb.toFixed(1)}
            </span>
          )}
          {rt !== null && (
            <span className={`rounded-md px-1.5 py-0.5 ${rt >= 60 ? "bg-[#fa320a]/15 text-[#ff6a45]" : "bg-[#7fb800]/15 text-[#9ad21a]"}`}>
              RT {Math.round(rt)}%
            </span>
          )}
          {meta !== null && <span className="rounded-md bg-surface-2 px-1.5 py-0.5 text-muted">Metascore {Math.round(meta)}</span>}
          {letterboxd !== null && (
            <span className="rounded-md bg-surface-2 px-1.5 py-0.5 text-muted">Letterboxd {letterboxd.toFixed(1)}/5</span>
          )}
        </span>
      </div>
      <div className="flex shrink-0 flex-col items-end" title="Lumiere score, out of 10">
        <span className="text-2xl font-extrabold tabular-nums">{(t.score / 10).toFixed(1)}</span>
        <span className="text-xs text-muted">
          {t.scoredCount > 0 ? `${compact.format(t.scoredCount)} rated here` : t.members > 0 ? `${compact.format(t.members)} on lists` : "out of 10"}
        </span>
      </div>
    </Link>
  );
}

async function TmdbRanking({ list, page }: { list: "popular" | "airing" | ListValue; page: number }) {
  const tmdb = await getRanking(list as "popular" | "airing", page).catch(() => null);
  const res = tmdb && { ...tmdb, items: await withWorldScores(tmdb.items) };
  const today = await getToday();
  return (
    <>
      {!res ? (
        <EmptyState title="Couldn't load this ranking">Please try again in a minute.</EmptyState>
      ) : (
        <>
          <ol className="flex flex-col gap-2">
            {res.items.map((t, i) => {
              const rank = (page - 1) * RANKING_PAGE_SIZE + i + 1;
              return (
                <li key={`${t.mediaType}:${t.tmdbId}`}>
                  <Link
                    href={titleHref(t)}
                    className="group flex items-center gap-4 rounded-2xl border border-line bg-surface p-3 transition-colors hover:border-accent"
                  >
                    <RankNumber rank={rank} size="lg" />
                    <Poster path={t.posterPath} name={t.name} sizes="64px" className="w-14 shrink-0 sm:w-16" />
                    <div className="flex min-w-0 flex-1 flex-col gap-1">
                      <span className="truncate text-lg font-bold group-hover:underline">{t.name}</span>
                      <span className="text-sm text-muted">
                        {t.year ?? "TBA"} · {t.mediaType === "movie" ? "Movie" : "TV"}
                      </span>
                      <p className="line-clamp-1 hidden text-sm text-muted sm:block">
                        {t.overview ||
                          fallbackDescription({
                            mediaType: t.mediaType,
                            originalLanguage: t.originalLanguage,
                            genres: [],
                            releaseDate: t.releaseDate,
                            year: t.year,
                            today,
                          })}
                      </p>
                    </div>
                    {isUnreleased(t, today) ? (
                      <UnreleasedTag className="shrink-0" />
                    ) : (
                      <div className="flex shrink-0 flex-col items-end">
                        <span className="text-xl font-extrabold">{t.voteAverage > 0 ? `★ ${t.voteAverage.toFixed(1)}` : "New"}</span>
                        {t.voteCount > 0 && <span className="text-xs text-muted">{t.voteCount.toLocaleString("en-US")} votes</span>}
                      </div>
                    )}
                  </Link>
                </li>
              );
            })}
          </ol>
          <Pagination page={page} totalPages={res.totalPages} hrefFor={(p) => rankingHref({ list }, p)} />
        </>
      )}
    </>
  );
}

function RankSkeleton() {
  return (
    <div className="flex flex-col gap-2" aria-busy="true">
      {Array.from({ length: 8 }, (_, i) => (
        <div key={i} className="h-24 animate-pulse rounded-2xl bg-surface" />
      ))}
      <span className="sr-only">Loading…</span>
    </div>
  );
}
