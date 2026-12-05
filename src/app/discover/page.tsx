import { Suspense } from "react";
import { DiscoverFilters } from "@/components/discover-filters";
import { PosterGrid, PosterGridSkeleton } from "@/components/poster-card";
import { EmptyState, PageHeader, Pagination, pageParam, param } from "@/components/ui";
import { DECADES, SORTS, discoverHref, type DiscoverState } from "@/lib/discover";
import { findSubgenre, subgenresOf } from "@/lib/subgenres";
import { discoverTitles, getGenres } from "@/lib/tmdb-browse";

export const metadata = { title: "Discover" };

export default function DiscoverPage({ searchParams }: PageProps<"/discover">) {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Discover" />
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
  // A subgenre only counts under its own parent genre (TV and movies differ).
  const subFound = findSubgenre(mediaType, param(sp.sub));
  const sub = genre && subFound?.query.parent === genre ? subFound.slug : undefined;
  const decadeRaw = Number(param(sp.decade));
  const decade = DECADES.includes(decadeRaw) ? decadeRaw : undefined;
  const sort = SORTS.find((s) => s.value === param(sp.sort))?.value ?? "popular";
  const page = pageParam(sp.page);
  const state: DiscoverState = { type: mediaType, genre, sub, decade, sort };

  const result = await discoverTitles({ mediaType, genre, sub, decade, sort, page }).catch(() => null);

  return (
    <>
      <DiscoverFilters
        state={state}
        genres={genres.map((g) => ({
          id: g.id,
          name: g.name,
          subs: subgenresOf(mediaType, g.id).map((s) => ({ slug: s.slug, label: s.label })),
        }))}
      />
      {!result ? (
        <EmptyState title="Couldn't load titles right now">Please try again in a minute.</EmptyState>
      ) : result.items.length === 0 ? (
        <EmptyState title="Nothing matches those filters">Try a different genre, subgenre or decade.</EmptyState>
      ) : (
        <>
          <PosterGrid titles={result.items} />
          <Pagination page={page} totalPages={result.totalPages} hrefFor={(p) => discoverHref(state, p)} />
        </>
      )}
    </>
  );
}
