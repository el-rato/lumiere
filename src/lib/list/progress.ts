/** Episode progress maths for TV shows. Pure functions: safe on client and server. Season 0 (specials) is never counted. */

export type SeasonCount = { seasonNumber: number; episodeCount: number };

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

export const formatEpisode = (p: { season: number; episode: number } | null) => (p ? `S${p.season} · E${p.episode}` : "Not started");
