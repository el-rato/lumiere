import Image from "next/image";
import { Suspense } from "react";
import { PosterGrid, PosterGridSkeleton, SectionHeading } from "@/components/poster-card";
import { EmptyState, PageHeader, Pagination, TabLinks, pageParam, param } from "@/components/ui";
import { searchTitles } from "@/lib/tmdb-browse";
import { tmdbImage } from "@/lib/tmdb-image";

export const metadata = { title: "Search" };

export default function SearchPage({ searchParams }: PageProps<"/search">) {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Search" />
      <form action="/search" role="search" className="flex gap-2">
        <label htmlFor="q" className="sr-only">
          Search movies, shows, people
        </label>
        <Suspense fallback={<SearchInput />}>
          <SearchInputFromParams searchParams={searchParams} />
        </Suspense>
        <button className="min-h-12 rounded-full bg-accent px-5 font-semibold text-accent-ink">Search</button>
      </form>
      <Suspense fallback={<PosterGridSkeleton />}>
        <Results searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function SearchInputFromParams({ searchParams }: Pick<PageProps<"/search">, "searchParams">) {
  const { q } = await searchParams;
  return <SearchInput defaultValue={param(q) ?? ""} />;
}

function SearchInput({ defaultValue = "" }: { defaultValue?: string }) {
  return (
    <input
      id="q"
      name="q"
      type="search"
      defaultValue={defaultValue}
      autoFocus={!defaultValue}
      placeholder="Search movies, shows, people…"
      className="min-h-12 flex-1 rounded-xl border border-line bg-surface px-4 text-lg"
    />
  );
}

type Filter = "all" | "movie" | "tv";

async function Results({ searchParams }: Pick<PageProps<"/search">, "searchParams">) {
  const sp = await searchParams;
  const q = (param(sp.q) ?? "").trim().slice(0, 100);
  if (!q) {
    return <EmptyState title="What are you looking for?">Type a movie, show or actor above.</EmptyState>;
  }
  const type: Filter = param(sp.type) === "movie" ? "movie" : param(sp.type) === "tv" ? "tv" : "all";
  const page = pageParam(sp.page);

  const res = await searchTitles(q, page).catch(() => null);
  if (!res) return <EmptyState title="Search isn't working right now">Please try again in a minute.</EmptyState>;

  const titles = type === "all" ? res.titles : res.titles.filter((t) => t.mediaType === type);
  const href = (t: Filter, p = 1) =>
    `/search?q=${encodeURIComponent(q)}${t === "all" ? "" : `&type=${t}`}${p > 1 ? `&page=${p}` : ""}`;

  return (
    <div className="flex flex-col gap-8">
      <TabLinks
        label="Result type"
        tabs={[
          { href: href("all"), label: "Everything", active: type === "all" },
          { href: href("movie"), label: "Movies", active: type === "movie" },
          { href: href("tv"), label: "TV shows", active: type === "tv" },
        ]}
      />
      {titles.length === 0 ? (
        <EmptyState title={`No results for “${q}”`}>Check the spelling or try fewer words.</EmptyState>
      ) : (
        <PosterGrid titles={titles} />
      )}

      {type === "all" && page === 1 && res.people.length > 0 && (
        <section aria-labelledby="h-people" className="flex flex-col gap-3">
          <SectionHeading id="h-people" title="People" />
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
            {res.people.map((p) => {
              const photo = tmdbImage(p.profilePath, "w185");
              return (
                <li key={p.id} className="flex flex-col items-center gap-2 text-center">
                  <div className="relative aspect-square w-24 overflow-hidden rounded-full bg-surface-2">
                    {photo && <Image src={photo} alt="" fill sizes="96px" className="object-cover" />}
                  </div>
                  <span className="text-sm font-semibold">{p.name}</span>
                  {p.department && <span className="-mt-2 text-xs text-muted">{p.department}</span>}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <Pagination page={page} totalPages={Math.min(res.totalPages, 20)} hrefFor={(p) => href(type, p)} />
    </div>
  );
}
