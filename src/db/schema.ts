/**
 * Database schema (Drizzle). See SPEC.md "Data model".
 *
 * Every table has Row Level Security enabled and NO policies: the app reads and
 * writes only from the server through Drizzle, and Supabase's public (anon /
 * publishable) key must not be able to touch any of this data.
 */
import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  real,
  smallint,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
  varchar,
  vector,
} from "drizzle-orm/pg-core";
import { authUsers } from "drizzle-orm/supabase";
import type { ExtRating } from "@/lib/titles/ext-rating";

/** Dimensions of the free in-house feature vectors. */
export const FEATURE_DIMS = 512;
/** Dimensions of paid text embeddings (Voyage/OpenAI-style models). Change with a migration if the chosen model differs. */
export const EMBEDDING_DIMS = 1024;

const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = () =>
  timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

// ---------------------------------------------------------------------------
// Enums
// ---------------------------------------------------------------------------

export const mediaType = pgEnum("media_type", ["movie", "tv"]);
export const listStatus = pgEnum("list_status", ["watching", "completed", "on_hold", "dropped", "plan_to_watch"]);
export const visibility = pgEnum("visibility", ["private", "unlisted", "public"]);
export const userRole = pgEnum("user_role", ["user", "moderator", "admin"]);
export const tvStatus = pgEnum("tv_status", ["airing", "ended"]);
export const similarSource = pgEnum("similar_source", ["tmdb", "content", "cf"]);
export const recFeedbackAction = pgEnum("rec_feedback_action", ["not_interested", "already_seen", "more_like_this"]);

// ---------------------------------------------------------------------------
// Users
// ---------------------------------------------------------------------------

/** One row per Supabase auth user, created by a trigger (see drizzle/0002_auth_trigger.sql). */
export const profiles = pgTable(
  "profiles",
  {
    id: uuid("id")
      .primaryKey()
      .references(() => authUsers.id, { onDelete: "cascade" }),
    /** Null until the user picks one on first sign-in. 3–20 chars, unique case-insensitively. */
    username: varchar("username", { length: 20 }),
    avatarUrl: text("avatar_url"),
    /** Wide image across the top of the profile. Null shows a backdrop from the user's list. */
    bannerUrl: text("banner_url"),
    /** 0–100, which part of the banner stays in view (vertical focus). */
    bannerFocus: smallint("banner_focus").notNull().default(50),
    bio: varchar("bio", { length: 200 }),
    role: userRole("role").notNull().default("user"),
    visibility: visibility("visibility").notNull().default("public"),
    /** Adding to a watchlist also adds the title as Plan to Watch. */
    autoPlanOnWatchlistAdd: boolean("auto_plan_on_watchlist_add").notNull().default(true),
    /** Region for where-to-watch data, ISO 3166-1 (e.g. "US"). */
    region: varchar("region", { length: 2 }).notNull().default("US"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("profiles_username_lower_idx").on(sql`lower(${t.username})`),
    check("profiles_username_format", sql`${t.username} ~ '^[A-Za-z0-9_]{3,20}$'`),
  ],
).enableRLS();

// ---------------------------------------------------------------------------
// Titles (cached from TMDB)
// ---------------------------------------------------------------------------

export const genres = pgTable("genres", {
  /** TMDB genre id. */
  id: integer("id").primaryKey(),
  name: text("name").notNull(),
}).enableRLS();

/** A movie or TV show. Identified by (media_type, tmdb_id): TMDB ids collide across movies and TV. */
export const titles = pgTable(
  "titles",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    mediaType: mediaType("media_type").notNull(),
    tmdbId: integer("tmdb_id").notNull(),
    name: text("name").notNull(),
    originalName: text("original_name"),
    originalLanguage: varchar("original_language", { length: 8 }),
    overview: text("overview"),
    /** Language of `overview` when TMDB had no English one (e.g. "fr"); null means English. */
    overviewLanguage: varchar("overview_language", { length: 8 }),
    year: smallint("year"),
    releaseDate: date("release_date"),
    posterPath: text("poster_path"),
    backdropPath: text("backdrop_path"),
    genreIds: integer("genre_ids").array().notNull().default(sql`'{}'::integer[]`),
    /** Movies: total runtime in minutes. */
    runtime: smallint("runtime"),
    /** TV: typical episode runtime in minutes. */
    episodeRuntime: smallint("episode_runtime"),
    tvStatus: tvStatus("tv_status"),
    numberOfSeasons: smallint("number_of_seasons"),
    numberOfEpisodes: integer("number_of_episodes"),
    /** TV: when TMDB's latest aired episode came out, for "new episode" nudges. */
    lastEpisodeAirDate: date("last_episode_air_date"),
    tmdbPopularity: real("tmdb_popularity"),
    adult: boolean("adult").notNull().default(false),
    /** TMDB's own average (0–10) and vote count, for rankings. */
    tmdbVoteAverage: real("tmdb_vote_average"),
    tmdbVoteCount: integer("tmdb_vote_count"),
    imdbId: varchar("imdb_id", { length: 16 }),
    /** Scores from other sites (IMDb, Rotten Tomatoes, Metacritic, Letterboxd…) via MDBList. See src/lib/titles/ratings.ts. */
    extRatings: jsonb("ext_ratings").$type<ExtRating[]>(),
    /** When extRatings was last asked for (also set when MDBList had nothing, so we don't ask again right away). */
    extRatingsAt: timestamp("ext_ratings_at", { withTimezone: true }),
    /** Someone opened the title while today's page-view budget was used up: the next batch job looks it up first. */
    extRatingsWantedAt: timestamp("ext_ratings_wanted_at", { withTimezone: true }),
    /** When this row was last refreshed from TMDB. */
    cachedAt: timestamp("cached_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("titles_media_tmdb_unique").on(t.mediaType, t.tmdbId),
    index("titles_name_trgm_idx").using("gin", sql`${t.name} gin_trgm_ops`),
    index("titles_tv_status_idx").on(t.tvStatus),
  ],
).enableRLS();

export const seasons = pgTable(
  "seasons",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    titleId: integer("title_id")
      .notNull()
      .references(() => titles.id, { onDelete: "cascade" }),
    seasonNumber: smallint("season_number").notNull(),
    name: text("name"),
    episodeCount: smallint("episode_count").notNull().default(0),
    airDate: date("air_date"),
    /** When this season's episodes (and their ratings) were last fetched from TMDB; null = never with ratings. */
    episodesFetchedAt: timestamp("episodes_fetched_at", { withTimezone: true }),
  },
  (t) => [unique("seasons_title_number_unique").on(t.titleId, t.seasonNumber)],
).enableRLS();

