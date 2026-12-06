import Image from "next/image";
import { notFound } from "next/navigation";
import { after } from "next/server";
import { Suspense, ViewTransition, type ReactNode } from "react";
import { getProfile } from "@/lib/auth";
import { getEntry, getWatchlists } from "@/lib/list/queries";
import { totalEpisodes } from "@/lib/list/progress";
import { getTitleExtras, type TitleExtras } from "@/lib/tmdb-browse";
import { tmdbImage } from "@/lib/tmdb-image";
import { fallbackDescription, formatLongDate, languageName } from "@/lib/titles/describe";
import { isUnreleased } from "@/lib/titles/release";
import { watchLink } from "@/lib/watch-links";
import type { ExtRating } from "@/lib/titles/ext-rating";
import { getGenreNames, getOrImportTitle, getSeasons, refreshIfStale } from "@/lib/titles/import";
import { ratingsLookupStarts, refreshRatingsIfStale } from "@/lib/titles/ratings";
import { SeasonList } from "./list/season-list";
import { TitleActions } from "./list/title-actions";
import { PosterGrid, PosterGridSkeleton, posterTransitionName, UnreleasedTag } from "./poster-card";
import { RefreshOnce } from "./refresh-once";
import { ReviewsPanel } from "./reviews";
import { ScoreChips } from "./score-chips";
import { Tabs, type Tab } from "./tabs";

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
  after(() => refreshRatingsIfStale(title));

  const profile = await getProfile();
  const [genres, seasons, entry, watchlists] = await Promise.all([
    getGenreNames(title.genreIds),
    mediaType === "tv" ? getSeasons(title.id) : Promise.resolve([]),
    profile ? getEntry(profile.id, title.id) : Promise.resolve(null),
    profile ? getWatchlists(profile.id, title.id) : Promise.resolve([]),
  ]);
  const episodeTotal = totalEpisodes(seasons);
  const region = profile?.region ?? "US";

  const facts = [
    title.year ?? "TBA",
    mediaType === "movie"
      ? formatRuntime(title.runtime)
      : title.numberOfSeasons
        ? `${title.numberOfSeasons} season${title.numberOfSeasons === 1 ? "" : "s"} · ${episodeTotal} episodes`
        : null,
    mediaType === "tv" ? (title.tvStatus === "airing" ? "Still airing" : "Ended") : null,
  ].filter(Boolean);

  const poster = tmdbImage(title.posterPath, "w500");
  const backdrop = tmdbImage(title.backdropPath, "w1280");
  const extras = getTitleExtras(mediaType, tmdbId, region).catch(() => null);
  const scoreTitle = { mediaType, tmdbId, name: title.name, imdbId: title.imdbId, extRatings: title.extRatings };
  // Outside scores are already saved on the title; TMDB's own arrives with the extras.
  // No scores yet: the lookup runs after this response, so ask for the page again once it's had time.
  // Not out yet: early scores are hype, not reviews, so show when it's out instead.
  const unreleased = isUnreleased(title);
  const refreshForScores = !unreleased && !title.extRatings?.length && ratingsLookupStarts(title);
  const scores = unreleased ? (
    <p className="flex flex-wrap items-center gap-2 text-sm text-muted">
      <UnreleasedTag />
      {title.releaseDate && <span>{mediaType === "movie" ? "Out" : "Starts"} {formatLongDate(title.releaseDate)}</span>}
    </p>
  ) : (
    <Suspense fallback={<ScoreChips title={scoreTitle} ratings={title.extRatings} />}>
      <Scores extras={extras} title={scoreTitle} />
    </Suspense>
  );

  const tabs: Tab[] = [
    ...(mediaType === "tv" && seasons.length
      ? [
          {
            id: "seasons",
            label: "Seasons",
            content: <SeasonList titleId={title.id} name={title.name} seasons={seasons} watched={entry?.episodesWatched ?? 0} />,
          },
        ]
      : []),
    {
      id: "watch",
      label: "Where to watch",
      content: (
        <Panel>
          <WatchPanel extras={extras} region={region} name={title.name} />
        </Panel>
      ),
    },
    {
      id: "cast",
      label: "Cast",
      content: (
        <Panel>
          <CastPanel extras={extras} />
        </Panel>
      ),
    },
    {
      id: "reviews",
      label: "Reviews",
      content: (
        <Panel>
          <ReviewsPanel
            titleId={title.id}
            mediaType={mediaType}
            name={title.name}
            viewerId={profile?.id ?? null}
            canReview={Boolean(profile?.username)}
          />
        </Panel>
      ),
    },
    {
      id: "similar",
      label: "More like this",
      content: (
        <Panel grid>
          <SimilarPanel extras={extras} />
        </Panel>
      ),
    },
  ];

  return (
    <article className="flex flex-col gap-8">
      {refreshForScores && <RefreshOnce />}
      <header className="relative z-30 -mt-6">
        {/* Full-bleed backdrop. Only it is clipped, so menus in the action bar can hang below the header. */}
        <div className="absolute inset-y-0 left-1/2 w-screen -translate-x-1/2 overflow-hidden" aria-hidden="true">
          {backdrop && (
            <Image src={backdrop} alt="" fill priority sizes="100vw" className="object-cover object-[center_25%] opacity-60 contrast-125 grayscale" />
          )}
          <div className="absolute inset-0 bg-gradient-to-r from-bg via-bg/80 to-bg/20" />
          <div className="absolute inset-0 bg-gradient-to-t from-bg via-bg/40 to-bg/60" />
        </div>

        <div className="relative grid grid-cols-[6.5rem_1fr] gap-x-4 gap-y-5 pt-8 pb-8 sm:grid-cols-[11rem_1fr] sm:gap-x-8 sm:pt-14 lg:grid-cols-[14rem_1fr] lg:pt-20 lg:pb-10">
          <ViewTransition name={posterTransitionName({ mediaType, tmdbId })} share="morph" default="none">
            <div className="relative aspect-[2/3] self-start overflow-hidden rounded-xl bg-surface-2 shadow-2xl shadow-black/60 ring-1 ring-white/10 sm:row-span-2">
              {poster && (
                <Image
                  src={poster}
                  alt={`${title.name} poster`}
                  fill
                  priority
                  sizes="(min-width: 1024px) 224px, (min-width: 640px) 176px, 104px"
                  className="object-cover"
                />
              )}
            </div>
          </ViewTransition>

          <div className="flex min-w-0 flex-col justify-end gap-2 sm:justify-start">
            <p className="text-xs font-semibold tracking-wider text-muted uppercase">
              {mediaType === "movie" ? "Movie" : "TV series"}
            </p>
            <h1 className="text-2xl leading-tight font-extrabold tracking-tight text-balance sm:text-4xl lg:text-5xl">
              {title.name}
            </h1>
            <p className="text-sm text-muted sm:text-base">{[...facts, ...genres.slice(0, 3)].join(" · ")}</p>
            <div className="mt-1 max-sm:hidden">{scores}</div>
          </div>

          <div className="col-span-2 flex max-w-3xl flex-col gap-5 sm:col-span-1 sm:col-start-2">
            <div className="sm:hidden">{scores}</div>
            <div className="flex flex-col gap-2">
              <Suspense fallback={null}>
                <Tagline extras={extras} />
              </Suspense>
              {title.overview ? (
                <>
                  <p lang={title.overviewLanguage ?? undefined} className="leading-relaxed text-text/90">
                    {title.overview}
                  </p>
                  {title.overviewLanguage && (
                    <p className="text-xs text-muted">
                      Shown in {languageName(title.overviewLanguage)}: there&apos;s no English description on TMDB yet.
                    </p>
                  )}
                </>
              ) : (
                <p className="leading-relaxed text-text/90">
                  {fallbackDescription({
                    mediaType,
                    originalLanguage: title.originalLanguage,
                    genres,
                    releaseDate: title.releaseDate,
                    year: title.year,
                    today: new Date().toISOString().slice(0, 10),
                  })}
                </p>
              )}
            </div>
            <TitleActions
              titleId={title.id}
              name={title.name}
              mediaType={mediaType}
              entry={entry}
              seasons={seasons}
              totalEpisodes={episodeTotal}
              watchlists={watchlists}
              signedIn={Boolean(profile)}
              extra={
                <Suspense fallback={null}>
                  <TrailerLink extras={extras} />
                </Suspense>
              }
            />
          </div>
        </div>
      </header>

      <Tabs label="About this title" tabs={tabs} className="-mt-6" />
    </article>
  );
}

