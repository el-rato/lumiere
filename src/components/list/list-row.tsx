"use client";

import Link from "next/link";
import { addEpisode, removeFromList, setScore, setStatus } from "@/app/actions/list";
import { statusesFor, statusLabel, type ListStatus } from "@/lib/list/labels";
import { Dropdown } from "../dropdown";
import { Poster, titleHref } from "../poster";
import { ScorePicker } from "./score-picker";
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
};

/** One editable row on My List: score, status and +1 episode right there, no extra page. */
export function ListRow({ row }: { row: ListRowData }) {
  const { run, pending, error } = useListAction();
  const caughtUp = row.totalEpisodes > 0 && row.episodesWatched >= row.totalEpisodes;
  const pct = row.totalEpisodes ? Math.min(100, (row.episodesWatched / row.totalEpisodes) * 100) : 0;

  return (
    <li
      className={`flex gap-4 rounded-2xl border border-line bg-surface p-3 transition-opacity ${pending ? "opacity-60" : ""}`}
      aria-busy={pending}
    >
      <Link href={titleHref(row)} className="w-16 shrink-0 sm:w-20" tabIndex={-1} aria-hidden="true">
        <Poster path={row.posterPath} name={row.name} sizes="80px" />
      </Link>
      <div className="flex min-w-0 flex-1 flex-col justify-between gap-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <Link href={titleHref(row)} className="line-clamp-2 font-bold hover:underline">
              {row.name}
            </Link>
            <p className="text-sm text-muted">
              {row.year ?? "TBA"} · {row.mediaType === "movie" ? "Movie" : "TV"}
            </p>
          </div>
          <button
            type="button"
            onClick={() => run(() => removeFromList(row.titleId))}
            disabled={pending}
            aria-label={`Remove ${row.name} from your list`}
            className="grid size-9 shrink-0 place-items-center rounded-lg text-muted hover:bg-surface-2 hover:text-text"
          >
            ✕
          </button>
        </div>

        {row.mediaType === "tv" && (
          <div className="flex items-center gap-3">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-2" aria-hidden="true">
              <div className="h-full rounded-full bg-accent" style={{ width: `${pct}%` }} />
            </div>
            <span className="text-sm whitespace-nowrap text-muted">
              {row.episodesWatched}/{row.totalEpisodes || "?"} eps
            </span>
            <button
              type="button"
              onClick={() => run(() => addEpisode(row.titleId))}
              disabled={pending || caughtUp}
              aria-label={`Mark next episode of ${row.name} watched`}
              className="min-h-9 rounded-lg bg-accent px-3 text-sm font-bold text-accent-ink disabled:bg-surface-2 disabled:text-muted"
            >
              {caughtUp ? "Done" : "+1"}
            </button>
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          <Dropdown
            label={`Status for ${row.name}`}
            showLabel={false}
            size="sm"
            value={row.status}
            disabled={pending}
            onChange={(s) => run(() => setStatus(row.titleId, s))}
            options={statusesFor(row.mediaType).map((s) => ({ value: s, label: statusLabel(s, row.mediaType) }))}
          />
          <ScorePicker
            label="Score"
            size="sm"
            score={row.score}
            disabled={pending}
            onChange={(score) => run(() => setScore(row.titleId, score))}
          />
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
