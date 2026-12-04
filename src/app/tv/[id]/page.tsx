import { Suspense } from "react";
import { PagePlaceholder } from "@/components/page-placeholder";

/** TV show page. `id` is the TMDB TV id (titles are keyed by media type + TMDB id). */
export default function TvPage({ params }: PageProps<"/tv/[id]">) {
  return (
    <Suspense fallback={<PagePlaceholder title="TV show" />}>
      <Body params={params} />
    </Suspense>
  );
}

async function Body({ params }: Pick<PageProps<"/tv/[id]">, "params">) {
  const { id } = await params;
  return (
    <PagePlaceholder title={`TV show #${id}`}>
      Overview · Episodes · Cast · Where to watch · Reviews · Similar, with status / score / +1 episode always visible.
    </PagePlaceholder>
  );
}
