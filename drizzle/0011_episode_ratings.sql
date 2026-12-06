ALTER TABLE "episodes" ADD COLUMN "vote_average" real;--> statement-breakpoint
ALTER TABLE "episodes" ADD COLUMN "vote_count" integer;--> statement-breakpoint
ALTER TABLE "seasons" ADD COLUMN "episodes_fetched_at" timestamp with time zone;