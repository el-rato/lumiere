"use server";

import { eq } from "drizzle-orm";
import { refresh } from "next/cache";
import { z } from "zod";
import { db, schema } from "@/db";
import { getUser } from "@/lib/auth";
import { REGIONS } from "@/lib/regions";
import { enforceRateLimit, RateLimitError, type LimitName } from "@/lib/ratelimit";
import { callbackUrl, siteOrigin } from "@/lib/site-origin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { claimUsername, usernameSchema } from "@/lib/username";

/**
 * Settings writes. Each one re-checks the user with Supabase and returns a
 * message for the form instead of throwing.
 */

export type FormState = { ok?: string; error?: string };

const BUCKET = "profile-images";
const MAX_BYTES = 3 * 1024 * 1024;

async function begin(limit: LimitName = "write") {
  const user = await getUser();
  if (!user) return { error: "Your session ended. Sign in again." } as const;
  try {
    await enforceRateLimit(limit, user.id);
  } catch (e) {
    if (e instanceof RateLimitError) return { error: e.message } as const;
    throw e;
  }
  return { user } as const;
}

// --- Profile -----------------------------------------------------------------

const bioSchema = z.string().trim().max(200, "Keep your bio to 200 characters.");

export async function updateProfile(_prev: FormState, formData: FormData): Promise<FormState> {
  const s = await begin();
  if ("error" in s) return s;
  const username = usernameSchema.safeParse(formData.get("username"));
  if (!username.success) return { error: username.error.issues[0]?.message };
  const bio = bioSchema.safeParse(formData.get("bio") ?? "");
  if (!bio.success) return { error: bio.error.issues[0]?.message };

  const taken = await claimUsername(s.user.id, username.data);
  if (taken) return { error: taken };
  await db
    .update(schema.profiles)
    .set({ bio: bio.data || null })
    .where(eq(schema.profiles.id, s.user.id));
  refresh();
  return { ok: "Profile saved." };
}

// --- Pictures ------------------------------------------------------------------

const kindSchema = z.enum(["avatar", "banner"]);

/** Check the file's first bytes, not just the type the browser claims. */
function sniff(bytes: Uint8Array): { ext: string; type: string } | null {
  const ascii = (from: number, to: number) => String.fromCharCode(...bytes.slice(from, to));
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return { ext: "webp", type: "image/webp" };
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return { ext: "jpg", type: "image/jpeg" };
  if (bytes[0] === 0x89 && ascii(1, 4) === "PNG") return { ext: "png", type: "image/png" };
  return null;
}

/** The storage path of a URL we created for this user, or null for anything else (e.g. a Google avatar). */
function ownPath(url: string | null, userId: string) {
  const marker = `/storage/v1/object/public/${BUCKET}/`;
  const i = url?.indexOf(marker) ?? -1;
  if (!url || i < 0) return null;
  const path = decodeURIComponent(url.slice(i + marker.length));
  return path.startsWith(`${userId}/`) ? path : null;
}

async function currentImages(userId: string) {
  const [row] = await db
    .select({ avatarUrl: schema.profiles.avatarUrl, bannerUrl: schema.profiles.bannerUrl })
    .from(schema.profiles)
    .where(eq(schema.profiles.id, userId))
    .limit(1);
  return row;
}

export async function uploadProfileImage(formData: FormData): Promise<FormState> {
  const s = await begin("upload");
  if ("error" in s) return s;
  const kind = kindSchema.safeParse(formData.get("kind"));
  const file = formData.get("file");
  if (!kind.success || !(file instanceof File)) return { error: "Choose a picture to upload." };
  if (file.size > MAX_BYTES) return { error: "That picture is too big. Try one under 3 MB." };

  const bytes = new Uint8Array(await file.arrayBuffer());
  const format = sniff(bytes);
  if (!format) return { error: "Use a JPG, PNG or WebP picture." };

  // Uploaded with the user's own session: storage policies only allow their own folder.
  const supabase = await createSupabaseServerClient();
  const path = `${s.user.id}/${kind.data}-${Date.now()}.${format.ext}`;
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(path, bytes, { contentType: format.type, cacheControl: "31536000", upsert: false });
  if (error) return { error: "Couldn't upload the picture. Try again." };
  const url = supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;

  const before = await currentImages(s.user.id);
  const focus = z.coerce.number().int().min(0).max(100).catch(50).parse(formData.get("focus"));
  await db
    .update(schema.profiles)
    .set(kind.data === "avatar" ? { avatarUrl: url } : { bannerUrl: url, bannerFocus: focus })
    .where(eq(schema.profiles.id, s.user.id));

  const old = ownPath(kind.data === "avatar" ? before?.avatarUrl : before?.bannerUrl, s.user.id);
  if (old) await supabase.storage.from(BUCKET).remove([old]);
  refresh();
  return { ok: kind.data === "avatar" ? "Profile picture updated." : "Banner updated." };
}

export async function removeProfileImage(kind: "avatar" | "banner"): Promise<FormState> {
  const s = await begin();
  if ("error" in s) return s;
  const k = kindSchema.parse(kind);
  const before = await currentImages(s.user.id);
  await db
    .update(schema.profiles)
    .set(k === "avatar" ? { avatarUrl: null } : { bannerUrl: null, bannerFocus: 50 })
    .where(eq(schema.profiles.id, s.user.id));
  const old = ownPath(k === "avatar" ? before?.avatarUrl : before?.bannerUrl, s.user.id);
  if (old) {
    const supabase = await createSupabaseServerClient();
    await supabase.storage.from(BUCKET).remove([old]);
  }
  refresh();
  return { ok: k === "avatar" ? "Profile picture removed." : "Banner removed." };
}

export async function setBannerFocus(focus: number): Promise<FormState> {
  const s = await begin();
  if ("error" in s) return s;
  const value = z.number().int().min(0).max(100).safeParse(focus);
  if (!value.success) return { error: "Couldn't save the position." };
  await db.update(schema.profiles).set({ bannerFocus: value.data }).where(eq(schema.profiles.id, s.user.id));
  refresh();
  return { ok: "Banner position saved." };
}

// --- Preferences -----------------------------------------------------------------

const prefsSchema = z.object({
  visibility: z.enum(["public", "private"]),
  region: z.enum(REGIONS),
  autoPlan: z.boolean(),
});

export async function updatePreferences(_prev: FormState, formData: FormData): Promise<FormState> {
  const s = await begin();
  if ("error" in s) return s;
  const prefs = prefsSchema.safeParse({
    visibility: formData.get("visibility"),
    region: formData.get("region"),
    autoPlan: formData.get("autoPlan") === "on",
  });
  if (!prefs.success) return { error: "Couldn't save those settings. Try again." };
  await db
    .update(schema.profiles)
    .set({ visibility: prefs.data.visibility, region: prefs.data.region, autoPlanOnWatchlistAdd: prefs.data.autoPlan })
    .where(eq(schema.profiles.id, s.user.id));
  refresh();
  return { ok: "Preferences saved." };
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