type Extras = Promise<TitleExtras | null>;

function Panel({ children, grid = false }: { children: ReactNode; grid?: boolean }) {
  return <Suspense fallback={grid ? <PosterGridSkeleton count={6} /> : <PanelSkeleton />}>{children}</Suspense>;
}

function PanelSkeleton() {
  return (
    <div className="flex flex-col gap-3" aria-busy="true">
      <div className="h-5 w-40 animate-pulse rounded bg-surface-2" />
      <div className="h-16 w-full max-w-xl animate-pulse rounded-xl bg-surface-2" />
      <span className="sr-only">Loading…</span>
    </div>
  );
}

const unavailable = <p className="text-muted">Couldn&apos;t load this right now. Try again in a moment.</p>;

async function Scores({ extras, title }: { extras: Extras; title: Parameters<typeof ScoreChips>[0]["title"] & { extRatings: ExtRating[] | null } }) {
  const rating = (await extras)?.rating;
  return <ScoreChips title={title} ratings={title.extRatings} tmdb={rating} />;
}

async function Tagline({ extras }: { extras: Extras }) {
  const tagline = (await extras)?.tagline;
  return tagline ? <p className="text-lg font-semibold text-balance">{tagline}</p> : null;
}

async function TrailerLink({ extras }: { extras: Extras }) {
  const key = (await extras)?.trailerKey;
  if (!key) return null;
  return (
    <a
      href={`https://www.youtube.com/watch?v=${key}`}
      target="_blank"
      rel="noreferrer"
      className="inline-flex min-h-11 items-center gap-2 rounded-xl px-3 font-semibold text-muted hover:text-text"
    >
      <span aria-hidden="true" className="grid size-6 place-items-center rounded-full bg-surface-2 text-[10px]">
        ▶
      </span>
      Trailer
    </a>
  );
}

