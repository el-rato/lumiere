import Image from "next/image";
import Link from "next/link";
import { tmdbImage } from "@/lib/tmdb-image";

export type PosterCardTitle = {
  mediaType: "movie" | "tv";
  tmdbId: number;
  name: string;
  year: number | null;
  posterPath: string | null;
};

export function titleHref(t: Pick<PosterCardTitle, "mediaType" | "tmdbId">) {
  return `/${t.mediaType}/${t.tmdbId}`;
}

export function PosterCard({ title }: { title: PosterCardTitle }) {
  const src = tmdbImage(title.posterPath, "w342");
  return (
    <Link href={titleHref(title)} className="group flex flex-col gap-2">
      <div className="relative aspect-[2/3] overflow-hidden rounded-xl border border-line bg-surface-2">
        {src ? (
          <Image
            src={src}
            alt=""
            fill
            sizes="(min-width: 1024px) 180px, 40vw"
            className="object-cover transition-transform group-hover:scale-[1.03]"
          />
        ) : (
          <span className="absolute inset-0 grid place-items-center p-3 text-center text-sm font-bold text-muted">
            {title.name}
          </span>
        )}
      </div>
      <div className="flex flex-col">
        <span className="line-clamp-2 text-[15px] leading-snug font-semibold group-hover:underline">{title.name}</span>
        <span className="text-sm text-muted">
          {title.year ?? "TBA"} · {title.mediaType === "movie" ? "Movie" : "TV"}
        </span>
      </div>
    </Link>
  );
}

export function PosterGrid({ titles }: { titles: PosterCardTitle[] }) {
  return (
    <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
      {titles.map((t) => (
        <li key={`${t.mediaType}:${t.tmdbId}`}>
          <PosterCard title={t} />
        </li>
      ))}
    </ul>
  );
}

export function PosterGridSkeleton({ count = 12 }: { count?: number }) {
  return (
    <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <li key={i} className="flex flex-col gap-2">
          <div className="aspect-[2/3] animate-pulse rounded-xl bg-surface-2" />
          <div className="h-4 w-3/4 animate-pulse rounded bg-surface-2" />
        </li>
      ))}
    </ul>
  );
}
