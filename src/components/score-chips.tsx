import type { ReactNode } from "react";
import type { ExtRating } from "@/lib/titles/ext-rating";

/**
 * Scores from other sites, each a link to that site. Plain coloured badges
 * rather than the sites' logos (we don't have the right to use those).
 */

const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });

type Title = { mediaType: "movie" | "tv"; tmdbId: number; name: string; imdbId: string | null };

function Chip({
  href,
  label,
  badge,
  value,
  scale,
  detail,
  tip,
}: {
  href: string;
  label: string;
  badge: ReactNode;
  value?: string;
  scale?: string;
  detail?: string;
  tip: string;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      title={tip}
      className="group flex min-h-11 items-center gap-2 rounded-xl border border-line bg-surface/70 py-1.5 pr-3 pl-1.5 backdrop-blur transition hover:-translate-y-0.5 hover:border-muted active:scale-95"
    >
      {badge}
      <span className="flex flex-col leading-tight">
        {value && (
          <span className="text-[15px] font-extrabold text-text tabular-nums">
            {value}
            {scale && <span className="text-xs font-semibold text-muted">{scale}</span>}
          </span>
        )}
        <span className="text-[11px] font-semibold text-muted">
          {label}
          {detail && <span className="font-normal"> · {detail}</span>}
        </span>
      </span>
      <span className="sr-only"> (opens {label} in a new tab)</span>
    </a>
  );
}

const box = "grid h-8 min-w-8 place-items-center rounded-lg px-1 text-[11px] font-black tracking-tight";

function metaTone(v: number) {
  return v >= 61 ? "bg-[#4caf50] text-black" : v >= 40 ? "bg-[#ffcc33] text-black" : "bg-[#f44336] text-white";
}

function TomatoIcon({ fresh }: { fresh: boolean }) {
  return (
    <span className={`${box} ${fresh ? "bg-[#fa320a]/15" : "bg-[#7fb800]/15"}`} aria-hidden="true">
      <svg viewBox="0 0 20 20" className="size-5">
        {fresh ? (
          <>
            <circle cx="10" cy="11.5" r="6.5" fill="#fa320a" />
            <path d="M7 4.5c1.2.4 2 .9 3 2 1-1.1 1.8-1.6 3-2-.6 1.3-1.6 2.2-3 2.6-1.4-.4-2.4-1.3-3-2.6Z" fill="#00912d" />
          </>
        ) : (
          <path d="M4 9c1.5-3 4-2 5-4 1 2.5 3.5 1 5.5 3.5 1.6 2-.4 3.6.6 5.6-2.2.5-3.3-1.4-5.1-.4-1.9 1-3 2.7-5 1 .6-2.3-2.4-3.2-1-5.7Z" fill="#7fb800" />
        )}
      </svg>
    </span>
  );
}

function PopcornIcon({ good }: { good: boolean }) {
  return (
    <span className={`${box} ${good ? "bg-[#fa320a]/15" : "bg-muted/15"}`} aria-hidden="true">
      <svg viewBox="0 0 20 20" className="size-5">
        <circle cx="7" cy="6.5" r="2.6" fill={good ? "#ffd166" : "#c9c2a8"} />
        <circle cx="10.5" cy="5" r="2.8" fill={good ? "#ffe08a" : "#d6d0b8"} />
        <circle cx="13.6" cy="6.8" r="2.4" fill={good ? "#ffd166" : "#c9c2a8"} />
        <path d="M4.5 8.5h11l-1.4 8.3a1 1 0 0 1-1 .8H6.9a1 1 0 0 1-1-.8L4.5 8.5Z" fill={good ? "#fa320a" : "#8a8a8a"} />
        <path d="M8 9v8M12 9v8" stroke="#fff" strokeWidth="1.3" opacity=".8" />
      </svg>
    </span>
  );
}

const search = (base: string, q: string) => `${base}${encodeURIComponent(q)}`;

