-- Extensions needed before any table is created.
-- pgvector: recommendation vectors. pg_trgm: fuzzy title search.
-- Supabase keeps extensions in the "extensions" schema, which is on the default search_path.
CREATE EXTENSION IF NOT EXISTS vector WITH SCHEMA extensions;--> statement-breakpoint
CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA extensions;