/** Fetched lazily, only when someone opens a show's episodes. */
export const episodes = pgTable(
  "episodes",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    seasonId: integer("season_id")
      .notNull()
      .references(() => seasons.id, { onDelete: "cascade" }),
    episodeNumber: smallint("episode_number").notNull(),
    name: text("name"),
    airDate: date("air_date"),
    runtime: smallint("runtime"),
    /** TMDB's average for this episode (0–10) and its vote count. */
    voteAverage: real("vote_average"),
    voteCount: integer("vote_count"),
  },
  (t) => [unique("episodes_season_number_unique").on(t.seasonId, t.episodeNumber), index("episodes_air_date_idx").on(t.airDate)],
).enableRLS();

/** Curated lists copied from TMDB (trending, popular, ...), refreshed by a scheduled job. */
export const tmdbListName = pgEnum("tmdb_list_name", [
  "trending_week",
  "popular_movies",
  "popular_tv",
  "now_playing_movies",
  "on_the_air_tv",
]);

export const tmdbLists = pgTable(
  "tmdb_lists",
  {
    list: tmdbListName("list").notNull(),
    titleId: integer("title_id")
      .notNull()
      .references(() => titles.id, { onDelete: "cascade" }),
    position: smallint("position").notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.list, t.titleId] }), index("tmdb_lists_order_idx").on(t.list, t.position)],
).enableRLS();

// ---------------------------------------------------------------------------
// Lists, scores, reviews
// ---------------------------------------------------------------------------

/** One entry per user per title (one per show, not per season). */
export const listEntries = pgTable(
  "list_entries",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    titleId: integer("title_id")
      .notNull()
      .references(() => titles.id, { onDelete: "cascade" }),
    status: listStatus("status").notNull(),
    /** 1–10, null when unscored. */
    score: smallint("score"),
    progressSeason: smallint("progress_season"),
    progressEpisode: smallint("progress_episode"),
    episodesWatched: integer("episodes_watched").notNull().default(0),
    rewatching: boolean("rewatching").notNull().default(false),
    rewatchCount: smallint("rewatch_count").notNull().default(0),
    startedOn: date("started_on"),
    finishedOn: date("finished_on"),
    notes: varchar("notes", { length: 2000 }),
    favorite: boolean("favorite").notNull().default(false),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.titleId] }),
    check("list_entries_score_range", sql`${t.score} is null or ${t.score} between 1 and 10`),
    index("list_entries_title_idx").on(t.titleId),
    index("list_entries_user_status_idx").on(t.userId, t.status),
  ],
).enableRLS();

