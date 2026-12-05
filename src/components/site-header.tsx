import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { DownloadIcon, SearchIcon } from "./icons";
import { MainNav } from "./main-nav";
import { MobileProfileFallback, MobileProfileLink, UserMenu, UserMenuFallback } from "./user-menu";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-bg/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 py-3 sm:px-6">
        <Suspense fallback={<MobileProfileFallback />}>
          <MobileProfileLink />
        </Suspense>
        <Link href="/" className="flex items-center gap-2 font-display text-xl font-bold">
          {/* Same file as the favicon (src/app/icon.svg). */}
          <Image src="/icon.svg" alt="" width={32} height={32} unoptimized className="size-8" />
          Lumiere
        </Link>
        <MainNav />
        <Link
          href="/search"
          className="ml-auto hidden max-w-md flex-1 items-center gap-2 rounded-xl border border-line bg-surface px-3 py-2 text-[15px] text-muted hover:text-text sm:flex"
        >
          <SearchIcon />
          <span className="flex-1">Search movies, shows, people…</span>
        </Link>
        <div className="ml-auto flex items-center gap-2 sm:ml-0">
          {/* Hidden inside the installed app (display-mode: standalone), where it would be pointless. */}
          <Link
            href="/app"
            aria-label="Get the app"
            title="Get the app"
            className="flex size-11 items-center justify-center rounded-xl text-muted hover:bg-surface hover:text-text xl:w-auto xl:gap-2 xl:border xl:border-line xl:px-3 xl:text-[15px] xl:font-semibold standalone:hidden"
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
