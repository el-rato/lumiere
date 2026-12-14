"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createWatchlist, deleteWatchlist, toggleWatchlistItem } from "@/app/actions/list";
import { useListAction } from "./use-list-action";

export function NewWatchlistForm() {
  const [name, setName] = useState("");
  const { run, pending, error } = useListAction();
  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => createWatchlist(name), () => setName(""));
      }}
    >
      <div className="flex gap-2">
        <label htmlFor="new-watchlist" className="sr-only">
          New watchlist name
        </label>
        <input
          id="new-watchlist"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Name a new watchlist, e.g. Date night"
          maxLength={80}
          className="min-h-11 min-w-0 flex-1 rounded-xl border border-line bg-surface px-3"
        />
        <button
          disabled={pending || !name.trim()}
          className="min-h-11 rounded-full bg-accent px-4 font-semibold text-accent-ink disabled:opacity-50"
        >
          Create
        </button>
      </div>
      {error && (
        <p role="alert" className="text-sm text-accent">
          {error}
        </p>
      )}
    </form>
  );
}

export function DeleteWatchlistButton({ id, name }: { id: number; name: string }) {
  const router = useRouter();
  const { run, pending } = useListAction();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => {
        if (confirm(`Delete the watchlist "${name}"? The titles stay on your list.`)) {
          run(() => deleteWatchlist(id), () => router.push("/my-list?tab=watchlists"));
        }
      }}
      className="min-h-11 rounded-xl border border-line bg-surface px-4 font-semibold text-muted hover:border-muted hover:text-text"
    >
      Delete watchlist
    </button>
  );
}

export function RemoveFromWatchlistButton({ watchlistId, titleId, name }: { watchlistId: number; titleId: number; name: string }) {
  const { run, pending } = useListAction();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => run(() => toggleWatchlistItem(watchlistId, titleId))}
      aria-label={`Remove ${name} from this watchlist`}
      className="absolute top-2 right-2 grid size-8 place-items-center rounded-full bg-black/75 text-sm text-white backdrop-blur hover:bg-black"
    >
      ✕
    </button>
  );
}
