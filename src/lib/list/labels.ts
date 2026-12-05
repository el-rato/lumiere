/** Labels shared by client and server components. */

export const LIST_STATUSES = ["watching", "completed", "on_hold", "dropped", "plan_to_watch"] as const;
export type ListStatus = (typeof LIST_STATUSES)[number];

/** Movies are watched in one go, so they skip Watching and On Hold. */
export function statusesFor(mediaType: "movie" | "tv"): ListStatus[] {
  return mediaType === "movie" ? ["completed", "plan_to_watch", "dropped"] : [...LIST_STATUSES];
}

export function statusLabel(status: ListStatus, mediaType: "movie" | "tv" = "tv") {
  switch (status) {
    case "watching":
      return "Watching";
    case "completed":
      return mediaType === "movie" ? "Watched" : "Completed";
    case "on_hold":
      return "On Hold";
    case "dropped":
      return "Dropped";
    case "plan_to_watch":
      return "Plan to Watch";
  }
}

/** Plain-language meaning of each score, MyAnimeList style. */
export const SCORE_LABELS: Record<number, string> = {
  10: "Masterpiece",
  9: "Great",
  8: "Very good",
  7: "Good",
  6: "Fine",
  5: "Average",
  4: "Bad",
  3: "Very bad",
  2: "Horrible",
  1: "Appalling",
};
