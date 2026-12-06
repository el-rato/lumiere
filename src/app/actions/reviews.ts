"use server";

import { refresh } from "next/cache";
import { getUser } from "@/lib/auth";
import type { ActionResult } from "@/lib/list/mutations";
import * as reviews from "@/lib/reviews";

/** Review writes from the website. Same rules as the app API (src/lib/reviews.ts). */

async function run(fn: (userId: string) => Promise<ActionResult>): Promise<ActionResult> {
  const user = await getUser();
  if (!user) return { ok: false, reason: "signin", message: "Sign in to write a review." };
  const result = await fn(user.id);
  if (result.ok) refresh();
  return result;
}

export async function saveReview(titleId: number, body: string) {
  return run((u) => reviews.saveReview(u, titleId, body));
}

export async function deleteReview(reviewId: number) {
  return run((u) => reviews.deleteReview(u, reviewId));
}

export async function voteHelpful(reviewId: number, helpful: boolean) {
  return run((u) => reviews.voteHelpful(u, reviewId, helpful));
}
