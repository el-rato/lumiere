import type { Watching } from "../messages";
import { findEpisode, text, type Site } from "./site";

/** Prime Video (primevideo.com, and Amazon's own video pages). The player drops its title while controls are hidden. */

const pageTitle = () => text(document, "h1") ?? document.querySelector("h1 img[alt]")?.getAttribute("alt") ?? null;

/** The page's main button: "Continue watching Season 1 Episode 4". */
function pageEpisode() {
  const play = document.querySelector('[data-testid="dp-atf-play-button"]');
  return findEpisode(play?.getAttribute("aria-label")) ?? findEpisode(play?.textContent);
}

function watching(title: string | null, episode: ReturnType<typeof findEpisode>): Watching | null {
  if (title === null) return null;
  if (episode) return { mediaType: "tv", title, ...episode };
  // A page listing episodes is a show, even when we can't tell which episode is on.
  return document.querySelector('[id^="av-ep-episode-"]') ? null : { mediaType: "movie", title, year: null };
}

export const primeVideo: Site = {
  video: '.dv-player-fullscreen video:not(.tst-video-overlay-player-html5)',
  player: (video) => {
    const player = video.closest('[id^="dv-web-player"]');
    const info = text(player, ".atvwebplayersdk-episode-info") ?? text(player, ".atvwebplayersdk-subtitle-text");
    return watching(text(player, ".atvwebplayersdk-title-text"), findEpisode(info));
  },
  page: () => watching(pageTitle(), pageEpisode()),
};
