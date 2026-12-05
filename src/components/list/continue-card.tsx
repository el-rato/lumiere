"use client";

import Link from "next/link";
import { addEpisode } from "@/app/actions/list";
import { Poster, titleHref } from "../poster";
import { useListAction } from "./use-list-action";

type Row = {
  titleId: number;
  mediaType: "movie" | "tv";
  tmdbId: number;
  name: string;
  posterPath: string | null;
  episodesWatched: number;
  totalEpisodes: number;
  progressSeason?: number | null;
  progressEpisode?: number | null;
};

/** "Continue watching" card on the home page with a one-tap +1 episode. */
export function ContinueCard({ row }: { row: Row }) {
  const { run, pending, error } = useListAction();
  const done = row.totalEpisodes > 0 && row.episodesWatched >= row.totalEpisodes;
  const pct = row.totalEpisodes ? Math.min(100, (row.episodesWatched / row.totalEpisodes) * 100) : 0;
  const where =
    row.progressSeason && row.progressEpisode
      ? `Watched S${row.progressSeason} · E${row.progressEpisode}`
      : row.episodesWatched
        ? `Watched ${row.episodesWatched} episodes`
        : "Not started";

  return (
    <li
      className="group relative flex items-center gap-3 rounded-xl border border-line bg-surface p-2.5 transition-colors hover:border-muted/40"
      aria-busy={pending}
    >
      <Link href={titleHref(row)} className="w-11 shrink-0" tabIndex={-1} aria-hidden="true">
        <Poster path={row.posterPath} name={row.name} sizes="44px" />
      </Link>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <Link href={titleHref(row)} className="truncate font-semibold hover:underline">
          {row.name}
        </Link>
        <p className="flex items-baseline justify-between gap-2 text-xs text-muted">
          <span className="truncate">{where}</span>
          <span className="shrink-0 tabular-nums">
            {row.episodesWatched}/{row.totalEpisodes || "?"}
          </span>
        </p>
        <div className="h-1 overflow-hidden rounded-full bg-surface-2" aria-hidden="true">
          <div className="h-full rounded-full bg-accent" style={{ width: `${pct}%` }} />
        </div>
        {error && (
          <p role="alert" className="text-xs text-accent">
            {error}
          </p>
        )}
      </div>
      <button
        type="button"
        disabled={pending || done}
        onClick={() => run(() => addEpisode(row.titleId))}
        aria-label={done ? `${row.name}: all caught up` : `Mark the next episode of ${row.name} watched`}
        title={done ? "All caught up" : "Watched the next episode"}
        className="grid size-10 shrink-0 place-items-center rounded-full border border-line bg-surface-2 text-sm font-bold text-text transition-colors hover:border-accent hover:text-accent focus-visible:border-accent disabled:cursor-default disabled:text-muted disabled:hover:border-line"
      >
        {pending ? (
          <span className="size-4 animate-spin rounded-full border-2 border-muted border-t-transparent" aria-hidden="true" />
        ) : done ? (
          <span aria-hidden="true">✓</span>
        ) : (
          <span aria-hidden="true">+1</span>
        )}
      </button>
    </li>
  );
}
