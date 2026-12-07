CREATE TABLE "discover_themes" (
	"slug" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"blurb" text NOT NULL,
	"movie" jsonb,
	"tv" jsonb,
	"months" smallint[],
	"active" boolean DEFAULT true NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "discover_themes" ENABLE ROW LEVEL SECURITY;