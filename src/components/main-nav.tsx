"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { NAV_ITEMS, isActive } from "./nav-items";

/** The links render in the static shell; only the active highlight waits for the URL. */
export function MainNav() {
  return (
    <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
      <Suspense fallback={<NavLinks pathname={null} />}>
        <ActiveNavLinks />
      </Suspense>
    </nav>
  );
}

function ActiveNavLinks() {
  return <NavLinks pathname={usePathname()} />;
}

function NavLinks({ pathname }: { pathname: string | null }) {
  return NAV_ITEMS.map((item) => {
    const active = pathname !== null && isActive(pathname, item.href);
    return (
      <Link
        key={item.href}
        href={item.href}
        aria-current={active ? "page" : undefined}
        className={`rounded-full px-3.5 py-1.5 text-[15px] font-medium transition-colors ${
          active ? "bg-surface-2 text-text" : "text-muted hover:text-text"
        }`}
      >
        {item.label}
      </Link>
    );
  });
}
