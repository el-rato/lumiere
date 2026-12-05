"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { DECADES, SORTS, discoverHref, type DiscoverState } from "@/lib/discover";
import { Dropdown } from "./dropdown";

/** One compact toolbar: Movies/TV switch plus three dropdowns. Everything is kept in the URL. */
export function DiscoverFilters({ state, genres }: { state: DiscoverState; genres: { id: number; name: string }[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const go = (change: Partial<DiscoverState>) =>
    startTransition(() => router.push(discoverHref({ ...state, ...change }), { scroll: false }));

  const genreName = genres.find((g) => g.id === state.genre)?.name;
  const active = [
    genreName && { label: genreName, clear: { genre: undefined } },
    state.decade && { label: `${state.decade}s`, clear: { decade: undefined } },
  ].filter(Boolean) as { label: string; clear: Partial<DiscoverState> }[];

  return (
    <div className="flex flex-col gap-3" aria-busy={pending}>
      <div className="flex flex-wrap items-center gap-2">
        <div role="group" aria-label="Movies or TV" className="flex rounded-xl border border-line bg-surface p-1">
          {(["movie", "tv"] as const).map((t) => (
            <Link
              key={t}
              href={discoverHref({ ...state, type: t, genre: undefined })}
              aria-current={state.type === t ? "page" : undefined}
              scroll={false}
              className={`flex min-h-9 items-center rounded-lg px-4 text-sm font-bold transition-colors ${
                state.type === t ? "bg-accent text-accent-ink" : "text-muted hover:text-text"
              }`}
            >
              {t === "movie" ? "Movies" : "TV shows"}
            </Link>
          ))}
        </div>

        <Dropdown
          label="Genre"
          value={state.genre ?? 0}
          columns={3}
          highlight={Boolean(state.genre)}
          onChange={(v) => go({ genre: v || undefined })}
          options={[{ value: 0, label: "All genres" }, ...genres.map((g) => ({ value: g.id, label: g.name }))]}
        />
        <Dropdown
          label="Decade"
          value={state.decade ?? 0}
          highlight={Boolean(state.decade)}
          onChange={(v) => go({ decade: v || undefined })}
          options={[{ value: 0, label: "Any year" }, ...DECADES.map((d) => ({ value: d, label: `${d}s` }))]}
        />
        <Dropdown
          label="Sort"
          value={state.sort}
          highlight={state.sort !== "popular"}
          onChange={(v) => go({ sort: v })}
          options={SORTS.map((s) => ({ value: s.value, label: s.label }))}
        />
        {pending && <span className="text-sm text-muted">Loading…</span>}
      </div>

      {active.length > 0 && (
        <ul className="flex flex-wrap items-center gap-2" aria-label="Active filters">
          {active.map((a) => (
            <li key={a.label}>
              <Link
                href={discoverHref({ ...state, ...a.clear })}
                scroll={false}
                aria-label={`Remove filter ${a.label}`}
                className="flex min-h-8 items-center gap-2 rounded-full bg-surface-2 px-3 text-sm font-semibold hover:bg-line"
              >
                {a.label} <span aria-hidden="true">✕</span>
              </Link>
            </li>
          ))}
          <li>
            <Link
              href={discoverHref({ type: state.type, sort: state.sort })}
              scroll={false}
              className="px-2 text-sm font-semibold text-accent hover:underline"
            >
              Clear all
            </Link>
          </li>
        </ul>
      )}
    </div>
  );
}