/** The chips for every outside score we have, plus TMDB's own when given. */
export function ScoreChips({
  title,
  ratings,
  tmdb,
}: {
  title: Title;
  ratings: ExtRating[] | null;
  tmdb?: { average: number; votes: number } | null;
}) {
  const chips: ReactNode[] = [];
  for (const r of ratings ?? []) {
    const votes = r.votes ? `${compact.format(r.votes)} votes` : undefined;
    switch (r.source) {
      case "imdb":
        chips.push(
          <Chip
            key="imdb"
            href={title.imdbId ? `https://www.imdb.com/title/${title.imdbId}/` : search("https://www.imdb.com/find/?q=", title.name)}
            label="IMDb"
            badge={<span className={`${box} bg-[#f5c518] text-black`}>IMDb</span>}
            value={r.value.toFixed(1)}
            scale="/10"
            detail={r.votes ? compact.format(r.votes) : undefined}
            tip={`IMDb user rating${votes ? ` from ${votes}` : ""}`}
          />,
        );
        break;
      case "tomatoes":
        chips.push(
          <Chip
            key="tomatoes"
            href={r.url ?? search("https://www.rottentomatoes.com/search?search=", title.name)}
            label="RT critics"
            badge={<TomatoIcon fresh={r.value >= 60} />}
            value={`${Math.round(r.value)}%`}
            tip={`Rotten Tomatoes Tomatometer: ${Math.round(r.value)}% of critics' reviews are positive${votes ? ` (${r.votes} reviews)` : ""}`}
          />,
        );
        break;
      case "popcorn":
        chips.push(
          <Chip
            key="popcorn"
            href={r.url ?? search("https://www.rottentomatoes.com/search?search=", title.name)}
            label="RT audience"
            badge={<PopcornIcon good={r.value >= 60} />}
            value={`${Math.round(r.value)}%`}
            tip={`Rotten Tomatoes Popcornmeter: ${Math.round(r.value)}% of audience ratings are positive`}
          />,
        );
        break;
      case "metacritic":
        chips.push(
          <Chip
            key="metacritic"
            href={r.url ?? search("https://www.metacritic.com/search/", title.name)}
            label="Metascore"
            badge={<span className={`${box} ${metaTone(r.value)} text-sm`}>{Math.round(r.value)}</span>}
            tip={`Metascore: a weighted average of critics' reviews${votes ? ` (${r.votes} reviews)` : ""}`}
          />,
        );
        break;
      case "letterboxd":
        chips.push(
          <Chip
            key="letterboxd"
            href={
              title.mediaType === "movie"
                ? `https://letterboxd.com/tmdb/${title.tmdbId}/`
                : search("https://letterboxd.com/search/", title.name)
            }
            label="Letterboxd"
            badge={
              <span className={`${box} gap-0.5 bg-[#14181c]`} aria-hidden="true">
                <span className="flex gap-px">
                  <span className="size-2 rounded-full bg-[#ff8000]" />
                  <span className="size-2 rounded-full bg-[#00e054]" />
                  <span className="size-2 rounded-full bg-[#40bcf4]" />
                </span>
              </span>
            }
            value={r.value.toFixed(1)}
            scale="/5"
            detail={r.votes ? compact.format(r.votes) : undefined}
            tip={`Letterboxd average${votes ? ` from ${votes}` : ""}`}
          />,
        );
        break;
    }
  }

  if (tmdb && tmdb.votes >= 20) {
    chips.push(
      <Chip
        key="tmdb"
        href={`https://www.themoviedb.org/${title.mediaType}/${title.tmdbId}`}
        label="TMDB"
        badge={<span className={`${box} bg-[#0d253f] text-[#90cea1]`}>TMDB</span>}
        value={tmdb.average.toFixed(1)}
        scale="/10"
        detail={compact.format(tmdb.votes)}
        tip={`TMDB average from ${tmdb.votes.toLocaleString("en-US")} votes`}
      />,
    );
  }

  if (!chips.length) return null;
  return (
    <ul className="flex flex-wrap gap-2" aria-label="Scores on other sites">
      {chips.map((c, i) => (
        <li key={i}>{c}</li>
      ))}
    </ul>
  );
}
