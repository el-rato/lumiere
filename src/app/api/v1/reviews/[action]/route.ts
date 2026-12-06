import type { NextRequest } from "next/server";
import { apiAuth, body, handle, notFound, result, signedOut } from "@/lib/api/server";
import type { ActionResult } from "@/lib/list/mutations";
import * as reviews from "@/lib/reviews";

/** Review writes from the app: POST /api/v1/reviews/<save|delete|helpful>. Same rules as the website. */
const ACTIONS: Record<string, (userId: string, b: Record<string, unknown>) => Promise<ActionResult>> = {
  save: (u, b) => reviews.saveReview(u, b.titleId, b.body),
  delete: (u, b) => reviews.deleteReview(u, b.reviewId),
  helpful: (u, b) => reviews.voteHelpful(u, b.reviewId, b.helpful),
};

export async function POST(request: NextRequest, ctx: RouteContext<"/api/v1/reviews/[action]">) {
  return handle(async () => {
    const { action } = await ctx.params;
    const run = ACTIONS[action];
    if (!run) return notFound();
    const auth = await apiAuth(request);
    if (!auth) return signedOut();
    return result(await run(auth.user.id, await body(request)));
  });
}
