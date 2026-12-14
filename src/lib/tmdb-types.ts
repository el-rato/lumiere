/** The parts of TMDB's API responses we use. https://developer.themoviedb.org/reference */

export type TmdbGenre = { id: number; name: string };

type CastMember = { id: number; order: number };
type CrewMember = { id: number; job: string };

export type TmdbMovieDetails = {
  id: number;
  imdb_id?: string | null;
  title: string;
  original_title: string;
  original_language: string;
  overview: string;
  release_date: string; // "" when unknown
  poster_path: string | null;
  backdrop_path: string | null;
  genres: TmdbGenre[];
  runtime: number | null;
  popularity: number;
  vote_average?: number;
  vote_count?: number;
  adult: boolean;
  keywords?: { keywords: { id: number }[] };
  credits?: { cast: CastMember[]; crew: CrewMember[] };
};

export type TmdbTvSeasonSummary = {
  season_number: number;
  name: string;
  episode_count: number;
  air_date: string | null;
};

/** /tv/{id}/season/{n}: only the fields we save. */
export type TmdbTvSeasonDetails = {
  season_number: number;
  episodes: {
    episode_number: number;
    name: string | null;
    air_date: string | null;
    runtime: number | null;
    vote_average?: number;
    vote_count?: number;
  }[];
};

export type TmdbTvDetails = {
  id: number;
  external_ids?: { imdb_id?: string | null };
  name: string;
  original_name: string;
  original_language: string;
  overview: string;
  first_air_date: string; // "" when unknown
  poster_path: string | null;
  backdrop_path: string | null;
  genres: TmdbGenre[];
  episode_run_time: number[];
  last_episode_to_air: { runtime: number | null; air_date: string | null } | null;
  status: string; // "Returning Series" | "Ended" | "Canceled" | "In Production" | "Planned" | "Pilot"
  in_production: boolean;
  number_of_seasons: number;
  number_of_episodes: number;
  popularity: number;
  vote_average?: number;
  vote_count?: number;
  adult: boolean;
  seasons: TmdbTvSeasonSummary[];
  created_by: { id: number }[];
  keywords?: { results: { id: number }[] };
  credits?: { cast: CastMember[] };
};

export type TmdbListItem = {
  id: number;
  media_type?: "movie" | "tv" | "person";
};

export type TmdbPage<T> = { page: number; results: T[]; total_pages: number; total_results: number };
