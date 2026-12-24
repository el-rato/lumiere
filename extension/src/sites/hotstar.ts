import type { Watching } from "../messages";
import * as z from "zod";
import { findEpisode, pageData, text, yearOf, type Site } from "./site";

/**
 * JioHotstar. Class names are scrambled on every release, and the page's data only matches the video after a
 * full page load, so it must carry the id in the address; after that, the player's own label says what's on.
 */
const movieSchema = z.object({ "@type": z.literal("Movie"), name: z.string(), url: z.string(), releaseYear: z.coerce.string().optional() });
const seasonSchema = z.object({
  seasonNumber: z.coerce.number(),
  episode: z.object({ episodeNumber: z.coerce.number(), url: z.string() }),
});
const showSchema = z.object({
  "@type": z.union([z.literal("TVSeries"), z.array(z.string()).refine((types) => types.includes("TVSeries"))]),
  name: z.string(),
  containsSeason: z.union([seasonSchema, z.array(seasonSchema)]),
});

const isFor = (url: string, id: string) => url.split(/[/?#]/).includes(id);

function movie(id: string): Watching | null {
  const data = pageData(movieSchema).find((m) => isFor(m.url, id));
  const title = data?.name ?? text(document, "h1");
  return title === null ? null : { mediaType: "movie", title, year: yearOf(data?.releaseYear) };
}

function episode(id: string): Watching | null {
  for (const show of pageData(showSchema)) {
    const season = [show.containsSeason].flat().find((s) => isFor(s.episode.url, id));
    if (season) return { mediaType: "tv", title: show.name, season: season.seasonNumber, episode: season.episode.episodeNumber };
  }
  const title = text(document, "h1");
  if (title === null) return null;
  // "<show>, Season 1, Episode 4, <name>". It must name this show: rows of other shows have labels too.
  const labels = [...document.querySelectorAll('[aria-label*="episode" i]')].map((el) => el.getAttribute("aria-label") ?? "");
  const found = findEpisode(labels.find((label) => label.startsWith(`${title},`) && findEpisode(label) !== null));
  return found ? { mediaType: "tv", title, ...found } : null;
}

export const hotstar: Site = {
  video: "#video-container video",
  player: () => {
    const [, kind, id] = /\/(movies|shows)\/.*?\/(\d+)\/watch/.exec(location.pathname) ?? [];
    if (id === undefined) return null;
    return kind === "movies" ? movie(id) : episode(id);
  },
  page: () => null,
};
