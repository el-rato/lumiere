import Link from "next/link";
import { statusesFor, statusLabel } from "@/lib/list/labels";
import { getReviews, getStatusBreakdown, REVIEW_MAX, type StatusBreakdown } from "@/lib/reviews";
import { Avatar } from "./avatar";
import { StatusIcon, STATUS_TONE } from "./list/status";
import { ReviewForm, ReviewVoteButton, DeleteReviewButton } from "./reviews-client";

/** The Reviews tab on a title page: who has it on their list, then short reviews. */
export async function ReviewsPanel({
  titleId,
  mediaType,
  name,
  viewerId,
  canReview,
}: {
  titleId: number;
  mediaType: "movie" | "tv";
  name: string;
  viewerId: string | null;
  /** Signed in with a username. */
  canReview: boolean;
}) {
  const [breakdown, reviews] = await Promise.all([getStatusBreakdown(titleId), getReviews(titleId, viewerId)]);
  const mine = reviews.find((r) => r.mine) ?? null;
  return (
    <div className="flex max-w-3xl flex-col gap-8">
      <Breakdown breakdown={breakdown} mediaType={mediaType} />

      <section aria-labelledby="h-reviews" className="flex flex-col gap-4">
        <h2 id="h-reviews" className="text-xl font-extrabold">
          Reviews
        </h2>
        {canReview ? (
          <ReviewForm key={mine?.body ?? ""} titleId={titleId} name={name} existing={mine?.body ?? null} max={REVIEW_MAX} />
        ) : viewerId ? (
          <p className="text-sm text-muted">
            <Link href="/welcome" className="font-semibold text-accent hover:underline">
              Pick a username
            </Link>{" "}
            to write a review.
          </p>
        ) : (
          <ReviewForm titleId={titleId} name={name} existing={null} max={REVIEW_MAX} signedOut />
        )}

        {reviews.length === 0 ? (
          <p className="text-muted">No reviews yet. Say a few words about it.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {reviews.map((r) => (
              <li key={r.id} className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4">
                <div className="flex items-center gap-3">
                  <Link href={`/u/${r.author.username}`} className="flex min-w-0 items-center gap-3 hover:underline">
                    <Avatar url={r.author.avatarUrl} name={r.author.username} className="size-9 text-sm" sizes="36px" />
                    <span className="truncate font-semibold">{r.author.username}</span>
                  </Link>
                  {r.status && (
                    <span className={`flex items-center gap-1 text-xs ${STATUS_TONE[r.status].text}`}>
                      <StatusIcon status={r.status} className="size-3" />
                      {statusLabel(r.status, mediaType)}
                    </span>
                  )}
                  {r.score ? <span className="ml-auto shrink-0 text-sm font-bold">★ {r.score}</span> : null}
                </div>
                <p className="leading-relaxed whitespace-pre-line text-text/90">{r.body}</p>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
                  <time dateTime={r.createdAt}>
                    {new Date(r.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                  </time>
                  {r.edited && <span>· edited</span>}
                  <span className="ml-auto flex items-center gap-1">
                    {r.mine ? (
                      <>
                        {r.helpfulCount > 0 && (
                          <span>
                            {r.helpfulCount} found this helpful ·{" "}
                          </span>
                        )}
                        <DeleteReviewButton reviewId={r.id} />
                      </>
                    ) : (
                      <ReviewVoteButton reviewId={r.id} voted={r.votedHelpful} count={r.helpfulCount} />
                    )}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function Breakdown({ breakdown, mediaType }: { breakdown: StatusBreakdown; mediaType: "movie" | "tv" }) {
  const statuses = statusesFor(mediaType);
  return (
    <section aria-labelledby="h-on-lists" className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-5">
      <h2 id="h-on-lists" className="flex flex-wrap items-baseline gap-x-2">
        <span className="text-3xl font-extrabold tabular-nums">{breakdown.total.toLocaleString("en-US")}</span>
        <span className="text-muted">
          {breakdown.total === 1 ? "person has" : "people have"} this on their Lumiere list
        </span>
      </h2>
      {breakdown.total > 0 && (
        <>
          <div className="flex h-3 overflow-hidden rounded-full bg-surface-2" aria-hidden="true">
            {statuses.map((s) =>
              breakdown[s] ? (
                <span key={s} className={STATUS_TONE[s].bar} style={{ width: `${(breakdown[s] / breakdown.total) * 100}%` }} />
              ) : null,
            )}
          </div>
          <ul className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-3">
            {statuses.map((s) => (
              <li key={s} className="flex items-center gap-2">
                <span className={STATUS_TONE[s].text}>
                  <StatusIcon status={s} className="size-3.5" />
                </span>
                <span className="text-muted">{statusLabel(s, mediaType)}</span>
                <span className="ml-auto font-bold tabular-nums sm:ml-0">{breakdown[s]}</span>
              </li>
            ))}
          </ul>
          {breakdown.meanScore != null && (
            <p className="text-sm text-muted">
              Average score here: <span className="font-bold text-text">★ {breakdown.meanScore}</span> from{" "}
              {breakdown.scored} {breakdown.scored === 1 ? "rating" : "ratings"}
            </p>
          )}
        </>
      )}
    </section>
  );
}
