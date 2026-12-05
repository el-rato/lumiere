import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PosterCard } from "@/components/poster-card";
import { EmptyState } from "@/components/ui";
import { getUser } from "@/lib/auth";
import { StatusBadge } from "@/components/list/status";
import { getProfileByUsername, getProfileStats, getRecentActivity } from "@/lib/list/queries";

export default function ProfilePage({ params }: PageProps<"/u/[username]">) {
  return (
    <Suspense fallback={<div className="h-40 animate-pulse rounded-3xl bg-surface" />}>
      <Body params={params} />
    </Suspense>
  );
}

function formatTime(minutes: number) {
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  if (days) return `${days}d ${hours}h`;
  return `${hours}h ${minutes % 60}m`;
}

async function Body({ params }: Pick<PageProps<"/u/[username]">, "params">) {
  const { username } = await params;
  const name = decodeURIComponent(username);
  if (!/^[A-Za-z0-9_]{3,20}$/.test(name)) notFound();
  const profile = await getProfileByUsername(name);
  if (!profile?.username) notFound();

  const viewer = await getUser();
  const isOwner = viewer?.id === profile.id;
  const initial = profile.username[0].toUpperCase();
  const header = (
    <header className="flex items-center gap-5 rounded-3xl border border-line bg-gradient-to-br from-surface-2 to-surface p-6">
      <div className="grid size-20 shrink-0 place-items-center rounded-full bg-accent text-3xl font-extrabold text-accent-ink">
        {initial}
      </div>
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight">{profile.username}</h1>
        <p className="text-muted">
          Joined {profile.createdAt.toLocaleDateString("en-US", { month: "long", year: "numeric" })}
          {isOwner && " · This is you"}
        </p>
      </div>
    </header>
  );

  if (profile.visibility === "private" && !isOwner) {
    return (
      <div className="flex flex-col gap-6">
        {header}
        <EmptyState title="This profile is private" />
      </div>
    );
  }

  const [stats, recent] = await Promise.all([getProfileStats(profile.id), getRecentActivity(profile.id, 10)]);
  const tiles = [
    { label: "Titles on list", value: stats.total },
    { label: "Completed", value: stats.completed },
    { label: "Episodes watched", value: stats.episodes },
    { label: "Time watched", value: formatTime(stats.minutes) },
    { label: "Average score", value: stats.meanScore ?? "–" },
  ];

  return (
    <div className="flex flex-col gap-8">
      {header}
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {tiles.map((t) => (
          <li key={t.label} className="flex flex-col gap-1 rounded-2xl border border-line bg-surface p-4">
            <span className="text-2xl font-extrabold tabular-nums">{t.value}</span>
            <span className="text-sm text-muted">{t.label}</span>
          </li>
        ))}
      </ul>

      <section aria-labelledby="h-recent" className="flex flex-col gap-4">
        <h2 id="h-recent" className="text-2xl font-extrabold tracking-tight">
          Recently updated
        </h2>
        {recent.length === 0 ? (
          <EmptyState title="Nothing on the list yet" />
        ) : (
          <ul className="grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-4 lg:grid-cols-5">
            {recent.map((r) => (
              <li key={`${r.mediaType}:${r.tmdbId}`}>
                <PosterCard
                  title={r}
                  badge={
                    <span className="absolute bottom-2 left-2 flex items-center gap-1">
                      <StatusBadge status={r.status} mediaType={r.mediaType} variant="solid" className="shadow-md" />
                      {r.score ? (
                        <span className="rounded-full bg-black/80 px-2 py-0.5 text-xs font-bold text-white">★ {r.score}</span>
                      ) : null}
                    </span>
                  }
                />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
