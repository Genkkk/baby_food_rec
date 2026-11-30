import type { Metadata, Viewport } from "next";
import { Geist, Outfit } from "next/font/google";
import { AppStateProvider } from "@/lib/app-state";
import { PwaRegister } from "@/components/pwa/pwa-register";
import { Analytics } from "@vercel/analytics/next";
import { AppOpenBeacon } from "@/components/analytics/app-open-beacon";
import { DsProviders } from "@/components/ds/providers";
import { SITE_URL } from "@/lib/site";
import "./globals.css";

// v5 "Daylight" type: Geist for reading and numbers, Outfit for headings.
const geist = Geist({ subsets: ["latin"], variable: "--font-geist", display: "swap" });
const outfit = Outfit({ subsets: ["latin"], weight: ["500", "600", "700"], variable: "--font-outfit", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "TinyTable: what's on your baby's table today?",
    template: "%s · TinyTable",
  },
  description:
    "Free baby meal plans for 6 to 24 months: safe, age-right recipes from trusted public-health sources, shuffled fresh each day, with how to make them and one-tap logging. Checked against AAP, NHS, FDA and WHO guidance.",
  keywords: ["baby food", "starting solids", "baby led weaning", "meal plan", "baby recipes", "allergen introduction"],
  openGraph: {
    title: "TinyTable: your baby's first foods, planned",
    description: "Today's menu, how to cook it, and how it went. Safe, age-right recipes picked fresh each day. Free, no account.",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#FBF6EE",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={geist.variable + " " + outfit.variable}>
      <head>
        <link rel="manifest" href="/manifest.webmanifest" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <meta name="apple-mobile-web-app-title" content="TinyTable" />
        <link rel="icon" href="/favicon.ico?v=2" sizes="48x48" />
        <link rel="icon" href="/icons/icon-192.png?v=2" type="image/png" sizes="192x192" />
        <link rel="apple-touch-icon" href="/icons/apple-touch-icon.png?v=2" />
      </head>
      <body className="min-h-dvh flex flex-col font-sans">
        <AppStateProvider>
          <DsProviders>
          <a href="#main" className="skip-link">Skip to content</a>
          {children}
          <PwaRegister />
          <AppOpenBeacon />
          {/* Vercel Web Analytics: cookieless page views; our track() events
              arrive here too as custom events (no-op off Vercel). */}
          <Analytics />
          </DsProviders>
        </AppStateProvider>
      </body>
    </html>
  );
}
