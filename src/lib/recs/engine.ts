import "server-only";
import { and, eq, inArray, isNotNull, sql } from "drizzle-orm";
import { io } from "next/cache";
import { db, schema } from "@/db";
import type { ListStatus } from "@/lib/list/labels";
import { getTitleExtras, type BrowseItem } from "@/lib/tmdb-browse";
import type { MediaType } from "@/lib/tmdb";
import { ensureVectors } from "./features";

/**
 * Personal picks (SPEC.md "Recommendations"). Two sources, blended:
 *  1. TMDB's recommendations for the user's best-liked titles (cached TMDB data, see tmdb-browse.ts).
 *  2. Content match: the user's taste vector against title feature vectors (pgvector).
 * Results go to recs_cache and are rebuilt on the next load after any rating, status change or
 * feedback (user_taste.dirty), or once a day. Nothing here costs anything beyond the database.
 */

const MAX_AGE_MS = 24 * 60 * 60 * 1000;
const FOR_YOU = 20;
const BECAUSE_ROWS = 2;
const BECAUSE_SIZE = 12;
const TONIGHT = 10;
const SEEDS = 6;

type Signal = {
  titleId: number;
  mediaType: MediaType;
  tmdbId: number;
  name: string;
  genreIds: number[];
  status: ListStatus;
  score: number | null;
  favorite: boolean;
  updatedAt: Date;
  weight: number;
  moreLikeThis: boolean;
};

type Candidate = {
  key: string;
  mediaType: MediaType;
  tmdbId: number;
  titleId?: number;
  item?: BrowseItem;
  score: number;
  /** Seed title id → how much that seed contributed. */
  bySeed: Map<number, number>;
  similarity: number;
};

const keyOf = (t: { mediaType: MediaType; tmdbId: number }) => `${t.mediaType}:${t.tmdbId}`;

/** How much each list entry says about taste. Scores count relative to the user's own average. */
function weigh(e: Omit<Signal, "weight" | "moreLikeThis">, mean: number, moreLikeThis: boolean) {
  let w: number;
  if (e.score != null) w = (e.score - 5.5) / 2.25 + (e.score - mean) / 3;
  else
    w = {
      completed: 1,
      watching: 0.8,
      on_hold: 0.2,
      dropped: -1.5,
      plan_to_watch: 0.3,
    }[e.status];
  if (e.favorite) w += 2;
  if (moreLikeThis) w += 2;
  return w;
}

/** The one-line reason shown under a pick. */
function reasonFor(seed: Signal) {
  if (seed.moreLikeThis) return `More like ${seed.name}`;
  if (seed.favorite) return `Because ${seed.name} is a favorite`;
  if (seed.score) return `Because you rated ${seed.name} ${seed.score}`;
  if (seed.status === "watching") return `Because you're watching ${seed.name}`;
  return `Because you watched ${seed.name}`;
}