/** Optional per-season scores; the show's overall score lives on list_entries. */
export const seasonScores = pgTable(
  "season_scores",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    seasonId: integer("season_id")
      .notNull()
      .references(() => seasons.id, { onDelete: "cascade" }),
    score: smallint("score").notNull(),
    updatedAt: updatedAt(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.seasonId] }), check("season_scores_score_range", sql`${t.score} between 1 and 10`)],
).enableRLS();

/** Short reviews, one per user per title. */
export const reviews = pgTable(
  "reviews",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    titleId: integer("title_id")
      .notNull()
      .references(() => titles.id, { onDelete: "cascade" }),
    body: varchar("body", { length: 500 }).notNull(),
    helpfulCount: integer("helpful_count").notNull().default(0),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [unique("reviews_user_title_unique").on(t.userId, t.titleId), index("reviews_title_idx").on(t.titleId, t.helpfulCount)],
).enableRLS();

export const reviewVotes = pgTable(
  "review_votes",
  {
    reviewId: integer("review_id")
      .notNull()
      .references(() => reviews.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    helpful: boolean("helpful").notNull(),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.reviewId, t.userId] })],
).enableRLS();

/** Site-wide numbers per title, rebuilt by a pg_cron job. */
export const titleStats = pgTable(
  "title_stats",
  {
    titleId: integer("title_id")
      .primaryKey()
      .references(() => titles.id, { onDelete: "cascade" }),
    /** Our users' average score (1–10). */
    meanScore: real("mean_score"),
    /** Outside audience score, 0–100: IMDb, TMDB, RT audience, Letterboxd, Trakt, weighted by votes. */
    worldScore: real("world_score"),
    /** Most votes any outside source has (IMDb or TMDB); decides who is ranked. */
    worldVotes: integer("world_votes").notNull().default(0),
    /** Critics, 0–100: average of the Rotten Tomatoes Tomatometer and Metascore. */
    criticScore: real("critic_score"),
    /** The ranking score, 0–100: the world score, pulled toward our users' average as they rate. See drizzle/0010. */
    weightedScore: real("weighted_score"),
    scoredCount: integer("scored_count").notNull().default(0),
    /** Users with the title on their list, any status. */
    members: integer("members").notNull().default(0),
    /** Place in Top Movies or Top TV (within its media type); null when not ranked. */
    rank: integer("rank"),
    popularityRank: integer("popularity_rank"),
    updatedAt: updatedAt(),
  },
  (t) => [index("title_stats_rank_idx").on(t.rank), index("title_stats_popularity_idx").on(t.popularityRank)],
).enableRLS();

// ---------------------------------------------------------------------------
// Watchlists
// ---------------------------------------------------------------------------

