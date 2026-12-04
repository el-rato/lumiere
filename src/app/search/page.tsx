import { Suspense } from "react";
import { PagePlaceholder } from "@/components/page-placeholder";

export const metadata = { title: "Search" };

export default function SearchPage({ searchParams }: PageProps<"/search">) {
  return (
    <PagePlaceholder title="Search">
      <form action="/search" role="search" className="mb-4 flex gap-2">
        <label htmlFor="q" className="sr-only">
          Search movies, shows, people
        </label>
        <Suspense fallback={<SearchInput />}>
          <SearchInputFromParams searchParams={searchParams} />
        </Suspense>
        <button className="rounded-xl bg-accent px-4 font-bold text-accent-ink">Search</button>
      </form>
      Results grouped as Movies, TV, People, Users and Your lists.
    </PagePlaceholder>
  );
}

async function SearchInputFromParams({ searchParams }: Pick<PageProps<"/search">, "searchParams">) {
  const { q } = await searchParams;
  return <SearchInput defaultValue={typeof q === "string" ? q : ""} />;
}

function SearchInput({ defaultValue = "" }: { defaultValue?: string }) {
  return (
    <input
      id="q"
      name="q"
      type="search"
      defaultValue={defaultValue}
      placeholder="Search movies, shows, people…"
      className="min-h-11 flex-1 rounded-xl border border-line bg-bg px-3 text-text"
    />
  );
}
