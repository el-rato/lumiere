/** Rankings URL with its filters. Safe on client and server. */
export type RankingFilterState = { list: string; genre?: number; decade?: number };

export function rankingHref(s: RankingFilterState, page = 1) {
  const q = new URLSearchParams({ list: s.list });
  if (s.genre) q.set("genre", String(s.genre));
  if (s.decade) q.set("decade", String(s.decade));
  if (page > 1) q.set("page", String(page));
  return `/rankings?${q}`;
}
