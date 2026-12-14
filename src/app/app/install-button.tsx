"use client";

import { useState, useSyncExternalStore } from "react";
import { promptInstall, useInstallPrompt } from "@/lib/install-prompt";

type Device = "ios" | "android" | "mac-safari" | "firefox-desktop" | "desktop" | "standalone";

let detected: Device | null = null;
function detect(): Device {
  if (detected) return detected;
  const ua = navigator.userAgent;
  const standalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  // iPadOS reports itself as a Mac; touch points give it away.
  const ios = /iPad|iPhone|iPod/.test(ua) || (ua.includes("Macintosh") && navigator.maxTouchPoints > 1);
  detected = standalone
    ? "standalone"
    : ios
      ? "ios"
      : /Android/.test(ua)
        ? "android"
        : /Firefox\//.test(ua)
          ? "firefox-desktop"
          : /Macintosh/.test(ua) && /Safari\//.test(ua) && !/Chrome\/|Chromium\/|Edg\//.test(ua)
            ? "mac-safari"
            : "desktop";
  return detected;
}

const noop = () => () => {};

/** On /app for non-Android devices: one install button where the browser allows it, otherwise the steps for this device. */
export function InstallButton() {
  const device = useSyncExternalStore(noop, detect, () => null);
  const { prompt, installed } = useInstallPrompt();
  const [busy, setBusy] = useState(false);

  if (device === null) return <div className="min-h-12" aria-hidden />;

  if (device === "standalone") {
    return <Note>You&apos;re already using the Lumiere app. Nice!</Note>;
  }
  if (device === "android") {
    return <Note>On Android, use “Download for Android” above to get the full app.</Note>;
  }
  if (installed) {
    return <Note>Installed! Open Lumiere from your home screen, Start menu or app list.</Note>;
  }
  if (prompt) {
    return (
      <button
        type="button"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          await promptInstall();
          setBusy(false);
        }}
        className="inline-flex min-h-12 items-center gap-2 self-start rounded-full bg-accent px-6 text-lg font-semibold text-accent-ink transition-opacity hover:opacity-90 disabled:opacity-60"
      >
        <DownloadIcon />
        Install Lumiere
      </button>
    );
  }

  const steps: Record<Exclude<Device, "standalone" | "android">, string> = {
    ios: "On iPhone or iPad: open this page in Safari, tap the Share button, then “Add to Home Screen”.",
    "mac-safari": "In Safari, open the File menu and choose “Add to Dock”.",
    "firefox-desktop": "Firefox on computers can’t install apps yet. Open this page in Chrome or Edge to install Lumiere.",
    desktop: "Look for the install icon at the right end of your browser’s address bar, or open the browser menu and choose “Install Lumiere”.",
  };
  return <Note>{steps[device]}</Note>;
}

function Note({ children }: { children: React.ReactNode }) {
  return (
    <p role="status" className="max-w-prose rounded-xl border border-line bg-surface px-4 py-3 text-lg">
      {children}
    </p>
  );
}

function DownloadIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden>
      <path d="M12 4v11m0 0 4.5-4.5M12 15l-4.5-4.5M5 19h14" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
