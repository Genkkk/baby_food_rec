import type { Metadata } from "next";
import { Geist, Geist_Mono, Instrument_Serif } from "next/font/google";
import { AppStateProvider } from "@/lib/app-state";
import "./globals.css";

const instrument = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
  variable: "--font-instrument",
});

const geist = Geist({
  subsets: ["latin"],
  variable: "--font-geist",
});

const geistMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-geist-mono",
});

export const metadata: Metadata = {
  title: {
    default: "TinyTable — meal plans for your baby's first foods, screened and cited",
    template: "%s · TinyTable",
  },
  description:
    'An AI meal-planning sidekick for starting solids: safety-screened daily plans, allergen scheduling, and pantry-first recipes. Grounded in AAP, NHS and FDA guidance.',
  keywords: [
    'baby food',
    'starting solids',
    'baby led weaning',
    'meal plan',
    'baby recipes',
    'allergen introduction',
  ],
  openGraph: {
    title: "TinyTable — your baby's first foods, planned",
    description:
      'Safety-screened daily meal plans, allergen scheduling, and pantry-first recipes for 6–24 months.',
    type: 'website',
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const fontClasses = [instrument.variable, geist.variable, geistMono.variable].join(" ");
  return (
    <html lang="en" className={fontClasses}>
      <body className="min-h-dvh flex flex-col">
        <div className="aurora" aria-hidden="true" />
        <div className="grid-void" aria-hidden="true" />
        <AppStateProvider>{children}</AppStateProvider>
      </body>
    </html>
  );
}