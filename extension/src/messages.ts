import * as z from "zod";

/** What the pages (streaming sites and the popup) ask the background script, and what it answers. */

const watchingSchema = z.discriminatedUnion("mediaType", [
  z.object({ mediaType: z.literal("movie"), title: z.string(), year: z.number().nullable() }),
  z.object({ mediaType: z.literal("tv"), title: z.string(), season: z.number(), episode: z.number() }),
]);
/** What a streaming site says is playing. */
export type Watching = z.infer<typeof watchingSchema>;

export const itemSchema = z.object({
  mediaType: z.enum(["movie", "tv"]),
  tmdbId: z.number(),
  name: z.string(),
  year: z.number().nullable(),
  posterPath: z.string().nullable(),
});
export type Item = z.infer<typeof itemSchema>;

/** Safe for streaming pages to ask: these only touch the title being watched. */
export const pageRequestSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("connect"), url: z.string() }),
  /** Something started playing: which title is it? */
  z.object({ kind: z.literal("playing"), watching: watchingSchema }),
  /** `confirmed`: the person pressed a button for this, so save even if automatic marking is off or episodes were skipped. */
  z.object({ kind: z.literal("watched"), watching: watchingSchema, confirmed: z.boolean() }),
  /** Which title this name means from now on; null means never track it. */
  z.object({ kind: z.literal("choose"), watching: watchingSchema, item: itemSchema.nullable() }),
  z.object({ kind: z.literal("undo"), titleId: z.number(), before: z.unknown() }),
  z.object({ kind: z.literal("score"), titleId: z.number(), score: z.number() }),
]);

/** Only the popup may ask these. */
export const popupRequestSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("account") }),
  z.object({ kind: z.literal("google") }),
  z.object({ kind: z.literal("email"), email: z.string() }),
  z.object({ kind: z.literal("signOut") }),
  z.object({ kind: z.literal("auto"), on: z.boolean() }),
  z.object({ kind: z.literal("match"), watching: watchingSchema }),
  z.object({ kind: z.literal("get"), path: z.string() }),
  z.object({ kind: z.literal("post"), path: z.string(), body: z.record(z.string(), z.unknown()) }),
]);

export type PageRequest = z.infer<typeof pageRequestSchema>;
export type PopupRequest = z.infer<typeof popupRequestSchema>;
export type Request = PageRequest | PopupRequest;

export type Failure = { kind: "signedOut" } | { kind: "error"; message: string };
export type ApiReply = { kind: "ok"; data: unknown } | Failure;
export type MatchReply = { kind: "sure"; item: Item } | { kind: "choose"; items: Item[] } | { kind: "ignored" } | Failure;
export type WatchedReply =
  | { kind: "saved"; item: Item; titleId: number; finished: boolean; scored: boolean; before?: unknown }
  | { kind: "jump"; item: Item; skipped: number }
  | { kind: "choose"; items: Item[] }
  | { kind: "nothing" }
  | Failure;
export type Account = { signedIn: boolean; auto: boolean; problem: string | null };

type Replies = {
  connect: null;
  playing: MatchReply;
  watched: WatchedReply;
  choose: null;
  undo: ApiReply;
  score: ApiReply;
  account: Account;
  google: string | null;
  email: string | null;
  signOut: null;
  auto: null;
  match: MatchReply;
  get: ApiReply;
  post: ApiReply;
};
export type Reply = Replies[keyof Replies];

export const send = <K extends Request["kind"]>(request: Extract<Request, { kind: K }>): Promise<Replies[K]> =>
  chrome.runtime.sendMessage<Request, Replies[K]>(request);
