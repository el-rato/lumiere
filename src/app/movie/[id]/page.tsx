import { Suspense } from "react";
import { PagePlaceholder } from "@/components/page-placeholder";

/** Movie page. `id` is the TMDB movie id (titles are keyed by media type + TMDB id). */
export default function MoviePage({ params }: PageProps<"/movie/[id]">) {
  return (
    <Suspense fallback={<PagePlaceholder title="Movie" />}>
      <Body params={params} />
    </Suspense>
  );
}

async function Body({ params }: Pick<PageProps<"/movie/[id]">, "params">) {
  const { id } = await params;
  return (
    <PagePlaceholder title={`Movie #${id}`}>
      Overview · Cast · Where to watch · Reviews · Similar, with the status / score / add-to-watchlist bar always visible.
    </PagePlaceholder>
  );
}
