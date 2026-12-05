"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { DECADES } from "@/lib/discover";
import { rankingHref, type RankingFilterState } from "@/lib/ranking-href";
import { Dropdown } from "./dropdown";

/** Genre and decade for Top Movies / Top TV, kept in the URL. */
export function RankingFilters({ state, genres }: { state: RankingFilterState; genres: { id: number; name: string }[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const go = (change: Partial<RankingFilterState>) =>
    startTransition(() => router.push(rankingHref({ ...state, ...change }), { scroll: false }));

  return (
    <div className="flex flex-wrap items-center gap-2" aria-busy={pending}>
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
      {(state.genre || state.decade) && (
        <button
          type="button"
          onClick={() => go({ genre: undefined, decade: undefined })}
          className="min-h-9 rounded-lg px-3 text-sm font-semibold text-muted hover:text-text"
        >
          Clear
        </button>
      )}
    </div>
  );
}