export const watchlists = pgTable(
  "watchlists",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    name: varchar("name", { length: 80 }).notNull(),
    description: varchar("description", { length: 500 }),
    visibility: visibility("visibility").notNull().default("private"),
    coverTitleId: integer("cover_title_id").references(() => titles.id, { onDelete: "set null" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("watchlists_user_idx").on(t.userId)],
).enableRLS();

export const watchlistItems = pgTable(
  "watchlist_items",
  {
    watchlistId: integer("watchlist_id")
      .notNull()
      .references(() => watchlists.id, { onDelete: "cascade" }),
    titleId: integer("title_id")
      .notNull()
      .references(() => titles.id, { onDelete: "cascade" }),
    position: integer("position").notNull().default(0),
    note: varchar("note", { length: 200 }),
    addedAt: timestamp("added_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.watchlistId, t.titleId] }), index("watchlist_items_order_idx").on(t.watchlistId, t.position)],
).enableRLS();

// ---------------------------------------------------------------------------
// Recommendations
// ---------------------------------------------------------------------------

/** Free in-house feature vectors (TF-IDF weighted, hashed to FEATURE_DIMS). */
export const titleFeatures = pgTable(
  "title_features",
  {
    titleId: integer("title_id")
      .primaryKey()
      .references(() => titles.id, { onDelete: "cascade" }),
    genreIds: integer("genre_ids").array().notNull().default(sql`'{}'::integer[]`),
    keywordIds: integer("keyword_ids").array().notNull().default(sql`'{}'::integer[]`),
    directorIds: integer("director_ids").array().notNull().default(sql`'{}'::integer[]`),
    creatorIds: integer("creator_ids").array().notNull().default(sql`'{}'::integer[]`),
    topCastIds: integer("top_cast_ids").array().notNull().default(sql`'{}'::integer[]`),
    decade: smallint("decade"),
    originalLanguage: varchar("original_language", { length: 8 }),
    featureVec: vector("feature_vec", { dimensions: FEATURE_DIMS }),
    updatedAt: updatedAt(),
  },
  (t) => [index("title_features_vec_idx").using("hnsw", t.featureVec.op("vector_cosine_ops"))],
).enableRLS();

/** Paid text embeddings. Empty until RECS_VECTORIZER enables a paid provider; never replaces title_features. */
export const titleEmbeddings = pgTable(
  "title_embeddings",
  {
    titleId: integer("title_id")
      .notNull()
      .references(() => titles.id, { onDelete: "cascade" }),
    provider: text("provider").notNull(),
    model: text("model").notNull(),
    dims: smallint("dims").notNull(),
    embedding: vector("embedding", { dimensions: EMBEDDING_DIMS }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ columns: [t.titleId, t.provider, t.model] }),
    index("title_embeddings_vec_idx").using("hnsw", t.embedding.op("vector_cosine_ops")),
  ],
).enableRLS();

export const userTaste = pgTable("user_taste", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => profiles.id, { onDelete: "cascade" }),
  tasteVector: vector("taste_vector", { dimensions: FEATURE_DIMS }),
  topGenres: jsonb("top_genres").$type<{ id: number; weight: number }[]>(),
  topPeople: jsonb("top_people").$type<{ id: number; weight: number }[]>(),
  /** Set when a rating, status change or feedback makes cached picks stale. */
  dirty: boolean("dirty").notNull().default(true),
  updatedAt: updatedAt(),
}).enableRLS();

export const titleSimilar = pgTable(
  "title_similar",
  {
    titleId: integer("title_id")
      .notNull()
      .references(() => titles.id, { onDelete: "cascade" }),
    similarTitleId: integer("similar_title_id")
      .notNull()
      .references(() => titles.id, { onDelete: "cascade" }),
    score: real("score").notNull(),
    source: similarSource("source").notNull(),
  },
  (t) => [primaryKey({ columns: [t.titleId, t.similarTitleId, t.source] })],
).enableRLS();

export const recsCache = pgTable(
  "recs_cache",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    titleId: integer("title_id")
      .notNull()
      .references(() => titles.id, { onDelete: "cascade" }),
    /** Which row it appears in: 'for_you', 'because:<titleId>', 'tonight', ... */
    row: text("row").notNull(),
    score: real("score").notNull(),
    /** One-line reason shown to the user. */
    reason: text("reason").notNull(),
    generatedAt: timestamp("generated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.row, t.titleId] })],
).enableRLS();

export const recFeedback = pgTable(
  "rec_feedback",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    titleId: integer("title_id")
      .notNull()
      .references(() => titles.id, { onDelete: "cascade" }),
    action: recFeedbackAction("action").notNull(),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.titleId, t.action] })],
).enableRLS();

/** Streaming services the user has (TMDB watch-provider ids). */
export const userServices = pgTable(
  "user_services",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    providerId: integer("provider_id").notNull(),
    region: varchar("region", { length: 2 }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.providerId, t.region] })],
).enableRLS();

/**
 * Discover's themes (website only): named moods such as "Adrenaline" or "Heists and cons".
 * Edited here, not in code: add a row, change its query or set `active` to false, and the site
 * picks it up within the hour. `movie` / `tv` hold a TMDB discover query (see src/lib/discover-themes.ts
 * for the shape, checked on read); null means the theme has no titles of that type.
 */
export const discoverThemes = pgTable("discover_themes", {
  slug: text("slug").primaryKey(),
  name: text("name").notNull(),
  blurb: text("blurb").notNull(),
  movie: jsonb("movie"),
  tv: jsonb("tv"),
  /** Months (1–12) the theme shows in, for seasonal themes; null shows it all year. */
  months: smallint("months").array(),
  active: boolean("active").notNull().default(true),
  updatedAt: updatedAt(),
}).enableRLS();
