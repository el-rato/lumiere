import "server-only";
import { and, count, desc, eq, or, sql } from "drizzle-orm";
import { io } from "next/cache";
import { z } from "zod";
import { db, schema } from "@/db";
import type { ActionResult } from "@/lib/list/mutations";
import type { ListStatus } from "@/lib/list/labels";
import { enforceRateLimit, RateLimitError } from "@/lib/ratelimit";

/**
 * Short reviews (one per user per title, 500 characters) and the "who has this on their list"
 * numbers on title pages. Reads and writes for the website (src/app/actions/reviews.ts) and the
 * app API (src/app/api/v1/reviews). Reviews from private profiles are only shown to their author.
 */

export const REVIEW_MAX = 500;

export type StatusBreakdown = Record<ListStatus, number> & { total: number; scored: number; meanScore: number | null };

/** How many people have the title on their list, by status. Counts include private profiles (no names shown). */
export async function getStatusBreakdown(titleId: number): Promise<StatusBreakdown> {
  await io();
  const rows = await db
    .select({
      status: schema.listEntries.status,
      n: count(),
      scored: sql<number>`count(${schema.listEntries.score})::int`,
      scoreSum: sql<number>`coalesce(sum(${schema.listEntries.score}), 0)::int`,
    })
    .from(schema.listEntries)
    .where(eq(schema.listEntries.titleId, titleId))
    .groupBy(schema.listEntries.status);
  const out: StatusBreakdown = { watching: 0, completed: 0, on_hold: 0, dropped: 0, plan_to_watch: 0, total: 0, scored: 0, meanScore: null };
  let sum = 0;
  for (const r of rows) {
    out[r.status] = r.n;
    out.total += r.n;
    out.scored += r.scored;
    sum += r.scoreSum;
  }
  out.meanScore = out.scored ? Math.round((sum / out.scored) * 10) / 10 : null;
  return out;
}

export type ReviewItem = {
  id: number;
  body: string;
  createdAt: string;
  edited: boolean;
  author: { username: string; avatarUrl: string | null };
  /** The author's own score and status for the title, if it's on their list. */
  score: number | null;
  status: ListStatus | null;
  helpfulCount: number;
  /** The viewer marked it helpful. */
  votedHelpful: boolean;
  mine: boolean;
};

/** Reviews for a title, most helpful first. The viewer's own review (if any) always comes first. */
export async function getReviews(titleId: number, viewerId: string | null, limit = 30): Promise<ReviewItem[]> {
  await io();
  const rows = await db
    .select({
      id: schema.reviews.id,
      userId: schema.reviews.userId,
      body: schema.reviews.body,
      createdAt: schema.reviews.createdAt,
      updatedAt: schema.reviews.updatedAt,
      username: schema.profiles.username,
      avatarUrl: schema.profiles.avatarUrl,
      score: schema.listEntries.score,
      status: schema.listEntries.status,
      helpfulCount: schema.reviews.helpfulCount,
      votedHelpful: viewerId
        ? sql<boolean>`exists (select 1 from ${schema.reviewVotes} v where v.review_id = ${schema.reviews.id} and v.user_id = ${viewerId} and v.helpful)`
        : sql<boolean>`false`,
    })
    .from(schema.reviews)
    .innerJoin(schema.profiles, eq(schema.profiles.id, schema.reviews.userId))
    .leftJoin(
      schema.listEntries,
      and(eq(schema.listEntries.userId, schema.reviews.userId), eq(schema.listEntries.titleId, schema.reviews.titleId)),
    )
    .where(
      and(
        eq(schema.reviews.titleId, titleId),
        sql`${schema.profiles.username} is not null`,
        viewerId
          ? or(eq(schema.profiles.visibility, "public"), eq(schema.reviews.userId, viewerId))
          : eq(schema.profiles.visibility, "public"),
      ),
    )
    .orderBy(
      viewerId ? sql`(${schema.reviews.userId} = ${viewerId}) desc` : sql`1`,
      desc(schema.reviews.helpfulCount),
      desc(schema.reviews.createdAt),
    )
    .limit(limit);
  return rows.map((r) => ({
    id: r.id,
    body: r.body,
    createdAt: r.createdAt.toISOString(),
    edited: r.updatedAt.getTime() - r.createdAt.getTime() > 60_000,
    author: { username: r.username!, avatarUrl: r.avatarUrl },
    score: r.score,
    status: r.status,
    helpfulCount: r.helpfulCount,
    votedHelpful: r.votedHelpful,
    mine: r.userId === viewerId,
  }));
}

