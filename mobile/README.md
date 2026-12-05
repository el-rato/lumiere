# Lumiere for Android

A native Flutter app with every feature of the website: Home, Discover, Search, Rankings, My List with watchlists, title pages (status, score, +1, episode checkboxes, where to watch, cast, similar), profiles, and Settings (picture, banner, username, bio, email, password, privacy, region). It replaces the old Trusted Web Activity, with the same app id and signing key, so phones install it as an update.

- **App id:** `app.lumiere.android`. Permanent; changing it makes a different app.
- **Data:** the website's app API (`src/app/api/v1`), with the user's Supabase access token as `Authorization: Bearer`. The app never talks to the database or TMDB directly, so all the website's rules (permissions, rate limits, "never call TMDB on a page view") still apply in one place.
- **Sign-in:** Supabase Auth inside the app (Google, Discord, email link, optional password). Links come back to `https://<site>/auth/app`, which Android opens in the app (verified by `public/.well-known/assetlinks.json`), or which forwards to `app.lumiere.android://login-callback` when opened in a browser.
- **Build settings:** `config/app.json` (site address, Supabase URL and publishable key; all public by design). `config/local.json` points at a dev server on your computer from the Android emulator (`10.0.2.2:3000`); `config/usb.json` does the same from a phone on a USB cable (run `adb reverse tcp:3000 tcp:3000` first). Debug builds install as a separate app, "Lumiere Dev" (`app.lumiere.android.dev`), so they never replace the released one.

## One-time setup

1. Supabase → Authentication → URL Configuration → Redirect URLs: add `https://<site>/auth/app**` (skip if `https://<site>/**` is already there).
2. The signing key and GitHub secrets from the old app still work. For a new key: `./scripts/android-keystore.ps1`, then commit the fingerprint it writes to `public/.well-known/assetlinks.json` and deploy. **Back up `$HOME\lumiere-android\`**: updates must be signed with the same key.

## Running it

Needs Flutter (stable) and the Android SDK.

```powershell
cd mobile
flutter pub get
flutter run --dart-define-from-file=config/app.json      # against the live site
flutter run --dart-define-from-file=config/local.json    # against `npm run dev` on this computer (emulator)
flutter run --dart-define-from-file=config/usb.json      # same, from a phone over USB
```

`flutter analyze` and `flutter test` check the code.

## Releasing

Push a version tag; `.github/workflows/android.yml` builds, signs and publishes `Lumiere.apk` as a GitHub Release in a few minutes:

```powershell
git tag android-v2.0.1
git push origin android-v2.0.1
```

Or **Actions → Android app → Run workflow** with the version. Use a higher version each time. Pull requests that touch `mobile/` get an analyze + test + debug build.

The API is part of the website, so deploy the website first when a release needs a new endpoint. Keep old endpoints working for a while: people update the app later than the site.

## Moving to a new domain

Change `SITE_URL` in `config/app.json` and `lumiere.host` in `android/gradle.properties`, make sure the new domain serves the same `/.well-known/assetlinks.json`, add its `/auth/app` to Supabase's redirect URLs, and release.

## Play Store, later

`flutter build appbundle` makes the `.aab` Google Play wants. Play needs a developer account ($25 once) and Play App Signing; add Play's signing fingerprint to `assetlinks.json` alongside ours.
