"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createWatchlist, toggleWatchlistItem } from "@/app/actions/list";
import { useListAction } from "./use-list-action";

export type WatchlistOption = { id: number; name: string; containsTitle: boolean };

/** "Add to watchlist" button with a small menu of the user's watchlists and a quick "New watchlist". */
export function WatchlistPicker({
  titleId,
  watchlists,
  signedIn,
}: {
  titleId: number;
  watchlists: WatchlistOption[];
  signedIn: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const { run, pending, error } = useListAction();
  const menuId = useId();
  const wrapper = useRef<HTMLDivElement>(null);
  const inCount = watchlists.filter((w) => w.containsTitle).length;

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (!wrapper.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={wrapper} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => (signedIn ? setOpen((o) => !o) : run(async () => ({ ok: false, reason: "signin", message: "" })))}
        className="min-h-11 rounded-xl border border-line bg-surface-2 px-4 font-semibold hover:border-muted"
      >
        {inCount > 0 ? `In ${inCount} watchlist${inCount === 1 ? "" : "s"}` : "+ Add to watchlist"}
      </button>
      {open && (
        <div
          id={menuId}
          className="absolute right-0 z-40 mt-2 w-72 rounded-2xl border border-line bg-surface p-2 shadow-2xl shadow-black/40"
        >
          {watchlists.length > 0 ? (
            <ul className="flex max-h-64 flex-col overflow-y-auto">
              {watchlists.map((w) => (
                <li key={w.id}>
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => run(() => toggleWatchlistItem(w.id, titleId))}
                    className="flex min-h-11 w-full items-center justify-between gap-2 rounded-lg px-3 text-left hover:bg-surface-2"
                  >
                    <span className="truncate">{w.name}</span>
                    <span className={w.containsTitle ? "font-bold text-accent" : "text-muted"}>
                      {w.containsTitle ? "✓ Added" : "Add"}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-3 py-2 text-sm text-muted">No watchlists yet. Make your first one:</p>
          )}
          <form
            className="mt-2 flex gap-2 border-t border-line pt-2"
            onSubmit={(e) => {
              e.preventDefault();
              run(() => createWatchlist(name, titleId), () => setName(""));
            }}
          >
            <label htmlFor={`${menuId}-name`} className="sr-only">
              New watchlist name
            </label>
            <input
              id={`${menuId}-name`}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="New watchlist…"
              maxLength={80}
              className="min-h-10 min-w-0 flex-1 rounded-lg border border-line bg-bg px-3 text-sm"
            />
            <button disabled={pending || !name.trim()} className="rounded-lg bg-accent px-3 text-sm font-bold text-accent-ink disabled:opacity-50">
              Create
            </button>
          </form>
          {error && (
            <p role="alert" className="px-3 pt-2 text-sm text-accent">
              {error}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
