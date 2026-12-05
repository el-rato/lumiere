"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getUser } from "@/lib/auth";
import { deleteAccount as deleteAccountFor } from "@/lib/settings/account";
import * as settings from "@/lib/settings/mutations";
import { callbackUrl, siteOrigin } from "@/lib/site-origin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * Settings writes. Each one re-checks the user with Supabase and returns a
 * message for the form instead of throwing.
 */

export type FormState = settings.FormState;

const SIGNED_OUT: FormState = { error: "Your session ended. Sign in again." };

function done(result: FormState) {
  if (result.ok) refresh();
  return result;
}

async function begin() {
  const user = await getUser();
  if (!user) return { error: SIGNED_OUT.error! } as const;
  const limited = await settings.limit(user.id);
  if (limited) return { error: limited.error ?? "Try again in a moment." } as const;
  return { user } as const;
}

// --- Profile, pictures, preferences (shared logic in src/lib/settings/mutations.ts) ----

export async function updateProfile(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await getUser();
  if (!user) return SIGNED_OUT;
  return done(await settings.updateProfile(user.id, { username: formData.get("username"), bio: formData.get("bio") }));
}

export async function uploadProfileImage(formData: FormData): Promise<FormState> {
  const user = await getUser();
  if (!user) return SIGNED_OUT;
  const file = formData.get("file");
  const bytes = file instanceof File ? new Uint8Array(await file.arrayBuffer()) : null;
  // Uploaded with the user's own session: storage policies only allow their own folder.
  const supabase = await createSupabaseServerClient();
  return done(
    await settings.uploadProfileImage(user.id, supabase, { kind: formData.get("kind"), bytes, focus: formData.get("focus") }),
  );
}

export async function removeProfileImage(kind: "avatar" | "banner"): Promise<FormState> {
  const user = await getUser();
  if (!user) return SIGNED_OUT;
  const supabase = await createSupabaseServerClient();
  return done(await settings.removeProfileImage(user.id, supabase, kind));
}

export async function setBannerFocus(focus: number): Promise<FormState> {
  const user = await getUser();
  if (!user) return SIGNED_OUT;
  return done(await settings.setBannerFocus(user.id, focus));
}

export async function updatePreferences(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await getUser();
  if (!user) return SIGNED_OUT;
  return done(
    await settings.updatePreferences(user.id, {
      visibility: formData.get("visibility"),
      region: formData.get("region"),
      autoPlan: formData.get("autoPlan") === "on",
    }),
  );
}

// --- Account ---------------------------------------------------------------------

export async function changeEmail(_prev: FormState, formData: FormData): Promise<FormState> {
  const s = await begin();
  if ("error" in s) return s;
  const email = z
    .email({ error: "Enter a valid email address." })
    .safeParse(formData.get("email")?.toString().trim().toLowerCase());
  if (!email.success) return { error: email.error.issues[0]?.message };
  if (email.data === s.user.email?.toLowerCase()) return { error: "That's already your email." };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.updateUser(
    { email: email.data },
    { emailRedirectTo: callbackUrl(await siteOrigin(), "/settings?updated=email#account") },
  );
  if (error) {
    if (error.status === 429) return { error: "Too many requests. Wait a minute and try again." };
    if (error.code === "email_exists") return { error: "Another account already uses that email." };
    return { error: "Couldn't change your email. Try again." };
  }
  return {
    ok: `Almost done: open the confirmation link sent to ${email.data}${s.user.email ? ` (and the one sent to ${s.user.email})` : ""}.`,
  };
}

const passwordSchema = z
  .string()
  .min(8, "Use at least 8 characters.")
  .max(72, "Use at most 72 characters.");

export async function setPassword(_prev: FormState, formData: FormData): Promise<FormState> {
  const s = await begin();
  if ("error" in s) return s;
  const password = passwordSchema.safeParse(formData.get("password")?.toString() ?? "");
  if (!password.success) return { error: password.error.issues[0]?.message };
  if (password.data !== formData.get("confirm")) return { error: "The two passwords don't match." };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.updateUser({ password: password.data });
  if (error) {
    switch (error.code) {
      case "same_password":
        return { error: "That's already your password." };
      case "weak_password":
        return { error: "That password is too easy to guess. Try a longer one." };
      case "reauthentication_needed":
        return { error: "For safety, sign out and back in, then set your password within a few minutes." };
      default:
        return { error: error.status === 429 ? "Too many requests. Wait a minute." : "Couldn't save the password. Try again." };
    }
  }
  return { ok: "Password saved. You can now sign in with your email and this password." };
}

/** Deletes the account for good, then signs this browser out. The form asks for the username first. */
export async function deleteAccount(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await getUser();
  if (!user) return SIGNED_OUT;
  const supabase = await createSupabaseServerClient();
  const result = await deleteAccountFor(user.id, supabase, formData.get("confirm"));
  if (result.error) return result;
  // The user is gone on Supabase's side; this just clears the cookies here.
  await supabase.auth.signOut({ scope: "local" }).catch(() => {});
  redirect("/?deleted=1");
}
