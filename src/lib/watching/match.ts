import type { BrowseItem } from "@/lib/tmdb-browse";

/** Finds which TMDB title a streaming site means. Pure functions; used by the browser extension's API. */

export type WatchedTitle = { mediaType: "movie" | "tv"; title: string; year: number | null };
export type Match = { kind: "sure"; item: BrowseItem } | { kind: "unsure"; items: BrowseItem[] };

/** "(Hindi)", "[Dubbed in Tamil]", "(Extended Cut)": versions of the same title, common on Indian streaming sites. */
const VERSION =
  /\s*[([][^)\]]*\b(dub|dubbed|subbed|subtitled|hindi|tamil|telugu|kannada|malayalam|bengali|marathi|english|uncut|extended|4k|uhd)\b[^)\]]*[)\]]\s*$/i;
const SEASON = /\s*[-–:,]?\s*\(?season\s+\d+\)?\s*$/i;

export const cleanTitle = (title: string) => title.replace(VERSION, "").replace(SEASON, "").trim();

/** Same words, whatever the case, accents or punctuation. Only Latin accents go: Hindi vowels are marks too. */
const normalize = (s: string) =>
  s
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/['’]/g, "")
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, " ")
    .trim();

/**
 * A same-named title with this many TMDB votes could be the one that's on, however famous the other is:
 * the Indian The Night Manager has a fraction of the British one's votes. Asking once beats guessing wrong.
 */
const RIVAL_VOTES = 5;

/** Sure only when the name is the same and nothing else could be meant; otherwise the person picks. */
export function pickMatch(watched: WatchedTitle, results: BrowseItem[]): Match {
  const candidates = results.filter((r) => r.mediaType === watched.mediaType);
  const name = normalize(cleanTitle(watched.title));
  const { year } = watched;
  const same = candidates
    .filter((c) => normalize(c.name) === name)
    .filter((c) => year === null || c.year === null || Math.abs(c.year - year) <= 1)
    .sort((a, b) => b.voteCount - a.voteCount);
  const [first, rival] = [same.at(0), same.at(1)];
  if (first && (!rival || rival.voteCount < RIVAL_VOTES)) return { kind: "sure", item: first };
  return { kind: "unsure", items: [...new Set([...same, ...candidates])].slice(0, 5) };
}
