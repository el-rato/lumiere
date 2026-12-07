import { io } from "next/cache";
import Link from "next/link";
import { RankNumber } from "@/components/ui";
import { Suspense, type ReactNode } from "react";
import { ContinueCard } from "@/components/list/continue-card";
import { Poster, PosterRow, PosterRowSkeleton, titleHref, UnreleasedTag, type PosterCardTitle } from "@/components/poster-card";
import { PicksSection } from "@/components/recs";
import { getUser } from "@/lib/auth";
import { getContinueWatching } from "@/lib/list/queries";
import { getHomeRow, getRanking } from "@/lib/tmdb-browse";
import { withWorldScores } from "@/lib/titles/rankings";
import { isUnreleased } from "@/lib/titles/release";

/** Home: your own stuff first (continue watching, picks), then what's popular as plain ranked lists. No banner. */
export default function HomePage({ searchParams }: PageProps<"/">) {
  return (
    <div className="flex flex-col gap-10">
      <Suspense fallback={null}>
        <DeletedNotice searchParams={searchParams} />
      </Suspense>
      <Suspense fallback={null}>
        <YourShows />
      </Suspense>
      <Suspense fallback={<PosterRowSkeleton />}>
        <PicksSection Section={Section} />
      </Suspense>

      <div className="grid gap-10 lg:grid-cols-2 lg:gap-12">
        <Section title="Trending this week" more="/rankings?list=popular">
          <Suspense fallback={<RankedSkeleton />}>
            <TrendingList />
          </Suspense>
        </Section>
        <Section title="Popular shows" more="/rankings?list=popular">
          <Suspense fallback={<RankedSkeleton />}>
            <PopularShows />
          </Suspense>
        </Section>
      </div>

      <Section title="In theaters" more="/discover">
        <Suspense fallback={<PosterRowSkeleton />}>
          <InTheaters />
        </Suspense>
      </Section>
    </div>
  );
}

/** After deleting an account (Settings), the browser lands here. */
async function DeletedNotice({ searchParams }: Pick<PageProps<"/">, "searchParams">) {
  const { deleted } = await searchParams;
  if (deleted !== "1") return null;
  return (
    <p role="status" className="rounded-xl border border-line bg-surface px-4 py-3">
      Your account and everything on it has been deleted. Thanks for trying Lumiere.
    </p>
  );
}

function Section({ title, more, children }: { title: string; more?: string; children: ReactNode }) {
  const id = `h-${title.toLowerCase().replace(/\W+/g, "-")}`;
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-4 border-b border-line pb-2">
        <h2 id={id} className="text-lg font-bold">
          {title}
        </h2>
        {more && (
          <Link href={more} className="text-sm text-muted hover:text-text">
            More
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}

async function YourShows() {
  const user = await getUser();
  if (!user) {
    return (
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-line bg-surface px-4 py-3">
        <span>Keep track of what you watch, rate it, and pick up where you left off.</span>
        <Link href="/sign-in" className="font-semibold text-accent hover:underline">
          Sign in to start your list
        </Link>
      </p>
    );
  }
  const rows = await getContinueWatching(user.id, 6);
  return (
    <Section title="Continue watching" more="/my-list?tab=watching">
      {rows.length === 0 ? (
        <p className="text-muted">Nothing in progress. Mark a show as Watching and it shows up here with a +1 button.</p>
      ) : (
        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map((r) => (
            <ContinueCard key={r.titleId} row={r} />
          ))}
        </ul>
      )}
    </Section>
  );
}

function RankedList({ titles }: { titles: PosterCardTitle[] }) {
  return (
    <ol className="flex flex-col">
      {titles.map((t, i) => (
        <li key={`${t.mediaType}:${t.tmdbId}`}>
          <Link href={titleHref(t)} className="group flex items-center gap-3 rounded-lg px-1 py-1.5 hover:bg-surface">
            <RankNumber rank={i + 1} />
            <Poster path={t.posterPath} name="" sizes="40px" className="w-9 shrink-0 rounded-md" />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold group-hover:underline">{t.name}</span>
              <span className="block text-sm text-muted">
                {t.year ?? "TBA"} · {t.mediaType === "movie" ? "Movie" : "TV"}
              </span>
            </span>
            {isUnreleased(t) ? (
              <UnreleasedTag className="shrink-0" />
            ) : t.voteAverage ? (
              <span className="shrink-0 text-sm text-muted tabular-nums">★ {t.voteAverage.toFixed(1)}</span>
            ) : null}
          </Link>
        </li>
      ))}
    </ol>
  );
}

async function TrendingList() {
  await io(); // load per request (from TMDB's cache) so a failed fetch is never baked into the page
  const res = await getRanking("popular").catch(() => null);
  if (!res?.items.length) return <p className="text-muted">Couldn&apos;t load this right now.</p>;
  return <RankedList titles={await withWorldScores(res.items.slice(0, 10))} />;
}

async function PopularShows() {
  await io(); // load per request (from TMDB's cache) so a failed fetch is never baked into the page
  const titles = await getHomeRow("popular_tv").catch(() => []);
  if (!titles.length) return <p className="text-muted">Couldn&apos;t load this right now.</p>;
  return <RankedList titles={await withWorldScores(titles.slice(0, 10))} />;
}

/** Now playing, minus anything already in the trending list above, so nothing shows twice. */
async function InTheaters() {
  await io(); // load per request (from TMDB's cache) so a failed fetch is never baked into the page
  const [playing, trending] = await Promise.all([
    getHomeRow("now_playing").catch(() => []),
    getRanking("popular").catch(() => null),
  ]);
  const shown = new Set(trending?.items.slice(0, 10).map((t) => `${t.mediaType}:${t.tmdbId}`));
  const titles = playing.filter((t) => !shown.has(`${t.mediaType}:${t.tmdbId}`));
  if (titles.length === 0) return <p className="text-muted">Couldn&apos;t load this right now.</p>;
  return <PosterRow titles={titles} label="In theaters" />;
}

function RankedSkeleton() {
  return (
    <div className="flex flex-col gap-2" aria-hidden="true">
      {Array.from({ length: 10 }, (_, i) => (
        <div key={i} className="h-14 animate-pulse rounded-lg bg-surface" />
      ))}
    </div>
  );
}
