"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { ListStatus } from "@/lib/list/labels";
import { tmdbImage } from "@/lib/tmdb-image";
import { QuickAdd } from "../list/quick-add";
import { titleHref } from "../poster";

export type FeaturedTitle = {
  mediaType: "movie" | "tv";
  tmdbId: number;
  name: string;
  year: number | null;
  posterPath: string | null;
  backdropPath: string | null;
  overview: string;
  genres: string[];
  rating: number | null;
  /** Why it's a pick (For You only). */
  reason: string | null;
  status: ListStatus | null;
};

/** One title wide (its backdrop), the rest as posters beside it, its details underneath. Never moves by itself. */
export function FeaturedCarousel({ titles, label }: { titles: FeaturedTitle[]; label: string }) {
  const [index, setIndex] = useState(0);
  const track = useRef<HTMLUListElement>(null);
  const t = titles[index];
  const go = (step: number) => {
    setIndex((i) => (i + step + titles.length) % titles.length);
  };

  // Keep the featured title in view, the one before it peeking in.
  useEffect(() => {
    const item = track.current?.children.item(index);
    if (!(item instanceof HTMLElement)) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    track.current?.scrollTo({ left: Math.max(0, item.offsetLeft - 56), behavior: reduce ? "auto" : "smooth" });
  }, [index]);

  return (
    <section aria-roledescription="carousel" aria-label={label} className="flex flex-col gap-6">
      <div className="relative">
        <ul
          ref={track}
          className="-mx-4 flex gap-3 overflow-x-auto px-4 py-1 [--h:12rem] [scrollbar-width:none] sm:-mx-6 sm:gap-4 sm:px-6 sm:[--h:20rem] lg:[--h:24rem] [&::-webkit-scrollbar]:hidden"
        >
          {titles.map((x, i) => (
            <Slide key={`${x.mediaType}:${x.tmdbId}`} title={x} featured={i === index} onPick={() => { go(i - index); }} />
          ))}
        </ul>
        {([-1, 1] as const).map((step) => (
          <button
            key={step}
            type="button"
            aria-label={step < 0 ? "Previous title" : "Next title"}
            onClick={() => { go(step); }}
            className={`absolute top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full border border-line glass shadow-lg hover:bg-surface-2 ${step < 0 ? "-left-2 sm:-left-4" : "-right-2 sm:-right-4"}`}
          >
            <svg aria-hidden="true" viewBox="0 0 20 20" className="size-5" fill="none" stroke="currentColor" strokeWidth="2">
              <path d={step < 0 ? "m12 5-5 5 5 5" : "m8 5 5 5-5 5"} strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        ))}
      </div>
      <p className="sr-only" aria-live="polite">{`${index + 1} of ${titles.length}: ${t.name}`}</p>
      <Details key={`${t.mediaType}:${t.tmdbId}`} title={t} />
    </section>
  );
}

/** The featured slide is its backdrop plus the list button; the others are posters you can click to feature. */
function Slide({ title: x, featured, onPick }: { title: FeaturedTitle; featured: boolean; onPick: () => void }) {
  const size = featured ? "w-[min(calc(100vw-3rem),calc(var(--h)*16/9))]" : "w-[calc(var(--h)*2/3)]";
  const src = featured ? tmdbImage(x.backdropPath, "w1280") : tmdbImage(x.posterPath, "w342");
  return (
    <li className={`relative h-(--h) shrink-0 overflow-hidden rounded-2xl bg-surface-2 ${size} ${featured ? "ring-2 ring-accent/70" : ""}`}>
      {src !== null && <Image src={src} alt="" fill sizes={featured ? "680px" : "180px"} className="object-cover" />}
      {featured ? (
        <QuickAdd mediaType={x.mediaType} tmdbId={x.tmdbId} name={x.name} status={x.status} />
      ) : (
        <button type="button" tabIndex={-1} aria-label={`Feature ${x.name}`} onClick={onPick} className="absolute inset-0 opacity-0 hover:opacity-100 hover:bg-white/10" />
      )}
    </li>
  );
}

function Details({ title: t }: { title: FeaturedTitle }) {
  const meta = [t.mediaType === "movie" ? "Movie" : "TV", t.year, ...t.genres.slice(0, 3), t.rating === null ? null : `★ ${t.rating.toFixed(1)}`];
  return (
    <div className="animate-rise flex max-w-3xl flex-col gap-3">
      <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
        <Link href={titleHref(t)} className="hover:underline">{t.name}</Link>
      </h2>
      <p className="text-sm font-semibold text-muted">{meta.filter(Boolean).join(" · ")}</p>
      {t.reason !== null && <p className="text-sm font-semibold text-accent">{t.reason}</p>}
      <p className="line-clamp-3 leading-relaxed text-text/85">{t.overview}</p>
      <Link href={`${titleHref(t)}#watch`} className="flex min-h-11 w-fit items-center rounded-xl bg-text px-5 text-sm font-bold text-bg hover:opacity-90">
        Where to watch
      </Link>
    </div>
  );
}
