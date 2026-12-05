import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="border-t border-line pb-24 md:pb-0">
      <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-6 text-sm text-muted sm:px-6">
        <nav aria-label="More" className="flex gap-4">
          <Link href="/app" className="font-semibold text-text hover:underline">
            Get the app
          </Link>
          <Link href="/privacy" className="hover:text-text hover:underline">
            Privacy
          </Link>
          <Link href="/terms" className="hover:text-text hover:underline">
            Terms
          </Link>
        </nav>
        {/* Attribution required by TMDB's API terms. Where-to-watch data also needs JustWatch credit where shown. */}
        <p>
          Movie and TV data from{" "}
          <a href="https://www.themoviedb.org/" className="underline hover:text-text" rel="noreferrer" target="_blank">
            TMDB
          </a>
          . This product uses the TMDB API but is not endorsed or certified by TMDB. IMDb, Rotten Tomatoes, Metacritic and
          Letterboxd scores via{" "}
          <a href="https://mdblist.com/" className="underline hover:text-text" rel="noreferrer" target="_blank">
            MDBList
          </a>
          .
        </p>
      </div>
    </footer>
  );
}
