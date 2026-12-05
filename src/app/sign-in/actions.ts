"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { safeNextPath } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { callbackUrl, siteOrigin } from "@/lib/site-origin";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { enforceRateLimit, RateLimitError } from "@/lib/ratelimit";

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

export type PasswordSignInState = { error?: string; email?: string };

/** For accounts that set a password in Settings. Everyone else uses a provider or an email link. */
export async function signInWithPassword(_prev: PasswordSignInState, formData: FormData): Promise<PasswordSignInState> {
  const email = emailSchema.safeParse(formData.get("email")?.toString().trim().toLowerCase());
  const password = formData.get("password")?.toString() ?? "";
  if (!email.success) return { error: email.error.issues[0]?.message };
  if (!password) return { error: "Enter your password.", email: email.data };
  const next = safeNextPath(formData.get("next")?.toString());

  try {
    await enforceRateLimit("signin", email.data);
  } catch (e) {
    if (e instanceof RateLimitError)
      return { error: "Too many tries. Wait a few minutes, or use an email link instead.", email: email.data };
    throw e;
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email: email.data, password });
  if (error || !data.user) {
    if (error?.status === 429)
      return { error: "Too many tries. Wait a few minutes, or use an email link instead.", email: email.data };
    return { error: "Wrong email or password. No password yet? Use an email link, then set one in Settings.", email: email.data };
  }

  const [profile] = await db
    .select({ username: schema.profiles.username })
    .from(schema.profiles)
    .where(eq(schema.profiles.id, data.user.id))
    .limit(1);
  if (profile && !profile.username) redirect(`/welcome?next=${encodeURIComponent(next)}`);
  redirect(next);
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
