const IMAGE_BASE = "https://image.tmdb.org/t/p";

export type TmdbImageSize = "w185" | "w342" | "w500" | "w780" | "w1280" | "original";

/** Poster/backdrop URL straight from TMDB's CDN (no Vercel image optimization). Safe on client and server. */
export function tmdbImage(path: string | null | undefined, size: TmdbImageSize = "w342") {
  return path ? `${IMAGE_BASE}/${size}${path}` : null;
}
