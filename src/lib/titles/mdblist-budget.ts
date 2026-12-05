import "server-only";
import { Redis } from "@upstash/redis";
import { serverEnv } from "@/env";

/**
 * Keeps us inside MDBList's daily request limit (1,000 on the free tier, per
 * MDBList account, reset at 00:00 UTC). The count lives in Upstash Redis so
 * every server instance shares it; without Upstash (local development) it's
 * kept in memory. We also trust MDBList's own X-RateLimit-Remaining header,
 * since anything else using the same account spends from the same pool.
 *
 * Spending rules, out of DAILY_LIMIT:
 * - page views may look up one title while less than PAGE_VIEW_SHARE is used,
 * - the batch job may spend up to everything but SAFETY_MARGIN,
 * - nothing is sent after a 429 until MDBList's Retry-After has passed.
 */

const DAILY_LIMIT = 1000;
const PAGE_VIEW_SHARE = 0.4; // 400 single lookups a day at most
const SAFETY_MARGIN = 50; // never spend the last 50

export type Spender = "page" | "job";

const day = () => new Date().toISOString().slice(0, 10);
const secondsToMidnightUtc = () => {
  const now = new Date();
  return Math.ceil((Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1) - now.getTime()) / 1000);
};

let redis: Redis | null | undefined;
function getRedis() {
  if (redis !== undefined) return redis;
  const env = serverEnv();
  redis =
    env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN
      ? new Redis({ url: env.UPSTASH_REDIS_REST_URL, token: env.UPSTASH_REDIS_REST_TOKEN })
      : null;
  return redis;
}

// In-memory stand-in for local development.
const memory = { day: "", used: 0, remaining: null as number | null, blockedUntil: 0 };
function mem() {
  if (memory.day !== day()) Object.assign(memory, { day: day(), used: 0, remaining: null });
  return memory;
}

const keys = () => ({ used: `mml:mdblist:used:${day()}`, remaining: `mml:mdblist:remaining:${day()}`, blocked: "mml:mdblist:blocked" });

function cap(spender: Spender) {
  return spender === "page" ? Math.floor(DAILY_LIMIT * PAGE_VIEW_SHARE) : DAILY_LIMIT - SAFETY_MARGIN;
}

/**
 * Reserve one request. Returns false when the budget for this kind of spender
 * is used up (the request must not be sent).
 */
export async function reserve(spender: Spender): Promise<boolean> {
  const r = getRedis();
  if (!r) {
    const m = mem();
    if (Date.now() < m.blockedUntil) return false;
    if (m.remaining !== null && m.remaining <= SAFETY_MARGIN) return false;
    if (m.used >= cap(spender)) return false;
    m.used++;
    return true;
  }
  const k = keys();
  const [blocked, remaining] = await r.mget<[string | null, string | null]>(k.blocked, k.remaining);
  if (blocked) return false;
  if (remaining !== null && Number(remaining) <= SAFETY_MARGIN) return false;
  const used = await r.incr(k.used);
  if (used === 1) await r.expire(k.used, 2 * 24 * 3600);
  if (used > cap(spender)) {
    await r.decr(k.used);
    return false;
  }
  return true;
}

/** Record what MDBList told us after a request. */
export async function settle(res: Response) {
  const r = getRedis();
  if (res.status === 429) {
    const wait = Number(res.headers.get("retry-after")) || secondsToMidnightUtc();
    if (r) await r.set(keys().blocked, "1", { ex: Math.max(60, wait) });
    else mem().blockedUntil = Date.now() + wait * 1000;
    return;
  }
  const remaining = Number(res.headers.get("x-ratelimit-remaining"));
  if (!Number.isFinite(remaining) || res.headers.get("x-ratelimit-remaining") === null) return;
  if (r) await r.set(keys().remaining, String(remaining), { ex: secondsToMidnightUtc() });
  else mem().remaining = remaining;
}

/** For the job's result and debugging: how much of today's budget is spent. */
export async function usage() {
  const r = getRedis();
  if (!r) {
    const m = mem();
    return { used: m.used, remaining: m.remaining, blocked: Date.now() < m.blockedUntil, shared: false };
  }
  const k = keys();
  const [used, remaining, blocked] = await r.mget<[string | null, string | null, string | null]>(k.used, k.remaining, k.blocked);
  return { used: Number(used ?? 0), remaining: remaining === null ? null : Number(remaining), blocked: Boolean(blocked), shared: true };
}
