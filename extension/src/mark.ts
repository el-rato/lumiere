import { SCORE_LABELS } from "@/lib/list/labels";
import { button } from "./dom";
import { send, type Item, type MatchReply, type Watching, type WatchedReply } from "./messages";
import { hideToast, isToastShown, showToast } from "./toast";

/** Saves what was watched and says so on the page, asking only when it has to. */

const label = (w: Watching) => (w.mediaType === "tv" ? `S${w.season} E${w.episode}` : "this movie");

const SIGN_IN = "Sign in to Lumiere to save what you watch: click the Lumiere button in your toolbar.";

/** Says what's being tracked when it starts, or asks which title it is. */
export async function sayTracking(watching: Watching): Promise<void> {
  const reply = await send({ kind: "playing", watching }).catch(
    (): MatchReply => ({ kind: "error", message: "Couldn't reach the Lumiere extension. Reload this page." }),
  );
  // The last episode's score question or Undo matters more.
  if (isToastShown()) return;
  switch (reply.kind) {
    case "sure":
      return showToast(`Lumiere is tracking ${reply.item.name}${watching.mediaType === "tv" ? ` ${label(watching)}` : ""}.`, []);
    case "choose":
      return showChoices(watching, reply.items, sayTracking);
    case "signedOut":
      return showToast(SIGN_IN, [button("OK", hideToast)]);
    case "error":
      return showToast(reply.message, [button("Try again", () => void retry(watching)), button("Close", hideToast)]);
    case "ignored":
      return;
  }
}

function retry(watching: Watching) {
  hideToast();
  return sayTracking(watching);
}

export async function markWatched(watching: Watching, confirmed = false): Promise<void> {
  // Rejects when the extension was updated or removed while this page was open.
  const reply = await send({ kind: "watched", watching, confirmed }).catch(
    (): WatchedReply => ({ kind: "error", message: "Couldn't reach the Lumiere extension. Reload this page." }),
  );
  switch (reply.kind) {
    case "saved":
      return showSaved(watching, reply);
    case "jump":
      return showToast(`Mark ${reply.item.name} up to ${label(watching)} as watched? That includes ${reply.skipped} earlier episodes.`, [
        button("Yes, mark them", () => void markWatched(watching, true)),
        button("Not now", hideToast),
      ]);
    case "choose":
      return showChoices(watching, reply.items, markWatched);
    case "signedOut":
      return showToast(SIGN_IN, [button("OK", hideToast)]);
    case "error":
      return showToast(reply.message, [button("Try again", () => void markWatched(watching, confirmed)), button("Close", hideToast)]);
    case "nothing":
      return hideToast();
  }
}

function showSaved(watching: Watching, saved: Extract<WatchedReply, { kind: "saved" }>) {
  const { titleId, before, item } = saved;
  const undo = button("Undo", () => void report(send({ kind: "undo", titleId, before }), "Undone."));
  if (!saved.finished || saved.scored) return showToast(`Marked ${item.name}${watching.mediaType === "tv" ? ` ${label(watching)}` : ""} as watched.`, [undo]);
  const scores = Object.entries(SCORE_LABELS).map(([score, meaning]) =>
    button(score, () => void report(send({ kind: "score", titleId, score: Number(score) }), `Scored ${item.name} ${score}/10.`), {
      class: "score",
      "aria-label": `${score} out of 10, ${meaning}`,
    }),
  );
  showToast(`You finished ${item.name}. How was it?`, [...scores, undo]);
}

/** Asks which title it is, remembers the answer, then carries on with `next`. */
function showChoices(watching: Watching, items: Item[], next: (watching: Watching) => Promise<void>) {
  const pick = async (item: Item | null) => {
    hideToast();
    await send({ kind: "choose", watching, item });
    await next(watching);
  };
  if (items.length === 0) {
    return showToast(`Lumiere couldn't find “${watching.title}”. Click the Lumiere button in your toolbar to search for it.`, [button("OK", hideToast)]);
  }
  showToast(`Which “${watching.title}” are you watching?`, [
    ...items.map((item) => button(item.year === null ? item.name : `${item.name} (${item.year})`, () => void pick(item))),
    button("None of these", () => void pick(null)),
  ]);
}

async function report(request: ReturnType<typeof send<"undo" | "score">>, done: string) {
  const reply = await request.catch(() => ({ kind: "error" as const, message: "Couldn't save that. Reload this page and try again." }));
  showToast(reply.kind === "ok" ? done : "Couldn't save that. Try again from the Lumiere button in your toolbar.", []);
}
