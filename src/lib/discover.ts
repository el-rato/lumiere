/** Discover filter state and URLs, shared by the page (server) and the filter toolbar (client). */

export type DiscoverState = {
  type: "movie" | "tv";
  genre?: number;
  /** Subgenre slug from src/lib/subgenres.ts; only kept together with its parent genre. */
  sub?: string;
  decade?: number;
  sort: "popular" | "top" | "new";
};

export const DECADES = [2020, 2010, 2000, 1990, 1980, 1970, 1960];
export const SORTS = [
  { value: "popular", label: "Most popular" },
  { value: "top", label: "Highest rated" },
  { value: "new", label: "Newest" },
] as const;

export function discoverHref(state: DiscoverState, page = 1) {
  const qs = new URLSearchParams();
  if (state.type === "tv") qs.set("type", "tv");
  if (state.genre) qs.set("genre", String(state.genre));
  if (state.genre && state.sub) qs.set("sub", state.sub);
  if (state.decade) qs.set("decade", String(state.decade));
  if (state.sort !== "popular") qs.set("sort", state.sort);
  if (page > 1) qs.set("page", String(page));
  const s = qs.toString();
  return s ? `/discover?${s}` : "/discover";
}
