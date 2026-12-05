"use client";

import Link from "next/link";
import { useState } from "react";
import { setScore } from "@/app/actions/list";
import { ScorePicker } from "@/components/list/score-picker";
import { useListAction } from "@/components/list/use-list-action";
import { Poster } from "@/components/poster";

type StarterTitle = {
  titleId: number;
  mediaType: "movie" | "tv";
  tmdbId: number;
  name: string;
  year: number | null;
  posterPath: string | null;
};

const GOAL = 10;

export function StarterGrid({ titles, alreadyScored }: { titles: StarterTitle[]; alreadyScored: number }) {
  const { run, pending, error } = useListAction();
  const [scores, setScores] = useState<Record<number, number | null>>({});
  const rated = alreadyScored + Object.values(scores).filter(Boolean).length;
  const done = rated >= GOAL;

  return (
    <div className="flex flex-col gap-6 pb-24">
      {titles.length === 0 ? (
        <p className="text-muted">Nothing left to rate here. You&apos;re all set.</p>
      ) : (
        <ul className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-4 lg:grid-cols-6">
          {titles.map((t) => (
            <li key={t.titleId} className="flex flex-col gap-2">
              <div className={`transition ${scores[t.titleId] ? "ring-2 ring-accent" : ""} rounded-xl`}>
                <Poster path={t.posterPath} name={t.name} sizes="(min-width: 1024px) 160px, 45vw" className="w-full rounded-xl" />
              </div>
              <p className="line-clamp-2 text-sm leading-snug font-semibold">
                {t.name} <span className="font-normal text-muted">{t.year ?? ""}</span>
              </p>
              <ScorePicker
                size="sm"
                label={`Your score for ${t.name}`}
                score={scores[t.titleId] ?? null}
                disabled={pending}
                onChange={(score) => {
                  if (!score) return;
                  run(() => setScore(t.titleId, score), () => setScores((s) => ({ ...s, [t.titleId]: score })));
                }}
              />
            </li>
          ))}
        </ul>
      )}

      {error && (
        <p role="alert" className="text-sm text-accent">
          {error}
        </p>
      )}

      {/* Sticky footer: progress and the way out. */}
      <div className="fixed inset-x-0 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-40 px-4 md:bottom-6">
        <div className="mx-auto flex max-w-3xl items-center gap-4 rounded-2xl border border-line bg-surface/95 p-3 pl-5 shadow-2xl backdrop-blur-md">
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <p className="text-sm font-semibold" role="status">
              {done ? "Nice, that's enough to go on." : `${rated} of ${GOAL} rated`}
            </p>
            <span className="h-1.5 overflow-hidden rounded-full bg-surface-2" aria-hidden="true">
              <span className="block h-full rounded-full bg-accent transition-all" style={{ width: `${Math.min(rated / GOAL, 1) * 100}%` }} />
            </span>
          </div>
          <Link
            href="/"
            className={`flex min-h-11 shrink-0 items-center rounded-xl px-5 font-bold transition active:scale-95 ${
              done ? "bg-accent text-accent-ink" : "border border-line text-muted hover:text-text"
            }`}
          >
            {done ? "See my picks" : "Skip for now"}
          </Link>
        </div>
      </div>
    </div>
  );
}
