import "server-only";
import { eq } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { z } from "zod";
import { db, schema } from "@/db";
import { seededRandom, shuffle } from "@/lib/seeded";

/**
 * Discover's themes: named moods ("Adrenaline", "Heists and cons") that open the
 * page instead of a filter form. They live in the `discover_themes` table, so they
 * can be added, changed or hidden without a deploy. Each day shows a rotating set:
 * seasonal themes in their months, a few matching the viewer's favourite genres,
 * then the rest in a new order every day. Website only: the Android app keeps its own Discover.
 */

/** A TMDB discover query. Every field narrows the results; lists mean "any of". Strict, so a typo in the database is caught. */
const querySchema = z
  .object({
    genres: z.array(z.int()).optional(),
    withoutGenres: z.array(z.int()).optional(),
    /** TMDB keyword ids (search them at themoviedb.org/search/keyword). */
    keywords: z.array(z.int()).optional(),
    /** Original language, ISO 639-1 ("ko", "ja"). */
    language: z.string().length(2).optional(),
    fromYear: z.int().optional(),
    toYear: z.int().optional(),
    /** TMDB average, 0–10. */
    minScore: z.number().optional(),
    /** Minutes. */
    maxRuntime: z.int().optional(),
  })
  .strict();

export type ThemeQuery = z.infer<typeof querySchema>;

const themeSchema = z.object({
  slug: z.string(),
  name: z.string(),
  blurb: z.string(),
  movie: querySchema.nullable(),
  tv: querySchema.nullable(),
  months: z.array(z.int().min(1).max(12)).nullable(),
});

export type DiscoverTheme = z.infer<typeof themeSchema>;

/** The personalized view: picks from your ratings. Lives in the same `theme` URL parameter. */
export const FOR_YOU = { slug: "for-you", name: "For You", blurb: "Picked from what you've rated and watched" };

/** How many theme buttons a day shows, and how many of those are picked for the viewer's taste. */
const SHOWN = 12;
const TAILORED = 3;

/** Every active theme, cached for an hour. A row whose query doesn't parse is skipped and logged. */
export async function getThemes(): Promise<DiscoverTheme[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("discover-themes");
  const rows = await db.select().from(schema.discoverThemes).where(eq(schema.discoverThemes.active, true));
  return rows.flatMap((row) => {
    const parsed = themeSchema.safeParse(row);
    if (parsed.success) return [parsed.data];
    console.error(`discover_themes "${row.slug}" skipped: ${parsed.error.message}`);
    return [];
  });
}

/** The viewer's favourite genres (TMDB ids, weighted), saved by the recommendations engine. Empty signed out. */
export async function getTasteGenres(userId: string | null): Promise<Taste> {
  if (userId === null) return [];
  const rows = await db
    .select({ topGenres: schema.userTaste.topGenres })
    .from(schema.userTaste)
    .where(eq(schema.userTaste.userId, userId));
  return rows.at(0)?.topGenres ?? [];
}

type Taste = { id: number; weight: number }[];

/** Today's themes in today's order (UTC, the same for everyone): out-of-season ones left out. */
function dayOrder(themes: DiscoverTheme[], day: string) {
  const month = Number(day.slice(5, 7));
  const order = themes.filter((t) => t.months === null || t.months.includes(month));
  shuffle(order, seededRandom(`${day}:themes`));
  return order;
}

/** How well a theme's genres match the viewer's favourites. Themes built on keywords or languages alone score 0. */
function tasteScore(theme: DiscoverTheme, taste: Taste) {
  const genres = new Set([...(theme.movie?.genres ?? []), ...(theme.tv?.genres ?? [])]);
  return taste.reduce((sum, g) => (genres.has(g.id) ? sum + g.weight : sum), 0);
}

/** The theme Discover opens on when none is picked: a different one each day. Undefined only if there are no themes. */
export const themeOfDay = (themes: DiscoverTheme[], day: string) => dayOrder(themes, day).at(0);

/** The buttons to show today: seasonal themes first, then the best matches for the viewer, then the day's rotation. */
export function themesForToday(themes: DiscoverTheme[], day: string, taste: Taste) {
  const order = dayOrder(themes, day);
  const seasonal = order.filter((t) => t.months !== null);
  const tailored = order
    .map((t) => ({ t, score: tasteScore(t, taste) }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, TAILORED)
    .map((x) => x.t);
  return [...new Set([...seasonal, ...tailored, ...order])].slice(0, SHOWN);
}

/** "Surprise me": any of today's in-season themes but the current one. Random per request. */
export function surpriseTheme(themes: DiscoverTheme[], day: string, current: string) {
  const others = dayOrder(themes, day).filter((t) => t.slug !== current);
  return others.at(Math.floor(Math.random() * others.length));
}
