"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { setScore } from "@/app/actions/list";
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
const SCORES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

/**
 * Getting started grid: tap a poster, pick 1–10 on top of it. The score shows at once and saves in the
 * background, so you can keep going without waiting; a failed save puts the card back and says why.
 */
export function StarterGrid({ titles, alreadyScored }: { titles: StarterTitle[]; alreadyScored: number }) {
  const router = useRouter();
  const [scores, setScores] = useState<Record<number, number>>({});
  const [open, setOpen] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const rated = alreadyScored + Object.keys(scores).length;
  const done = rated >= GOAL;

  async function rate(t: StarterTitle, score: number) {
    const before = scores[t.titleId];
    setScores((s) => ({ ...s, [t.titleId]: score }));
    setOpen(null);
    setError(null);
    const result = await setScore(t.titleId, score);
    if (result.ok) return;
    setScores((s) => {
      const next = { ...s };
      if (before) next[t.titleId] = before;
      else delete next[t.titleId];
      return next;
    });
    if (result.reason === "signin") {
      router.push(`/sign-in?next=${encodeURIComponent("/welcome/rate")}`);
      return;
    }
    setError(`Couldn't save your score for ${t.name}. ${result.message}`);
  }

  return (
    <div className="flex flex-col gap-6 pb-28">
      {titles.length === 0 ? (
        <p className="text-muted">Nothing left to rate here. You&apos;re all set.</p>
      ) : (
        <ul className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {titles.map((t) => (
            <RateCard
              key={t.titleId}
              title={t}
              score={scores[t.titleId] ?? null}
              open={open === t.titleId}
              onOpen={() => setOpen(t.titleId)}
              onClose={() => setOpen((o) => (o === t.titleId ? null : o))}
              onRate={(score) => rate(t, score)}
            />
          ))}
        </ul>
      )}

      {error && (
        <p role="alert" className="rounded-xl border border-st-dropped/40 bg-st-dropped/10 p-3 text-sm">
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
              <span
                className="block h-full rounded-full bg-accent transition-[width] duration-300"
                style={{ width: `${Math.min(rated / GOAL, 1) * 100}%` }}
              />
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

function RateCard({
  title: t,
  score,
  open,
  onOpen,
  onClose,
  onRate,
}: {
  title: StarterTitle;
  score: number | null;
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
  onRate: (score: number) => void;
}) {
  const box = useRef<HTMLLIElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const first = useRef<HTMLButtonElement>(null);
  // Latest callbacks, so the listeners below are set up once per opening rather than on every render.
  const actions = useRef({ onClose, onRate });
  useEffect(() => {
    actions.current = { onClose, onRate };
  });

  // While open: focus the scores, close on Escape or a click elsewhere, and accept number keys (0 = 10).
  useEffect(() => {
    if (!open) return;
    first.current?.focus();
    const close = (refocus: boolean) => {
      actions.current.onClose();
      if (refocus) trigger.current?.focus();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") return close(true);
      if (/^[0-9]$/.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        actions.current.onRate(e.key === "0" ? 10 : Number(e.key));
        trigger.current?.focus();
      }
    };
    const onDown = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) close(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [open]);

  return (
    <li ref={box} className="flex flex-col gap-2">
      <div className="relative">
        <button
          ref={trigger}
          type="button"
          onClick={open ? onClose : onOpen}
          aria-expanded={open}
          aria-label={score ? `${t.name}: you gave it ${score}. Change score` : `Rate ${t.name}`}
          className={`block w-full rounded-xl transition duration-200 active:scale-[0.98] ${
            score ? "ring-2 ring-accent ring-offset-2 ring-offset-bg" : "hover:brightness-110"
          }`}
        >
          <Poster path={t.posterPath} name={t.name} sizes="(min-width: 1024px) 160px, 45vw" className="w-full rounded-xl" />
          {score ? (
            <span className="absolute right-2 bottom-2 rounded-full bg-accent px-2.5 py-1 text-sm font-extrabold text-accent-ink shadow-lg">
              ★ {score}
            </span>
          ) : (
            <span className="absolute inset-x-2 bottom-2 rounded-full bg-bg/75 py-1.5 text-center text-sm font-semibold backdrop-blur-sm">
              Tap to rate
            </span>
          )}
        </button>

        {open && (
          <div
            role="group"
            aria-label={`Your score for ${t.name}`}
            className="absolute inset-0 flex flex-col justify-center gap-3 rounded-xl bg-bg/85 p-2.5 backdrop-blur-md"
          >
            <p className="text-center text-sm font-semibold text-muted">Your score</p>
            <div className="grid grid-cols-5 gap-1.5">
              {SCORES.map((n) => (
                <button
                  key={n}
                  ref={n === 1 ? first : undefined}
                  type="button"
                  onClick={() => {
                    onRate(n);
                    trigger.current?.focus();
                  }}
                  aria-pressed={score === n}
                  className={`grid min-h-11 place-items-center rounded-lg text-base font-bold tabular-nums transition active:scale-90 ${
                    score === n ? "bg-accent text-accent-ink" : "bg-surface-2/90 hover:bg-text hover:text-bg"
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
            <button type="button" onClick={onClose} className="min-h-9 text-sm text-muted underline-offset-4 hover:text-text hover:underline">
              Not seen it
            </button>
          </div>
        )}
      </div>
      <p className="line-clamp-2 text-sm leading-snug font-semibold">
        {t.name} <span className="font-normal text-muted">{t.year ?? ""}</span>
      </p>
    </li>
  );
}
