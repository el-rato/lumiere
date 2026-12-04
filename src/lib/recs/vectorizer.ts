import "server-only";
import { serverEnv } from "@/env";
import { FEATURE_DIMS } from "@/db/schema";

/**
 * Recommendation vectors. See SPEC.md "Recommendations".
 *
 * All vector building goes through this interface so a paid embeddings
 * provider can be switched on with env vars (RECS_VECTORIZER, RECS_BLEND)
 * instead of a rewrite. Free vectors (title_features) are never overwritten;
 * paid ones go in title_embeddings.
 */

export type TitleFeatureInput = {
  genreIds: number[];
  keywordIds: number[];
  directorIds: number[];
  creatorIds: number[];
  topCastIds: number[];
  decade: number | null;
  originalLanguage: string | null;
  /** Only used by text embeddings. */
  overview?: string | null;
  name?: string;
};

/** Inverse document frequency per feature key ("k:123"), recalculated nightly. Missing keys count as 1. */
export type IdfWeights = Map<string, number>;

export interface Vectorizer {
  readonly name: "free-features" | "text-embeddings";
  readonly dims: number;
  vectorize(title: TitleFeatureInput, idf: IdfWeights): Promise<number[]>;
}

/** How much each kind of feature counts before IDF weighting. */
const FIELD_WEIGHTS = {
  g: 1.0, // genre
  k: 1.5, // keyword
  d: 1.2, // director
  c: 1.2, // creator
  a: 0.8, // cast
  y: 0.5, // decade
  l: 0.6, // original language
} as const;

function featureKeys(t: TitleFeatureInput): [string, number][] {
  const keys: [string, number][] = [];
  for (const id of t.genreIds) keys.push([`g:${id}`, FIELD_WEIGHTS.g]);
  for (const id of t.keywordIds) keys.push([`k:${id}`, FIELD_WEIGHTS.k]);
  for (const id of t.directorIds) keys.push([`d:${id}`, FIELD_WEIGHTS.d]);
  for (const id of t.creatorIds) keys.push([`c:${id}`, FIELD_WEIGHTS.c]);
  for (const id of t.topCastIds.slice(0, 5)) keys.push([`a:${id}`, FIELD_WEIGHTS.a]);
  if (t.decade != null) keys.push([`y:${t.decade}`, FIELD_WEIGHTS.y]);
  if (t.originalLanguage) keys.push([`l:${t.originalLanguage}`, FIELD_WEIGHTS.l]);
  return keys;
}

/** 32-bit FNV-1a hash. */
function hash(s: string) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Free, in-house: TF-IDF weighted features hashed into FEATURE_DIMS slots (signed hashing), L2-normalised. */
export const freeFeaturesVectorizer: Vectorizer = {
  name: "free-features",
  dims: FEATURE_DIMS,
  async vectorize(title, idf) {
    const vec = new Array<number>(FEATURE_DIMS).fill(0);
    for (const [key, fieldWeight] of featureKeys(title)) {
      const h = hash(key);
      const sign = h & 0x80000000 ? -1 : 1;
      vec[h % FEATURE_DIMS] += sign * fieldWeight * (idf.get(key) ?? 1);
    }
    const norm = Math.hypot(...vec) || 1;
    return vec.map((v) => v / norm);
  },
};

/** Parses RECS_BLEND, e.g. "features:0.4,text:0.6". */
export function recsBlend(): { features: number; text: number } {
  const blend = { features: 0, text: 0 };
  for (const part of serverEnv().RECS_BLEND.split(",")) {
    const [key, value] = part.split(":").map((s) => s.trim());
    if ((key === "features" || key === "text") && Number.isFinite(Number(value))) blend[key] = Number(value);
  }
  if (blend.features + blend.text === 0) blend.features = 1;
  return blend;
}

/** The active vectorizer. Paid text embeddings are not implemented yet: add src/lib/recs/text-embeddings.ts. */
export function getVectorizer(): Vectorizer {
  const name = serverEnv().RECS_VECTORIZER;
  if (name === "text-embeddings") {
    throw new Error("RECS_VECTORIZER=text-embeddings is not implemented yet (see SPEC.md).");
  }
  return freeFeaturesVectorizer;
}
