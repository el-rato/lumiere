import * as z from "zod";
import { findEpisode, pageData, text, yearOf, type Site } from "./site";

/** Apple TV. The player's title is only on the page while its controls show; the page has schema.org data. */

const movieSchema = z.object({ "@type": z.literal("Movie"), name: z.string(), datePublished: z.string().optional() });
const episodeSchema = z.object({
  "@type": z.literal("Episode"),
  episodeNumber: z.coerce.number(),
  partOfSeason: z.union([z.object({ seasonNumber: z.coerce.number() }), z.coerce.number().transform((seasonNumber) => ({ seasonNumber }))]),
  partOfSeries: z.object({ name: z.string() }),
});

const isShowPage = () => /\/(show|episode)\//.test(location.pathname);

export const appleTv: Site = {
  video: '[data-testid="video-player"] [data-testid="video-container"] video',
  player: (video) => {
    if (/\/(clip|sporting-event)\//.test(location.pathname)) return null;
    const player = video.closest('[data-testid="video-player"]');
    const title = text(player, '[data-testid="player-metadata-title"]');
    const subtitle = text(player, '[data-testid="player-metadata-subtitle"]');
    if (title === null) return null;
    const episode = findEpisode(subtitle);
    if (episode) return { mediaType: "tv", title, ...episode };
    return isShowPage() ? null : { mediaType: "movie", title, year: null };
  },
  page: () => {
    if (/\/movie\//.test(location.pathname)) {
      const movie = pageData(movieSchema).at(0);
      return movie ? { mediaType: "movie", title: movie.name, year: yearOf(movie.datePublished) } : null;
    }
    if (!/\/episode\//.test(location.pathname)) return null;
    const episode = pageData(episodeSchema).at(0);
    return episode
      ? { mediaType: "tv", title: episode.partOfSeries.name, season: episode.partOfSeason.seasonNumber, episode: episode.episodeNumber }
      : null;
  },
};
