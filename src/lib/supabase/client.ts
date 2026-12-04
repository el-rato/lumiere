"use client";

import { createBrowserClient } from "@supabase/ssr";
import { publicEnv } from "@/env";

/** Supabase client for client components (auth state only; never for app data). */
export function createSupabaseBrowserClient() {
  const env = publicEnv();
  return createBrowserClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
}
