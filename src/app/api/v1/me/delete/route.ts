import type { NextRequest } from "next/server";
import { apiAuth, body, handle, result, signedOut } from "@/lib/api/server";
import { deleteAccount } from "@/lib/settings/account";

/** POST { confirm: <username> }: deletes the account for good. The app then signs out. */
export async function POST(request: NextRequest) {
  return handle(async () => {
    const auth = await apiAuth(request);
    if (!auth) return signedOut();
    const r = await deleteAccount(auth.user.id, auth.supabase, (await body(request)).confirm);
    return result({ ok: Boolean(r.ok), message: r.ok ?? r.error });
  });
}
