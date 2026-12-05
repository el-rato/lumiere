import { z } from "zod";

/**
 * Environment variables. Values come from .env.local in development and from
 * Vercel's project settings in preview/production. See .env.example.
 *
 * Validated lazily (on first use) so `next build` doesn't need every secret.
 */

const publicSchema = z.object({
  NEXT_PUBLIC_SITE_URL: z.url().default("http://localhost:3000"),
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
});

const serverSchema = z.object({
  DATABASE_URL: z.string().min(1),
  TMDB_READ_ACCESS_TOKEN: z.string().min(1),
  /** Optional: without it, outside scores (IMDb, Rotten Tomatoes…) just don't show. */
  MDBLIST_API_KEY: z.string().optional(),
  CRON_SECRET: z.string().min(16),
  UPSTASH_REDIS_REST_URL: z.url().optional(),
  UPSTASH_REDIS_REST_TOKEN: z.string().optional(),
  RECS_VECTORIZER: z.enum(["free-features", "text-embeddings"]).default("free-features"),
  RECS_BLEND: z.string().default("features:1.0"),
  EMBEDDINGS_API_KEY: z.string().optional(),
  EMBEDDINGS_MODEL: z.string().optional(),
});

let publicCache: z.infer<typeof publicSchema> | undefined;
let serverCache: z.infer<typeof serverSchema> | undefined;

/** Safe in client and server code. Each variable is referenced literally so Next.js can inline it. */
export function publicEnv() {
  publicCache ??= publicSchema.parse({
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  });
  return publicCache;
}

/** Server only. Never import the result into client components. */
export function serverEnv() {
  if (typeof window !== "undefined") throw new Error("serverEnv() called in the browser");
  serverCache ??= serverSchema.parse(process.env);
  return serverCache;
}
