"use client";

import { useSyncExternalStore } from "react";
import { clearPending, parsePending, readPendingRaw, subscribePending } from "@/lib/list/pending";

/** "Sign in and we'll add Fight Club to Plan to Watch", so people know the tap wasn't lost. */
export function PendingNote() {
  const raw = useSyncExternalStore(subscribePending, readPendingRaw, () => null);
  // Age isn't checked here (no clock reads while rendering); an expired action is dropped when it would run.
  const pending = parsePending(raw);
  if (!pending) return null;
  return (
    <div className="flex items-start justify-between gap-3 rounded-xl border border-line bg-surface p-3 text-sm">
      <p>
        Sign in and we&apos;ll <strong className="font-semibold">{pending.todo}</strong>.
      </p>
      <button type="button" onClick={clearPending} className="shrink-0 text-muted underline hover:text-text">
        Don&apos;t
      </button>
    </div>
  );
}
