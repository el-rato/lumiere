import { cacheLife } from "next/cache";
import Link from "next/link";
import { Suspense } from "react";
import { Poster, titleHref } from "@/components/poster-card";
import { EmptyState, PageHeader, Pagination, TabLinks, pageParam, param } from "@/components/ui";
import { getRanking, type RankingList } from "@/lib/tmdb-browse";
import { fallbackDescription } from "@/lib/titles/describe";

export const metadata = { title: "Rankings" };

const LISTS: { value: RankingList; label: string; blurb: string }[] = [
  { value: "top_movies", label: "Top Movies", blurb: "The highest-rated movies of all time." },
  { value: "top_tv", label: "Top TV", blurb: "The highest-rated shows of all time." },
  { value: "popular", label: "Most Popular", blurb: "What everyone is watching this week." },
  { value: "airing", label: "Airing Now", blurb: "Shows with new episodes this week." },
];
const PER_PAGE = 20;

async function getToday() {
  "use cache";
  cacheLife("hours");
  return new Date().toISOString().slice(0, 10);
}

export default function RankingsPage({ searchParams }: PageProps<"/rankings">) {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Rankings" subtitle="Ratings from TMDB for now; our own community scores will take over as people rate." />
      <Suspense fallback={<RankSkeleton />}>
        <RankingBody searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function RankingBody({ searchParams }: Pick<PageProps<"/rankings">, "searchParams">) {
  const sp = await searchParams;
  const current = LISTS.find((l) => l.value === param(sp.list)) ?? LISTS[0];
  const page = pageParam(sp.page, 50);
  const res = await getRanking(current.value, page).catch(() => null);
  const today = await getToday();
  const href = (list: RankingList, p = 1) => `/rankings?list=${list}${p > 1 ? `&page=${p}` : ""}`;

  return (
    <>
      <TabLinks
        label="Ranking lists"
        tabs={LISTS.map((l) => ({ href: href(l.value), label: l.label, active: l.value === current.value }))}
      />
      <p className="-mt-2 text-muted">{current.blurb}</p>
      {!res ? (
        <EmptyState title="Couldn't load this ranking">Please try again in a minute.</EmptyState>
      ) : (
        <>
          <ol className="flex flex-col gap-2">
            {res.items.map((t, i) => {
              const rank = (page - 1) * PER_PAGE + i + 1;
              return (
                <li key={`${t.mediaType}:${t.tmdbId}`}>
                  <Link
                    href={titleHref(t)}
                    className="group flex items-center gap-4 rounded-2xl border border-line bg-surface p-3 transition-colors hover:border-accent"
                  >
                    <span
                      className={`w-10 shrink-0 text-center text-2xl font-extrabold tabular-nums ${rank <= 3 ? "text-accent" : "text-muted"}`}
                    >
                      {rank}
                    </span>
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
                    <div className="flex shrink-0 flex-col items-end">
                      <span className="text-xl font-extrabold">{t.voteAverage > 0 ? `★ ${t.voteAverage.toFixed(1)}` : "New"}</span>
                      <span className="text-xs text-muted">{t.voteCount.toLocaleString("en-US")} votes</span>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ol>
          <Pagination page={page} totalPages={res.totalPages} hrefFor={(p) => href(current.value, p)} />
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
