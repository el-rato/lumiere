import { Suspense, ViewTransition } from "react";
import { parseTmdbId, TitlePage, TitlePageSkeleton } from "@/components/title-page";

/** TV show page. `id` is the TMDB TV id (titles are keyed by media type + TMDB id). */
export default function TvPage({ params }: PageProps<"/tv/[id]">) {
  return (
    <Suspense
      fallback={
        <ViewTransition exit="fade-out" default="none">
          <TitlePageSkeleton />
        </ViewTransition>
      }
    >
      <ViewTransition enter="rise-in" default="none">
        <Body params={params} />
      </ViewTransition>
    </Suspense>
  );
}

async function Body({ params }: Pick<PageProps<"/tv/[id]">, "params">) {
  const { id } = await params;
  return <TitlePage mediaType="tv" tmdbId={parseTmdbId(id)} />;
}
