"use client";

import Image from "next/image";
import Link from "next/link";
import { addEpisode } from "@/app/actions/list";
import { tmdbImage } from "@/lib/tmdb-image";
import { Poster, titleHref } from "../poster";
import { useState } from "react";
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
  const [bumps, setBumps] = useState(0);
  const glow = tmdbImage(row.posterPath, "w342");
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
      className="group relative isolate flex items-center gap-3 rounded-xl border border-line bg-surface p-2.5 transition-colors hover:border-muted/40"
      aria-busy={pending}
    >
      {/* A soft wash of the poster's colours, so each card feels like its show. */}
      {glow && (
        <div aria-hidden="true" className="absolute inset-0 -z-10 overflow-hidden rounded-xl">
          <Image src={glow} alt="" fill sizes="48px" className="scale-150 object-cover opacity-25 blur-2xl saturate-150" />
        </div>
      )}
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
          <div className="h-full rounded-full bg-st-watching transition-[width] duration-500" style={{ width: `${pct}%` }} />
        </div>
        {error && (
          <p role="alert" className="text-xs text-accent">
            {error}
          </p>
        )}
      </div>
      <span className="relative shrink-0">
        <button
          type="button"
          disabled={pending || done}
          onClick={() =>
            run(
              () => addEpisode(row.titleId),
              () => setBumps((b) => b + 1),
            )
          }
          aria-label={done ? `${row.name}: all caught up` : `Mark the next episode of ${row.name} watched`}
          title={done ? "All caught up" : "Watched the next episode"}
          className="grid size-10 shrink-0 place-items-center rounded-full border border-line bg-surface-2 text-sm font-bold text-text transition-colors hover:border-st-watching hover:text-st-watching focus-visible:border-st-watching active:scale-90 disabled:cursor-default disabled:text-muted disabled:hover:border-line"
        >
          {pending ? (
            <span className="size-4 animate-spin rounded-full border-2 border-muted border-t-transparent" aria-hidden="true" />
          ) : done ? (
            <span aria-hidden="true">✓</span>
          ) : (
            <span aria-hidden="true">+1</span>
          )}
        </button>
        {bumps > 0 && (
          <span
            key={bumps}
            aria-hidden="true"
            className="animate-float-up pointer-events-none absolute inset-x-0 -top-4 text-center text-sm font-extrabold text-st-watching"
          >
            +1
          </span>
        )}
      </span>
    </li>
  );
}