export async function getReviewCount(titleId: number) {
  await io();
  const [row] = await db
    .select({ n: count() })
    .from(schema.reviews)
    .innerJoin(schema.profiles, eq(schema.profiles.id, schema.reviews.userId))
    .where(and(eq(schema.reviews.titleId, titleId), eq(schema.profiles.visibility, "public")));
  return row?.n ?? 0;
}

// --- Writes -------------------------------------------------------------------------

const fail = (message = "Couldn't save that. Try again."): ActionResult => ({ ok: false, reason: "error", message });
const idSchema = z.number().int().positive();
const bodySchema = z
  .string()
  .trim()
  .min(10, "Write at least a sentence (10 characters).")
  .max(REVIEW_MAX, `Keep it under ${REVIEW_MAX} characters.`);

async function limitReview(userId: string): Promise<ActionResult | null> {
  try {
    await enforceRateLimit("review", userId);
    return null;
  } catch (e) {
    if (e instanceof RateLimitError) return fail(e.message);
    throw e;
  }
}

/** Write or edit the user's review of a title. Needs a username (reviews are shown under it). */
export async function saveReview(userId: string, titleId: unknown, body: unknown): Promise<ActionResult> {
  const id = idSchema.safeParse(titleId);
  const text = bodySchema.safeParse(typeof body === "string" ? body.replace(/\s+\n/g, "\n") : body);
  if (!id.success) return fail();
  if (!text.success) return fail(text.error.issues[0]?.message);
  const limited = await limitReview(userId);
  if (limited) return limited;

  const [profile] = await db
    .select({ username: schema.profiles.username })
    .from(schema.profiles)
    .where(eq(schema.profiles.id, userId))
    .limit(1);
  if (!profile?.username) return fail("Pick a username first (Settings).");
  const [title] = await db.select({ id: schema.titles.id }).from(schema.titles).where(eq(schema.titles.id, id.data)).limit(1);
  if (!title) return fail();

  await db
    .insert(schema.reviews)
    .values({ userId, titleId: id.data, body: text.data })
    .onConflictDoUpdate({ target: [schema.reviews.userId, schema.reviews.titleId], set: { body: text.data } });
  return { ok: true };
}

/** Delete a review: your own, or anyone's if you're a moderator. */
export async function deleteReview(userId: string, reviewId: unknown): Promise<ActionResult> {
  const id = idSchema.safeParse(reviewId);
  if (!id.success) return fail();
  const limited = await limitReview(userId);
  if (limited) return limited;
  const [me] = await db.select({ role: schema.profiles.role }).from(schema.profiles).where(eq(schema.profiles.id, userId)).limit(1);
  const moderator = me?.role === "moderator" || me?.role === "admin";
  await db
    .delete(schema.reviews)
    .where(and(eq(schema.reviews.id, id.data), moderator ? sql`true` : eq(schema.reviews.userId, userId)));
  return { ok: true };
}

/** Mark someone else's review helpful, or take that back. */
export async function voteHelpful(userId: string, reviewId: unknown, helpful: unknown): Promise<ActionResult> {
  const id = idSchema.safeParse(reviewId);
  if (!id.success || typeof helpful !== "boolean") return fail();
  try {
    await enforceRateLimit("write", userId);
  } catch (e) {
    if (e instanceof RateLimitError) return fail(e.message);
    throw e;
  }
  const [review] = await db
    .select({ userId: schema.reviews.userId })
    .from(schema.reviews)
    .where(eq(schema.reviews.id, id.data))
    .limit(1);
  if (!review) return fail("That review was deleted.");
  if (review.userId === userId) return fail("You can't vote on your own review.");

  if (helpful) {
    await db
      .insert(schema.reviewVotes)
      .values({ reviewId: id.data, userId, helpful: true })
      .onConflictDoUpdate({ target: [schema.reviewVotes.reviewId, schema.reviewVotes.userId], set: { helpful: true } });
  } else {
    await db
      .delete(schema.reviewVotes)
      .where(and(eq(schema.reviewVotes.reviewId, id.data), eq(schema.reviewVotes.userId, userId)));
  }
  // Keep the stored count exact (it orders the list).
  await db
    .update(schema.reviews)
    .set({
      helpfulCount: sql`(select count(*) from ${schema.reviewVotes} v where v.review_id = ${id.data} and v.helpful)::int`,
      updatedAt: sql`${schema.reviews.updatedAt}`, // A vote isn't an edit.
    })
    .where(eq(schema.reviews.id, id.data));
  return { ok: true };
}
