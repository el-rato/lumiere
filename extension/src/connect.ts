import type { PageRequest } from "./messages";

/** Runs only on the website's /auth/extension page: hands the sign-in code to the background script. */
void chrome.runtime.sendMessage<PageRequest>({ kind: "connect", url: location.href });
