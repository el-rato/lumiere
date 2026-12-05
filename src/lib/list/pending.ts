/**
 * "Finish after sign-in": when a signed-out visitor taps a list control, the
 * action is saved here (this browser only, in localStorage) and run as soon as
 * they're signed in. It's never put in the URL, so a link someone sends you
 * can't change your list.
 */

export type PendingIntent =
  | { kind: "quickStatus"; mediaType: "movie" | "tv"; tmdbId: number; status: string }
  | { kind: "setStatus"; titleId: number; status: string }
  | { kind: "setScore"; titleId: number; score: number | null }
  | { kind: "addEpisode"; titleId: number }
  | { kind: "setEpisodesWatched"; titleId: number; watched: number }
  | { kind: "setEpisodeWatched"; titleId: number; season: number; episode: number; watched: boolean }
  | { kind: "markSeasonWatched"; titleId: number; season: number };

export type PendingAction = {
  intent: PendingIntent;
  /** What we'll do, e.g. "add Fight Club to Plan to Watch". */
  todo: string;
  /** What we did, e.g. "Added Fight Club to Plan to Watch". */
  done: string;
  at: number;
};

const KEY = "mml:pending-action";
/** Long enough to find the magic-link email, short enough not to surprise anyone later. */
const MAX_AGE_MS = 30 * 60 * 1000;

export function savePending(p: Omit<PendingAction, "at">) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...p, at: Date.now() }));
    window.dispatchEvent(new StorageEvent("storage", { key: KEY }));
  } catch {
    // Storage blocked (private mode etc.): the user just repeats the tap after signing in.
  }
}

/** Pass `now` to drop expired actions; leave it out to only check the shape (e.g. while rendering). */
export function parsePending(raw: string | null, now?: number): PendingAction | null {
  if (!raw) return null;
  try {
    const p = JSON.parse(raw) as PendingAction;
    if (!p?.intent?.kind || typeof p.at !== "number") return null;
    if (now !== undefined && now - p.at > MAX_AGE_MS) return null;
    return p;
  } catch {
    return null;
  }
}

export function readPendingRaw() {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

/** Reads and removes the pending action, so it runs once. */
export function takePending(): PendingAction | null {
  const p = parsePending(readPendingRaw(), Date.now());
  clearPending();
  return p;
}

export function clearPending() {
  try {
    localStorage.removeItem(KEY);
    window.dispatchEvent(new StorageEvent("storage", { key: KEY }));
  } catch {}
}

export function subscribePending(onChange: () => void) {
  const handler = (e: StorageEvent) => {
    if (e.key === KEY || e.key === null) onChange();
  };
  window.addEventListener("storage", handler);
  return () => window.removeEventListener("storage", handler);
}
