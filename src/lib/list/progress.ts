/** Episode progress maths for TV shows. Pure functions: safe on client and server. Season 0 (specials) is never counted. */

export type SeasonCount = {
  seasonNumber: number;
  episodeCount: number;
  /** TMDB's number for the season's first episode, once its episodes are saved (One Piece's Egghead season starts at 1089). */
  firstEpisode?: number | null;
};

export function mainSeasons<T extends SeasonCount>(seasons: T[]) {
  return seasons.filter((s) => s.seasonNumber > 0).sort((a, b) => a.seasonNumber - b.seasonNumber);
}

export function totalEpisodes(seasons: SeasonCount[]) {
  return mainSeasons(seasons).reduce((sum, s) => sum + s.episodeCount, 0);
}

/** Where the Nth watched episode sits, e.g. 14 → { season: 2, episode: 5 }. 0 → null. */
export function positionOf(seasons: SeasonCount[], watched: number): { season: number; episode: number } | null {
  if (watched <= 0) return null;
  let left = watched;
  const main = mainSeasons(seasons);
  for (const s of main) {
    if (left <= s.episodeCount) return { season: s.seasonNumber, episode: left };
    left -= s.episodeCount;
  }
  const last = main.at(-1);
  return last ? { season: last.seasonNumber, episode: last.episodeCount } : null;
}

/** Episodes before the given season starts. */
export function episodesBefore(seasons: SeasonCount[], seasonNumber: number) {
  return mainSeasons(seasons)
    .filter((s) => s.seasonNumber < seasonNumber)
    .reduce((sum, s) => sum + s.episodeCount, 0);
}

/**
 * Where an episode sits in its season, counting from 1. TMDB doesn't always
 * number a season's episodes from 1 (One Piece's Egghead season runs E1089–E1155),
 * so the episode number alone is not a position. `episodes` sorted by number. Null when it isn't in the list.
 */
export function episodeOrdinal(episodes: { episodeNumber: number }[], episodeNumber: number): number | null {
  const i = episodes.findIndex((e) => e.episodeNumber === episodeNumber);
  return i < 0 ? null : i + 1;
}

/** How many of a season's episodes have aired (no date counts as aired), at most `cap`. `episodes` sorted by number. */
export function airedCount(episodes: { airDate: string | null }[], today: string, cap: number) {
  return Math.min(episodes.findLastIndex((e) => e.airDate === null || e.airDate <= today) + 1, cap);
}

/**
 * Like `positionOf`, but with the episode as TMDB numbers it, for labels: watching
 * the 1st episode of One Piece's Egghead season reads "S22 · E1089", like the episode list.
 * Progress itself is always stored and counted by place in the season.
 */
export function labelOf(seasons: SeasonCount[], watched: number): { season: number; episode: number } | null {
  const p = positionOf(seasons, watched);
  const first = seasons.find((s) => s.seasonNumber === p?.season)?.firstEpisode ?? null;
  return p && first !== null ? { season: p.season, episode: first + p.episode - 1 } : p;
}

export const formatEpisode = (p: { season: number; episode: number } | null) => (p ? `S${p.season} · E${p.episode}` : "Not started");

type ProgressStatus = "watching" | "completed" | "on_hold" | "dropped" | "plan_to_watch";

/**
 * The new episode count and status after any progress change (+1, ticking an
 * episode, marking a season). Rules:
 * - Watching the last episode of an ended show marks it Completed.
 * - Moving forward otherwise means you're watching (from Plan to Watch, On Hold,
 *   Dropped, or not on your list yet); a Completed show that's still airing stays Completed when caught up.
 * - Moving back takes a Completed show back to Watching; other statuses stay as they are.
 */
export function nextProgress(
  existing: { status: ProgressStatus; episodesWatched: number } | null,
  show: { total: number; ended: boolean },
  watched: number,
): { watched: number; status: ProgressStatus } {
  const value = Math.max(0, show.total ? Math.min(watched, show.total) : watched);
  const caughtUp = show.total > 0 && value >= show.total;
  let status: ProgressStatus;
  if ((caughtUp && show.ended) || (caughtUp && existing?.status === "completed")) status = "completed";
  else if (!existing || value > existing.episodesWatched || existing.status === "completed") status = "watching";
  else status = existing.status;
  return { watched: value, status };
}
