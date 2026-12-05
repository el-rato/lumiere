"use client";

import { useEffect } from "react";
import { listenForInstallPrompt } from "@/lib/install-prompt";

/** Registers the service worker (public/sw.js) and starts listening for the browser's install offer. Renders nothing. */
export function AppRegistration() {
  useEffect(() => {
    listenForInstallPrompt();
    // Skipped in development so the dev server's hot reload never fights a worker.
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {
      // Installing still works without it in most browsers; nothing to tell the user.
    });
  }, []);
  return null;
}
