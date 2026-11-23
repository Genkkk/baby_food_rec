import type { Metadata } from "next";
import { Nunito, Quicksand } from "next/font/google";
import { AppStateProvider } from "@/lib/app-state";
import "./globals.css";

const quicksand = Quicksand({
  subsets: ["latin"],
  variable: "--font-quicksand",
});

const nunito = Nunito({
  subsets: ["latin"],
  variable: "--font-nunito",
});

export const metadata: Metadata = {
  title: {
    default: "TinyTable — daily meal plans for your baby's first foods",
    template: "%s · TinyTable",
  },
  description:
    "A warm meal-planning companion for starting solids: safety-screened daily plans, allergen scheduling, and pantry-first recipes. Grounded in AAP, NHS and FDA guidance.",
  keywords: [
    "baby food",
    "starting solids",
    "baby led weaning",
    "meal plan",
    "baby recipes",
    "allergen introduction",
  ],
  openGraph: {
    title: "TinyTable — your baby's first foods, planned",
    description:
      "Safety-screened daily meal plans, allergen scheduling, and pantry-first recipes for 6–24 months.",
    type: "website",
  },
  themeColor: "#fbf7f0",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const fontClasses = quicksand.variable + " " + nunito.variable;
  return (
    <html lang="en" className={fontClasses}>
      <body className="grain min-h-dvh flex flex-col">
        <div className="sunlight" aria-hidden="true" />
        <AppStateProvider>
          <a href="#main" className="skip-link no-print">Skip to content</a>
          {children}
        </AppStateProvider>
      </body>
    </html>
  );
}
