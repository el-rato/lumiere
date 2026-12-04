import Link from "next/link";
import { Suspense } from "react";
import { SearchIcon } from "./icons";
import { MainNav } from "./main-nav";
import { UserMenu, UserMenuFallback } from "./user-menu";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-bg/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 py-3 sm:px-6">
        <Link href="/" className="flex items-center gap-2 text-lg font-extrabold">
          <span aria-hidden="true" className="grid size-7 place-items-center rounded-lg bg-accent text-sm text-accent-ink">
            M
          </span>
          MyMovieList
        </Link>
        <MainNav />
        <Link
          href="/search"
          className="ml-auto hidden max-w-md flex-1 items-center gap-2 rounded-xl border border-line bg-surface px-3 py-2 text-[15px] text-muted hover:text-text sm:flex"
        >
          <SearchIcon />
          <span className="flex-1">Search movies, shows, people…</span>
        </Link>
        <div className="ml-auto sm:ml-0">
          <Suspense fallback={<UserMenuFallback />}>
            <UserMenu />
          </Suspense>
        </div>
      </div>
    </header>
  );
}
