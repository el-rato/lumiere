/**
 * Builds the browser extension into extension/dist: one folder that Chrome, Edge, Brave, Opera and Firefox
 * all load. The site and Supabase addresses come from mobile/config/app.json, like the Android app;
 * LUMIERE_SITE_URL=http://localhost:3000 points a build at a local server.
 */
import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { build } from "esbuild";

const at = (path) => new URL(path, import.meta.url);
const config = JSON.parse(await readFile(at("../mobile/config/app.json"), "utf8"));
const site = new URL(process.env.LUMIERE_SITE_URL ?? config.SITE_URL).origin;

const manifest = {
  manifest_version: 3,
  name: "Lumiere",
  version: "1.0.0",
  description: "Keeps your Lumiere list up to date while you watch on Netflix, Prime Video, JioHotstar and Apple TV.",
  icons: { 192: "icon.png" },
  action: { default_popup: "popup.html", default_title: "Lumiere" },
  // Chrome and Edge run the service worker; Firefox and Safari can run the same file as a background script.
  background: { service_worker: "background.js", scripts: ["background.js"] },
  permissions: ["storage"],
  host_permissions: [`${new URL(site).protocol}//${new URL(site).hostname}/*`],
  content_scripts: [
    {
      matches: [
        "https://www.netflix.com/*",
        "https://*.primevideo.com/*",
        "https://www.amazon.in/gp/video/*",
        "https://www.amazon.com/gp/video/*",
        "https://www.hotstar.com/*",
        "https://tv.apple.com/*",
      ],
      js: ["content.js"],
    },
    { matches: [`${new URL(site).protocol}//${new URL(site).hostname}/auth/extension*`], js: ["connect.js"] },
  ],
  minimum_chrome_version: "121",
  browser_specific_settings: {
    gecko: {
      id: "extension@lumiere.app",
      strict_min_version: "140.0",
      data_collection_permissions: { required: ["authenticationInfo", "personallyIdentifyingInfo", "websiteContent"] },
    },
    gecko_android: { strict_min_version: "142.0" },
  },
};

const dist = at("dist/");
await rm(dist, { recursive: true, force: true });
await mkdir(dist, { recursive: true });
await Promise.all([
  build({
    absWorkingDir: import.meta.dirname,
    entryPoints: ["background", "content", "connect", "popup"].map((name) => `src/${name}.ts`),
    outdir: "dist",
    bundle: true,
    minify: true,
    format: "iife",
    target: ["chrome121", "firefox140", "safari17"],
    define: {
      SITE_URL: JSON.stringify(site),
      SUPABASE_URL: JSON.stringify(config.SUPABASE_URL),
      SUPABASE_KEY: JSON.stringify(config.SUPABASE_PUBLISHABLE_KEY),
    },
  }),
  writeFile(new URL("manifest.json", dist), JSON.stringify(manifest, null, 2)),
  cp(at("popup.html"), new URL("popup.html", dist)),
  cp(at("popup.css"), new URL("popup.css", dist)),
  cp(at("../public/icons/icon-192.png"), new URL("icon.png", dist)),
]);
console.log(`Built extension/dist for ${site}`);
