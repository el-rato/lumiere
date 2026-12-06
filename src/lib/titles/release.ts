/**
 * Whether a title is out yet. Before release, any score is from early
 * screenings or hype votes, so we hide scores and say "Not released yet".
 * Pure, so it works on the server, in client components and in the API.
 */

/** Today as an ISO date (YYYY-MM-DD, UTC), the same format as release dates. */
export const todayIso = () => new Date().toISOString().slice(0, 10);

/**
 * True when the release (or first air) date is after today, or when there's
 * no date and no year at all (an announced title with no release set).
 */
export function isUnreleased(t: { releaseDate?: string | null; year?: number | null }, today = todayIso()) {
  if (t.releaseDate) return t.releaseDate > today;
  return t.releaseDate === null && t.year == null;
}

export const UNRELEASED_LABEL = "Not released yet";
