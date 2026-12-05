"use client";

import Link from "next/link";
import { useState } from "react";
import { addEpisode, removeFromList, setScore, setStatus } from "@/app/actions/list";
import { statusesFor, statusLabel, type ListStatus } from "@/lib/list/labels";
import { Dropdown } from "../dropdown";
import { Poster, titleHref } from "../poster";
import { ScorePicker } from "./score-picker";
import { StatusIcon, STATUS_TONE } from "./status";
import { useListAction } from "./use-list-action";

export type ListRowData = {
  titleId: number;
  mediaType: "movie" | "tv";
  tmdbId: number;
  name: string;
  year: number | null;
  posterPath: string | null;
  status: ListStatus;
  score: number | null;
  episodesWatched: number;
  totalEpisodes: number;
  progressSeason?: number | null;
  progressEpisode?: number | null;
};

const at = (r: ListRowData) =>
  r.progressSeason && r.progressEpisode
    ? `S${r.progressSeason} · E${r.progressEpisode}`
    : r.episodesWatched
      ? `episode ${r.episodesWatched}`
      : null;

/** What the card says under the title, in the status's own words. */
function statusLine(r: ListRowData) {
  const where = at(r);
  const tv = r.mediaType === "tv";
  switch (r.status) {
    case "watching":
      return where ? `Up to ${where}` : "Just started";
    case "completed":
      return tv ? `Finished all ${r.totalEpisodes || r.episodesWatched} episodes` : "Watched";
    case "on_hold":
      return where ? `Paused at ${where}` : "Paused";
    case "dropped":
      return tv && where ? `Stopped at ${where}` : "Dropped";
    case "plan_to_watch":
      return "Saved for later";
  }
}

/** One editable card on My List. It looks and acts differently for each status. */
export function ListRow({ row }: { row: ListRowData }) {
  const { run, pending, error } = useListAction();
  const [bumps, setBumps] = useState(0);
  const tone = STATUS_TONE[row.status];
  const tv = row.mediaType === "tv";
  const caughtUp = row.totalEpisodes > 0 && row.episodesWatched >= row.totalEpisodes;
  const pct = row.totalEpisodes ? Math.min(100, (row.episodesWatched / row.totalEpisodes) * 100) : 0;
  const showProgress = tv && ["watching", "on_hold", "dropped"].includes(row.status);
  const dropped = row.status === "dropped";

  const primary =
    row.status === "watching" && tv
      ? null
      : row.status === "on_hold" || (dropped && tv)
        ? { label: "Resume", to: "watching" as const }
        : row.status === "plan_to_watch"
          ? tv
            ? { label: "Start watching", to: "watching" as const }
            : { label: "Mark watched", to: "completed" as const }
          : null;

  return (
    <li
      className={`group/row relative flex gap-4 overflow-hidden rounded-2xl border border-line bg-surface p-3 transition-opacity ${pending ? "opacity-60" : ""}`}
      aria-busy={pending}
    >
      <span className={`absolute inset-y-0 left-0 w-1 ${tone.bar}`} aria-hidden="true" />
      <Link href={titleHref(row)} className="relative w-16 shrink-0 sm:w-20" tabIndex={-1} aria-hidden="true">
        <Poster
          path={row.posterPath}
          name={row.name}
          sizes="80px"
          className={dropped ? "opacity-70 grayscale transition group-hover/row:opacity-100 group-hover/row:grayscale-0" : ""}
        />
      </Link>

      <div className="flex min-w-0 flex-1 flex-col gap-2.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <Link href={titleHref(row)} className="line-clamp-2 font-bold hover:underline">
              {row.name}
            </Link>
            <p className="mt-0.5 flex items-center gap-1.5 text-sm">
              <span className={tone.text}>
                <StatusIcon status={row.status} className="size-3.5" />
              </span>
              <span className={dropped ? "text-muted" : "text-text/85"}>{statusLine(row)}</span>
              <span className="text-muted">· {row.year ?? "TBA"}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={() => run(() => removeFromList(row.titleId))}
            disabled={pending}
            aria-label={`Remove ${row.name} from your list`}
            className="grid size-8 shrink-0 place-items-center rounded-lg text-muted opacity-60 transition hover:bg-surface-2 hover:text-text hover:opacity-100 focus-visible:opacity-100"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 20 20"
              className="size-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            >
              <path d="m6 6 8 8m0-8-8 8" />
            </svg>
          </button>
        </div>

        {showProgress && (
          <div className="flex items-center gap-3">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-2" aria-hidden="true">
              <div className={`h-full rounded-full transition-[width] duration-500 ${tone.bar}`} style={{ width: `${pct}%` }} />
            </div>
            <span className="text-xs whitespace-nowrap text-muted tabular-nums">
              {row.episodesWatched}/{row.totalEpisodes || "?"}
            </span>
          </div>
        )}

        <div className="mt-auto flex flex-wrap items-center gap-2">
          <Dropdown
            label={`Status for ${row.name}`}
            showLabel={false}
            size="sm"
            value={row.status}
            disabled={pending}
            onChange={(s) => run(() => setStatus(row.titleId, s))}
            options={statusesFor(row.mediaType).map((s) => ({
              value: s,
              label: statusLabel(s, row.mediaType),
            }))}
            trigger={{
              className: `flex min-h-9 items-center gap-1.5 rounded-lg px-2.5 text-sm font-semibold ${tone.soft}`,
              content: (
                <>
                  <StatusIcon status={row.status} className="size-3.5" />
                  {statusLabel(row.status, row.mediaType)}
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 20 20"
                    className="size-3.5 opacity-70"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <path d="m6 8 4 4 4-4" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </>
              ),
            }}
          />
          <ScorePicker
            label="Score"
            size="sm"
            score={row.score}
            disabled={pending}
            onChange={(score) => run(() => setScore(row.titleId, score))}
          />

          {primary && (
            <button
              type="button"
              disabled={pending}
              onClick={() => run(() => setStatus(row.titleId, primary.to))}
              className="ml-auto flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold text-text transition-transform hover:bg-surface-2 active:scale-95"
            >
              <span className={STATUS_TONE[primary.to].text}>
                <StatusIcon status={primary.to} className="size-3.5" />
              </span>
              {primary.label}
            </button>
          )}

          {row.status === "watching" && tv && (
            <span className="relative ml-auto">
              <button
                type="button"
                onClick={() =>
                  run(
                    () => addEpisode(row.titleId),
                    () => setBumps((b) => b + 1),
                  )
                }
                disabled={pending || caughtUp}
                aria-label={caughtUp ? `${row.name}: all caught up` : `Mark the next episode of ${row.name} watched`}
                title={caughtUp ? "All caught up" : "Watched the next episode"}
                className="grid size-9 place-items-center rounded-full border border-line bg-surface-2 text-sm font-bold transition hover:border-st-watching hover:text-st-watching active:scale-90 disabled:text-muted disabled:hover:border-line"
              >
                <span aria-hidden="true">{caughtUp ? "✓" : "+1"}</span>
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
          )}
        </div>
        {error && (
          <p role="alert" className="text-sm text-accent">
            {error}
          </p>
        )}
      </div>
    </li>
  );
}