async function WatchPanel({ extras, region, name }: { extras: Extras; region: string; name: string }) {
  const data = await extras;
  if (!data) return unavailable;
  const { providers } = data;
  if (!providers || !(providers.stream.length || providers.rent.length || providers.buy.length)) {
    return <p className="text-muted">Not available to stream, rent or buy in {region} right now.</p>;
  }
  return (
    <div className="flex flex-col gap-6">
      {(
        [
          ["Stream", "Included with a subscription", providers.stream],
          ["Rent", "Pay once, watch for a few days", providers.rent],
          ["Buy", "Pay once, keep it", providers.buy],
        ] as const
      ).map(([label, hint, list]) =>
        list.length ? (
          <section key={label} className="flex flex-col gap-3">
            <h2 className="flex items-baseline gap-2">
              <span className="font-bold">{label}</span>
              <span className="text-sm text-muted">{hint}</span>
            </h2>
            <ul className="flex flex-wrap gap-2">
              {list.map((p) => {
                const logo = tmdbImage(p.logoPath, "w185");
                const href = watchLink(p.name, name, providers.link);
                const inner = (
                  <>
                    {logo && <Image src={logo} alt="" width={36} height={36} className="rounded-lg" />}
                    <span className="text-sm font-semibold">{p.name}</span>
                  </>
                );
                return (
                  <li key={p.id}>
                    {href ? (
                      <a
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`${label} ${name} on ${p.name} (opens in a new tab)`}
                        className="group flex items-center gap-2.5 rounded-xl border border-line bg-surface py-1.5 pr-3 pl-1.5 transition-colors hover:border-accent"
                      >
                        {inner}
                        <span aria-hidden="true" className="text-muted transition-colors group-hover:text-accent">
                          ↗
                        </span>
                      </a>
                    ) : (
                      <div className="flex items-center gap-2.5 rounded-xl border border-line bg-surface py-1.5 pr-4 pl-1.5">
                        {inner}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        ) : null,
      )}
      {providers.link && (
        <a
          href={providers.link}
          target="_blank"
          rel="noopener noreferrer"
          className="w-fit text-sm font-semibold text-accent hover:underline"
        >
          See every option with direct links ↗
        </a>
      )}
      <p className="text-xs text-muted">
        Availability in {region} from{" "}
        <a href="https://www.justwatch.com/" target="_blank" rel="noreferrer" className="underline">
          JustWatch
        </a>
        .
      </p>
    </div>
  );
}

async function CastPanel({ extras }: { extras: Extras }) {
  const data = await extras;
  if (!data) return unavailable;
  if (!data.cast.length) return <p className="text-muted">No cast listed.</p>;
  return (
    <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
      {data.cast.map((c) => {
        const photo = tmdbImage(c.profilePath, "w185");
        return (
          <li key={c.id} className="flex items-center gap-3 rounded-xl p-2 hover:bg-surface">
            <div className="relative size-14 shrink-0 overflow-hidden rounded-full bg-surface-2">
              {photo ? (
                <Image src={photo} alt="" fill sizes="56px" className="object-cover" />
              ) : (
                <span className="grid size-full place-items-center text-lg font-bold text-muted" aria-hidden="true">
                  {c.name.charAt(0)}
                </span>
              )}
            </div>
            <div className="min-w-0 text-sm">
              <p className="truncate font-semibold">{c.name}</p>
              {c.character && <p className="line-clamp-2 text-muted">{c.character}</p>}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

async function SimilarPanel({ extras }: { extras: Extras }) {
  const data = await extras;
  if (!data) return unavailable;
  return data.similar.length ? <PosterGrid titles={data.similar} /> : <p className="text-muted">No suggestions yet.</p>;
}

export function TitlePageSkeleton() {
  return (
    <div className="flex flex-col gap-6 pt-8 sm:flex-row sm:gap-8 sm:pt-14 lg:pt-20" aria-busy="true">
      <div className="aspect-[2/3] w-26 animate-pulse rounded-xl bg-surface-2 sm:w-44 lg:w-56" />
      <div className="flex flex-1 flex-col gap-3">
        <div className="h-12 w-2/3 animate-pulse rounded bg-surface-2" />
        <div className="h-5 w-1/3 animate-pulse rounded bg-surface-2" />
        <div className="h-11 w-full max-w-lg animate-pulse rounded-xl bg-surface-2" />
      </div>
      <span className="sr-only">Loading…</span>
    </div>
  );
}
