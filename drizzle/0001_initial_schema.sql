CREATE TYPE "public"."list_status" AS ENUM('watching', 'completed', 'on_hold', 'dropped', 'plan_to_watch');--> statement-breakpoint
CREATE TYPE "public"."media_type" AS ENUM('movie', 'tv');--> statement-breakpoint
CREATE TYPE "public"."rec_feedback_action" AS ENUM('not_interested', 'already_seen', 'more_like_this');--> statement-breakpoint
CREATE TYPE "public"."similar_source" AS ENUM('tmdb', 'content', 'cf');--> statement-breakpoint
CREATE TYPE "public"."tv_status" AS ENUM('airing', 'ended');--> statement-breakpoint
CREATE TYPE "public"."user_role" AS ENUM('user', 'moderator', 'admin');--> statement-breakpoint
CREATE TYPE "public"."visibility" AS ENUM('private', 'unlisted', 'public');--> statement-breakpoint
CREATE TABLE "episodes" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "episodes_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"season_id" integer NOT NULL,
	"episode_number" smallint NOT NULL,
	"name" text,
	"air_date" date,
	"runtime" smallint,
	CONSTRAINT "episodes_season_number_unique" UNIQUE("season_id","episode_number")
);
--> statement-breakpoint
ALTER TABLE "episodes" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "genres" (
	"id" integer PRIMARY KEY NOT NULL,
	"name" text NOT NULL
);
--> statement-breakpoint
ALTER TABLE "genres" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "list_entries" (
	"user_id" uuid NOT NULL,
	"title_id" integer NOT NULL,
	"status" "list_status" NOT NULL,
	"score" smallint,
	"progress_season" smallint,
	"progress_episode" smallint,
	"episodes_watched" integer DEFAULT 0 NOT NULL,
	"rewatching" boolean DEFAULT false NOT NULL,
	"rewatch_count" smallint DEFAULT 0 NOT NULL,
	"started_on" date,
	"finished_on" date,
	"notes" varchar(2000),
	"favorite" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "list_entries_user_id_title_id_pk" PRIMARY KEY("user_id","title_id"),
	CONSTRAINT "list_entries_score_range" CHECK ("list_entries"."score" is null or "list_entries"."score" between 1 and 10)
);
--> statement-breakpoint
ALTER TABLE "list_entries" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "profiles" (
	"id" uuid PRIMARY KEY NOT NULL,
	"username" varchar(20),
	"avatar_url" text,
	"role" "user_role" DEFAULT 'user' NOT NULL,
	"visibility" "visibility" DEFAULT 'public' NOT NULL,
	"auto_plan_on_watchlist_add" boolean DEFAULT true NOT NULL,
	"region" varchar(2) DEFAULT 'US' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "profiles_username_format" CHECK ("profiles"."username" ~ '^[A-Za-z0-9_]{3,20}$')
);
--> statement-breakpoint
ALTER TABLE "profiles" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "rec_feedback" (
	"user_id" uuid NOT NULL,
	"title_id" integer NOT NULL,
	"action" "rec_feedback_action" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "rec_feedback_user_id_title_id_action_pk" PRIMARY KEY("user_id","title_id","action")
);
--> statement-breakpoint
ALTER TABLE "rec_feedback" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "recs_cache" (
	"user_id" uuid NOT NULL,
	"title_id" integer NOT NULL,
	"row" text NOT NULL,
	"score" real NOT NULL,
	"reason" text NOT NULL,
	"generated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "recs_cache_user_id_row_title_id_pk" PRIMARY KEY("user_id","row","title_id")
);
--> statement-breakpoint
ALTER TABLE "recs_cache" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "review_votes" (
	"review_id" integer NOT NULL,
	"user_id" uuid NOT NULL,
	"helpful" boolean NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "review_votes_review_id_user_id_pk" PRIMARY KEY("review_id","user_id")
);
--> statement-breakpoint
ALTER TABLE "review_votes" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "reviews" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "reviews_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"user_id" uuid NOT NULL,
	"title_id" integer NOT NULL,
	"body" varchar(500) NOT NULL,
	"helpful_count" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "reviews_user_title_unique" UNIQUE("user_id","title_id")
);
--> statement-breakpoint
ALTER TABLE "reviews" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "season_scores" (
	"user_id" uuid NOT NULL,
	"season_id" integer NOT NULL,
	"score" smallint NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "season_scores_user_id_season_id_pk" PRIMARY KEY("user_id","season_id"),
	CONSTRAINT "season_scores_score_range" CHECK ("season_scores"."score" between 1 and 10)
);
--> statement-breakpoint
ALTER TABLE "season_scores" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "seasons" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "seasons_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"title_id" integer NOT NULL,
	"season_number" smallint NOT NULL,
	"name" text,
	"episode_count" smallint DEFAULT 0 NOT NULL,
	"air_date" date,
	CONSTRAINT "seasons_title_number_unique" UNIQUE("title_id","season_number")
);
--> statement-breakpoint
ALTER TABLE "seasons" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "title_embeddings" (
	"title_id" integer NOT NULL,
	"provider" text NOT NULL,
	"model" text NOT NULL,
	"dims" smallint NOT NULL,
	"embedding" vector(1024) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "title_embeddings_title_id_provider_model_pk" PRIMARY KEY("title_id","provider","model")
);
--> statement-breakpoint
ALTER TABLE "title_embeddings" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "title_features" (
	"title_id" integer PRIMARY KEY NOT NULL,
	"genre_ids" integer[] DEFAULT '{}'::integer[] NOT NULL,
	"keyword_ids" integer[] DEFAULT '{}'::integer[] NOT NULL,
	"director_ids" integer[] DEFAULT '{}'::integer[] NOT NULL,
	"creator_ids" integer[] DEFAULT '{}'::integer[] NOT NULL,
	"top_cast_ids" integer[] DEFAULT '{}'::integer[] NOT NULL,
	"decade" smallint,
	"original_language" varchar(8),
	"feature_vec" vector(512),
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "title_features" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "title_similar" (
	"title_id" integer NOT NULL,
	"similar_title_id" integer NOT NULL,
	"score" real NOT NULL,
	"source" "similar_source" NOT NULL,
	CONSTRAINT "title_similar_title_id_similar_title_id_source_pk" PRIMARY KEY("title_id","similar_title_id","source")
);
--> statement-breakpoint
ALTER TABLE "title_similar" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "title_stats" (
	"title_id" integer PRIMARY KEY NOT NULL,
	"mean_score" real,
	"weighted_score" real,
	"scored_count" integer DEFAULT 0 NOT NULL,
	"members" integer DEFAULT 0 NOT NULL,
	"rank" integer,
	"popularity_rank" integer,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "title_stats" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "titles" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "titles_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"media_type" "media_type" NOT NULL,
	"tmdb_id" integer NOT NULL,
	"name" text NOT NULL,
	"original_name" text,
	"original_language" varchar(8),
	"overview" text,
	"year" smallint,
	"release_date" date,
	"poster_path" text,
	"backdrop_path" text,
	"genre_ids" integer[] DEFAULT '{}'::integer[] NOT NULL,
	"runtime" smallint,
	"episode_runtime" smallint,
	"tv_status" "tv_status",
	"number_of_seasons" smallint,
	"number_of_episodes" integer,
	"tmdb_popularity" real,
	"adult" boolean DEFAULT false NOT NULL,
	"cached_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "titles_media_tmdb_unique" UNIQUE("media_type","tmdb_id")
);
--> statement-breakpoint
ALTER TABLE "titles" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "user_services" (
	"user_id" uuid NOT NULL,
	"provider_id" integer NOT NULL,
	"region" varchar(2) NOT NULL,
	CONSTRAINT "user_services_user_id_provider_id_region_pk" PRIMARY KEY("user_id","provider_id","region")
);
--> statement-breakpoint
ALTER TABLE "user_services" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "user_taste" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"taste_vector" vector(512),
	"top_genres" jsonb,
	"top_people" jsonb,
	"dirty" boolean DEFAULT true NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "user_taste" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "watchlist_items" (
	"watchlist_id" integer NOT NULL,
	"title_id" integer NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"note" varchar(200),
	"added_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "watchlist_items_watchlist_id_title_id_pk" PRIMARY KEY("watchlist_id","title_id")
);
--> statement-breakpoint
ALTER TABLE "watchlist_items" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "watchlists" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "watchlists_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"user_id" uuid NOT NULL,
	"name" varchar(80) NOT NULL,
	"description" varchar(500),
	"visibility" "visibility" DEFAULT 'private' NOT NULL,
	"cover_title_id" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "watchlists" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "episodes" ADD CONSTRAINT "episodes_season_id_seasons_id_fk" FOREIGN KEY ("season_id") REFERENCES "public"."seasons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "list_entries" ADD CONSTRAINT "list_entries_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "list_entries" ADD CONSTRAINT "list_entries_title_id_titles_id_fk" FOREIGN KEY ("title_id") REFERENCES "public"."titles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "profiles" ADD CONSTRAINT "profiles_id_users_id_fk" FOREIGN KEY ("id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rec_feedback" ADD CONSTRAINT "rec_feedback_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rec_feedback" ADD CONSTRAINT "rec_feedback_title_id_titles_id_fk" FOREIGN KEY ("title_id") REFERENCES "public"."titles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recs_cache" ADD CONSTRAINT "recs_cache_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recs_cache" ADD CONSTRAINT "recs_cache_title_id_titles_id_fk" FOREIGN KEY ("title_id") REFERENCES "public"."titles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "review_votes" ADD CONSTRAINT "review_votes_review_id_reviews_id_fk" FOREIGN KEY ("review_id") REFERENCES "public"."reviews"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "review_votes" ADD CONSTRAINT "review_votes_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_title_id_titles_id_fk" FOREIGN KEY ("title_id") REFERENCES "public"."titles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "season_scores" ADD CONSTRAINT "season_scores_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "season_scores" ADD CONSTRAINT "season_scores_season_id_seasons_id_fk" FOREIGN KEY ("season_id") REFERENCES "public"."seasons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "seasons" ADD CONSTRAINT "seasons_title_id_titles_id_fk" FOREIGN KEY ("title_id") REFERENCES "public"."titles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "title_embeddings" ADD CONSTRAINT "title_embeddings_title_id_titles_id_fk" FOREIGN KEY ("title_id") REFERENCES "public"."titles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "title_features" ADD CONSTRAINT "title_features_title_id_titles_id_fk" FOREIGN KEY ("title_id") REFERENCES "public"."titles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "title_similar" ADD CONSTRAINT "title_similar_title_id_titles_id_fk" FOREIGN KEY ("title_id") REFERENCES "public"."titles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "title_similar" ADD CONSTRAINT "title_similar_similar_title_id_titles_id_fk" FOREIGN KEY ("similar_title_id") REFERENCES "public"."titles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "title_stats" ADD CONSTRAINT "title_stats_title_id_titles_id_fk" FOREIGN KEY ("title_id") REFERENCES "public"."titles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_services" ADD CONSTRAINT "user_services_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_taste" ADD CONSTRAINT "user_taste_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "watchlist_items" ADD CONSTRAINT "watchlist_items_watchlist_id_watchlists_id_fk" FOREIGN KEY ("watchlist_id") REFERENCES "public"."watchlists"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "watchlist_items" ADD CONSTRAINT "watchlist_items_title_id_titles_id_fk" FOREIGN KEY ("title_id") REFERENCES "public"."titles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "watchlists" ADD CONSTRAINT "watchlists_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "watchlists" ADD CONSTRAINT "watchlists_cover_title_id_titles_id_fk" FOREIGN KEY ("cover_title_id") REFERENCES "public"."titles"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "episodes_air_date_idx" ON "episodes" USING btree ("air_date");--> statement-breakpoint
CREATE INDEX "list_entries_title_idx" ON "list_entries" USING btree ("title_id");--> statement-breakpoint
CREATE INDEX "list_entries_user_status_idx" ON "list_entries" USING btree ("user_id","status");--> statement-breakpoint
CREATE UNIQUE INDEX "profiles_username_lower_idx" ON "profiles" USING btree (lower("username"));--> statement-breakpoint
CREATE INDEX "reviews_title_idx" ON "reviews" USING btree ("title_id","helpful_count");--> statement-breakpoint
CREATE INDEX "title_embeddings_vec_idx" ON "title_embeddings" USING hnsw ("embedding" vector_cosine_ops);--> statement-breakpoint
CREATE INDEX "title_features_vec_idx" ON "title_features" USING hnsw ("feature_vec" vector_cosine_ops);--> statement-breakpoint
CREATE INDEX "title_stats_rank_idx" ON "title_stats" USING btree ("rank");--> statement-breakpoint
CREATE INDEX "title_stats_popularity_idx" ON "title_stats" USING btree ("popularity_rank");--> statement-breakpoint
CREATE INDEX "titles_name_trgm_idx" ON "titles" USING gin ("name" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "titles_tv_status_idx" ON "titles" USING btree ("tv_status");--> statement-breakpoint
CREATE INDEX "watchlist_items_order_idx" ON "watchlist_items" USING btree ("watchlist_id","position");--> statement-breakpoint
CREATE INDEX "watchlists_user_idx" ON "watchlists" USING btree ("user_id");