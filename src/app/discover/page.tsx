import { io } from "next/cache";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { FeaturedCarousel } from "@/components/discover/featured-carousel";
import { EmptyState, PageHeader, param } from "@/components/ui";
import { getProfile } from "@/lib/auth";
import { forYouFeatured, themeFeatured, type Featured } from "@/lib/discover-featured";
import {
  FOR_YOU,
  getTasteGenres,
  getThemes,
  surpriseTheme,
  themeOfDay,
  themesForToday,
  type DiscoverTheme,
} from "@/lib/discover-themes";

export const metadata = { title: "Discover" };

/** Discover (website only; the Android app keeps its own): one theme, or your For You picks, as a featured carousel. */
export default function DiscoverPage({ searchParams }: PageProps<"/discover">) {
  return (
    <Suspense fallback={<PageHeader title="Discover" />}>
      <Discover searchParams={searchParams} />
    </Suspense>
  );
}

const link = (slug: string) => `/discover?theme=${slug}`;

type Profile = { id: string; region: string } | null;

/** What the page shows: For You, or one theme (`theme` in the URL, else today's). */
type View = { kind: "forYou" } | { kind: "theme"; theme: DiscoverTheme };

async function Discover({ searchParams }: Pick<PageProps<"/discover">, "searchParams">) {
  const slug = param((await searchParams).theme);
  await io(); // today's themes depend on the date
  const day = new Date().toISOString().slice(0, 10);
  const [profile, themes] = await Promise.all([getProfile(), getThemes()]);
  const theme = themes.find((t) => t.slug === slug) ?? themeOfDay(themes, day);
  if (theme === undefined) return <EmptyState title="Couldn't load this right now">Try again in a moment.</EmptyState>;
  const view: View = slug === FOR_YOU.slug ? { kind: "forYou" } : { kind: "theme", theme };
  const [featured, taste] = await Promise.all([
    loadFeatured(view, day, profile).catch((): Featured => ({ kind: "error" })),
    getTasteGenres(profile?.id ?? null),
  ]);
  const current = view.kind === "forYou" ? FOR_YOU : view.theme;
  const today = themesForToday(themes, day, taste);
  // A theme opened from a link stays listed even on a day it isn't in the rotation.
  const shown = view.kind === "theme" && !today.includes(view.theme) ? [...today, view.theme] : today;
  const surprise = surpriseTheme(themes, day, current.slug) ?? theme;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Discover"
        subtitle={<><span className="font-bold text-text">{current.name}</span> · {current.blurb}</>}
        action={
          <div className="flex gap-2">
            <Pill href={link(FOR_YOU.slug)} current={view.kind === "forYou"}>✦ For You</Pill>
            <Pill href={link(surprise.slug)}>↻ Surprise me</Pill>
          </div>
        }
      />
      <FeaturedBody featured={featured} label={`${current.name}: ${current.blurb}`} />
      <nav aria-label="Today's themes" className="flex flex-wrap gap-2">
        {shown.map((t) => (
          <Pill key={t.slug} href={link(t.slug)} current={t.slug === current.slug}>{t.name}</Pill>
        ))}
      </nav>
    </div>
  );
}

async function loadFeatured(view: View, day: string, profile: Profile): Promise<Featured> {
  switch (view.kind) {
    case "theme":
      return themeFeatured(view.theme, day, profile?.id ?? null);
    case "forYou":
      return profile ? forYouFeatured(profile.id, profile.region) : { kind: "signIn" };
  }
}

function FeaturedBody({ featured, label }: { featured: Featured; label: string }) {
  switch (featured.kind) {
    case "titles":
      return <FeaturedCarousel key={label} titles={featured.titles} label={label} />;
    case "signIn":
      return <Prompt href={`/sign-in?next=${encodeURIComponent(link(FOR_YOU.slug))}`} cta="Sign in" />;
    case "rate":
      return <Prompt href="/welcome/rate" cta="Rate a few titles" />;
    case "error":
      return <EmptyState title="Couldn't load this right now">Try another theme.</EmptyState>;
  }
}

function Prompt({ href, cta }: { href: string; cta: string }) {
  return (
    <p className="flex flex-wrap items-center gap-4 rounded-2xl border border-line bg-surface p-5">
      <span className="flex-1">Rate a few things you&apos;ve seen and picks made for you show up here.</span>
      <Link href={href} className="flex min-h-11 items-center rounded-full bg-accent px-5 font-semibold text-accent-ink">{cta}</Link>
    </p>
  );
}

function Pill({ href, current = false, children }: { href: string; current?: boolean; children: ReactNode }) {
  return (
    <Link
      href={href}
      scroll={false}
      aria-current={current ? "page" : undefined}
      className="flex min-h-10 items-center rounded-full border border-line bg-surface px-4 text-sm font-semibold hover:bg-surface-2 aria-[current=page]:bg-accent aria-[current=page]:text-accent-ink"
    >
      {children}
    </Link>
  );
}
