import type { Metadata } from "next";
import { Nunito_Sans, IBM_Plex_Mono } from "next/font/google";
import { AppStateProvider } from "@/lib/app-state";
import "./globals.css";

const nunito = Nunito_Sans({
  subsets: ["latin"],
  variable: "--font-nunito",
});

const plexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-nunito-mono",
});

export const metadata: Metadata = {
  title: {
    default: "TinyTable: daily meal plans for your baby's first foods",
    template: "%s, TinyTable",
  },
  description:
    "Safety-screened daily meal plans, allergen scheduling, and pantry-first recipes for babies from 6 to 24 months. Built on AAP, NHS and FDA guidance.",
  keywords: ["baby food", "starting solids", "baby led weaning", "meal plan", "baby recipes", "allergen introduction"],
  openGraph: {
    title: "TinyTable: your baby's first foods, planned",
    description: "Safety-screened daily meal plans, allergen scheduling, and pantry-first recipes for 6 to 24 months.",
    type: "website",
  },
  themeColor: "#faf8f4",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const fontClasses = nunito.variable + " " + plexMono.variable;
  return (
    <html lang="en" className={fontClasses}>
      <body className="min-h-dvh flex flex-col">
        <AppStateProvider>
          <a href="#main" className="skip-link no-print">Skip to content</a>
          {children}
        </AppStateProvider>
      </body>
    </html>
  );
}
