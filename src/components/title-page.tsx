import Image from "next/image";
import { notFound } from "next/navigation";
import { after } from "next/server";
import { getGenreNames, getOrImportTitle, getSeasons, refreshIfStale } from "@/lib/titles/import";
import { tmdbImage } from "@/lib/tmdb-image";

function formatRuntime(minutes: number | null) {
  if (!minutes) return null;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h ? `${h}h ${m}m` : `${m}m`;
}

/** Parses a TMDB id from the URL; anything else is a 404. */
export function parseTmdbId(raw: string) {
  if (!/^\d{1,9}$/.test(raw)) notFound();
  return Number(raw);
}

/** Shared movie / TV page. Reads our database; imports from TMDB only on a title's first view. */
export async function TitlePage({ mediaType, tmdbId }: { mediaType: "movie" | "tv"; tmdbId: number }) {
  const title = await getOrImportTitle(mediaType, tmdbId);
  if (!title || title.adult) notFound();

  // Keep the page fast: refresh old data from TMDB after the response is sent.
  after(() => refreshIfStale(title));

  const [genres, seasons] = await Promise.all([
    getGenreNames(title.genreIds),
    mediaType === "tv" ? getSeasons(title.id) : Promise.resolve([]),
  ]);
  const mainSeasons = seasons.filter((s) => s.seasonNumber > 0);
  const specials = seasons.find((s) => s.seasonNumber === 0);

  const facts = [
    title.year ?? "TBA",
    mediaType === "movie" ? "Movie" : "TV",
    mediaType === "movie"
      ? formatRuntime(title.runtime)
      : title.numberOfSeasons
        ? `${title.numberOfSeasons} season${title.numberOfSeasons === 1 ? "" : "s"}`
        : null,
    mediaType === "tv" ? (title.tvStatus === "airing" ? "Airing" : "Ended") : null,
  ].filter(Boolean);

  const poster = tmdbImage(title.posterPath, "w500");
  const backdrop = tmdbImage(title.backdropPath, "w1280");

  return (
    <article className="flex flex-col gap-8">
      <div className="relative -mx-4 -mt-6 overflow-hidden sm:-mx-6">
        {backdrop && (
          <Image src={backdrop} alt="" fill priority sizes="100vw" className="object-cover opacity-25" />
        )}
        <div className="relative flex flex-col gap-6 bg-gradient-to-t from-bg via-bg/80 to-transparent px-4 pt-10 pb-6 sm:flex-row sm:px-6">
          <div className="relative aspect-[2/3] w-40 shrink-0 overflow-hidden rounded-xl border border-line bg-surface-2 sm:w-56">
            {poster && <Image src={poster} alt={`${title.name} poster`} fill priority sizes="224px" className="object-cover" />}
          </div>
          <div className="flex flex-col justify-end gap-3">
            <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">{title.name}</h1>
            <p className="text-muted">{facts.join(" · ")}</p>
            {genres.length > 0 && (
              <ul className="flex flex-wrap gap-2" aria-label="Genres">
                {genres.map((g) => (
                  <li key={g} className="rounded-full border border-line px-3 py-1 text-sm">
                    {g}
                  </li>
                ))}
              </ul>
            )}
            <p className="rounded-xl border border-dashed border-line px-3 py-2 text-sm text-muted">
              Status, score{mediaType === "tv" ? ", +1 episode" : ""} and add-to-watchlist go here next.
            </p>
          </div>
        </div>
      </div>

      <nav aria-label="Sections" className="sticky top-16 z-20 -mx-4 flex gap-4 border-b border-line bg-bg/95 px-4 py-2 text-sm font-semibold backdrop-blur sm:-mx-6 sm:px-6">
        <a href="#overview" className="text-muted hover:text-text">
          Overview
        </a>
        {mediaType === "tv" && mainSeasons.length > 0 && (
          <a href="#seasons" className="text-muted hover:text-text">
            Seasons
          </a>
        )}
      </nav>

      <section id="overview" aria-labelledby="h-overview" className="flex max-w-3xl scroll-mt-32 flex-col gap-2">
        <h2 id="h-overview" className="text-xl font-bold">
          Overview
        </h2>
        <p className="leading-relaxed">{title.overview ?? "No overview yet."}</p>
      </section>

      {mediaType === "tv" && mainSeasons.length > 0 && (
        <section id="seasons" aria-labelledby="h-seasons" className="flex scroll-mt-32 flex-col gap-3">
          <h2 id="h-seasons" className="text-xl font-bold">
            Seasons
          </h2>
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {mainSeasons.map((s) => (
              <li key={s.id} className="flex items-center justify-between rounded-xl border border-line bg-surface px-4 py-3">
                <span className="font-semibold">{s.name ?? `Season ${s.seasonNumber}`}</span>
                <span className="text-sm text-muted">
                  {s.episodeCount} episode{s.episodeCount === 1 ? "" : "s"}
                  {s.airDate ? ` · ${s.airDate.slice(0, 4)}` : ""}
                </span>
              </li>
            ))}
          </ul>
          {specials && specials.episodeCount > 0 && (
            <p className="text-sm text-muted">Plus {specials.episodeCount} specials (not counted in progress).</p>
          )}
        </section>
      )}
    </article>
  );
}

export function TitlePageSkeleton() {
  return (
    <div className="flex flex-col gap-6 sm:flex-row" aria-busy="true">
      <div className="aspect-[2/3] w-40 animate-pulse rounded-xl bg-surface-2 sm:w-56" />
      <div className="flex flex-1 flex-col justify-end gap-3">
        <div className="h-9 w-2/3 animate-pulse rounded bg-surface-2" />
        <div className="h-5 w-1/3 animate-pulse rounded bg-surface-2" />
      </div>
      <span className="sr-only">Loading…</span>
    </div>
  );
}
