import Link from "next/link";
import type { ReactNode } from "react";
import { getProfile } from "@/lib/auth";
import { getRecs, type RecItem } from "@/lib/recs/engine";
import { PosterCard, titleHref } from "./poster-card";
import { RecFeedback } from "./recs-feedback";
import { ScrollRow } from "./scroll-row";

/**
 * Home's personal rows: What to watch tonight (new picks mixed with the user's Plan to Watch and
 * watchlists) and Because you liked X. Signed-in users only.
 */
export async function PicksSection({ Section }: { Section: (p: { title: string; more?: string; children: ReactNode }) => ReactNode }) {
  const profile = await getProfile();
  if (!profile) return null;
  const recs = await getRecs(profile.id, profile.region).catch((e) => {
    console.error("recs:", e);
    return null;
  });
  if (!recs) return null;

  if (recs.needsRatings) {
    return (
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-2xl border border-line bg-surface p-5">
        <div className="flex min-w-[16rem] flex-1 flex-col gap-0.5">
          <p className="font-bold">Get picks made for you</p>
          <p className="text-sm text-muted">
            Score a few movies and shows you&apos;ve watched and liked. Pick from our quick list, or search for your own
            favorites and score them on their page. Picks show up here as soon as you&apos;ve liked one.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/welcome/rate"
            className="flex min-h-11 items-center rounded-full bg-accent px-5 font-semibold text-accent-ink transition active:scale-95"
          >
            Rate a few titles
          </Link>
          <Link
            href="/search"
            className="flex min-h-11 items-center rounded-xl border border-line px-5 font-bold transition hover:bg-surface-2 active:scale-95"
          >
            Search
          </Link>
        </div>
      </div>
    );
  }

  return (
    <>
      <Section title="What to watch tonight" more="/my-list?tab=plan_to_watch">
        <RecRow items={recs.watchTonight} label="What to watch tonight" />
      </Section>
      {recs.because.map((b) => (
        <section key={b.seed.titleId} aria-label={`Because you liked ${b.seed.name}`} className="flex flex-col gap-3">
          <div className="border-b border-line pb-2">
            <h2 className="text-lg font-bold">
              Because you liked{" "}
              <Link href={titleHref(b.seed)} className="hover:underline">
                {b.seed.name}
              </Link>
            </h2>
          </div>
          <RecRow items={b.items} label={`Because you liked ${b.seed.name}`} showReason={false} />
        </section>
      ))}
    </>
  );
}

function RecRow({
  items,
  label,
  showReason = true,
}: {
  items: RecItem[];
  label: string;
  showReason?: boolean;
}) {
  return (
    <ScrollRow label={label}>
      {items.map((t) => {
        // New picks get quick add and feedback; saved titles are already on the list.
        const feedback = t.fresh !== false;
        return (
          <li key={t.titleId} className="flex w-36 shrink-0 snap-start flex-col gap-1 sm:w-40">
            <PosterCard title={t} status={feedback ? null : undefined} />
            <div className="flex items-start gap-1">
              {showReason && <p className="line-clamp-2 min-w-0 flex-1 text-xs leading-snug text-muted">{t.reason}</p>}
              {feedback && (
                <span className={showReason ? "-mt-1.5 shrink-0" : "ml-auto"}>
                  <RecFeedback titleId={t.titleId} name={t.name} />
                </span>
              )}
            </div>
          </li>
        );
      })}
    </ScrollRow>
  );
}
