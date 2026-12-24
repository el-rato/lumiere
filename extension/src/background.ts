import * as z from "zod";
import { account, api, connect, setAuto, signInWithEmail, signInWithGoogle, signOut } from "./account";
import { pageRequestSchema, popupRequestSchema, type PageRequest, type PopupRequest, type Reply } from "./messages";
import { choose, match, playing, watched } from "./track";

// Zod speeds itself up with generated code, which extensions aren't allowed to run.
z.config({ jitless: true });

/** The only part of the extension that holds the session and talks to Lumiere. */

const POPUP = chrome.runtime.getURL("popup.html");

// Keep the session out of reach of scripts running in streaming pages, where the browser supports it.
if ("setAccessLevel" in chrome.storage.local) void chrome.storage.local.setAccessLevel({ accessLevel: "TRUSTED_CONTEXTS" });

async function answerPage(request: PageRequest, tabId: number | undefined): Promise<Reply> {
  switch (request.kind) {
    case "connect":
      await connect(request.url);
      if (tabId !== undefined) await chrome.tabs.update(tabId, { url: POPUP });
      return null;
    case "playing":
      return playing(request.watching);
    case "watched":
      return watched(request.watching, request.confirmed);
    case "choose":
      await choose(request.watching, request.item);
      return null;
    case "undo":
      return api("watching/undo", { titleId: request.titleId, before: request.before });
    case "score":
      return api("list/score", { titleId: request.titleId, score: request.score });
  }
}

async function answerPopup(request: PopupRequest): Promise<Reply> {
  switch (request.kind) {
    case "account":
      return account();
    case "google":
      return signInWithGoogle();
    case "email":
      return signInWithEmail(request.email);
    case "signOut":
      await signOut();
      return null;
    case "auto":
      await setAuto(request.on);
      return null;
    case "match":
      return match(request.watching);
    case "get":
      return api(request.path);
    case "post":
      return api(request.path, request.body);
  }
}

chrome.runtime.onMessage.addListener((message: unknown, sender, reply: (r: Reply) => void) => {
  const fail = () => reply({ kind: "error", message: "Something went wrong. Try again in a moment." });
  const fromPopup = sender.url?.startsWith(POPUP) === true;
  const forPopup = popupRequestSchema.safeParse(message);
  if (fromPopup && forPopup.success) {
    answerPopup(forPopup.data).then(reply, fail);
    return true;
  }
  const forPage = pageRequestSchema.safeParse(message);
  if (!forPage.success) return false;
  answerPage(forPage.data, sender.tab?.id).then(reply, fail);
  return true;
});