async function loadSignals(userId: string) {
  const [entries, feedback] = await Promise.all([
    db
      .select({
        titleId: schema.titles.id,
        mediaType: schema.titles.mediaType,
        tmdbId: schema.titles.tmdbId,
        name: schema.titles.name,
        genreIds: schema.titles.genreIds,
        status: schema.listEntries.status,
        score: schema.listEntries.score,
        favorite: schema.listEntries.favorite,
        updatedAt: schema.listEntries.updatedAt,
      })
      .from(schema.listEntries)
      .innerJoin(schema.titles, eq(schema.titles.id, schema.listEntries.titleId))
      .where(eq(schema.listEntries.userId, userId)),
    db
      .select({
        titleId: schema.recFeedback.titleId,
        action: schema.recFeedback.action,
        mediaType: schema.titles.mediaType,
        tmdbId: schema.titles.tmdbId,
        name: schema.titles.name,
        genreIds: schema.titles.genreIds,
      })
      .from(schema.recFeedback)
      .innerJoin(schema.titles, eq(schema.titles.id, schema.recFeedback.titleId))
      .where(eq(schema.recFeedback.userId, userId)),
  ]);
  const scored = entries.filter((e) => e.score != null);
  const mean = scored.length ? scored.reduce((a, e) => a + e.score!, 0) / scored.length : 7;
  const more = new Set(feedback.filter((f) => f.action === "more_like_this").map((f) => f.titleId));

  const signals: Signal[] = entries.map((e) => ({ ...e, weight: weigh(e, mean, more.has(e.titleId)), moreLikeThis: more.has(e.titleId) }));
  // "More like this" on a title that isn't on the list still steers picks.
  for (const f of feedback) {
    if (f.action !== "more_like_this" || signals.some((s) => s.titleId === f.titleId)) continue;
    signals.push({
      titleId: f.titleId,
      mediaType: f.mediaType,
      tmdbId: f.tmdbId,
      name: f.name,
      genreIds: f.genreIds,
      status: "plan_to_watch",
      score: null,
      favorite: false,
      updatedAt: new Date(),
      weight: 2.5,
      moreLikeThis: true,
    });
  }
  // Titles never to suggest: on the list, dismissed or already seen.
  const exclude = new Set<string>(entries.map(keyOf));
  for (const f of feedback) if (f.action !== "more_like_this") exclude.add(keyOf(f));
  const notInterested = feedback.filter((f) => f.action === "not_interested").map((f) => f.titleId);
  return { signals, exclude, notInterested };
}

/** The user's favourite genres, weighted by how much they liked each title. */
function topGenres(signals: Signal[]) {
  const totals = new Map<number, number>();
  for (const s of signals) {
    if (s.weight <= 0 || s.status === "plan_to_watch") continue;
    for (const g of s.genreIds) totals.set(g, (totals.get(g) ?? 0) + s.weight);
  }
  return [...totals.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([id, weight]) => ({ id, weight: Math.round(weight * 100) / 100 }));
}

/** Weighted average of the feature vectors of titles the user reacted to; null without any. */
async function tasteVector(signals: Signal[], notInterested: number[]) {
  const weights = new Map<number, number>();
  for (const s of signals) if (s.weight !== 0 && s.status !== "plan_to_watch") weights.set(s.titleId, s.weight);
  for (const id of notInterested) weights.set(id, (weights.get(id) ?? 0) - 1);
  const ids = [...weights.keys()];
  if (!ids.length) return null;
  await ensureVectors(ids);
  const rows = await db
    .select({ titleId: schema.titleFeatures.titleId, vec: schema.titleFeatures.featureVec })
    .from(schema.titleFeatures)
    .where(and(inArray(schema.titleFeatures.titleId, ids), isNotNull(schema.titleFeatures.featureVec)));
  // Needs a few liked titles with vectors to mean anything.
  if (rows.filter((r) => (weights.get(r.titleId) ?? 0) > 0).length < 2) return null;
  const sum = new Array<number>(rows[0].vec!.length).fill(0);
  for (const r of rows) {
    const w = weights.get(r.titleId) ?? 0;
    r.vec!.forEach((v, i) => (sum[i] += w * v));
  }
  const norm = Math.hypot(...sum);
  return norm ? sum.map((v) => v / norm) : null;
}

const vectorLiteral = (v: number[]) => `[${v.map((x) => x.toFixed(6)).join(",")}]`;

/** Titles closest to the taste vector, among titles we hold vectors for. */
async function contentMatches(taste: number[], limit = 150) {
  const lit = vectorLiteral(taste);
  const rows = await db.execute<{ title_id: number; media_type: MediaType; tmdb_id: number; sim: number; votes: number | null }>(sql`
    select f.title_id, t.media_type, t.tmdb_id, 1 - (f.feature_vec <=> ${lit}::vector) as sim, t.tmdb_vote_count as votes
    from ${schema.titleFeatures} f
    join ${schema.titles} t on t.id = f.title_id
    where f.feature_vec is not null and not t.adult and t.poster_path is not null
    order by f.feature_vec <=> ${lit}::vector
    limit ${limit}
  `);
  return rows.map((r) => ({
    titleId: Number(r.title_id),
    mediaType: r.media_type,
    tmdbId: Number(r.tmdb_id),
    sim: Number(r.sim),
    votes: Number(r.votes ?? 0),
  }));
}

