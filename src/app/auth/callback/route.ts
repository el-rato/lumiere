import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { safeNextPath } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * Every sign-in lands here:
 * - Google / Discord, and magic links with Supabase's default email template: `?code=`
 * - Magic links with our email template (work even if opened in another browser):
 *   `?token_hash=&type=email`. Supabase "Magic Link" template link:
 *   {{ .RedirectTo }}&token_hash={{ .TokenHash }}&type=email
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const next = safeNextPath(searchParams.get("next"));
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;

  const supabase = await createSupabaseServerClient();
  let userId: string | undefined;
  if (code) {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) userId = data.user?.id;
  } else if (tokenHash && type) {
    const { data, error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    if (!error) userId = data.user?.id;
  }

  if (!userId) return NextResponse.redirect(`${origin}/sign-in?error=link`);

  // New users pick a username first, then continue to where they were going.
  const [profile] = await db
    .select({ username: schema.profiles.username })
    .from(schema.profiles)
    .where(eq(schema.profiles.id, userId))
    .limit(1);
  if (profile && !profile.username) {
    return NextResponse.redirect(`${origin}/welcome?next=${encodeURIComponent(next)}`);
  }
  return NextResponse.redirect(`${origin}${next}`);
}
