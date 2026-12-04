"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { CompassIcon, HomeIcon, ListIcon, SearchIcon, UserIcon } from "./icons";
import { PROFILE_HREF, isActive } from "./nav-items";

const TABS = [
  { href: "/", label: "Home", Icon: HomeIcon },
  { href: "/discover", label: "Discover", Icon: CompassIcon },
  { href: "/search", label: "Search", Icon: SearchIcon },
  { href: "/my-list", label: "My List", Icon: ListIcon },
  { href: PROFILE_HREF, label: "Profile", Icon: UserIcon },
] as const;

/** Bottom tab bar on phones, within thumb reach. No hamburger menu. */
export function MobileTabBar() {
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-bg/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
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
    const active =
      pathname !== null && (isActive(pathname, href) || (href === PROFILE_HREF && pathname.startsWith("/u/")));
    return (
      <li key={href}>
        <Link
          href={href}
          aria-current={active ? "page" : undefined}
          className={`flex min-h-14 flex-col items-center justify-center gap-1 text-xs font-semibold ${
            active ? "text-accent" : "text-muted"
          }`}
        >
          <Icon />
          {label}
        </Link>
      </li>
    );
  });
}
