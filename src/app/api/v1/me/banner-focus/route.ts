import type { NextRequest } from "next/server";
import { apiAuth, body, handle, result, signedOut } from "@/lib/api/server";
import { setBannerFocus } from "@/lib/settings/mutations";

/** Which part of the banner stays in view, 0–100. PATCH { focus }. */
export async function PATCH(request: NextRequest) {
  return handle(async () => {
    const auth = await apiAuth(request);
    if (!auth) return signedOut();
    const r = await setBannerFocus(auth.user.id, (await body(request)).focus);
    return result({ ok: Boolean(r.ok), message: r.ok ?? r.error });
  });
}
