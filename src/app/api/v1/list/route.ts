import type { NextRequest } from "next/server";
import { apiAuth, handle, json, signedOut } from "@/lib/api/server";
import { LIST_STATUSES, type ListStatus } from "@/lib/list/labels";
import { getListRows, getStatusCounts } from "@/lib/list/queries";

/** My List: counts per status, and the rows for one status (?status=watching). */
export async function GET(request: NextRequest) {
  return handle(async () => {
    const auth = await apiAuth(request);
    if (!auth) return signedOut();
    const raw = request.nextUrl.searchParams.get("status");
    const counts = await getStatusCounts(auth.user.id);
    const status: ListStatus = LIST_STATUSES.includes(raw as ListStatus)
      ? (raw as ListStatus)
      : counts.watching > 0
        ? "watching"
        : "plan_to_watch";
    const rows = await getListRows(auth.user.id, status);
    return json({ status, counts, rows });
  });
}
