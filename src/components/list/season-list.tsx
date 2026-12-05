"use client";

import { setEpisodesWatched } from "@/app/actions/list";
import { episodesBefore, type SeasonCount } from "@/lib/list/progress";
import { useListAction } from "./use-list-action";

type Season = SeasonCount & { id: number; name: string | null; airDate: string | null };

/** Seasons with progress bars and a one-tap "mark season watched". */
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
  const { run, pending, error } = useListAction();
  const main = seasons.filter((s) => s.seasonNumber > 0);

  return (
    <>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {main.map((s) => {
          const before = episodesBefore(seasons, s.seasonNumber);
          const seen = Math.max(0, Math.min(watched - before, s.episodeCount));
          const complete = s.episodeCount > 0 && seen >= s.episodeCount;
          return (
            <li key={s.id} className="flex flex-col gap-2 rounded-2xl border border-line bg-surface p-4">
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-semibold">{s.name ?? `Season ${s.seasonNumber}`}</span>
                <span className="text-sm text-muted">{s.airDate?.slice(0, 4)}</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-surface-2" aria-hidden="true">
                <div className="h-full bg-accent" style={{ width: `${s.episodeCount ? (seen / s.episodeCount) * 100 : 0}%` }} />
              </div>
              <div className="flex items-center justify-between gap-2 text-sm">
                <span className="text-muted">
                  {seen}/{s.episodeCount} episodes
                </span>
                <button
                  type="button"
                  disabled={pending || complete || s.episodeCount === 0}
                  onClick={() =>
                    run(() => setEpisodesWatched(titleId, before + s.episodeCount), undefined, {
                      intent: { kind: "setEpisodesWatched", titleId, watched: before + s.episodeCount },
                      todo: `mark ${name} watched up to the end of season ${s.seasonNumber}`,
                      done: `Marked ${name} watched up to the end of season ${s.seasonNumber}`,
                    })
                  }
                  className="min-h-9 rounded-lg px-2 font-semibold text-accent hover:bg-surface-2 disabled:text-muted disabled:hover:bg-transparent"
                >
                  {complete ? "Watched" : "Mark watched"}
                </button>
              </div>
            </li>
          );
        })}
      </ul>
      {error && (
        <p role="alert" className="text-sm text-accent">
          {error}
        </p>
      )}
    </>
  );
}
