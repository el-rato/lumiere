import "server-only";
import { inArray, isNull, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { getVectorizer, type IdfWeights, type TitleFeatureInput } from "./vectorizer";

/**
 * Feature vectors for content matching (SPEC.md "Recommendations"). Titles get their features when
 * they're imported (src/lib/titles/import.ts); the vectors need IDF weights over the whole catalog,
 * so they're built here: nightly for everything (`build-features` job, as weights shift with the
 * catalog), and on demand for a user's own titles when their picks are computed.
 */

type FeatureRow = typeof schema.titleFeatures.$inferSelect;

/** How rare each feature is: log((N + 1) / (df + 1)) + 1. Rare keywords count more than "drama". */
export async function computeIdf(): Promise<IdfWeights> {
  const rows = await db.execute<{ key: string; df: number; n: number }>(sql`
    with f as (select * from ${schema.titleFeatures}),
    keys as (
      select 'g:' || x as key from f, unnest(f.genre_ids) x
      union all select 'k:' || x from f, unnest(f.keyword_ids) x
      union all select 'd:' || x from f, unnest(f.director_ids) x
      union all select 'c:' || x from f, unnest(f.creator_ids) x
      union all select 'a:' || x from f, unnest(f.top_cast_ids[1:5]) x
      union all select 'y:' || decade from f where decade is not null
      union all select 'l:' || original_language from f where original_language is not null
    )
    select key, count(*)::int as df, (select count(*) from f)::int as n from keys group by key
  `);
  const idf: IdfWeights = new Map();
  for (const r of rows) idf.set(r.key, Math.log((Number(r.n) + 1) / (Number(r.df) + 1)) + 1);
  return idf;
}

const toInput = (r: FeatureRow): TitleFeatureInput => ({
  genreIds: r.genreIds,
  keywordIds: r.keywordIds,
  directorIds: r.directorIds,
  creatorIds: r.creatorIds,
  topCastIds: r.topCastIds,
  decade: r.decade,
  originalLanguage: r.originalLanguage,
});

async function saveVectors(rows: FeatureRow[], idf: IdfWeights) {
  const vectorizer = getVectorizer();
  for (const r of rows) {
    const vec = await vectorizer.vectorize(toInput(r), idf);
    await db
      .update(schema.titleFeatures)
      .set({ featureVec: vec })
      .where(sql`${schema.titleFeatures.titleId} = ${r.titleId}`);
  }
  return rows.length;
}

/** Nightly job: rebuild every vector with fresh weights, in batches. */
export async function buildFeatureVectors(batchSize = 500) {
  const idf = await computeIdf();
  let done = 0;
  for (let offset = 0; ; offset += batchSize) {
    const rows = await db
      .select()
      .from(schema.titleFeatures)
      .orderBy(schema.titleFeatures.titleId)
      .limit(batchSize)
      .offset(offset);
    if (!rows.length) break;
    done += await saveVectors(rows, idf);
  }
  return { vectors: done, features: idf.size };
}

/** Vectors for these titles if they have features but no vector yet (e.g. imported today). */
export async function ensureVectors(titleIds: number[]) {
  if (!titleIds.length) return 0;
  const missing = await db
    .select()
    .from(schema.titleFeatures)
    .where(sql`${inArray(schema.titleFeatures.titleId, titleIds)} and ${isNull(schema.titleFeatures.featureVec)}`);
  if (!missing.length) return 0;
  return saveVectors(missing, await computeIdf());
}
