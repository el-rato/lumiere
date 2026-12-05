import { Suspense } from "react";
import { PosterGrid, PosterGridSkeleton } from "@/components/poster-card";
import { getListTitles } from "@/lib/titles/import";

export default function HomePage() {
  return (
    <div className="flex flex-col gap-10">
      <section aria-labelledby="h-continue" className="flex flex-col gap-3">
        <h2 id="h-continue" className="text-xl font-bold">
          Continue watching
        </h2>
        <p className="rounded-2xl border border-dashed border-line bg-surface p-6 text-muted">
          Shows you&apos;re watching will appear here with a +1 episode button.
        </p>
      </section>

      <section aria-labelledby="h-trending" className="flex flex-col gap-3">
        <h2 id="h-trending" className="text-xl font-bold">
          Trending this week
        </h2>
        <Suspense fallback={<PosterGridSkeleton />}>
          <Trending />
        </Suspense>
      </section>
    </div>
  );
}

async function Trending() {
  const titles = await getListTitles("trending_week", 18);
  if (titles.length === 0) {
    return (
      <p className="rounded-2xl border border-dashed border-line bg-surface p-6 text-muted">
        Nothing here yet. Run the <code>import-lists</code> job to load trending titles from TMDB.
      </p>
    );
  }
  return <PosterGrid titles={titles} />;
}
