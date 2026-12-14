"use client";

import { useOptimistic, useState } from "react";
import { deleteReview, saveReview, voteHelpful } from "@/app/actions/reviews";
import { useListAction } from "./list/use-list-action";

/** Write or edit your review. Signed out, it sends you to sign in (the text stays in this tab). */
export function ReviewForm({
  titleId,
  name,
  existing,
  max,
  signedOut = false,
}: {
  titleId: number;
  name: string;
  existing: string | null;
  max: number;
  signedOut?: boolean;
}) {
  const { run, pending, error } = useListAction();
  const [editing, setEditing] = useState(existing === null);
  const [text, setText] = useState(existing ?? "");

  if (!editing) {
    return (
      <button
        type="button"
        onClick={() => setEditing(true)}
        className="flex min-h-11 w-fit items-center rounded-xl border border-line bg-surface-2 px-4 font-semibold hover:border-muted"
      >
        Edit your review
      </button>
    );
  }

  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => saveReview(titleId, text), () => setEditing(false));
      }}
    >
      <label htmlFor={`review-${titleId}`} className="text-sm font-semibold">
        {existing ? "Your review" : `What did you think of ${name}?`}
      </label>
      <textarea
        id={`review-${titleId}`}
        value={text}
        onChange={(e) => setText(e.target.value)}
        maxLength={max}
        rows={3}
        placeholder={signedOut ? "Sign in to write a review" : "A few sentences, no spoilers please."}
        className="w-full resize-y rounded-xl border border-line bg-bg px-3 py-2.5 text-text"
      />
      <div className="flex flex-wrap items-center gap-3">
        <button
          disabled={pending || (!signedOut && text.trim().length < 10)}
          className="flex min-h-10 items-center rounded-full bg-accent px-4 font-semibold text-accent-ink transition active:scale-95 disabled:opacity-60"
        >
          {pending ? "Posting…" : signedOut ? "Sign in to post" : existing ? "Save review" : "Post review"}
        </button>
        {existing && (
          <button
            type="button"
            onClick={() => {
              setText(existing);
              setEditing(false);
            }}
            className="min-h-10 px-2 text-sm text-muted hover:text-text"
          >
            Cancel
          </button>
        )}
        <span className="ml-auto text-xs text-muted tabular-nums">
          {text.length}/{max}
        </span>
      </div>
      {error && (
        <p role="alert" className="text-sm text-accent">
          {error}
        </p>
      )}
      <p className="text-xs text-muted">Reviews show under your username, unless your profile is private.</p>
    </form>
  );
}

export function ReviewVoteButton({ reviewId, voted, count }: { reviewId: number; voted: boolean; count: number }) {
  const { run, pending, error } = useListAction();
  const [state, setState] = useOptimistic({ voted, count });
  return (
    <>
      <button
        type="button"
        aria-pressed={state.voted}
        disabled={pending}
        onClick={() =>
          run(
            () => voteHelpful(reviewId, !state.voted),
            undefined,
            undefined,
            () => setState({ voted: !state.voted, count: state.count + (state.voted ? -1 : 1) }),
          )
        }
        className={`flex min-h-9 items-center gap-1.5 rounded-lg px-2 font-semibold transition hover:bg-surface-2 ${
          state.voted ? "text-accent" : ""
        }`}
      >
        <span aria-hidden="true">👍</span> Helpful{state.count > 0 ? ` · ${state.count}` : ""}
      </button>
      {error && (
        <span role="alert" className="text-accent">
          {error}
        </span>
      )}
    </>
  );
}

export function DeleteReviewButton({ reviewId }: { reviewId: number }) {
  const { run, pending } = useListAction();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => {
        if (window.confirm("Delete your review?")) run(() => deleteReview(reviewId));
      }}
      className="min-h-9 rounded-lg px-2 font-semibold hover:bg-surface-2 hover:text-text"
    >
      Delete
    </button>
  );
}
