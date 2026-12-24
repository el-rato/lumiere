import "server-only";
import { z } from "zod";
import { LIST_STATUSES } from "@/lib/list/labels";
import {
  getEntryRow,
  limitWrite,
  loadTitle,
  placeInShow,
  progressFields,
  removeFromList,
  saveEntry,
  saveProgress,
  setStatus,
  type ActionResult,
} from "@/lib/list/mutations";
import { enforceRateLimit, RateLimitError } from "@/lib/ratelimit";
import { getOrImportTitle } from "@/lib/titles/import";
import { searchTitles } from "@/lib/tmdb-browse";
import { cleanTitle, pickMatch, type Match } from "@/lib/watching/match";

/** What the browser extension (extension/) saves while someone watches on a streaming site. */

type Failed = Extract<ActionResult, { ok: false }>;
const fail = (message: string): Failed => ({ ok: false, reason: "error", message });

const matchSchema = z.object({
  mediaType: z.enum(["movie", "tv"]),
  title: z.string().trim().min(1).max(200),
  year: z.number().int().nullable(),
});

export async function matchTitle(userId: string, input: unknown): Promise<({ ok: true } & Match) | Failed> {
  const watched = matchSchema.safeParse(input);
  if (!watched.success) return fail("Couldn't read that title.");
  try {
    await enforceRateLimit("search", userId);
  } catch (e) {
    if (e instanceof RateLimitError) return fail(e.message);
    throw e;
  }
  const { titles } = await searchTitles(cleanTitle(watched.data.title));
  return { ok: true, ...pickMatch(watched.data, titles) };
}

/** Progress is a position, so an episode also marks the ones before it. Ask before marking more than this many. */
const SKIPPED_WITHOUT_ASKING = 2;

const tmdbId = z.number().int().positive();
const watchedSchema = z.discriminatedUnion("mediaType", [
  z.object({ mediaType: z.literal("movie"), tmdbId }),
  z.object({
    mediaType: z.literal("tv"),
    tmdbId,
    season: z.number().int().min(1).max(1000),
    episode: z.number().int().min(1).max(10_000),
    /** The person said yes to marking the skipped episodes too. */
    jump: z.boolean(),
  }),
]);

/** The entry before the change, handed to the extension so "Undo" can put it back. Null: it wasn't on the list. */
const beforeSchema = z
  .object({
    status: z.enum(LIST_STATUSES),
    episodesWatched: z.number().int().min(0).max(100_000),
    startedOn: z.iso.date().nullable(),
    finishedOn: z.iso.date().nullable(),
  })
  .nullable();
type Before = z.infer<typeof beforeSchema>;

export type Tracked =
  | { ok: true; kind: "saved"; titleId: number; finished: boolean; scored: boolean; before: Before }
  | { ok: true; kind: "already" }
  | { ok: true; kind: "jump"; skipped: number }
  | Failed;

type Entry = Awaited<ReturnType<typeof getEntryRow>>;

function snapshot(entry: Entry): Before {
  if (!entry) return null;
  const { status, episodesWatched, startedOn, finishedOn } = entry;
  return { status, episodesWatched, startedOn, finishedOn };
}

export async function markWatched(userId: string, input: unknown): Promise<Tracked> {
  const parsed = watchedSchema.safeParse(input);
  if (!parsed.success) return fail("Couldn't read what you're watching.");
  const row = await getOrImportTitle(parsed.data.mediaType, parsed.data.tmdbId);
  if (!row) return fail("Couldn't find that title.");
  const before = await getEntryRow(userId, row.id);

  const outcome = parsed.data.mediaType === "movie" ? await markMovie(userId, row.id, before) : await markEpisode(userId, row.id, { ...parsed.data, before });
  if (outcome !== "saved") return outcome;
  const now = await getEntryRow(userId, row.id);
  return {
    ok: true,
    kind: "saved",
    titleId: row.id,
    finished: now?.status === "completed",
    scored: typeof now?.score === "number",
    before: snapshot(before),
  };
}

type Outcome = "saved" | Exclude<Tracked, { kind: "saved" }>;

async function markMovie(userId: string, titleId: number, before: Entry): Promise<Outcome> {
  if (before?.status === "completed") return { ok: true, kind: "already" };
  const saved = await setStatus(userId, titleId, "completed");
  return saved.ok ? "saved" : saved;
}

type EpisodeWatched = { season: number; episode: number; jump: boolean; before: Entry };

async function markEpisode(userId: string, titleId: number, watched: EpisodeWatched): Promise<Outcome> {
  const limited = await limitWrite(userId);
  if (limited && !limited.ok) return limited;
  const title = await loadTitle(titleId);
  if (!title) return fail("Couldn't find that show.");
  const allowImport = async () => {
    await enforceRateLimit("episodes", userId);
    return true;
  };
  const position = await placeInShow(title, watched, allowImport);
  // Streaming sites sometimes split seasons differently; better to say so than to guess.
  if (position === null) return fail(`Lumiere doesn't have S${watched.season} E${watched.episode} for this show. Set your episode on its page.`);

  const current = watched.before?.episodesWatched ?? 0;
  if (position <= current) return { ok: true, kind: "already" };
  const skipped = position - current - 1;
  if (skipped > SKIPPED_WITHOUT_ASKING && !watched.jump) return { ok: true, kind: "jump", skipped };
  await saveProgress(userId, title, watched.before, position);
  return "saved";
}

const undoSchema = z.object({ titleId: z.number().int().positive(), before: beforeSchema });

export async function undoWatched(userId: string, input: unknown): Promise<ActionResult> {
  const parsed = undoSchema.safeParse(input);
  if (!parsed.success) return fail("Couldn't undo that.");
  const { titleId, before } = parsed.data;
  if (!before) return removeFromList(userId, titleId);

  const limited = await limitWrite(userId);
  if (limited) return limited;
  const title = await loadTitle(titleId);
  if (!title) return fail("Couldn't undo that.");
  const { episodesWatched, ...entry } = before;
  await saveEntry(userId, titleId, { ...entry, ...progressFields(title.seasons, episodesWatched) });
  return { ok: true };
}
