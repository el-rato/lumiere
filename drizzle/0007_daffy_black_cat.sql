ALTER TABLE "titles" ADD COLUMN "imdb_id" varchar(16);--> statement-breakpoint
ALTER TABLE "titles" ADD COLUMN "ext_ratings" jsonb;--> statement-breakpoint
ALTER TABLE "titles" ADD COLUMN "ext_ratings_at" timestamp with time zone;