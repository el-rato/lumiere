ALTER TABLE "title_stats" ADD COLUMN "world_score" real;--> statement-breakpoint
ALTER TABLE "title_stats" ADD COLUMN "world_votes" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "title_stats" ADD COLUMN "critic_score" real;--> statement-breakpoint
ALTER TABLE "titles" ADD COLUMN "tmdb_vote_average" real;--> statement-breakpoint
ALTER TABLE "titles" ADD COLUMN "tmdb_vote_count" integer;