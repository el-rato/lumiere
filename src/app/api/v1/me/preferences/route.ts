import type { NextRequest } from "next/server";
import { apiAuth, body, handle, result, signedOut } from "@/lib/api/server";
import { updatePreferences } from "@/lib/settings/mutations";

/** Profile visibility, where-to-watch region, and Plan to Watch on watchlist add. PATCH { visibility, region, autoPlan }. */
export async function PATCH(request: NextRequest) {
  return handle(async () => {
    const auth = await apiAuth(request);
    if (!auth) return signedOut();
    const b = await body(request);
    const r = await updatePreferences(auth.user.id, { visibility: b.visibility, region: b.region, autoPlan: b.autoPlan });
    return result({ ok: Boolean(r.ok), message: r.ok ?? r.error });
  });
}
