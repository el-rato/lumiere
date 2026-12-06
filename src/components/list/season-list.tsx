"use client";

import { useId, useOptimistic, useState } from "react";
import { getSeasonEpisodes, markSeasonWatched, setEpisodeWatched } from "@/app/actions/list";
import { airedCount, episodesBefore, type SeasonCount } from "@/lib/list/progress";
import { useListAction } from "./use-list-action";

type Season = SeasonCount & { id: number; name: string | null; airDate: string | null };
type Episode = {
  episodeNumber: number;
  name: string | null;
  airDate: string | null;
  runtime: number | null;
  /** TMDB's average out of 10; null when not enough votes. */
  rating?: number | null;
  ratingVotes?: number | null;
};
type Run = ReturnType<typeof useListAction>["run"];

const dateFormat = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
const formatDate = (d: string) => dateFormat.format(new Date(`${d}T00:00:00Z`));
const todayIso = () => new Date().toISOString().slice(0, 10);

/**
 * Seasons with progress bars. Open a season to see its episodes and tick them
 * off. Progress is stored as a position (episodes watched in order), so ticking
 * an episode also ticks everything before it, and unticking one moves progress
 * back to the episode before it.
 */
export function SeasonList({
  titleId,
  name,
  seasons,
  watched,
}: {
  titleId: number;
  name: string;
  seasons: Season[];
  watched: number;
}) {
  const { run, error } = useListAction();
  // Ticks show at once; the server's answer replaces this when the page refreshes.
  const [shown, setShown] = useOptimistic(watched);
  const main = seasons.filter((s) => s.seasonNumber > 0);

  return (
    <div className="flex max-w-3xl flex-col gap-4">
      <p className="text-sm text-muted">
        Open a season to tick off episodes. Ticking an episode marks every episode before it as watched too. Unticking
        one moves your progress back to the episode before it.
      </p>
      <ul className="flex flex-col gap-3">
        {main.map((s) => (
          <SeasonItem
            key={s.id}
            titleId={titleId}
            name={name}
            season={s}
            before={episodesBefore(seasons, s.seasonNumber)}
            watched={shown}
            setShown={setShown}
            run={run}
          />
        ))}
      </ul>
      {error && (
        <p role="alert" className="text-sm text-accent">
          {error}
        </p>
      )}
    </div>
  );
}

type EpisodesState = { state: "idle" } | { state: "loading" } | { state: "error"; message: string } | { state: "ready"; episodes: Episode[] };

