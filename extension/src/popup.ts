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

/** What the next search is meant to identify: set while we don't know, or got wrong, what's playing. */
let identifying: Watching | null = null;

const searchBox = h("input", { type: "search", name: "q", placeholder: "Movie or show" });

async function start() {
  const account = await send({ kind: "account" });
  if (!account.signedIn) return main.replaceChildren(signInView(account.problem));
  const watching = await nowPlaying();
  const stage = h("section", {});
  main.replaceChildren(stage, searchForm(stage), footer(account));
  if (watching) await showPlaying(stage, watching);
}

const say = (message: string) => h("p", { class: "muted" }, message);

async function showPlaying(stage: HTMLElement, watching: Watching) {
  stage.replaceChildren(say(`Finding “${watching.title}”…`));
  const found = await send({ kind: "match", watching });
  switch (found.kind) {
    case "sure":
      return showCard(stage, found.item, watching);
    case "choose":
      identifying = watching;
      return stage.replaceChildren(say(`Which “${watching.title}” are you watching? Pick one, or search below.`), ...results(stage, found.items));
    case "ignored":
      identifying = watching;
      return stage.replaceChildren(say(`Not tracking “${watching.title}”. Search for it below to start.`));
    case "signedOut":
      return start();
    case "error":
      return stage.replaceChildren(say(found.message));
  }
}

async function showCard(stage: HTMLElement, item: Item, watching: Watching | null) {
  const onWrong = () => {
    identifying = watching;
    stage.replaceChildren(say("What are you watching? Search for it below and pick it. Lumiere will remember."));
    searchBox.focus();
  };
  stage.replaceChildren(await titleCard(item, watching && { watching, onWrong }));
}

const results = (stage: HTMLElement, items: Item[]) =>
  items.map((item) => {
    const name = item.year === null ? item.name : `${item.name} (${item.year})`;
    const kind = item.mediaType === "movie" ? "Movie" : "TV";
    const pick = async () => {
      // An episode can't be a movie, so a pick of the other kind is just something to add.
      const watching = identifying?.mediaType === item.mediaType ? identifying : null;
      if (watching) await send({ kind: "choose", watching, item });
      identifying = null;
      await showCard(stage, item, watching);
    };
    return button(`${name} · ${kind}`, () => void pick(), { class: "result" });
  });

const searchSchema = z.object({ titles: z.array(itemSchema) });

function searchForm(stage: HTMLElement) {
  const form = h("form", {}, h("label", {}, "Add a title", searchBox));
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    void search(stage);
  });
  return form;
}

async function search(stage: HTMLElement) {
  const query = searchBox.value.trim();
  if (query === "") return;
  stage.replaceChildren(say("Searching…"));
  const reply = await send({ kind: "get", path: `search?q=${encodeURIComponent(query)}` });
  if (reply.kind === "signedOut") return start();
  if (reply.kind === "error") return stage.replaceChildren(say(reply.message));
  const items = searchSchema.parse(reply.data).titles.slice(0, 6);
  stage.replaceChildren(...(items.length > 0 ? results(stage, items) : [say("Nothing found. Check the spelling.")]));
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
