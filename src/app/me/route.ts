import { NextResponse, type NextRequest } from "next/server";
import { getProfile } from "@/lib/auth";

/** "Profile" tab: your own profile, the username step, or sign-in. */
export async function GET(request: NextRequest) {
  const { origin } = request.nextUrl;
  const profile = await getProfile();
  if (!profile) return NextResponse.redirect(`${origin}/sign-in?next=/me`);
  if (!profile.username) return NextResponse.redirect(`${origin}/welcome?next=/me`);
  return NextResponse.redirect(`${origin}/u/${encodeURIComponent(profile.username)}`);
}
