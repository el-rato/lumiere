import "server-only";
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import { serverEnv } from "@/env";

type Limiter = { limit: (key: string) => Promise<{ success: boolean; reset: number }> };

const limiters = new Map<string, Limiter>();

/** Allow everything when Upstash isn't configured (local development). */
const noLimit: Limiter = { limit: async () => ({ success: true, reset: 0 }) };

/**
 * Named sliding-window limiters. Add new ones here.
 * - write: list changes, scores, +1 episode, watchlist edits
 * - review: posting or editing reviews
 * - search: search requests that may call TMDB
 * - signin: password sign-in attempts, per email address
 * - upload: profile picture and banner uploads
 * - episodes: opening a season whose episodes aren't saved yet (asks TMDB), per user or IP
 */
const RULES = {
  write: { tokens: 60, window: "1 m" },
  review: { tokens: 10, window: "10 m" },
  search: { tokens: 30, window: "1 m" },
  signin: { tokens: 10, window: "10 m" },
  upload: { tokens: 20, window: "10 m" },
  episodes: { tokens: 30, window: "1 m" },
} as const;

export type LimitName = keyof typeof RULES;

function getLimiter(name: LimitName): Limiter {
  const existing = limiters.get(name);
  if (existing) return existing;

  const env = serverEnv();
  if (!env.UPSTASH_REDIS_REST_URL || !env.UPSTASH_REDIS_REST_TOKEN) {
    if (process.env.NODE_ENV === "production") throw new Error("Upstash Redis is not configured");
    limiters.set(name, noLimit);
    return noLimit;
  }

  const rule = RULES[name];
  const limiter = new Ratelimit({
    redis: new Redis({ url: env.UPSTASH_REDIS_REST_URL, token: env.UPSTASH_REDIS_REST_TOKEN }),
    limiter: Ratelimit.slidingWindow(rule.tokens, rule.window),
    prefix: `mml:${name}`,
  });
  limiters.set(name, limiter);
  return limiter;
}

export class RateLimitError extends Error {
  constructor(public retryAt: number) {
    super("You're going a bit fast. Try again in a moment.");
    this.name = "RateLimitError";
  }
}

/** Throws RateLimitError when `key` (usually the user id) is over the limit. */
export async function enforceRateLimit(name: LimitName, key: string) {
  const { success, reset } = await getLimiter(name).limit(key);
  if (!success) throw new RateLimitError(reset);
}
