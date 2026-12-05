import { eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { db, schema } from "@/db";
import { apiAuth, body, handle, json, result, signedOut } from "@/lib/api/server";
import { hasPassword } from "@/lib/auth";
import { REGION_OPTIONS } from "@/lib/regions";
import { updateProfile } from "@/lib/settings/mutations";

/** The signed-in user's own profile and settings (GET), or save username and bio (PATCH { username, bio }). */
export async function GET(request: NextRequest) {
  return handle(async () => {
    const auth = await apiAuth(request);
    if (!auth) return signedOut();
    const [[profile], passwordSet] = await Promise.all([
      db.select().from(schema.profiles).where(eq(schema.profiles.id, auth.user.id)).limit(1),
      hasPassword(auth.user.id),
    ]);
    if (!profile) return signedOut();
    return json({
      id: profile.id,
      username: profile.username,
      avatarUrl: profile.avatarUrl,
      bannerUrl: profile.bannerUrl,
      bannerFocus: profile.bannerFocus,
      bio: profile.bio,
      visibility: profile.visibility,
      region: profile.region,
      autoPlan: profile.autoPlanOnWatchlistAdd,
      email: auth.user.email ?? null,
      hasPassword: passwordSet,
      providers: [...new Set((auth.user.identities ?? []).map((i) => i.provider))],
      regions: REGION_OPTIONS,
    });
  });
}

export async function PATCH(request: NextRequest) {
  return handle(async () => {
    const auth = await apiAuth(request);
    if (!auth) return signedOut();
    const b = await body(request);
    const r = await updateProfile(auth.user.id, { username: b.username, bio: b.bio });
    return result({ ok: Boolean(r.ok), message: r.ok ?? r.error });
  });
}
