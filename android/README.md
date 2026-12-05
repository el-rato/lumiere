# Lumiere for Android

A small Android app (a **Trusted Web Activity**) that opens the live site full screen in the phone's Chrome engine. It has no code of its own: every feature comes from the website, so it rarely needs a new build.

- Site it opens: `lumiere.host` in [gradle.properties](gradle.properties).
- App id: `app.lumiere.android`. Permanent; changing it makes a different app.
- Built and signed in the cloud by [.github/workflows/android.yml](../.github/workflows/android.yml) and published as a GitHub Release with the file `Lumiere.apk`. The **Download for Android** button on `/app` links to `releases/latest/download/Lumiere.apk`, so a new release reaches everyone at once.

## One-time setup

1. Create the signing key and save it as GitHub secrets (needs Git for Windows and a signed-in `gh`):

   ```powershell
   ./scripts/android-keystore.ps1
   ```

   It writes the key to `$HOME\lumiere-android\`. **Back that folder up.** Updates must be signed with the same key, or people have to uninstall the app before they can install the new one.
2. Commit `public/.well-known/assetlinks.json` (the script filled in the key's fingerprint) and deploy. This proves to Android that the site owns the app, which hides the browser bar. Check it at `https://<host>/.well-known/assetlinks.json`.
3. Release (below).

## Releasing

Push a version tag; the workflow builds, signs and publishes the release in a few minutes:

```powershell
git tag android-v1.0.1
git push origin android-v1.0.1
```

Or, once the workflow is on `main`: **Actions → Android app → Run workflow** and type the version. Use a higher version each time.

## Moving to a new domain

Change `lumiere.host` in `gradle.properties`, make sure the new domain serves the same `/.well-known/assetlinks.json`, and run the workflow. Phones need the new APK to open the new address.

## Play Store, later

The same project can produce an `.aab` for Google Play (`gradle bundleRelease`). Play needs a developer account ($25 once) and Play App Signing; add Play's signing fingerprint to `assetlinks.json` alongside ours.
