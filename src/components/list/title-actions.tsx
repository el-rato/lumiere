"use client";

import type { ReactNode } from "react";
import { addEpisode, removeFromList, setScore, setStatus } from "@/app/actions/list";
import { statusesFor, statusLabel, type ListStatus } from "@/lib/list/labels";
import { formatEpisode, positionOf, type SeasonCount } from "@/lib/list/progress";
import { FavoriteButton, NotesEditor } from "./entry-extras";
import { ScorePicker } from "./score-picker";
import { StatusIcon, STATUS_TONE } from "./status";
import { useListAction } from "./use-list-action";
import { WatchlistPicker, type WatchlistOption } from "./watchlist-picker";

type Entry = {
  status: ListStatus;
  score: number | null;
  episodesWatched: number;
  favorite: boolean;
  notes: string | null;
} | null;

/** The action bar on a title page: status, score, +1 episode, watchlists. Everything is one tap. */
export function TitleActions({
  titleId,
  name,
  mediaType,
  entry,
  seasons,
  totalEpisodes,
  watchlists,
  signedIn,
  extra,
}: {
  titleId: number;
  /** Title name, used to describe an action saved for after sign-in. */
  name: string;
  mediaType: "movie" | "tv";
  entry: Entry;
  seasons: SeasonCount[];
  totalEpisodes: number;
  watchlists: WatchlistOption[];
  signedIn: boolean;
  /** Rendered at the end of the second row (e.g. the trailer link). */
  extra?: ReactNode;
}) {
  const { run, pending, error } = useListAction();
  const watched = entry?.episodesWatched ?? 0;
  const next = positionOf(seasons, watched + 1);
  const caughtUp = totalEpisodes > 0 && watched >= totalEpisodes;

  return (
    <div className="flex flex-col gap-3" aria-busy={pending}>
      <div
        role="group"
        aria-label="Status"
        className="grid grid-cols-3 gap-1 rounded-2xl sm:flex sm:w-fit sm:max-w-full sm:flex-wrap border border-line bg-surface/70 p-1 backdrop-blur-md"
      >
        {statusesFor(mediaType).map((s) => {
          const active = entry?.status === s;
          return (
            <button
              key={s}
              type="button"
              aria-pressed={active}
              disabled={pending}
              onClick={() =>
                run(() => setStatus(titleId, s), undefined, {
                  intent: { kind: "setStatus", titleId, status: s },
                  todo: `add ${name} as ${statusLabel(s, mediaType)}`,
                  done: `Added ${name} as ${statusLabel(s, mediaType)}`,
                })
              }
              className={`flex min-h-10 items-center justify-center gap-1.5 rounded-xl px-2 text-sm font-semibold transition sm:px-4 sm:text-base active:scale-95 ${
                active ? `${STATUS_TONE[s].solid} animate-pop` : "text-text/85 hover:bg-surface-2 hover:text-text"
              }`}
            >
              <span className={active ? "" : STATUS_TONE[s].text}>
                <StatusIcon status={s} className="size-4" />
              </span>
              {statusLabel(s, mediaType)}
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <ScorePicker
          score={entry?.score ?? null}
          disabled={pending}
          onChange={(score) =>
            run(() => setScore(titleId, score), undefined, {
              intent: { kind: "setScore", titleId, score },
              todo: score ? `rate ${name} ${score}/10` : `clear your score for ${name}`,
              done: score ? `Rated ${name} ${score}/10` : `Cleared your score for ${name}`,
            })
          }
        />

        {mediaType === "tv" && (
          <div className="flex min-h-11 items-center overflow-hidden rounded-xl border border-line bg-surface-2">
            <span className="px-3.5 text-sm">
              <span className="font-semibold">{formatEpisode(positionOf(seasons, watched))}</span>
              <span className="text-muted">
                {" "}
                · {watched}/{totalEpisodes || "?"}
              </span>
            </span>
            <button
              type="button"
              disabled={pending || caughtUp}
              onClick={() =>
                run(() => addEpisode(titleId), undefined, {
                  intent: { kind: "addEpisode", titleId },
                  todo: `mark the next episode of ${name} watched`,
                  done: `Marked the next episode of ${name} watched`,
                })
              }
              aria-label={next ? `Mark ${formatEpisode(next)} watched` : "Mark next episode watched"}
              title={caughtUp ? undefined : next ? `Watched ${formatEpisode(next)}` : undefined}
              className="min-h-11 border-l border-line px-4 text-sm font-bold text-accent transition-colors hover:bg-surface disabled:text-muted disabled:hover:bg-transparent"
            >
              {caughtUp ? "Caught up" : "+1 episode"}
            </button>
          </div>
        )}

        <WatchlistPicker titleId={titleId} watchlists={watchlists} signedIn={signedIn} />
        {signedIn && <FavoriteButton titleId={titleId} name={name} favorite={entry?.favorite ?? false} />}
        {extra}

        {entry && (
          <button
            type="button"
            disabled={pending}
            onClick={() => run(() => removeFromList(titleId))}
            className="min-h-11 px-2 text-sm text-muted underline hover:text-text"
          >
            Remove from list
          </button>
        )}
      </div>

      {entry && <NotesEditor key={entry.notes ?? ""} titleId={titleId} notes={entry.notes} />}

      {error && (
        <p role="alert" className="text-sm text-accent">
          {error}
        </p>
      )}
    </div>
  );
}
