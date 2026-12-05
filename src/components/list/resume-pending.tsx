"use client";

import { useEffect, useRef, useState } from "react";
import {
  addEpisode,
  markSeasonWatched,
  quickStatus,
  setEpisodesWatched,
  setEpisodeWatched,
  setScore,
  setStatus,
  type ActionResult,
} from "@/app/actions/list";
import { takePending, type PendingIntent } from "@/lib/list/pending";

function perform(i: PendingIntent): Promise<ActionResult> {
  switch (i.kind) {
    case "quickStatus":
      return quickStatus(i.mediaType, i.tmdbId, i.status);
    case "setStatus":
      return setStatus(i.titleId, i.status);
    case "setScore":
      return setScore(i.titleId, i.score);
    case "addEpisode":
      return addEpisode(i.titleId);
    case "setEpisodesWatched":
      return setEpisodesWatched(i.titleId, i.watched);
    case "setEpisodeWatched":
      return setEpisodeWatched(i.titleId, i.season, i.episode, i.watched);
    case "markSeasonWatched":
      return markSeasonWatched(i.titleId, i.season);
  }
}

/**
 * Rendered only for signed-in users (with a username). Finishes the list
 * action someone started before signing in, then confirms it in a small notice.
 */
export function ResumePendingAction() {
  const [notice, setNotice] = useState<{ text: string; ok: boolean } | null>(null);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const p = takePending();
    if (!p) return;
    perform(p.intent)
      .then((r) =>
        setNotice(r.ok ? { text: `${p.done}.`, ok: true } : { text: `Couldn't ${p.todo}. ${r.message}`, ok: false }),
      )
      .catch(() => setNotice({ text: `Couldn't ${p.todo}. Try again.`, ok: false }));
  }, []);

  useEffect(() => {
    if (!notice?.ok) return;
    const t = setTimeout(() => setNotice(null), 6000);
    return () => clearTimeout(t);
  }, [notice]);

  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-20 z-[70] flex justify-center px-4 md:bottom-6">
      {notice && (
        <div className="pointer-events-auto flex max-w-md items-center gap-3 rounded-xl border border-line bg-surface px-4 py-3 text-sm shadow-xl shadow-black/40">
          <span className={notice.ok ? "text-accent" : "text-muted"} aria-hidden="true">
            {notice.ok ? "✓" : "!"}
          </span>
          <span>{notice.text}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="-mr-1 grid size-8 shrink-0 place-items-center rounded-lg text-muted hover:bg-surface-2 hover:text-text"
            aria-label="Dismiss"
          >
            ✕
          </button>
        </div>
      )}
    </div>
  );
}
