import type { User } from "@supabase/supabase-js";
import type { NextRequest } from "next/server";
import { getUser } from "@/lib/auth";
import { exportData } from "@/lib/settings/account";
import { verifyExportToken } from "@/lib/settings/export-link";
import { limit } from "@/lib/settings/mutations";
import { createSupabaseAdminLookup } from "@/lib/settings/user-lookup";

/**
 * Settings > Account > Download your data: everything we keep, as a JSON file. Signed in on the
 * website, or with a 5-minute link from the app (?t=, see export-link.ts).
 */
export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get("t");
  let user: User | Pick<User, "id" | "email" | "identities" | "created_at"> | null = null;
  if (token) {
    const userId = verifyExportToken(token);
    if (!userId) return new Response("This download link has expired. Get a new one from the app.", { status: 410 });
    user = await createSupabaseAdminLookup(userId);
  } else {
    user = await getUser();
  }
  if (!user) return new Response("Sign in to download your data.", { status: 401 });
  const limited = await limit(user.id);
  if (limited) return new Response(limited.error, { status: 429 });
  const data = await exportData(user as User);
  const day = new Date().toISOString().slice(0, 10);
  return new Response(JSON.stringify(data, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="lumiere-data-${day}.json"`,
      "Cache-Control": "private, no-store",
      "Referrer-Policy": "no-referrer",
    },
  });
}
