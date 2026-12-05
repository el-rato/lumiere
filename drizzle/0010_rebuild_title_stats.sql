-- Rebuilds title_stats: our users' numbers, the outside scores and the ranking.
-- Pure SQL, no API calls. Run nightly by pg_cron (select public.rebuild_title_stats();)
-- or through /api/cron/rebuild-rankings.
--
-- world_score (0-100): audience scores from IMDb, TMDB, Rotten Tomatoes audience,
--   Letterboxd (out of 5; tolerates out-of-10) and Trakt, each weighted by ln(1 + votes) so bigger samples count more.
-- critic_score (0-100): average of the Tomatometer and Metascore.
-- weighted_score (0-100), what we rank by:
--   with a world score:  (n * our_mean*10 + 100 * world) / (n + 100)
--     i.e. our users' opinion takes over as they rate (half at 100 ratings);
--   with only our users: Bayesian average toward the site-wide mean (25 virtual ratings).
-- rank: place within movies or TV, among titles that are out, not adult, and have
--   enough votes (movies: 25,000 outside votes, TV: 5,000) or 25 ratings from our users.
CREATE OR REPLACE FUNCTION public.rebuild_title_stats()
RETURNS integer
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  site_mean real;
  affected integer;
BEGIN
  SELECT coalesce(avg(score), 7)::real INTO site_mean FROM public.list_entries WHERE score IS NOT NULL;

  WITH users AS (
    SELECT title_id,
           count(*)::int AS members,
           count(score)::int AS scored,
           avg(score)::real AS mean
    FROM public.list_entries
    GROUP BY title_id
  ),
  ext AS (
    SELECT t.id AS title_id,
           max((r->>'value')::real)  FILTER (WHERE r->>'source' = 'imdb')       AS imdb,
           max((r->>'votes')::real)  FILTER (WHERE r->>'source' = 'imdb')       AS imdb_votes,
           max((r->>'value')::real)  FILTER (WHERE r->>'source' = 'popcorn')    AS popcorn,
           max((r->>'votes')::real)  FILTER (WHERE r->>'source' = 'popcorn')    AS popcorn_votes,
           max((r->>'value')::real)  FILTER (WHERE r->>'source' = 'letterboxd') AS letterboxd,
           max((r->>'votes')::real)  FILTER (WHERE r->>'source' = 'letterboxd') AS letterboxd_votes,
           max((r->>'value')::real)  FILTER (WHERE r->>'source' = 'trakt')      AS trakt,
           max((r->>'votes')::real)  FILTER (WHERE r->>'source' = 'trakt')      AS trakt_votes,
           max((r->>'value')::real)  FILTER (WHERE r->>'source' = 'tomatoes')   AS tomatoes,
           max((r->>'value')::real)  FILTER (WHERE r->>'source' = 'metacritic') AS metacritic
    FROM public.titles t
    LEFT JOIN LATERAL jsonb_array_elements(
      CASE WHEN jsonb_typeof(t.ext_ratings) = 'array' THEN t.ext_ratings ELSE '[]'::jsonb END
    ) r ON true
    GROUP BY t.id
  ),
  parts AS (
    -- One row per (title, audience source) with a 0-100 score and a weight.
    SELECT t.id AS title_id, s.score, ln(1 + coalesce(s.votes, 0)) AS w
    FROM public.titles t
    JOIN ext e ON e.title_id = t.id
    CROSS JOIN LATERAL (VALUES
      (e.imdb * 10,        e.imdb_votes),
      (t.tmdb_vote_average * 10, t.tmdb_vote_count::real),
      (e.popcorn,          coalesce(e.popcorn_votes, 1000)),
      (CASE WHEN e.letterboxd > 5 THEN e.letterboxd * 10 ELSE e.letterboxd * 20 END, e.letterboxd_votes),
      (e.trakt,            e.trakt_votes)
    ) AS s(score, votes)
    WHERE s.score IS NOT NULL AND s.score > 0 AND coalesce(s.votes, 0) >= 10
  ),
  world AS (
    SELECT title_id, (sum(score * w) / nullif(sum(w), 0))::real AS score
    FROM parts
    GROUP BY title_id
  ),
  scored AS (
    SELECT t.id AS title_id,
           t.media_type,
           t.tmdb_popularity,
           coalesce(u.members, 0) AS members,
           coalesce(u.scored, 0) AS n,
           u.mean,
           w.score AS world,
           greatest(coalesce(e.imdb_votes, 0), coalesce(t.tmdb_vote_count, 0))::int AS world_votes,
           CASE
             WHEN e.tomatoes IS NOT NULL AND e.metacritic IS NOT NULL THEN (e.tomatoes + e.metacritic) / 2
             ELSE coalesce(e.tomatoes, e.metacritic)
           END::real AS critic,
           (NOT t.adult AND (t.release_date IS NULL OR t.release_date <= current_date)) AS released
    FROM public.titles t
    LEFT JOIN users u ON u.title_id = t.id
    LEFT JOIN ext e ON e.title_id = t.id
    LEFT JOIN world w ON w.title_id = t.id
  ),
  final AS (
    SELECT *,
           CASE
             WHEN world IS NOT NULL THEN ((n * coalesce(mean, 0) * 10 + 100 * world) / (n + 100))::real
             WHEN n > 0 THEN ((n * mean * 10 + 25 * site_mean * 10) / (n + 25))::real
           END AS weighted,
           released AND (
             (media_type = 'movie' AND world_votes >= 25000) OR
             (media_type = 'tv' AND world_votes >= 5000) OR
             n >= 25
           ) AS eligible
    FROM scored
  ),
  ranked AS (
    SELECT f.*,
           CASE WHEN eligible AND weighted IS NOT NULL THEN
             row_number() OVER (
               PARTITION BY media_type, (eligible AND weighted IS NOT NULL)
               ORDER BY weighted DESC, world_votes DESC
             )
           END AS rnk,
           row_number() OVER (
             PARTITION BY media_type
             ORDER BY members DESC, tmdb_popularity DESC NULLS LAST
           ) AS pop
    FROM final f
  )
  INSERT INTO public.title_stats AS ts
    (title_id, mean_score, world_score, world_votes, critic_score, weighted_score, scored_count, members, rank, popularity_rank, updated_at)
  SELECT title_id, mean, world, world_votes, critic, weighted, n, members, rnk, pop, now()
  FROM ranked
  ON CONFLICT (title_id) DO UPDATE SET
    mean_score = excluded.mean_score,
    world_score = excluded.world_score,
    world_votes = excluded.world_votes,
    critic_score = excluded.critic_score,
    weighted_score = excluded.weighted_score,
    scored_count = excluded.scored_count,
    members = excluded.members,
    rank = excluded.rank,
    popularity_rank = excluded.popularity_rank,
    updated_at = now();

  GET DIAGNOSTICS affected = ROW_COUNT;
  RETURN affected;
END;
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION public.rebuild_title_stats() FROM PUBLIC, anon, authenticated;
