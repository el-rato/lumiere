import type { Metadata, Viewport } from "next";
import { Playfair_Display, Plus_Jakarta_Sans } from "next/font/google";
import { AppRegistration } from "@/components/app-registration";
import { MobileTabBar } from "@/components/mobile-tab-bar";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
});

const playfair = Playfair_Display({
  variable: "--font-playfair",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: { default: "Lumiere", template: "%s · Lumiere" },
  description: "Track the movies and shows you watch, rate them, and find what to watch next.",
  // Google Search Console ownership check for the OAuth consent screen's homepage.
  verification: { google: "yn5TsrN3ZrjAwTc39KhVj2oTKxuZj1_CUXSbK0bD9yc" },
  // Installed app on iPhone/iPad ("Add to Home Screen"); the manifest (app/manifest.ts) covers everything else.
  appleWebApp: { capable: true, title: "Lumiere", statusBarStyle: "black" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#0a0a0a" },
    { media: "(prefers-color-scheme: light)", color: "#efece6" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${jakarta.variable} ${playfair.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-accent focus:px-3 focus:py-2 focus:text-accent-ink"
        >
          Skip to content
        </a>
        <SiteHeader />
        <main id="main" className="mx-auto w-full max-w-7xl flex-1 px-4 pt-6 pb-12 sm:px-6">
          {children}
        </main>
        <SiteFooter />
        <MobileTabBar />
        <AppRegistration />
      </body>
    </html>
  );
}
