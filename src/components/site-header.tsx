import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { DownloadIcon, SearchIcon } from "./icons";
import { MainNav } from "./main-nav";
import { MobileProfileFallback, MobileProfileLink, UserMenu, UserMenuFallback } from "./user-menu";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 px-3 pt-3">
      {/* A floating glass capsule, as on Apple's Liquid Glass. */}
      <div className="mx-auto flex max-w-7xl items-center gap-4 rounded-full py-2 pr-2 pl-4 glass sm:pl-5">
        <Suspense fallback={<MobileProfileFallback />}>
          <MobileProfileLink />
        </Suspense>
        <Link href="/" className="flex items-center gap-2 text-xl font-semibold tracking-tight">
          {/* Same file as the favicon (src/app/icon.svg). */}
          <Image src="/icon.svg" alt="" width={32} height={32} unoptimized className="size-8" />
          Lumiere
        </Link>
        <MainNav />
        <Link
          href="/search"
          className="ml-auto hidden max-w-md flex-1 items-center gap-2 rounded-full bg-surface-2 px-4 py-2.5 text-[15px] text-muted hover:text-text sm:flex"
        >
          <SearchIcon />
          <span className="flex-1 truncate">Search movies, shows, people…</span>
        </Link>
        <div className="ml-auto flex items-center gap-2 sm:ml-0">
          {/* Hidden inside the installed app (display-mode: standalone), where it would be pointless. */}
          <Link
            href="/app"
            aria-label="Get the app"
            title="Get the app"
            className="flex size-11 items-center justify-center rounded-full text-muted hover:bg-surface-2 hover:text-text xl:w-auto xl:gap-2 xl:border xl:border-line xl:px-3 xl:text-[15px] xl:font-semibold standalone:hidden"
          >
            <DownloadIcon />
            <span className="hidden whitespace-nowrap xl:inline">Get the app</span>
          </Link>
          <Suspense fallback={<UserMenuFallback />}>
            <UserMenu />
          </Suspense>
        </div>
      </div>
    </header>
  );
}
