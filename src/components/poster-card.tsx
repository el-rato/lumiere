import Link from "next/link";
import { ViewTransition, type ReactNode } from "react";
import { getUser } from "@/lib/auth";
import type { ListStatus } from "@/lib/list/labels";
import { getEntriesForTmdb } from "@/lib/list/queries";
import { withWorldScores } from "@/lib/titles/rankings";
import { isUnreleased } from "@/lib/titles/release";
import { QuickAdd } from "./list/quick-add";
import { Poster, titleHref, UnreleasedTag, type PosterCardTitle } from "./poster";
import { ScrollRow } from "./scroll-row";

export { Poster, titleHref, UnreleasedTag, type PosterCardTitle };

/** Shared by a poster card and the title page, so the poster morphs between them. */
export const posterTransitionName = (t: Pick<PosterCardTitle, "mediaType" | "tmdbId">) => `poster-${t.mediaType}-${t.tmdbId}`;

/**
 * A title card. `status` is the viewer's list status (null = not on list);
 * leave it undefined to hide the quick-add control (e.g. on someone's profile).
 */
export function PosterCard({ title, status, badge }: { title: PosterCardTitle; status?: ListStatus | null; badge?: ReactNode }) {
  const unreleased = isUnreleased(title);
  return (
    <div className="group relative flex flex-col gap-2">
      <Link href={titleHref(title)} className="flex flex-col gap-2 rounded-lg outline-offset-4">
        <div className="relative">
          <ViewTransition name={posterTransitionName(title)} share="morph" default="none">
            <Poster
              path={title.posterPath}
              name={title.name}
              sizes="(min-width: 1024px) 220px, 45vw"
              className="shadow-lg shadow-black/30 ring-1 ring-white/5 transition duration-300 group-hover:shadow-xl group-hover:brightness-110 [&_img]:transition-transform [&_img]:duration-500 group-hover:[&_img]:scale-[1.04]"
            />
          </ViewTransition>
          {badge}
        </div>
        <div className="flex flex-col">
          <span className="line-clamp-2 min-h-[2lh] text-[15px] leading-snug font-semibold group-hover:underline">
            {title.name}
          </span>
          <span className="text-sm text-muted">
            {title.year ?? "TBA"} · {title.mediaType === "movie" ? "Movie" : "TV"}
            {!unreleased && title.voteAverage ? ` · ★ ${title.voteAverage.toFixed(1)}` : ""}
          </span>
          {unreleased && <UnreleasedTag className="mt-1 self-start" />}
        </div>
      </Link>
      {status !== undefined && (
        <QuickAdd mediaType={title.mediaType} tmdbId={title.tmdbId} name={title.name} status={status} />
      )}
    </div>
  );
}

/** Looks up the viewer's statuses for a set of cards (all null when signed out). */
async function statusesFor(titles: PosterCardTitle[]) {
  const user = await getUser();
  const map = user ? await getEntriesForTmdb(user.id, titles) : new Map<string, { status: ListStatus }>();
  return (t: PosterCardTitle) => map.get(`${t.mediaType}:${t.tmdbId}`)?.status ?? null;
}

const key = (t: PosterCardTitle) => `${t.mediaType}:${t.tmdbId}`;

export async function PosterGrid({ titles: raw }: { titles: PosterCardTitle[] }) {
  const [titles, statusOf] = await Promise.all([withWorldScores(raw), statusesFor(raw)]);
  return (
    <ul className="grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-4 lg:grid-cols-5">
      {titles.map((t, i) => (
        <li key={key(t)} className={ragged(i, titles.length)}>
          <PosterCard title={t} status={statusOf(t)} />
        </li>
      ))}
    </ul>
  );
}

/**
 * The grid has 2, 4 or 5 columns. When the count doesn't divide evenly, hide
 * the few cards that would sit alone on a half-empty last row at that width.
 */
function ragged(i: number, n: number) {
  const fromEnd = n - i;
  const hide = (cols: number) => n > cols && fromEnd <= n % cols;
  return [hide(2) && "max-sm:hidden", hide(4) && "sm:max-lg:hidden", hide(5) && "lg:hidden"].filter(Boolean).join(" ") || undefined;
}

/** One horizontally scrolling row with arrows on desktop. */
export async function PosterRow({ titles: raw, label = "Titles" }: { titles: PosterCardTitle[]; label?: string }) {
  const [titles, statusOf] = await Promise.all([withWorldScores(raw), statusesFor(raw)]);
  return (
    <ScrollRow label={label}>
      {titles.map((t) => (
        <li key={key(t)} className="w-36 shrink-0 snap-start sm:w-40">
          <PosterCard title={t} status={statusOf(t)} />
        </li>
      ))}
    </ScrollRow>
  );
}

export function PosterGridSkeleton({ count = 12 }: { count?: number }) {
  return (
    <ul className="grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-4 lg:grid-cols-5" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <li key={i} className="flex flex-col gap-2">
          <div className="aspect-[2/3] animate-pulse rounded-lg bg-surface-2" />
          <div className="h-4 w-3/4 animate-pulse rounded bg-surface-2" />
        </li>
      ))}
    </ul>
  );
}

export function PosterRowSkeleton() {
  return (
    <div className="flex gap-4 overflow-hidden" aria-hidden="true">
      {Array.from({ length: 8 }, (_, i) => (
        <div key={i} className="flex w-36 shrink-0 flex-col gap-2 sm:w-40">
          <div className="aspect-[2/3] animate-pulse rounded-lg bg-surface-2" />
          <div className="h-4 w-3/4 animate-pulse rounded bg-surface-2" />
        </div>
      ))}
    </div>
  );
}

export function SectionHeading({ id, title, action }: { id: string; title: string; action?: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-line pb-2">
      <h2 id={id} className="text-lg font-bold">
        {title}
      </h2>
      {action}
    </div>
  );
}
