import "server-only";
import { createServerClient } from "@supabase/ssr";
import { io } from "next/cache";
import { cookies } from "next/headers";
import { publicEnv } from "@/env";

/**
 * Supabase client for server components, server actions and route handlers.
 * Used for auth only: app data goes through Drizzle (src/db).
 */
export async function createSupabaseServerClient() {
  const cookieStore = await cookies();
  // Supabase checks token expiry with Date.now(). With Partial Prefetching, cookies() can resolve
  // during a runtime prerender, so mark everything after this as request-time work.
  await io();
  const env = publicEnv();

  return createServerClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) cookieStore.set(name, value, options);
        } catch {
          // Called from a server component, where cookies are read-only.
          // Safe to ignore: the proxy refreshes the session cookies.
        }
      },
    },
  });
}
