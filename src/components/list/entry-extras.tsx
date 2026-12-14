"use client";

import { useOptimistic, useState } from "react";
import { setFavorite, setNotes } from "@/app/actions/list";
import { useListAction } from "./use-list-action";

/** Heart toggle: one of the user's 5 favorites, shown on their profile. */
export function FavoriteButton({ titleId, name, favorite }: { titleId: number; name: string; favorite: boolean }) {
  const { run, pending, error } = useListAction();
  const [on, setOn] = useOptimistic(favorite);
  return (
    <span className="flex flex-col">
      <button
        type="button"
        aria-pressed={on}
        disabled={pending}
        onClick={() => run(() => setFavorite(titleId, !on), undefined, undefined, () => setOn(!on))}
        className={`inline-flex min-h-11 items-center gap-2 rounded-xl px-3 font-semibold transition active:scale-95 ${
          on ? "text-accent" : "text-muted hover:text-text"
        }`}
      >
        <svg aria-hidden="true" viewBox="0 0 20 20" className="size-5" fill={on ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8">
          <path
            d="M10 16.5s-6-3.6-6-8.2A3.3 3.3 0 0 1 10 6a3.3 3.3 0 0 1 6 2.3c0 4.6-6 8.2-6 8.2Z"
            strokeLinejoin="round"
          />
        </svg>
        {on ? "Favorite" : "Add to favorites"}
        <span className="sr-only"> ({name})</span>
      </button>
      {error && (
        <span role="alert" className="px-3 text-sm text-accent">
          {error}
        </span>
      )}
    </span>
  );
}

/** Private notes on a list entry. Collapsed to one line until opened. */
export function NotesEditor({ titleId, notes }: { titleId: number; notes: string | null }) {
  const { run, pending, error } = useListAction();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState(notes ?? "");
  const [saved, setSaved] = useState(false);

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex min-h-11 w-full max-w-xl items-start gap-2 rounded-xl border border-dashed border-line px-3 py-2.5 text-left text-sm hover:border-muted"
      >
        <span aria-hidden="true">✎</span>
        {notes ? (
          <span className="line-clamp-2 whitespace-pre-line text-text/85">{notes}</span>
        ) : (
          <span className="text-muted">Add a private note</span>
        )}
      </button>
    );
  }

  return (
    <form
      className="flex max-w-xl flex-col gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        setSaved(false);
        run(() => setNotes(titleId, text), () => {
          setSaved(true);
          setOpen(false);
        });
      }}
    >
      <label htmlFor={`notes-${titleId}`} className="text-sm font-semibold">
        Your notes <span className="font-normal text-muted">· only you can see these</span>
      </label>
      <textarea
        id={`notes-${titleId}`}
        value={text}
        onChange={(e) => setText(e.target.value)}
        maxLength={2000}
        rows={4}
        autoFocus
        className="w-full resize-y rounded-xl border border-line bg-bg px-3 py-2.5 text-text"
      />
      <div className="flex flex-wrap items-center gap-3">
        <button
          disabled={pending}
          className="flex min-h-10 items-center rounded-full bg-accent px-4 font-semibold text-accent-ink transition active:scale-95 disabled:opacity-60"
        >
          {pending ? "Saving…" : "Save note"}
        </button>
        <button
          type="button"
          onClick={() => {
            setText(notes ?? "");
            setOpen(false);
          }}
          className="min-h-10 px-2 text-sm text-muted hover:text-text"
        >
          Cancel
        </button>
        <span className="ml-auto text-xs text-muted tabular-nums">{text.length}/2000</span>
      </div>
      {error && (
        <p role="alert" className="text-sm text-accent">
          {error}
        </p>
      )}
      {saved && !error && (
        <p role="status" className="sr-only">
          Note saved
        </p>
      )}
    </form>
  );
}
