/** One outside score as we store it (titles.ext_ratings). Safe on client and server. */
export type ExtRating = {
  /** MDBList's source name: imdb, tomatoes, popcorn, metacritic, letterboxd, trakt, … */
  source: string;
  /** In the source's own scale: IMDb 0–10, Rotten Tomatoes 0–100 %, Letterboxd 0–5, … */
  value: number;
  votes: number | null;
  url: string | null;
};
