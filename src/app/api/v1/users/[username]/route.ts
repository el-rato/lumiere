import type { NextRequest } from "next/server";
import { apiAuth, handle, json, notFound } from "@/lib/api/server";
import {
  getFavorites,
  getProfileBackdrop,
  getProfileByUsername,
  getProfileStats,
  getRecentActivity,
  getScoreSpread,
  getTopGenres,
} from "@/lib/list/queries";

/** A profile page: header, stats and recent activity. Private profiles show only the header to others. */
export async function GET(request: NextRequest, ctx: RouteContext<"/api/v1/users/[username]">) {
  return handle(async () => {
    const name = decodeURIComponent((await ctx.params).username);
    if (!/^[A-Za-z0-9_]{3,20}$/.test(name)) return notFound("No one has that username.");
    const profile = await getProfileByUsername(name);
    if (!profile?.username) return notFound("No one has that username.");
    const viewer = await apiAuth(request);
    const isOwner = viewer?.user.id === profile.id;
    const header = {
      username: profile.username,
      avatarUrl: profile.avatarUrl,
      bannerUrl: profile.bannerUrl,
      bannerFocus: profile.bannerFocus,
      bio: profile.bio,
      visibility: profile.visibility,
      createdAt: profile.createdAt,
    };
    if (profile.visibility === "private" && !isOwner) {
      return json({
        profile: header,
        isOwner,
        isPrivate: true,
        stats: null,
        recent: [],
        backdropPath: null,
        favorites: [],
        scoreSpread: null,
        topGenres: [],
      });
    }
    const [stats, recent, backdropPath, favorites, scoreSpread, topGenres] = await Promise.all([
      getProfileStats(profile.id),
      getRecentActivity(profile.id, 12),
      profile.bannerUrl ? null : getProfileBackdrop(profile.id),
      getFavorites(profile.id),
      getScoreSpread(profile.id),
      getTopGenres(profile.id),
    ]);
    return json({ profile: header, isOwner, isPrivate: false, stats, recent, backdropPath, favorites, scoreSpread, topGenres });
  });
}
