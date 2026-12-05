import type { NextRequest } from "next/server";
import { apiAuth, handle, json, signedOut } from "@/lib/api/server";
import { exportData } from "@/lib/settings/account";
import { limit } from "@/lib/settings/mutations";

/** GET: everything we keep about the user, as JSON (the app saves it as a file). */
export async function GET(request: NextRequest) {
  return handle(async () => {
    const auth = await apiAuth(request);
    if (!auth) return signedOut();
    const limited = await limit(auth.user.id);
    if (limited) return json({ ok: false, reason: "error", message: limited.error }, 429);
    return json(await exportData(auth.user));
  });
}
