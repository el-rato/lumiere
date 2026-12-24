import { account, api } from "./account";
import { itemSchema, type Failure, type Item, type MatchReply, type WatchedReply, type Watching } from "./messages";
import * as z from "zod";

/** Works out which Lumiere title is playing and saves it. Runs in the background script. */

const matchSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("sure"), item: itemSchema }),
  z.object({ kind: z.literal("unsure"), items: z.array(itemSchema) }),
]);
const trackedSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("saved"), titleId: z.number(), finished: z.boolean(), scored: z.boolean(), before: z.unknown() }),
  z.object({ kind: z.literal("already") }),
  z.object({ kind: z.literal("jump"), skipped: z.number() }),
]);

const year = (watching: Watching) => (watching.mediaType === "movie" ? watching.year : null);
const choiceKey = (w: Watching) => `choice:${w.mediaType}:${w.title.toLowerCase()}:${year(w) ?? ""}`;

/** Remembers the person's pick, so each title is only asked about once. */
export const choose = (watching: Watching, item: Item | null) => chrome.storage.local.set({ [choiceKey(watching)]: item ?? "ignored" });

const choiceSchema = z.union([itemSchema, z.literal("ignored")]).optional().catch(undefined);

export async function match(watching: Watching): Promise<MatchReply> {
  const key = choiceKey(watching);
  const choice = choiceSchema.parse((await chrome.storage.local.get(key))[key]);
  if (choice === "ignored") return { kind: "ignored" };
  if (choice) return { kind: "sure", item: choice };

  const reply = await api("watching/match", { mediaType: watching.mediaType, title: watching.title, year: year(watching) });
  if (reply.kind !== "ok") return reply;
  const found = matchSchema.parse(reply.data);
  return found.kind === "sure" ? found : { kind: "choose", items: found.items };
}

/** What to say when something starts playing. "ignored" says nothing. */
export async function playing(watching: Watching): Promise<MatchReply> {
  const { auto, signedIn } = await account();
  if (!auto) return { kind: "ignored" };
  return signedIn ? match(watching) : { kind: "signedOut" };
}

export async function watched(watching: Watching, confirmed: boolean): Promise<WatchedReply> {
  if (!confirmed && !(await account()).auto) return { kind: "nothing" };
  const found = await match(watching);
  switch (found.kind) {
    case "sure":
      return save(found.item, watching, confirmed);
    case "ignored":
      return { kind: "nothing" };
    case "choose":
    case "signedOut":
    case "error":
      return found;
  }
}

async function save(item: Item, watching: Watching, jump: boolean): Promise<WatchedReply> {
  const place = watching.mediaType === "tv" ? { season: watching.season, episode: watching.episode, jump } : {};
  const reply = await api("watching/watched", { mediaType: item.mediaType, tmdbId: item.tmdbId, ...place });
  if (reply.kind !== "ok") return reply satisfies Failure;
  const tracked = trackedSchema.parse(reply.data);
  return tracked.kind === "already" ? { kind: "nothing" } : { ...tracked, item };
}
