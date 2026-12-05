ALTER TABLE "profiles" ADD COLUMN "banner_url" text;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "banner_focus" smallint DEFAULT 50 NOT NULL;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "bio" varchar(200);