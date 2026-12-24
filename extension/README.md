# Lumiere browser extension

Marks movies and episodes as watched on Lumiere while you watch on Netflix, Prime Video, JioHotstar or Apple TV. One build runs in Chrome, Edge, Brave, Opera and Firefox. How it behaves: SPEC.md "Browser extension".

## Build and add it to a browser

```powershell
npm run extension
```

That fills `extension/dist`, pointed at the live site (addresses come from `mobile/config/app.json`). For a local server, set `$env:LUMIERE_SITE_URL = "http://localhost:3000"` first.

- **Chrome, Edge, Brave, Opera** (121 or newer): open `chrome://extensions`, turn on Developer mode, choose **Load unpacked** and pick `extension/dist`.
- **Firefox** (140 or newer): open `about:debugging#/runtime/this-firefox`, choose **Load Temporary Add-on** and pick `extension/dist/manifest.json`. Firefox removes it on restart until it's signed by Mozilla.
- **Safari:** needs a Mac with Xcode: `xcrun safari-web-extension-converter extension/dist`. Not tested.

## One-time setup

1. Deploy the website first: the extension needs `/api/v1/watching` and `/auth/extension`.
2. Supabase → Authentication → URL Configuration → Redirect URLs: add `https://<site>/auth/extension**` (skip if `https://<site>/**` is already there).

## How it's put together

- `src/content.ts` runs on the streaming sites and polls what's playing; `src/sites/` has one reader per site. When a site changes its page, its reader is the file to fix.
- `src/mark.ts` and `src/toast.ts`: the message on the page. `src/popup*.ts`: the toolbar button.
- `src/background.ts` answers the others. Only it holds the session (`src/account.ts`) and calls the app API. Streaming pages can only ask for the few things in `pageRequestSchema`.
- `build.mjs` also writes the manifest: bump `version` there for each release.
