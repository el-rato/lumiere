/**
 * Words for a title's description when TMDB has none in English: the
 * language's name, and a plain one-line summary built from what we do know.
 */

const languageNames = new Intl.DisplayNames(["en"], { type: "language" });

/** "fr" → "French". Unknown codes come back unchanged. */
export function languageName(code: string | null | undefined) {
  if (!code) return null;
  try {
    return languageNames.of(code) ?? code;
  } catch {
    return code;
  }
}

/** "2026-12-24" → "December 24, 2026". */
export const formatLongDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
const formatDate = formatLongDate;

/**
 * e.g. "A Tamil-language action film, out December 24, 2026." or
 * "A German comedy series that first aired in 2015."
 * `today` is an ISO date (YYYY-MM-DD), passed in so this stays pure.
 */
export function fallbackDescription(t: {
  mediaType: "movie" | "tv";
  originalLanguage: string | null;
  genres: string[];
  releaseDate: string | null;
  year: number | null;
  today: string;
}) {
  const lang = t.originalLanguage && t.originalLanguage !== "en" ? languageName(t.originalLanguage) : null;
  const kinds = t.genres
    .slice(0, 2)
    .map((g) => g.replace(" & ", " and ").toLowerCase())
    .join(" and ");
  const noun = t.mediaType === "movie" ? "film" : "series";
  const what = [lang ? `${lang}-language` : null, kinds || null, noun].filter(Boolean).join(" ");
  const article = /^[aeiou]/i.test(what) ? "An" : "A";

  let when = "";
  if (t.releaseDate && t.releaseDate > t.today) {
    when = t.mediaType === "movie" ? `, out ${formatDate(t.releaseDate)}` : `, starting ${formatDate(t.releaseDate)}`;
  } else if (t.year) {
    when = t.mediaType === "movie" ? ` from ${t.year}` : ` that first aired in ${t.year}`;
  }
  return `${article} ${what}${when}.`;
}