function SeasonItem({
  titleId,
  name,
  season: s,
  before,
  watched,
  setShown,
  run,
}: {
  titleId: number;
  name: string;
  season: Season;
  before: number;
  watched: number;
  setShown: (n: number) => void;
  run: Run;
}) {
  const panelId = useId();
  const [open, setOpen] = useState(false);
  const [episodes, setEpisodes] = useState<EpisodesState>({ state: "idle" });

  const seen = Math.max(0, Math.min(watched - before, s.episodeCount));
  const complete = s.episodeCount > 0 && seen >= s.episodeCount;
  const label = s.name ?? `Season ${s.seasonNumber}`;
  const today = todayIso();

  async function load() {
    setEpisodes({ state: "loading" });
    const result = await getSeasonEpisodes(titleId, s.seasonNumber);
    setEpisodes(result.ok ? { state: "ready", episodes: result.episodes } : { state: "error", message: result.message });
  }

  function toggle() {
    const next = !open;
    setOpen(next);
    if (next && (episodes.state === "idle" || episodes.state === "error")) void load();
  }

  function markSeason() {
    // Same rule as the server: up to the last aired episode we know of, never backwards.
    const aired =
      episodes.state === "ready" && episodes.episodes.length > 0
        ? airedCount(episodes.episodes, today, s.episodeCount)
        : s.episodeCount;
    run(
      () => markSeasonWatched(titleId, s.seasonNumber),
      undefined,
      {
        intent: { kind: "markSeasonWatched", titleId, season: s.seasonNumber },
        todo: `mark season ${s.seasonNumber} of ${name} watched`,
        done: `Marked season ${s.seasonNumber} of ${name} watched`,
      },
      () => setShown(Math.max(watched, before + aired)),
    );
  }

  /** `episode` is TMDB's number (sent to the server); `ordinal` is its place in the season (1–N), which is what progress counts. */
  function setEpisode(episode: number, ordinal: number, value: boolean) {
    const position = before + Math.min(ordinal, s.episodeCount);
    const code = `S${s.seasonNumber} E${episode}`;
    run(
      () => setEpisodeWatched(titleId, s.seasonNumber, episode, value),
      undefined,
      {
        intent: { kind: "setEpisodeWatched", titleId, season: s.seasonNumber, episode, watched: value },
        todo: value ? `mark ${name} watched up to ${code}` : `untick ${code} of ${name}`,
        done: value ? `Marked ${name} watched up to ${code}` : `Moved ${name} back to before ${code}`,
      },
      () => setShown(value ? Math.max(watched, position) : Math.min(watched, position - 1)),
    );
  }

  return (
    <li className="overflow-hidden rounded-2xl border border-line bg-surface">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-2 py-2 sm:px-3">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={toggle}
          className="flex min-h-12 min-w-0 flex-1 items-center gap-3 rounded-xl px-2 text-left hover:bg-surface-2"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 16 16"
            className={`size-4 shrink-0 text-muted transition-transform ${open ? "rotate-90" : ""}`}
          >
            <path d="M6 3.5 10.5 8 6 12.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span className="flex min-w-0 flex-col">
            <span className="truncate font-semibold">{label}</span>
            <span className="text-sm text-muted">
              {[s.airDate?.slice(0, 4), `${seen} of ${s.episodeCount} watched`].filter(Boolean).join(" · ")}
            </span>
          </span>
        </button>
        <button
          type="button"
          disabled={complete || s.episodeCount === 0}
          onClick={markSeason}
          aria-label={complete ? `Season ${s.seasonNumber} watched` : `Mark season ${s.seasonNumber} watched`}
          className="ml-auto min-h-11 rounded-lg px-3 text-sm font-semibold text-accent hover:bg-surface-2 disabled:text-muted disabled:hover:bg-transparent"
        >
          {complete ? "✓ Season watched" : "Mark season watched"}
        </button>
      </div>
      <div className="mx-4 mb-3 h-1.5 overflow-hidden rounded-full bg-surface-2" aria-hidden="true">
        <div
          className="h-full bg-accent transition-[width]"
          style={{ width: `${s.episodeCount ? (seen / s.episodeCount) * 100 : 0}%` }}
        />
      </div>

      <div id={panelId} hidden={!open} className="border-t border-line">
        {open && episodes.state === "loading" && (
          <p className="px-4 py-3 text-sm text-muted" aria-busy="true">
            Loading episodes…
          </p>
        )}
        {open && episodes.state === "error" && (
          <div className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
            <p className="text-muted">{episodes.message}</p>
            <button type="button" onClick={load} className="min-h-11 rounded-lg px-3 font-semibold text-accent hover:bg-surface-2">
              Try again
            </button>
          </div>
        )}
        {open && episodes.state === "ready" && episodes.episodes.length === 0 && (
          <p className="px-4 py-3 text-sm text-muted">No episodes listed for this season yet.</p>
        )}
        {open && episodes.state === "ready" && episodes.episodes.length > 0 && (
          <ol className="divide-y divide-line" aria-label={`${label} episodes`}>
            {episodes.episodes.map((e, i) => {
              // Episodes come sorted by number; TMDB doesn't always start a season at E1.
              const ordinal = i + 1;
              const position = before + ordinal;
              const isWatched = watched >= position;
              const unaired = Boolean(e.airDate && e.airDate > today);
              const upNext = watched > 0 && !unaired && position === watched + 1;
              const title = e.name || `Episode ${e.episodeNumber}`;
              const details = [
                e.airDate ? (unaired ? `Airs ${formatDate(e.airDate)}` : formatDate(e.airDate)) : null,
                e.runtime ? `${e.runtime}m` : null,
              ].filter(Boolean);
              return (
                <li key={e.episodeNumber}>
                  <label
                    className={`flex min-h-14 items-center gap-3 px-4 py-2 ${unaired ? "" : "cursor-pointer hover:bg-surface-2"}`}
                  >
                    <span className="relative grid size-6 shrink-0 place-items-center">
                      <input
                        type="checkbox"
                        checked={isWatched}
                        disabled={unaired}
                        onChange={(ev) => setEpisode(e.episodeNumber, ordinal, ev.currentTarget.checked)}
                        aria-label={`S${s.seasonNumber} E${e.episodeNumber} watched: ${title}`}
                        className="peer size-6 cursor-pointer appearance-none rounded-md border-2 border-muted bg-bg checked:border-accent checked:bg-accent disabled:cursor-default disabled:opacity-40"
                      />
                      <svg
                        aria-hidden="true"
                        viewBox="0 0 16 16"
                        className="pointer-events-none absolute size-4 text-accent-ink opacity-0 peer-checked:opacity-100"
                      >
                        <path d="M3.5 8.5 6.5 11.5 12.5 4.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </span>
                    <span className="w-9 shrink-0 text-sm text-muted tabular-nums" aria-hidden="true">
                      E{e.episodeNumber}
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className={`truncate font-medium ${isWatched ? "text-muted" : ""}`}>{title}</span>
                      {details.length > 0 && <span className="text-xs text-muted">{details.join(" · ")}</span>}
                    </span>
                    {upNext && (
                      <span className="shrink-0 rounded-full bg-surface-2 px-2 py-0.5 text-xs font-semibold text-text">
                        Up next
                      </span>
                    )}
                    {e.rating != null && !unaired && (
                      <span
                        className="w-12 shrink-0 text-right text-sm text-muted tabular-nums"
                        title={`TMDB rating from ${e.ratingVotes?.toLocaleString("en-US")} votes`}
                      >
                        <span aria-hidden="true">★ {e.rating.toFixed(1)}</span>
                        <span className="sr-only">
                          Rated {e.rating.toFixed(1)} out of 10 on TMDB
                        </span>
                      </span>
                    )}
                  </label>
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </li>
  );
}
