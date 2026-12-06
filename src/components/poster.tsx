import Image from "next/image";
import { tmdbImage } from "@/lib/tmdb-image";
import { UNRELEASED_LABEL } from "@/lib/titles/release";

/** Plain poster pieces, safe to use from client components. */

export type PosterCardTitle = {
  mediaType: "movie" | "tv";
  tmdbId: number;
  name: string;
  year: number | null;
  posterPath: string | null;
  /** Rating out of 10 shown small under the title: TMDB's, swapped for our world score by PosterGrid/PosterRow. */
  voteAverage?: number;
  /** Release (or first air) date, YYYY-MM-DD. Unreleased titles show "Not released yet" instead of a rating. */
  releaseDate?: string | null;
};

/** Small pill shown in place of a score on titles that aren't out yet. */
export function UnreleasedTag({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center rounded-full border border-line bg-surface-2 px-2 py-0.5 text-xs font-semibold text-text ${className}`}>
      {UNRELEASED_LABEL}
    </span>
  );
}

export function titleHref(t: Pick<PosterCardTitle, "mediaType" | "tmdbId">) {
  return `/${t.mediaType}/${t.tmdbId}`;
}

export function Poster({ path, name, sizes, className = "" }: { path: string | null; name: string; sizes: string; className?: string }) {
  const src = tmdbImage(path, "w342");
  return (
    <div className={`relative aspect-[2/3] overflow-hidden rounded-lg bg-surface-2 ${className}`}>
      {src ? (
        <Image src={src} alt="" fill sizes={sizes} className="object-cover" />
      ) : (
        <span className="absolute inset-0 grid place-items-center p-3 text-center text-sm font-bold text-muted">{name}</span>
      )}
    </div>
  );
}
