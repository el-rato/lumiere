"use client";

import { useSyncExternalStore } from "react";

/**
 * Keeps the browser's install offer (`beforeinstallprompt`, Chrome/Edge/Samsung Internet) so the
 * "Install" button on /app can use it later. The event can fire on any page, before /app is opened,
 * so `AppRegistration` in the root layout starts listening on first load.
 */
type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

type State = { prompt: InstallPromptEvent | null; installed: boolean };

let state: State = { prompt: null, installed: false };
const listeners = new Set<() => void>();
let listening = false;

function set(next: Partial<State>) {
  state = { ...state, ...next };
  listeners.forEach((l) => l());
}

export function listenForInstallPrompt() {
  if (listening || typeof window === "undefined") return;
  listening = true;
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault(); // Keep the browser's own mini-bar from popping up; we offer it on /app instead.
    set({ prompt: e as InstallPromptEvent });
  });
  window.addEventListener("appinstalled", () => set({ prompt: null, installed: true }));
}

/** Shows the browser's install dialog. Resolves true if the person installed. */
export async function promptInstall() {
  const p = state.prompt;
  if (!p) return false;
  await p.prompt();
  const { outcome } = await p.userChoice;
  set({ prompt: null, installed: outcome === "accepted" });
  return outcome === "accepted";
}

const SERVER: State = { prompt: null, installed: false };

export function useInstallPrompt() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
    () => SERVER,
  );
}
