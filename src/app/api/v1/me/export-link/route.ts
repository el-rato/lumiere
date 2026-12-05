import type { NextRequest } from "next/server";
import { apiAuth, handle, json, signedOut } from "@/lib/api/server";
import { exportToken } from "@/lib/settings/export-link";
import { siteOrigin } from "@/lib/site-origin";

/** POST: a 5-minute link that downloads the user's data in the browser (the app can't save files). */
export async function POST(request: NextRequest) {
  return handle(async () => {
    const auth = await apiAuth(request);
    if (!auth) return signedOut();
    const url = `${await siteOrigin()}/download-data?t=${encodeURIComponent(exportToken(auth.user.id))}`;
    return json({ ok: true, url });
  });
}
