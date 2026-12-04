"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { publicEnv } from "@/env";
import { safeNextPath } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/** The site's own origin, so preview deployments send users back to themselves. */
async function siteOrigin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? "https";
  return host ? `${proto}://${host}` : publicEnv().NEXT_PUBLIC_SITE_URL;
}

function callbackUrl(origin: string, next: string) {
  return `${origin}/auth/callback?next=${encodeURIComponent(next)}`;
}

const providerSchema = z.enum(["google", "discord"]);

export async function signInWithProvider(formData: FormData) {
  const provider = providerSchema.safeParse(formData.get("provider"));
  const next = safeNextPath(formData.get("next")?.toString());
  if (!provider.success) redirect("/sign-in?error=provider");

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: provider.data,
    options: { redirectTo: callbackUrl(await siteOrigin(), next) },
  });
  if (error || !data.url) redirect(`/sign-in?error=provider&next=${encodeURIComponent(next)}`);
  redirect(data.url);
}

export type MagicLinkState = { status: "idle" | "sent" | "error"; message?: string };

const emailSchema = z.email({ error: "Enter a valid email address." });

export async function sendMagicLink(_prev: MagicLinkState, formData: FormData): Promise<MagicLinkState> {
  const email = emailSchema.safeParse(formData.get("email")?.toString().trim());
  if (!email.success) return { status: "error", message: email.error.issues[0]?.message };
  const next = safeNextPath(formData.get("next")?.toString());

  const supabase = await createSupabaseServerClient();
  // Supabase rate-limits these requests per email and per IP.
  const { error } = await supabase.auth.signInWithOtp({
    email: email.data,
    options: { emailRedirectTo: callbackUrl(await siteOrigin(), next), shouldCreateUser: true },
  });
  if (error) {
    return {
      status: "error",
      message: error.status === 429 ? "Too many requests. Wait a minute and try again." : "Couldn't send the link. Try again.",
    };
  }
  return { status: "sent", message: `Check ${email.data} for your sign-in link.` };
}

export async function signOut() {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  redirect("/");
}

export async function signOutEverywhere() {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut({ scope: "global" });
  redirect("/");
}
