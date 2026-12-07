import "server-only";
import { inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import type { FeaturedTitle } from "@/components/discover/featured-carousel";
import type { DiscoverTheme } from "@/lib/discover-themes";
import { getEntriesForTmdb } from "@/lib/list/queries";
import { getRecs } from "@/lib/recs/engine";
import { getGenres, getThemeTitles } from "@/lib/tmdb-browse";
import { withWorldScores } from "@/lib/titles/rankings";

/** What Discover's featured section shows (website only). */
export type Featured =
  | { kind: "titles"; titles: FeaturedTitle[] }
  | { kind: "signIn" }
  | { kind: "rate" }
  | { kind: "error" };

async function genreNames(ids: number[]) {
  const all = (await Promise.all([getGenres("movie"), getGenres("tv")])).flat();
  return ids.flatMap((id) => all.find((g) => g.id === id)?.name ?? []);
}

/** A theme's titles: cached TMDB discover (src/lib/tmdb-browse.ts), with our scores and the viewer's statuses. */
export async function themeFeatured(theme: DiscoverTheme, day: string, userId: string | null): Promise<Featured> {
  const raw = await withWorldScores(await getThemeTitles(theme, day));
  if (raw.length === 0) return { kind: "error" };
  const entries = userId === null ? new Map() : await getEntriesForTmdb(userId, raw);
  const titles = await Promise.all(
    raw.map(async (t) => ({
      ...t,
      genres: await genreNames(t.genreIds),
      rating: t.voteAverage || null,
      reason: null,
      status: entries.get(`${t.mediaType}:${t.tmdbId}`)?.status ?? null,
    })),
  );
  return { kind: "titles", titles };
}

/** The user's For You picks (never titles already on their list), read from saved recommendations. */
export async function forYouFeatured(userId: string, region: string): Promise<Featured> {
  const picks = (await getRecs(userId, region)).forYou.filter((r) => r.backdropPath !== null).slice(0, 20);
  if (picks.length === 0) return { kind: "rate" };
  const details = await db
    .select({ id: schema.titles.id, overview: schema.titles.overview, genreIds: schema.titles.genreIds })
    .from(schema.titles)
    .where(inArray(schema.titles.id, picks.map((p) => p.titleId)));
  const titles = await Promise.all(
    picks.map(async (p) => {
      const d = details.find((x) => x.id === p.titleId);
      return { ...p, overview: d?.overview ?? "", genres: await genreNames(d?.genreIds ?? []), rating: p.voteAverage ?? null, status: null };
    }),
  );
  return { kind: "titles", titles };
}
