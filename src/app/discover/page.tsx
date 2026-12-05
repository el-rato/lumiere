import { Suspense } from "react";
import { DiscoverFilters } from "@/components/discover-filters";
import { PosterGrid, PosterGridSkeleton } from "@/components/poster-card";
import { EmptyState, PageHeader, Pagination, pageParam, param } from "@/components/ui";
import { DECADES, SORTS, discoverHref, type DiscoverState } from "@/lib/discover";
import { discoverTitles, getGenres } from "@/lib/tmdb-browse";

export const metadata = { title: "Discover" };

export default function DiscoverPage({ searchParams }: PageProps<"/discover">) {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Discover" subtitle="Pick a genre, an era, or just see what's popular." />
      <Suspense fallback={<PosterGridSkeleton count={18} />}>
        <DiscoverBody searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function DiscoverBody({ searchParams }: Pick<PageProps<"/discover">, "searchParams">) {
  const sp = await searchParams;
  const mediaType = param(sp.type) === "tv" ? "tv" : "movie";
  const genres = await getGenres(mediaType).catch(() => []);
  const genreId = Number(param(sp.genre));
  const genre = genres.some((g) => g.id === genreId) ? genreId : undefined;
  const decadeRaw = Number(param(sp.decade));
  const decade = DECADES.includes(decadeRaw) ? decadeRaw : undefined;
  const sort = SORTS.find((s) => s.value === param(sp.sort))?.value ?? "popular";
  const page = pageParam(sp.page);
  const state: DiscoverState = { type: mediaType, genre, decade, sort };

  const result = await discoverTitles({ mediaType, genre, decade, sort, page }).catch(() => null);

  return (
    <>
      <DiscoverFilters state={state} genres={genres.map((g) => ({ id: g.id, name: g.name }))} />
      {!result ? (
        <EmptyState title="Couldn't load titles right now">Please try again in a minute.</EmptyState>
      ) : result.items.length === 0 ? (
        <EmptyState title="Nothing matches those filters">Try a different genre or decade.</EmptyState>
      ) : (
        <>
          <PosterGrid titles={result.items} />
          <Pagination page={page} totalPages={result.totalPages} hrefFor={(p) => discoverHref(state, p)} />
        </>
      )}
    </>
  );
}
