import type { Metadata } from "next";
import { InstallButton } from "./install-button";

export const metadata: Metadata = {
  title: "Get the app",
  description: "Download the Lumiere app for Android, or add Lumiere to your iPhone, iPad or computer.",
};

// Always the newest build: .github/workflows/android.yml publishes each release with this file name.
const RELEASES_URL = "https://github.com/el-rato/lumiere/releases";
const APK_URL = `${RELEASES_URL}/latest/download/Lumiere.apk`;

const OTHER_DEVICES = [
  {
    name: "iPhone and iPad",
    steps: ["Open this page in Safari.", "Tap the Share button (the square with an arrow).", "Tap “Add to Home Screen”, then “Add”."],
  },
  {
    name: "Windows, Mac, Linux and Chromebook",
    steps: [
      "In Chrome or Edge: click the install icon at the right end of the address bar.",
      "In Safari on a Mac: File → Add to Dock.",
    ],
  },
] as const;

/** Download the Android app (the Flutter app in mobile/), or install the website on other devices. */
export default function GetTheAppPage() {
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-12 py-4">
      <section className="flex flex-col gap-5">
        <div className="flex items-center gap-4">
          {/* eslint-disable-next-line @next/next/no-img-element -- small static icon, no image optimization (see CLAUDE.md) */}
          <img src="/icons/icon-192.png" alt="" width={72} height={72} className="size-18 rounded-2xl" />
          <div className="flex flex-col gap-1">
            <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Get the Lumiere app</h1>
            <p className="text-muted">Free · same account and list as the website</p>
          </div>
        </div>

        <div className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-5">
          <h2 className="text-xl font-bold">Android</h2>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <a
                href={APK_URL}
                className="inline-flex min-h-12 items-center gap-2 rounded-full bg-accent px-6 text-lg font-semibold text-accent-ink transition-opacity hover:opacity-90"
              >
                <DownloadIcon />
                Download for Android
              </a>
              <span className="text-sm text-muted">
                About 35 MB · Android 7 or newer ·{" "}
                <a href={RELEASES_URL} className="underline hover:text-text" rel="noreferrer" target="_blank">
                  What&apos;s new
                </a>
              </span>
            </div>
            <ol className="flex list-decimal flex-col gap-1 pl-5 text-muted">
              <li>Tap the button above on your Android phone or tablet.</li>
              <li>Open the downloaded file, Lumiere.apk.</li>
              <li>
                If your phone asks, allow your browser to “install unknown apps”. Lumiere isn&apos;t in the Play Store
                yet, so Android checks first.
              </li>
              <li>Tap Install, then Open.</li>
            </ol>
        </div>
      </section>

      <section aria-labelledby="other" className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h2 id="other" className="text-xl font-bold">
            iPhone, iPad and computers
          </h2>
          <p className="max-w-prose text-muted">
            Add Lumiere to your home screen or desktop. It opens in its own window with its own icon, like any other app.
          </p>
        </div>
        <InstallButton />
        <ul className="grid gap-4 sm:grid-cols-2">
          {OTHER_DEVICES.map((p) => (
            <li key={p.name} className="flex flex-col gap-2 rounded-xl border border-line bg-surface p-4">
              <h3 className="font-bold">{p.name}</h3>
              <ol className="flex list-decimal flex-col gap-1 pl-5 text-muted">
                {p.steps.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ol>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="faq" className="flex flex-col gap-3">
        <h2 id="faq" className="text-xl font-bold">
          Good to know
        </h2>
        <dl className="flex flex-col gap-3">
          <div>
            <dt className="font-semibold">Is it the same as the website?</dt>
            <dd className="text-muted">
              Same account, same list, same features. Anything you change shows up everywhere. On Android it&apos;s a real app
              built for phones; on other devices it&apos;s the website in its own window.
            </dd>
          </div>
          <div>
            <dt className="font-semibold">Do I need to update it?</dt>
            <dd className="text-muted">
              The Android app tells you when there&apos;s a new version: download it from this page and install it over the old
              one; you stay signed in. On other devices it updates by itself.
            </dd>
          </div>
          <div>
            <dt className="font-semibold">How do I remove it?</dt>
            <dd className="text-muted">Like any app: long-press its icon and choose Uninstall or Remove.</dd>
          </div>
        </dl>
      </section>
    </div>
  );
}

function DownloadIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden>
      <path d="M12 4v11m0 0 4.5-4.5M12 15l-4.5-4.5M5 19h14" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
