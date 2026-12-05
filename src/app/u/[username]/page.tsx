import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Avatar, nameHue } from "@/components/avatar";
import { StatusBadge, StatusIcon, STATUS_TONE } from "@/components/list/status";
import { PosterCard } from "@/components/poster-card";
import { EmptyState } from "@/components/ui";
import { getUser } from "@/lib/auth";
import type { ListStatus } from "@/lib/list/labels";
import {
  getFavorites,
  getProfileBackdrop,
  getProfileByUsername,
  getProfileStats,
  getRecentActivity,
  getScoreSpread,
  getTopGenres,
} from "@/lib/list/queries";
import { tmdbImage } from "@/lib/tmdb-image";

export default function ProfilePage({ params }: PageProps<"/u/[username]">) {
  return (
    <Suspense fallback={<div className="h-72 animate-pulse rounded-3xl bg-surface" />}>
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

type Profile = NonNullable<Awaited<ReturnType<typeof getProfileByUsername>>> & { username: string };

function Banner({ profile, backdrop }: { profile: Profile; backdrop: string | null }) {
  const hue = nameHue(profile.username);
  const src = profile.bannerUrl ?? tmdbImage(backdrop, "w1280");
  return (
    <div
      className="relative h-40 overflow-hidden rounded-3xl border border-line sm:h-60"
      style={{
        backgroundImage: `radial-gradient(circle at 20% 20%, hsl(${hue} 15% 45% / .55), transparent 55%), radial-gradient(circle at 85% 70%, hsl(${(hue + 60) % 360} 12% 35% / .5), transparent 50%)`,
      }}
    >
      {src && (
        <Image
          src={src}
          alt=""
          fill
          priority
          sizes="(min-width: 1280px) 1240px, 100vw"
          className={`object-cover ${profile.bannerUrl ? "" : "opacity-60 contrast-125 grayscale"}`}
          style={{ objectPosition: `50% ${profile.bannerUrl ? profile.bannerFocus : 30}%` }}
        />
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-bg/90 via-bg/10 to-transparent" />
    </div>
  );
}

function Header({ profile, backdrop, isOwner }: { profile: Profile; backdrop: string | null; isOwner: boolean }) {
  return (
    <header className="flex flex-col">
      <Banner profile={profile} backdrop={backdrop} />
      <div className="flex flex-wrap items-start gap-x-5 gap-y-3 px-4 sm:px-8">
        <Avatar
          url={profile.avatarUrl}
          name={profile.username}
          sizes="144px"
          className="-mt-12 size-24 text-4xl ring-4 ring-bg sm:-mt-16 sm:size-36 sm:text-6xl"
        />
        <div className="flex min-w-0 flex-1 flex-col gap-1 pt-3 sm:pt-4">
          <h1 className="truncate text-3xl font-extrabold tracking-tight sm:text-4xl">{profile.username}</h1>
          <p className="text-sm text-muted">
            Joined {profile.createdAt.toLocaleDateString("en-US", { month: "long", year: "numeric" })}
            {profile.visibility === "private" && " · Private profile"}
          </p>
        </div>
        {isOwner && (
          <Link
            href="/settings"
            className="mt-3 flex min-h-10 items-center gap-2 rounded-xl sm:mt-4 border border-line bg-surface px-4 text-sm font-semibold transition hover:border-muted active:scale-95"
          >
            <svg aria-hidden="true" viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="M13.6 3.6a1.8 1.8 0 0 1 2.6 2.6L7.5 15H5v-2.5l8.6-8.9Z" strokeLinejoin="round" />
            </svg>
            Edit profile
          </Link>
        )}
      </div>
      {profile.bio && <p className="mt-4 max-w-2xl px-4 whitespace-pre-line text-text/85 sm:px-8">{profile.bio}</p>}
    </header>
  );
}

const BREAKDOWN: { status: ListStatus; label: string; key: "watching" | "completed" | "onHold" | "dropped" | "planned" }[] = [
  { status: "watching", label: "Watching", key: "watching" },
  { status: "completed", label: "Completed", key: "completed" },
  { status: "on_hold", label: "On hold", key: "onHold" },
  { status: "dropped", label: "Dropped", key: "dropped" },
  { status: "plan_to_watch", label: "Plan to watch", key: "planned" },
];

async function Body({ params }: Pick<PageProps<"/u/[username]">, "params">) {
  const { username } = await params;
  const name = decodeURIComponent(username);
  if (!/^[A-Za-z0-9_]{3,20}$/.test(name)) notFound();
  const found = await getProfileByUsername(name);
  if (!found?.username) notFound();
  const profile = found as Profile;

  const viewer = await getUser();
  const isOwner = viewer?.id === profile.id;

  if (profile.visibility === "private" && !isOwner) {
    return (
      <div className="flex flex-col gap-8">
        <Header profile={profile} backdrop={null} isOwner={false} />
        <EmptyState title="This profile is private" />
      </div>
    );
  }

  const [stats, recent, backdrop, favorites, spread, genres] = await Promise.all([
    getProfileStats(profile.id),
    getRecentActivity(profile.id, 10),
    profile.bannerUrl ? null : getProfileBackdrop(profile.id),
    getFavorites(profile.id),
    getScoreSpread(profile.id),
    getTopGenres(profile.id),
  ]);
  const tiles = [
    { label: "Days watched", value: (stats.minutes / 1440).toFixed(1), title: formatTime(stats.minutes) },
    { label: "Episodes watched", value: stats.episodes.toLocaleString("en-US") },
    { label: "Average score", value: stats.meanScore ? `★ ${stats.meanScore}` : "–" },
  ];

  return (
    <div className="flex flex-col gap-10">
      <Header profile={profile} backdrop={backdrop} isOwner={isOwner} />

      <section aria-labelledby="h-stats" className="grid gap-3 lg:grid-cols-[1.4fr_1fr]">
        <h2 id="h-stats" className="sr-only">
          Stats
        </h2>
        <div className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-5">
          <p className="flex items-baseline gap-2">
            <span className="text-4xl font-extrabold tabular-nums">{stats.total}</span>
            <span className="text-muted">{stats.total === 1 ? "title" : "titles"} on the list</span>
          </p>
          <div className="flex h-3 overflow-hidden rounded-full bg-surface-2" aria-hidden="true">
            {stats.total > 0 &&
              BREAKDOWN.map((b) =>
                stats[b.key] ? (
                  <span key={b.key} className={STATUS_TONE[b.status].bar} style={{ width: `${(stats[b.key] / stats.total) * 100}%` }} />
                ) : null,
              )}
          </div>
          <ul className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-3">
            {BREAKDOWN.map((b) => (
              <li key={b.key} className="flex items-center gap-2">
                <span className={STATUS_TONE[b.status].text}>
                  <StatusIcon status={b.status} className="size-3.5" />
                </span>
                <span className="text-muted">{b.label}</span>
                <span className="ml-auto font-bold tabular-nums sm:ml-0">{stats[b.key]}</span>
              </li>
            ))}
          </ul>
        </div>
        <ul className="grid grid-cols-3 gap-3 lg:grid-cols-1">
          {tiles.map((t) => (
            <li
              key={t.label}
              className="flex flex-col justify-center gap-0.5 rounded-2xl border border-line bg-surface px-4 py-3 lg:flex-row lg:items-baseline lg:justify-between"
            >
              <span className="text-sm text-muted lg:order-1">{t.label}</span>
              <span className="text-xl font-extrabold tabular-nums lg:order-2" title={t.title}>
                {t.value}
              </span>
            </li>
          ))}
        </ul>
      </section>

      {(favorites.length > 0 || isOwner) && (
        <section aria-labelledby="h-favorites" className="flex flex-col gap-4">
          <h2 id="h-favorites" className="text-2xl font-extrabold tracking-tight">
            Favorites
          </h2>
          {favorites.length === 0 ? (
            <p className="text-muted">
              Pick up to 5 all-time favorites: open a title and tap <span className="font-semibold text-text">Add to favorites</span>.
            </p>
          ) : (
            <ul className="grid grid-cols-3 gap-x-4 gap-y-7 sm:grid-cols-5">
              {favorites.map((f) => (
                <li key={`${f.mediaType}:${f.tmdbId}`}>
                  <PosterCard title={f} />
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {(spread.some(Boolean) || genres.length > 0) && (
        <section aria-labelledby="h-taste" className="grid gap-3 md:grid-cols-2">
          <h2 id="h-taste" className="sr-only">
            Scores and genres
          </h2>
          <ScoreSpread spread={spread} />
          <TopGenres genres={genres} />
        </section>
      )}

      <section aria-labelledby="h-recent" className="flex flex-col gap-4">
        <h2 id="h-recent" className="text-2xl font-extrabold tracking-tight">
          Recently updated
        </h2>
        {recent.length === 0 ? (
          <EmptyState title="Nothing on the list yet">
            {isOwner && (
              <Link href="/discover" className="font-semibold text-accent underline-offset-4 hover:underline">
                Find something to watch
              </Link>
            )}
          </EmptyState>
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

function ScoreSpread({ spread }: { spread: number[] }) {
  const most = Math.max(...spread, 1);
  const total = spread.reduce((a, b) => a + b, 0);
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-5">
      <h3 className="font-bold">How they score</h3>
      {total === 0 ? (
        <p className="text-sm text-muted">No scores yet.</p>
      ) : (
        <>
          <ol className="flex h-32 items-end gap-1.5" aria-label="Number of titles given each score">
            {spread.map((n, i) => (
              <li key={i} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                <span className="text-xs text-muted tabular-nums">{n || ""}</span>
                <span
                  className="w-full rounded-t-md bg-accent/80"
                  style={{ height: `${(n / most) * 100}%`, minHeight: n ? 4 : 0 }}
                  aria-hidden="true"
                />
                <span className="sr-only">
                  {n} {n === 1 ? "title" : "titles"} scored {i + 1}
                </span>
              </li>
            ))}
          </ol>
          <div className="flex gap-1.5 border-t border-line pt-1 text-xs text-muted" aria-hidden="true">
            {spread.map((_, i) => (
              <span key={i} className="flex-1 text-center tabular-nums">
                {i + 1}
              </span>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function TopGenres({ genres }: { genres: { id: number; name: string; count: number }[] }) {
  const most = Math.max(...genres.map((g) => g.count), 1);
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-5">
      <h3 className="font-bold">Top genres</h3>
      {genres.length === 0 ? (
        <p className="text-sm text-muted">Nothing watched yet.</p>
      ) : (
        <ul className="flex flex-col gap-2.5">
          {genres.map((g) => (
            <li key={g.id} className="flex flex-col gap-1">
              <span className="flex justify-between text-sm">
                <span className="font-semibold">{g.name}</span>
                <span className="text-muted tabular-nums">
                  {g.count} {g.count === 1 ? "title" : "titles"}
                </span>
              </span>
              <span className="h-2 overflow-hidden rounded-full bg-surface-2" aria-hidden="true">
                <span className="block h-full rounded-full bg-st-completed" style={{ width: `${(g.count / most) * 100}%` }} />
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
