import { Suspense } from "react";
import { parseTmdbId, TitlePage, TitlePageSkeleton } from "@/components/title-page";

/** Movie page. `id` is the TMDB movie id (titles are keyed by media type + TMDB id). */
export default function MoviePage({ params }: PageProps<"/movie/[id]">) {
  return (
    <Suspense fallback={<TitlePageSkeleton />}>
      <Body params={params} />
    </Suspense>
  );
}

async function Body({ params }: Pick<PageProps<"/movie/[id]">, "params">) {
  const { id } = await params;
  return <TitlePage mediaType="movie" tmdbId={parseTmdbId(id)} />;
}
