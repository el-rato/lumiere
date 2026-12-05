import type { NextRequest } from "next/server";
import { apiAuth, body, handle, result, signedOut } from "@/lib/api/server";
import { setUsername } from "@/lib/settings/mutations";

/** First sign-in: pick a username. POST { username }. */
export async function POST(request: NextRequest) {
  return handle(async () => {
    const auth = await apiAuth(request);
    if (!auth) return signedOut();
    const r = await setUsername(auth.user.id, (await body(request)).username);
    return result({ ok: Boolean(r.ok), message: r.ok ?? r.error });
  });
}
