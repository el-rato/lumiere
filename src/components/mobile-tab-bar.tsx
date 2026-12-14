"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { CompassIcon, HomeIcon, ListIcon, SearchIcon, TrophyIcon } from "./icons";
import { isActive } from "./nav-items";

const TABS = [
  { href: "/", label: "Home", Icon: HomeIcon },
  { href: "/discover", label: "Discover", Icon: CompassIcon },
  { href: "/search", label: "Search", Icon: SearchIcon },
  { href: "/rankings", label: "Rankings", Icon: TrophyIcon },
  { href: "/my-list", label: "My List", Icon: ListIcon },
] as const;

/** Floating glass capsule at the bottom on phones, within thumb reach. Profile is the picture at the top left (MobileProfileLink). No hamburger menu. */
export function MobileTabBar() {
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-3 bottom-[calc(0.5rem+env(safe-area-inset-bottom))] z-30 rounded-full glass p-1 md:hidden"
    >
      <ul className="grid grid-cols-5">
        <Suspense fallback={<Tabs pathname={null} />}>
          <ActiveTabs />
        </Suspense>
      </ul>
    </nav>
  );
}

function ActiveTabs() {
  return <Tabs pathname={usePathname()} />;
}

function Tabs({ pathname }: { pathname: string | null }) {
  return TABS.map(({ href, label, Icon }) => {
    const active = pathname !== null && isActive(pathname, href);
    return (
      <li key={href}>
        <Link
          href={href}
          aria-current={active ? "page" : undefined}
          className={`flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-full text-[11px] font-medium transition-colors ${
            active ? "bg-surface-2 text-text" : "text-muted"
          }`}
        >
          <Icon />
          {label}
        </Link>
      </li>
    );
  });
}
