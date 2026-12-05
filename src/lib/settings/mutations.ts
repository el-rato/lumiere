import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { enforceRateLimit, RateLimitError, type LimitName } from "@/lib/ratelimit";
import { REGIONS } from "@/lib/regions";
import { claimUsername, usernameSchema } from "@/lib/username";

/**
 * Settings writes for one already-verified user, shared by the website's
 * settings actions (src/app/settings/actions.ts) and the app API. Each returns a
 * message for the form instead of throwing.
 */

export type FormState = { ok?: string; error?: string };

const BUCKET = "profile-images";
export const MAX_IMAGE_BYTES = 3 * 1024 * 1024;

export async function limit(userId: string, name: LimitName = "write"): Promise<FormState | null> {
  try {
    await enforceRateLimit(name, userId);
    return null;
  } catch (e) {
    if (e instanceof RateLimitError) return { error: e.message };
    throw e;
  }
}

// --- Username and profile ------------------------------------------------------

/** First sign-in: pick a username. */
export async function setUsername(userId: string, username: unknown): Promise<FormState> {
  const parsed = usernameSchema.safeParse(username);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };
  const limited = await limit(userId);
  if (limited) return limited;
  const taken = await claimUsername(userId, parsed.data);
  return taken ? { error: taken } : { ok: "Username saved." };
}

const bioSchema = z.string().trim().max(200, "Keep your bio to 200 characters.");

export async function updateProfile(userId: string, input: { username: unknown; bio: unknown }): Promise<FormState> {
  const limited = await limit(userId);
  if (limited) return limited;
  const username = usernameSchema.safeParse(input.username);
  if (!username.success) return { error: username.error.issues[0]?.message };
  const bio = bioSchema.safeParse(input.bio ?? "");
  if (!bio.success) return { error: bio.error.issues[0]?.message };

  const taken = await claimUsername(userId, username.data);
  if (taken) return { error: taken };
  await db
    .update(schema.profiles)
    .set({ bio: bio.data || null })
    .where(eq(schema.profiles.id, userId));
  return { ok: "Profile saved." };
}

// --- Pictures ------------------------------------------------------------------

export const imageKindSchema = z.enum(["avatar", "banner"]);
export type ImageKind = z.infer<typeof imageKindSchema>;

/** Check the file's first bytes, not just the type the client claims. */
function sniff(bytes: Uint8Array): { ext: string; type: string } | null {
  const ascii = (from: number, to: number) => String.fromCharCode(...bytes.slice(from, to));
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return { ext: "webp", type: "image/webp" };
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return { ext: "jpg", type: "image/jpeg" };
  if (bytes[0] === 0x89 && ascii(1, 4) === "PNG") return { ext: "png", type: "image/png" };
  return null;
}

/** The storage path of a URL we created for this user, or null for anything else (e.g. a Google avatar). */
function ownPath(url: string | null | undefined, userId: string) {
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

/**
 * `storage` must be a Supabase client acting as this user (their own session or
 * access token): storage policies only let them write to their own folder.
 */
export async function uploadProfileImage(
  userId: string,
  storage: SupabaseClient,
  input: { kind: unknown; bytes: Uint8Array | null; focus: unknown },
): Promise<FormState> {
  const limited = await limit(userId, "upload");
  if (limited) return limited;
  const kind = imageKindSchema.safeParse(input.kind);
  if (!kind.success || !input.bytes?.length) return { error: "Choose a picture to upload." };
  if (input.bytes.length > MAX_IMAGE_BYTES) return { error: "That picture is too big. Try one under 3 MB." };

  const format = sniff(input.bytes);
  if (!format) return { error: "Use a JPG, PNG or WebP picture." };

  const path = `${userId}/${kind.data}-${Date.now()}.${format.ext}`;
  const { error } = await storage.storage
    .from(BUCKET)
    .upload(path, input.bytes, { contentType: format.type, cacheControl: "31536000", upsert: false });
  if (error) return { error: "Couldn't upload the picture. Try again." };
  const url = storage.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;

  const before = await currentImages(userId);
  const focus = z.coerce.number().int().min(0).max(100).catch(50).parse(input.focus);
  await db
    .update(schema.profiles)
    .set(kind.data === "avatar" ? { avatarUrl: url } : { bannerUrl: url, bannerFocus: focus })
    .where(eq(schema.profiles.id, userId));

  const old = ownPath(kind.data === "avatar" ? before?.avatarUrl : before?.bannerUrl, userId);
  if (old) await storage.storage.from(BUCKET).remove([old]);
  return { ok: kind.data === "avatar" ? "Profile picture updated." : "Banner updated." };
}

export async function removeProfileImage(userId: string, storage: SupabaseClient, kind: unknown): Promise<FormState> {
  const limited = await limit(userId);
  if (limited) return limited;
  const k = imageKindSchema.safeParse(kind);
  if (!k.success) return { error: "Couldn't remove the picture." };
  const before = await currentImages(userId);
  await db
    .update(schema.profiles)
    .set(k.data === "avatar" ? { avatarUrl: null } : { bannerUrl: null, bannerFocus: 50 })
    .where(eq(schema.profiles.id, userId));
  const old = ownPath(k.data === "avatar" ? before?.avatarUrl : before?.bannerUrl, userId);
  if (old) await storage.storage.from(BUCKET).remove([old]);
  return { ok: k.data === "avatar" ? "Profile picture removed." : "Banner removed." };
}

export async function setBannerFocus(userId: string, focus: unknown): Promise<FormState> {
  const limited = await limit(userId);
  if (limited) return limited;
  const value = z.number().int().min(0).max(100).safeParse(focus);
  if (!value.success) return { error: "Couldn't save the position." };
  await db.update(schema.profiles).set({ bannerFocus: value.data }).where(eq(schema.profiles.id, userId));
  return { ok: "Banner position saved." };
}

// --- Preferences -----------------------------------------------------------------

const prefsSchema = z.object({
  visibility: z.enum(["public", "private"]),
  region: z.enum(REGIONS),
  autoPlan: z.boolean(),
});

export async function updatePreferences(
  userId: string,
  input: { visibility: unknown; region: unknown; autoPlan: unknown },
): Promise<FormState> {
  const limited = await limit(userId);
  if (limited) return limited;
  const prefs = prefsSchema.safeParse(input);
  if (!prefs.success) return { error: "Couldn't save those settings. Try again." };
  await db
    .update(schema.profiles)
    .set({ visibility: prefs.data.visibility, region: prefs.data.region, autoPlanOnWatchlistAdd: prefs.data.autoPlan })
    .where(eq(schema.profiles.id, userId));
  return { ok: "Preferences saved." };
}
