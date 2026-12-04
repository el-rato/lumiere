import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { serverEnv } from "@/env";

/**
 * Jobs that need TMDB, triggered by Supabase pg_cron through pg_net:
 *   select net.http_post(
 *     url := 'https://YOUR-DOMAIN/api/cron/refresh-airing',
 *     headers := jsonb_build_object('Authorization', 'Bearer ' || <CRON_SECRET from Vault>)
 *   );
 * Each run should handle a small batch so it finishes within Vercel's function time limit.
 * Pure-SQL jobs (rankings rebuild) run inside pg_cron directly and don't come here.
 */

const JOBS: Record<string, () => Promise<unknown>> = {
  // "refresh-airing": refreshAiringShows,
  // "refresh-trending": refreshTrending,
};

function authorized(request: NextRequest) {
  const expected = Buffer.from(`Bearer ${serverEnv().CRON_SECRET}`);
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  return given.length === expected.length && timingSafeEqual(given, expected);
}

export async function POST(request: NextRequest, ctx: RouteContext<"/api/cron/[job]">) {
  if (!authorized(request)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { job } = await ctx.params;
  const run = JOBS[job];
  if (!run) return NextResponse.json({ error: `unknown job: ${job}` }, { status: 404 });

  const result = await run();
  return NextResponse.json({ ok: true, job, result });
}