/** Saves TMDB-only picks as light title rows (like ranking candidates), so recs_cache can point at them. */
async function titleIdsFor(items: BrowseItem[]) {
  if (!items.length) return new Map<string, number>();
  await db
    .insert(schema.titles)
    .values(
      items.map((x) => ({
        mediaType: x.mediaType,
        tmdbId: x.tmdbId,
        name: x.name,
        originalLanguage: x.originalLanguage,
        overview: x.overview || null,
        year: x.year,
        releaseDate: x.releaseDate,
        posterPath: x.posterPath,
        backdropPath: x.backdropPath,
        tmdbVoteAverage: x.voteAverage,
        tmdbVoteCount: x.voteCount,
        cachedAt: new Date(0), // Full details are imported on first view.
      })),
    )
    .onConflictDoNothing();
  const pairs = sql.join(
    items.map((i) => sql`(${i.mediaType}::media_type, ${i.tmdbId}::int)`),
    sql`, `,
  );
  const rows = await db
    .select({ id: schema.titles.id, mediaType: schema.titles.mediaType, tmdbId: schema.titles.tmdbId })
    .from(schema.titles)
    .where(sql`(${schema.titles.mediaType}, ${schema.titles.tmdbId}) in (${pairs})`);
  return new Map(rows.map((r) => [keyOf(r), r.id]));
}

type CacheRow = typeof schema.recsCache.$inferInsert;

