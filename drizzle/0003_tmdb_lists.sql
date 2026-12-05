CREATE TYPE "public"."tmdb_list_name" AS ENUM('trending_week', 'popular_movies', 'popular_tv', 'now_playing_movies', 'on_the_air_tv');--> statement-breakpoint
CREATE TABLE "tmdb_lists" (
	"list" "tmdb_list_name" NOT NULL,
	"title_id" integer NOT NULL,
	"position" smallint NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "tmdb_lists_list_title_id_pk" PRIMARY KEY("list","title_id")
);
--> statement-breakpoint
ALTER TABLE "tmdb_lists" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "tmdb_lists" ADD CONSTRAINT "tmdb_lists_title_id_titles_id_fk" FOREIGN KEY ("title_id") REFERENCES "public"."titles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "tmdb_lists_order_idx" ON "tmdb_lists" USING btree ("list","position");