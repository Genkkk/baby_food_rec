import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Figtree, Geist, Outfit } from "next/font/google";
import { AppStateProvider } from "@/lib/app-state";
import { PwaRegister } from "@/components/pwa/pwa-register";
import { Analytics } from "@vercel/analytics/next";
import { DsProviders } from "@/components/ds/providers";
import "./globals.css";

// v4 type: a characterful grotesque for display, a friendly humanist sans for reading.
const bricolage = Bricolage_Grotesque({
  subsets: ["latin"],
  variable: "--font-bricolage",
  display: "swap",
});

const figtree = Figtree({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-figtree",
  display: "swap",
});

// v5 "Daylight" type: Geist for reading and numbers, Outfit for headings.
const geist = Geist({ subsets: ["latin"], variable: "--font-geist", display: "swap" });
const outfit = Outfit({ subsets: ["latin"], weight: ["500", "600", "700"], variable: "--font-outfit", display: "swap" });

export const metadata: Metadata = {
  title: {
    default: "TinyTable: what's on your baby's table today?",
    template: "%s · TinyTable",
  },
  description:
    "Pip plans today's baby meals (6–24 months), shows you how to make them, and remembers how eating went — safety-screened on AAP, NHS, FDA and WHO guidance.",
  keywords: ["baby food", "starting solids", "baby led weaning", "meal plan", "baby recipes", "allergen introduction"],
  openGraph: {
    title: "TinyTable — your baby's first foods, planned",
    description: "Today's menu, how to cook it, and how it went — planned by Pip, screened by pediatric rules.",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#F5F6F3",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={[bricolage.variable, figtree.variable, geist.variable, outfit.variable].join(" ")}>
      <head>
        <link rel="manifest" href="/manifest.webmanifest" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <meta name="apple-mobile-web-app-title" content="TinyTable" />
        <link rel="apple-touch-icon" href="/icons/apple-touch-icon.png" />
      </head>
      <body className="min-h-dvh flex flex-col font-sans">
        <AppStateProvider>
          <DsProviders>
          <a href="#main" className="skip-link">Skip to content</a>
          {children}
          <PwaRegister />
          {/* Vercel Web Analytics: cookieless page views; our track() events
              arrive here too as custom events (no-op off Vercel). */}
          <Analytics />
          </DsProviders>
        </AppStateProvider>
      </body>
    </html>
  );
}