/** Works out every row of picks for the user and saves them. */
export async function computeRecs(userId: string, region: string) {
  const { signals, exclude, notInterested } = await loadSignals(userId);
  const genres = topGenres(signals);
  const taste = await tasteVector(signals, notInterested);

  // 1. TMDB recommendations for the best-liked titles (latest first among equals).
  const seeds = signals
    .filter((s) => (s.weight >= 1 && s.status !== "plan_to_watch") || s.moreLikeThis)
    .sort((a, b) => b.weight - a.weight || b.updatedAt.getTime() - a.updatedAt.getTime())
    .slice(0, SEEDS);
  const extras = await Promise.all(
    seeds.map((s) => getTitleExtras(s.mediaType, s.tmdbId, region).then((x) => x.similar).catch(() => [] as BrowseItem[])),
  );

  const candidates = new Map<string, Candidate>();
  const bySeed = new Map<number, BrowseItem[]>();
  seeds.forEach((seed, si) => {
    const list = extras[si].filter((x) => !exclude.has(keyOf(x)) && x.posterPath);
    bySeed.set(seed.titleId, list);
    list.forEach((item, pos) => {
      const k = keyOf(item);
      const c: Candidate = candidates.get(k) ?? { key: k, mediaType: item.mediaType, tmdbId: item.tmdbId, item, score: 0, bySeed: new Map(), similarity: 0 };
      const add = Math.min(seed.weight, 4) * (1 - pos / 25);
      c.score += add;
      c.bySeed.set(seed.titleId, (c.bySeed.get(seed.titleId) ?? 0) + add);
      candidates.set(k, c);
    });
  });

  // 2. Content match against the taste vector.
  const matches = taste ? await contentMatches(taste) : [];
  for (const m of matches) {
    const k = keyOf(m);
    if (exclude.has(k)) continue;
    const c: Candidate = candidates.get(k) ?? { key: k, mediaType: m.mediaType, tmdbId: m.tmdbId, score: 0, bySeed: new Map(), similarity: 0 };
    c.titleId = m.titleId;
    c.similarity = m.sim;
    c.score += 3 * m.sim * (m.votes < 50 ? 0.5 : 1);
    candidates.set(k, c);
  }

  // Quality: lean towards well-liked titles, away from obscure ones.
  for (const c of candidates.values()) {
    const avg = c.item?.voteAverage ?? 0;
    const votes = c.item?.voteCount ?? 100;
    if (avg) c.score += (avg - 6.5) * 0.15;
    if (votes < 50) c.score *= 0.6;
  }

  const ids = await titleIdsFor([...candidates.values()].flatMap((c) => (c.item && c.titleId == null ? [c.item] : [])));
  for (const c of candidates.values()) c.titleId ??= ids.get(c.key);

  const seedById = new Map(seeds.map((s) => [s.titleId, s]));
  const genreNames = await genreNameMap(genres.map((g) => g.id));
  const liked = genres.map((g) => genreNames.get(g.id)).filter(Boolean);
  const contentReason = liked.length ? `You like ${liked.slice(0, 2).join(" and ").toLowerCase()}` : "Matches what you like";
  const reason = (c: Candidate) => {
    const best = [...c.bySeed.entries()].sort((a, b) => b[1] - a[1])[0];
    const seed = best && seedById.get(best[0]);
    return seed ? reasonFor(seed) : contentReason;
  };

  // For you: best overall, nudged so one seed doesn't fill the row.
  const ranked = [...candidates.values()].filter((c) => c.titleId != null).sort((a, b) => b.score - a.score);
  const forYou: Candidate[] = [];
  const perSeed = new Map<number, number>();
  for (const c of ranked) {
    if (forYou.length >= FOR_YOU) break;
    const top = [...c.bySeed.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? -1;
    const n = perSeed.get(top) ?? 0;
    if (n >= 5 && ranked.length > FOR_YOU * 2) continue;
    perSeed.set(top, n + 1);
    forYou.push(c);
  }

  const now = new Date();
  const rows: CacheRow[] = forYou.map((c, i) => ({
    userId,
    titleId: c.titleId!,
    row: "for_you",
    score: FOR_YOU - i,
    reason: reason(c),
    generatedAt: now,
  }));

  // Because you liked X: the top seeds' own lists, minus what For you already shows. With a single
  // seed, For you is that list already, so there's no separate row.
  const shown = new Set(forYou.map((c) => c.key));
  let becauseRows = 0;
  for (const seed of seeds.length > 1 ? seeds : []) {
    if (becauseRows >= BECAUSE_ROWS) break;
    const list = (bySeed.get(seed.titleId) ?? []).filter((x) => !shown.has(keyOf(x))).slice(0, BECAUSE_SIZE);
    if (list.length < 6) continue;
    becauseRows++;
    list.forEach((x, i) => {
      const id = candidates.get(keyOf(x))?.titleId;
      if (id) rows.push({ userId, titleId: id, row: `because:${seed.titleId}`, score: BECAUSE_SIZE - i, reason: reasonFor(seed), generatedAt: now });
    });
  }

  rows.push(...(await tonight(userId, taste, candidates, now)));

  await db.transaction(async (tx) => {
    await tx.delete(schema.recsCache).where(eq(schema.recsCache.userId, userId));
    if (rows.length) await tx.insert(schema.recsCache).values(rows).onConflictDoNothing();
    await tx
      .insert(schema.userTaste)
      .values({ userId, tasteVector: taste, topGenres: genres, dirty: false })
      .onConflictDoUpdate({ target: schema.userTaste.userId, set: { tasteVector: taste, topGenres: genres, dirty: false, updatedAt: now } });
  });
  return { rows: rows.length, seeds: seeds.length, content: matches.length };
}

async function genreNameMap(ids: number[]) {
  if (!ids.length) return new Map<number, string>();
  const rows = await db.select().from(schema.genres).where(inArray(schema.genres.id, ids));
  return new Map(rows.map((g) => [g.id, g.name]));
}

function runtimeText(minutes: number | null) {
  if (!minutes) return null;
  const h = Math.floor(minutes / 60);
  return h ? `${h}h ${minutes % 60}m` : `${minutes}m`;
}

/** What to watch tonight: things the user already saved (Plan to Watch, watchlists), best match first. */
async function tonight(userId: string, taste: number[] | null, candidates: Map<string, Candidate>, now: Date): Promise<CacheRow[]> {
  const saved = await db.execute<{
    title_id: number;
    media_type: MediaType;
    tmdb_id: number;
    runtime: number | null;
    episode_runtime: number | null;
    vote: number | null;
    watchlist: string | null;
    planned: boolean;
    sim: number | null;
  }>(sql`
    select t.id as title_id, t.media_type, t.tmdb_id, t.runtime, t.episode_runtime, t.tmdb_vote_average as vote,
      (select w.name from ${schema.watchlistItems} wi join ${schema.watchlists} w on w.id = wi.watchlist_id
        where wi.title_id = t.id and w.user_id = ${userId} order by wi.added_at desc limit 1) as watchlist,
      exists (select 1 from ${schema.listEntries} e where e.user_id = ${userId} and e.title_id = t.id and e.status = 'plan_to_watch') as planned,
      ${taste ? sql`(select 1 - (f.feature_vec <=> ${vectorLiteral(taste)}::vector) from ${schema.titleFeatures} f where f.title_id = t.id)` : sql`null::float`} as sim
    from ${schema.titles} t
    where t.id in (
      select e.title_id from ${schema.listEntries} e where e.user_id = ${userId} and e.status = 'plan_to_watch'
      union
      select wi.title_id from ${schema.watchlistItems} wi join ${schema.watchlists} w on w.id = wi.watchlist_id
      where w.user_id = ${userId}
        and not exists (select 1 from ${schema.listEntries} e where e.user_id = ${userId} and e.title_id = wi.title_id and e.status in ('completed', 'dropped', 'watching'))
    )
    and (t.release_date is null or t.release_date <= now()::date)
    limit 300
  `);
  const scored = saved.map((s) => {
    const fromSeeds = candidates.get(`${s.media_type}:${s.tmdb_id}`)?.score ?? 0;
    const score = (Number(s.sim ?? 0) * 3) + fromSeeds * 0.5 + (Number(s.vote ?? 6.5) - 6.5) * 0.3;
    const minutes = s.media_type === "movie" ? s.runtime : s.episode_runtime;
    const where = s.watchlist ? `In your “${s.watchlist}” watchlist` : "On your Plan to Watch";
    const length = runtimeText(minutes);
    return {
      titleId: Number(s.title_id),
      score,
      reason: [where, s.media_type === "movie" ? length : length && `${length} an episode`].filter(Boolean).join(" · "),
    };
  });
  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, TONIGHT)
    .map((s, i) => ({ userId, titleId: s.titleId, row: "tonight", score: TONIGHT - i, reason: s.reason, generatedAt: now }));
}

