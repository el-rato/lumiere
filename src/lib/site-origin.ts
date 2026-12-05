import "server-only";
import { headers } from "next/headers";
import { publicEnv } from "@/env";

/** The site's own origin, so preview deployments send users back to themselves. */
export async function siteOrigin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? "https";
  return host ? `${proto}://${host}` : publicEnv().NEXT_PUBLIC_SITE_URL;
}

/** Where Supabase sends people back to after a sign-in or confirmation link. */
export function callbackUrl(origin: string, next: string) {
  return `${origin}/auth/callback?next=${encodeURIComponent(next)}`;
}
