export const metadata = { title: "Connecting the extension", robots: { index: false } };

/**
 * Sign-in links asked for by the browser extension land here. The extension reads the one-time code from
 * the address (extension/src/connect.ts) and takes over the tab; only it holds the key that makes the code work.
 */
export default function ExtensionSignInPage() {
  return (
    <div className="mx-auto flex max-w-sm flex-col gap-2 py-6">
      <h1 className="text-3xl font-extrabold tracking-tight">Connecting…</h1>
      <p className="text-muted">
        This takes a second. If nothing happens, open this link in the browser where you added the Lumiere extension, or ask
        for a new one from the Lumiere button in your toolbar.
      </p>
    </div>
  );
}