// ---------------------------------------------------------------------------
// Reading picks
// ---------------------------------------------------------------------------

export type RecItem = {
  titleId: number;
  mediaType: MediaType;
  tmdbId: number;
  name: string;
  year: number | null;
  posterPath: string | null;
  backdropPath: string | null;
  voteAverage?: number;
  reason: string;
  /** In What to watch tonight: true for a new pick, false for a saved title (no feedback buttons). */
  fresh?: boolean;
};

export type RecRows = {
  forYou: RecItem[];
  because: { seed: { titleId: number; mediaType: MediaType; tmdbId: number; name: string }; items: RecItem[] }[];
  /** Saved titles only (Plan to Watch, watchlists). Kept for older app versions. */
  tonight: RecItem[];
  /** What to watch tonight as Home shows it: the For you picks with the saved titles mixed in. */
  watchTonight: RecItem[];
  /** True when the user hasn't rated or watched enough for picks yet. */
  needsRatings: boolean;
};

/** The user's picks, recomputed first if anything changed since (or they're a day old). */
export async function getRecs(userId: string, region = "US"): Promise<RecRows> {
  await io();
  const [state] = await db
    .select({ dirty: schema.userTaste.dirty, updatedAt: schema.userTaste.updatedAt })
    .from(schema.userTaste)
    .where(eq(schema.userTaste.userId, userId))
    .limit(1);
  if (!state || state.dirty || Date.now() - state.updatedAt.getTime() > MAX_AGE_MS) {
    await computeRecs(userId, region);
  }

  const rows = await db
    .select({
      row: schema.recsCache.row,
      reason: schema.recsCache.reason,
      titleId: schema.titles.id,
      mediaType: schema.titles.mediaType,
      tmdbId: schema.titles.tmdbId,
      name: schema.titles.name,
      year: schema.titles.year,
      posterPath: schema.titles.posterPath,
      backdropPath: schema.titles.backdropPath,
      vote: schema.titles.tmdbVoteAverage,
    })
    .from(schema.recsCache)
    .innerJoin(schema.titles, eq(schema.titles.id, schema.recsCache.titleId))
    .where(eq(schema.recsCache.userId, userId))
    .orderBy(sql`${schema.recsCache.score} desc`);

  const toItem = (r: (typeof rows)[number]): RecItem => ({
    titleId: r.titleId,
    mediaType: r.mediaType,
    tmdbId: r.tmdbId,
    name: r.name,
    year: r.year,
    posterPath: r.posterPath,
    backdropPath: r.backdropPath,
    voteAverage: r.vote ?? undefined,
    reason: r.reason,
  });
  const forYou = rows.filter((r) => r.row === "for_you").map(toItem);
  const tonightRows = rows.filter((r) => r.row === "tonight").map(toItem);

  const seedIds = [...new Set(rows.filter((r) => r.row.startsWith("because:")).map((r) => Number(r.row.slice(8))))];
  const seedTitles = seedIds.length
    ? await db
        .select({ titleId: schema.titles.id, mediaType: schema.titles.mediaType, tmdbId: schema.titles.tmdbId, name: schema.titles.name })
        .from(schema.titles)
        .where(inArray(schema.titles.id, seedIds))
    : [];
  const because = seedIds.flatMap((id) => {
    const seed = seedTitles.find((s) => s.titleId === id);
    return seed ? [{ seed, items: rows.filter((r) => r.row === `because:${id}`).map(toItem) }] : [];
  });

  return { forYou, because, tonight: tonightRows, watchTonight: mixTonight(forYou, tonightRows), needsRatings: forYou.length === 0 };
}

