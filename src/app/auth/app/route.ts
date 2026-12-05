import { NextResponse, type NextRequest } from "next/server";

/** The Android app's sign-in return address (custom scheme). Also listed in android's manifest. */
const APP_CALLBACK = "app.lumiere.android://login-callback";

/**
 * Sign-in links the Android app asks for (email links, Google, Discord) come back
 * here. On a phone with the app installed, Android opens the app straight away
 * (a verified App Link, see public/.well-known/assetlinks.json); if the link is
 * opened in a browser instead, we hand it to the app through its own scheme.
 * Anywhere else (a computer), finish signing in on the website.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const query = searchParams.toString();
  const android = /Android/i.test(request.headers.get("user-agent") ?? "");
  if (android) return NextResponse.redirect(`${APP_CALLBACK}${query ? `?${query}` : ""}`);
  const web = new URLSearchParams(searchParams);
  web.set("next", "/");
  return NextResponse.redirect(`${origin}/auth/callback?${web}`);
}
