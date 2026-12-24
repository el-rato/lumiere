import { button, h } from "./dom";
import { itemSchema, send, type Account, type Item, type Watching } from "./messages";
import { titleCard } from "./popup-card";
import { signInView } from "./popup-sign-in";
import * as z from "zod";

// Zod speeds itself up with generated code, which extensions aren't allowed to run.
z.config({ jitless: true });

/** The toolbar popup: what's playing in this tab, plus search to add anything by hand. */

const main = document.querySelector("main") ?? document.body;

const watchingSchema = z.custom<Watching>((v) => z.object({ title: z.string() }).safeParse(v).success).nullable();

/** Asks the open tab's content script; pages without one (every other site) don't answer. */
async function nowPlaying(): Promise<Watching | null> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab?.id === undefined) return null;
  const reply: unknown = await chrome.tabs.sendMessage(tab.id, "current").catch(() => null);
  return watchingSchema.catch(null).parse(reply ?? null);
}

async function start() {
  const account = await send({ kind: "account" });
  if (!account.signedIn) return main.replaceChildren(signInView(account.problem));
  const watching = await nowPlaying();
  const stage = h("section", {});
  main.replaceChildren(stage, searchForm(stage, watching), footer(account));
  if (watching) await showPlaying(stage, watching);
}

const say = (message: string) => h("p", { class: "muted" }, message);

async function showPlaying(stage: HTMLElement, watching: Watching) {
  stage.replaceChildren(say(`Finding “${watching.title}”…`));
  const found = await send({ kind: "match", watching });
  switch (found.kind) {
    case "sure":
      return stage.replaceChildren(await titleCard(found.item, watching));
    case "choose":
      return stage.replaceChildren(say(`Which “${watching.title}” are you watching? Pick one, or search below.`), ...results(stage, found.items, watching));
    case "ignored":
      return stage.replaceChildren(say(`Not tracking “${watching.title}”. Search for it below to start.`));
    case "signedOut":
      return start();
    case "error":
      return stage.replaceChildren(say(found.message));
  }
}

const results = (stage: HTMLElement, items: Item[], playing: Watching | null) =>
  items.map((item) => {
    const name = item.year === null ? item.name : `${item.name} (${item.year})`;
    const kind = item.mediaType === "movie" ? "Movie" : "TV";
    const pick = async () => {
      // Picking a title of the same kind while something plays tells us that's what is on.
      const matches = playing?.mediaType === item.mediaType ? playing : null;
      if (matches) await send({ kind: "choose", watching: matches, item });
      stage.replaceChildren(await titleCard(item, matches));
    };
    return button(`${name} · ${kind}`, () => void pick(), { class: "result" });
  });

const searchSchema = z.object({ titles: z.array(itemSchema) });

function searchForm(stage: HTMLElement, watching: Watching | null) {
  const input = h("input", { type: "search", name: "q", placeholder: "Movie or show" });
  const wrong = h("input", { type: "checkbox" });
  const form = h("form", {}, h("label", {}, "Add a title", input));
  if (watching) form.append(h("label", { class: "check" }, wrong, `This is what I'm watching now (“${watching.title}”)`));
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    void search();
  });
  const search = async () => {
    const query = input.value.trim();
    if (query === "") return;
    stage.replaceChildren(say("Searching…"));
    const reply = await send({ kind: "get", path: `search?q=${encodeURIComponent(query)}` });
    if (reply.kind === "signedOut") return start();
    if (reply.kind === "error") return stage.replaceChildren(say(reply.message));
    const items = searchSchema.parse(reply.data).titles.slice(0, 6);
    stage.replaceChildren(...(items.length > 0 ? results(stage, items, wrong.checked ? watching : null) : [say("Nothing found. Check the spelling.")]));
  };
  return form;
}

function footer({ auto }: Account) {
  const toggle = h("input", { type: "checkbox" });
  toggle.checked = auto;
  toggle.addEventListener("change", () => void send({ kind: "auto", on: toggle.checked }));
  return h(
    "footer",
    {},
    h("label", { class: "check" }, toggle, "Mark things as watched for me"),
    h("a", { href: `${SITE_URL}/my-list`, target: "_blank" }, "Open My List"),
    button("Sign out", () => void send({ kind: "signOut" }).then(start), { class: "link" }),
    h("p", { class: "muted" }, "Title data from TMDB."),
  );
}

void start();
