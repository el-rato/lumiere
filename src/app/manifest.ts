import type { MetadataRoute } from "next";

/** Web app manifest: lets phones and computers install Lumiere as an app (see /app and SPEC.md "Installable app"). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Lumiere",
    short_name: "Lumiere",
    description: "Track the movies and shows you watch, rate them, and find what to watch next.",
    start_url: "/?source=app",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#0a0a0a",
    theme_color: "#0a0a0a",
    categories: ["entertainment", "lifestyle"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "My List", url: "/my-list", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Discover", url: "/discover", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Rankings", url: "/rankings", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