/** Two new picks, then one saved title, and so on; whatever is left of either goes at the end. */
function mixTonight(fresh: RecItem[], saved: RecItem[]) {
  const out: RecItem[] = [];
  let f = 0;
  let s = 0;
  while (f < fresh.length || s < saved.length) {
    for (let i = 0; i < 2 && f < fresh.length; i++) out.push({ ...fresh[f++], fresh: true });
    if (s < saved.length) out.push({ ...saved[s++], fresh: false });
  }
  return out;
}

// ---------------------------------------------------------------------------
// Feedback
// ---------------------------------------------------------------------------

export const FEEDBACK_ACTIONS = schema.recFeedbackAction.enumValues;
export type FeedbackAction = (typeof FEEDBACK_ACTIONS)[number];

/** Not interested / Already seen / More like this. Takes the pick away at once; the rest updates on the next load. */
export async function saveFeedback(userId: string, titleId: number, action: FeedbackAction) {
  await db.insert(schema.recFeedback).values({ userId, titleId, action }).onConflictDoNothing();
  if (action !== "more_like_this") {
    await db.delete(schema.recsCache).where(and(eq(schema.recsCache.userId, userId), eq(schema.recsCache.titleId, titleId)));
  }
  await db
    .insert(schema.userTaste)
    .values({ userId, dirty: true })
    .onConflictDoUpdate({ target: schema.userTaste.userId, set: { dirty: true } });
}
