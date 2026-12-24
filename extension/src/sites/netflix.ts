import type { Watching } from "../messages";
import * as z from "zod";
import type { Site } from "./site";

/** Netflix's own details for a video id (the same request its player makes). Trailers fit neither shape. */
const metadataSchema = z.object({
  video: z.discriminatedUnion("type", [
    z.object({ type: z.literal("movie"), title: z.string(), year: z.number().nullable().catch(null) }),
    z.object({
      type: z.literal("show"),
      title: z.string(),
      seasons: z.array(z.object({ seq: z.number(), episodes: z.array(z.object({ id: z.number(), seq: z.number() })) })),
    }),
  ]),
});

const RETRY_MS = 30_000;
const known = new Map<number, Promise<Watching | null>>();

async function load(id: number): Promise<Watching | null> {
  const response = await fetch(`https://www.netflix.com/nq/website/memberapi/release/metadata?movieid=${id}`, { credentials: "include" });
  const { video } = metadataSchema.parse(await response.json());
  if (video.type === "movie") return { mediaType: "movie", title: video.title, year: video.year };
  for (const season of video.seasons) {
    const episode = season.episodes.find((e) => e.id === id);
    if (episode) return { mediaType: "tv", title: video.title, season: season.seq, episode: episode.seq };
  }
  return null;
}

function lookUp(id: number) {
  const existing = known.get(id);
  if (existing) return existing;
  const request = load(id).catch(() => {
    setTimeout(() => known.delete(id), RETRY_MS);
    return null;
  });
  known.set(id, request);
  return request;
}

export const netflix: Site = {
  video: "video",
  player: () => {
    const id = /\/watch\/(\d+)/.exec(location.pathname)?.[1];
    return id === undefined ? null : lookUp(Number(id));
  },
  page: () => null,
};
