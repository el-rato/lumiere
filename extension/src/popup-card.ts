import { LIST_STATUSES, SCORE_LABELS, statusesFor, statusLabel } from "@/lib/list/labels";
import { button, h } from "./dom";
import { send, type ApiReply, type Item, type WatchedReply, type Watching } from "./messages";
import * as z from "zod";

const detailSchema = z.object({
  id: z.number(),
  name: z.string(),
  year: z.number().nullable(),
  posterPath: z.string().nullable(),
  totalEpisodes: z.number(),
  entry: z.object({ status: z.enum(LIST_STATUSES), score: z.number().nullable(), episodesWatched: z.number() }).nullable(),
});
type Detail = z.infer<typeof detailSchema>;

/** One title with its status, score and +1. `watching` is set when it's what the open tab is playing. */
export async function titleCard(item: Item, watching: Watching | null): Promise<HTMLElement> {
  const card = h("section", { class: "card" });
  await fill(card, item, watching);
  return card;
}

async function fill(card: HTMLElement, item: Item, watching: Watching | null) {
  const reply = await send({ kind: "get", path: `titles/${item.mediaType}/${item.tmdbId}` });
  if (reply.kind !== "ok") return card.replaceChildren(h("p", {}, problem(reply)));
  const title = detailSchema.parse(reply.data);
  const status = h("p", { class: "muted", role: "status" });

  /** Runs a change, then shows the title as it now is, or what went wrong. */
  const save = async (change: Promise<ApiReply | WatchedReply>) => {
    status.textContent = "Saving…";
    const saved = await change;
    if (saved.kind === "error" || saved.kind === "signedOut") status.textContent = problem(saved);
    else await fill(card, item, watching);
  };
  const post = (action: string, body: Record<string, unknown>) => void save(send({ kind: "post", path: `list/${action}`, body: { titleId: title.id, ...body } }));

  card.replaceChildren(
    heading(item, title),
    ...(watching ? [button(markLabel(watching), () => void save(send({ kind: "watched", watching, confirmed: true })), { class: "main" })] : []),
    ...(item.mediaType === "tv" ? [button("+1 episode", () => post("add-episode", {}))] : []),
    h("div", { class: "row" }, statusPicker(item, title, post), scorePicker(title, post)),
    status,
  );
}

const problem = (reply: { kind: "signedOut" } | { kind: "error"; message: string }) =>
  reply.kind === "error" ? reply.message : "You've been signed out. Open this again to sign in.";

const markLabel = (w: Watching) => (w.mediaType === "tv" ? `Mark S${w.season} E${w.episode} watched` : "Mark as watched");

function heading(item: Item, { name, year, posterPath, entry, totalEpisodes }: Detail) {
  const progress = item.mediaType === "tv" && entry ? [h("p", { class: "muted" }, `${entry.episodesWatched} of ${totalEpisodes} episodes`)] : [];
  const poster = posterPath === null ? [] : [h("img", { class: "poster", src: `https://image.tmdb.org/t/p/w154${posterPath}`, alt: "" })];
  const link = h("a", { href: `${SITE_URL}/${item.mediaType}/${item.tmdbId}`, target: "_blank" }, "Open on Lumiere");
  return h("div", { class: "row" }, ...poster, h("div", { class: "stack" }, h("h2", {}, name), h("p", { class: "muted" }, year === null ? "" : `${year}`), ...progress, link));
}

type Post = (action: string, body: Record<string, unknown>) => void;

function picker(label: string, options: [value: string, text: string][], onPick: (value: string) => void) {
  const select = h("select", {}, ...options.map(([value, text]) => h("option", { value }, text)));
  select.addEventListener("change", () => onPick(select.value));
  return { select, field: h("label", {}, label, select) };
}

function statusPicker(item: Item, { entry }: Detail, post: Post) {
  const options = statusesFor(item.mediaType).map((s): [string, string] => [s, statusLabel(s, item.mediaType)]);
  const { select, field } = picker("Status", [["", entry ? "Remove from list" : "Not on list"], ...options], (value) =>
    value === "" ? post("remove", {}) : post("status", { status: value }),
  );
  select.value = entry?.status ?? "";
  return field;
}

function scorePicker({ entry }: Detail, post: Post) {
  const scores = Object.entries(SCORE_LABELS)
    .reverse()
    .map(([score, meaning]): [string, string] => [score, `${score} · ${meaning}`]);
  const { select, field } = picker("Score", [["", "No score"], ...scores], (value) => post("score", { score: value === "" ? null : Number(value) }));
  select.value = `${entry?.score ?? ""}`;
  return field;
}
