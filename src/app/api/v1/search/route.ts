import type { NextRequest } from "next/server";
import { apiAuth, handle, intParam, json, withEntries } from "@/lib/api/server";
import { enforceRateLimit, RateLimitError } from "@/lib/ratelimit";
import { searchTitles } from "@/lib/tmdb-browse";

/** Search movies, shows and people (TMDB through the cached browse helpers). */
export async function GET(request: NextRequest) {
  return handle(async () => {
    const sp = request.nextUrl.searchParams;
    const q = (sp.get("q") ?? "").trim().slice(0, 100);
    const page = intParam(sp.get("page"), { max: 20 }) ?? 1;
    if (!q) return json({ titles: [], people: [], totalPages: 0 });

    const auth = await apiAuth(request);
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
    try {
      // The app searches as you type, so this is limited like other requests that may reach TMDB.
      await enforceRateLimit("search", auth?.user.id ?? `ip:${ip}`);
    } catch (e) {
      if (e instanceof RateLimitError) return json({ ok: false, reason: "error", message: e.message }, 429);
      throw e;
    }

    const res = await searchTitles(q, page).catch(() => null);
    if (!res) return json({ ok: false, reason: "error", message: "Search isn't working right now. Try again in a minute." }, 502);
    return json({
      titles: await withEntries(auth?.user.id, res.titles),
      people: page === 1 ? res.people : [],
      totalPages: Math.min(res.totalPages, 20),
    });
  });
}
