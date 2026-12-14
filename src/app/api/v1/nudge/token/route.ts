import type { NextRequest } from "next/server";
import { apiAuth, handle, json, signedOut } from "@/lib/api/server";
import { nudgeToken } from "@/lib/nudges/token";

/** The signed-in user's nudge token (see src/lib/nudges/token.ts): { token }. */
export async function GET(request: NextRequest) {
  return handle(async () => {
    const auth = await apiAuth(request);
    if (!auth) return signedOut();
    return json({ token: nudgeToken(auth.user.id) });
  });
}
