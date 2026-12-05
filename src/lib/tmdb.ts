import "server-only";
import { serverEnv } from "@/env";

/**
 * Minimal TMDB client. Rule: never call this on a normal page view. Fetch once,
 * save to our database (titles, seasons, ...), and refresh from scheduled jobs.
 * Attribution to TMDB is required wherever its data is shown (see SiteFooter).
 */

const API = "https://api.themoviedb.org/3";

export type MediaType = "movie" | "tv";

export class TmdbError extends Error {
  constructor(
    public status: number,
    path: string,
  ) {
    super(`TMDB ${status} for ${path}`);
    this.name = "TmdbError";
  }
}

export async function tmdbFetch<T>(path: string, params: Record<string, string | number | undefined> = {}): Promise<T> {
  const url = new URL(`${API}${path}`);
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined) url.searchParams.set(key, String(value));
  }

  for (let attempt = 0; attempt < 3; attempt++) {
    let res: Response;
    try {
      res = await fetch(url, {
        headers: { Authorization: `Bearer ${serverEnv().TMDB_READ_ACCESS_TOKEN}`, Accept: "application/json" },
        cache: "no-store",
        signal: AbortSignal.timeout(15_000),
      });
    } catch (e) {
      // Network hiccups (connection reset, timeout): wait and retry.
      if (attempt === 2) throw e;
      await new Promise((r) => setTimeout(r, 500 * (attempt + 1)));
      continue;
    }
    if (res.ok) return (await res.json()) as T;
    // Back off on rate limiting (TMDB returns 429) and transient errors.
    if (res.status === 429 || res.status >= 500) {
      const retryAfter = Number(res.headers.get("retry-after")) || attempt + 1;
      await new Promise((r) => setTimeout(r, retryAfter * 1000));
      continue;
    }
    throw new TmdbError(res.status, path);
  }
  throw new TmdbError(429, path);
}
