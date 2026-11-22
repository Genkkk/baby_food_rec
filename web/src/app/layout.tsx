import type { Metadata } from "next";
import { Fraunces, Karla } from "next/font/google";
import { AppStateProvider } from "@/lib/app-state";
import "./globals.css";

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  axes: ["SOFT", "WONK", "opsz"],
});

const karla = Karla({
  subsets: ["latin"],
  variable: "--font-karla",
});

export const metadata: Metadata = {
  title: {
    default: "TinyTable — Daily meal plans for your baby's first foods",
    template: "%s · TinyTable",
  },
  description:
    "An AI meal-planning sidekick for starting solids: safety-screened daily plans, allergen scheduling, and pantry-first recipes. Grounded in AAP, NHS and FDA guidance.",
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
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const fontClasses = fraunces.variable + " " + karla.variable;
  return (
    <html lang="en" className={fontClasses}>
      <body className="grain min-h-dvh flex flex-col">
        <AppStateProvider>{children}</AppStateProvider>
      </body>
    </html>
  );
}
