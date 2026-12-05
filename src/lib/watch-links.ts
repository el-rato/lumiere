/**
 * Where a "Where to watch" logo leads. TMDB's API gives one link per title
 * (its own watch page, which has a direct link to every service) but no
 * per-service links, so for well-known services we open a search for the
 * title on that service's own site, and fall back to TMDB's page otherwise.
 */

type Builder = (q: string) => string;

// Matched against the provider name TMDB gives (lowercased), first match wins.
const SEARCH: [RegExp, Builder][] = [
  [/netflix/, (q) => `https://www.netflix.com/search?q=${q}`],
  [/amazon|prime video/, (q) => `https://www.primevideo.com/search?phrase=${q}`],
  [/disney/, (q) => `https://www.disneyplus.com/search?q=${q}`],
  [/apple tv/, (q) => `https://tv.apple.com/search?term=${q}`],
  [/^hulu/, (q) => `https://www.hulu.com/search?q=${q}`],
  [/peacock/, (q) => `https://www.peacocktv.com/watch/search?q=${q}`],
  [/youtube/, (q) => `https://www.youtube.com/results?search_query=${q}`],
  [/google play|google tv/, (q) => `https://play.google.com/store/search?q=${q}&c=movies`],
  [/crunchyroll/, (q) => `https://www.crunchyroll.com/search?q=${q}`],
  [/^tubi/, (q) => `https://tubitv.com/search/${q}`],
  [/mubi/, (q) => `https://mubi.com/en/search/films?query=${q}`],
  [/microsoft store/, (q) => `https://www.microsoft.com/en-us/search/shop/movies?q=${q}`],
];

export function watchLink(providerName: string, titleName: string, fallback: string | null) {
  const name = providerName.toLowerCase();
  const hit = SEARCH.find(([re]) => re.test(name));
  if (hit) return hit[1](encodeURIComponent(titleName));
  return fallback;
}
