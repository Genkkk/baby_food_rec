import type { Metadata, Viewport } from "next";
import { Baloo_2, Nunito } from "next/font/google";
import { AppStateProvider } from "@/lib/app-state";
import "./globals.css";

const baloo = Baloo_2({
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  variable: "--font-baloo",
  display: "swap",
});

const nunito = Nunito({
  subsets: ["latin"],
  weight: ["400", "600", "700", "800"],
  variable: "--font-nunito",
  display: "swap",
});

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
  themeColor: "#FFF9F0",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={baloo.variable + " " + nunito.variable}>
      <body className="min-h-dvh flex flex-col font-body">
        <AppStateProvider>
          <a href="#main" className="skip-link">Skip to content</a>
          {children}
        </AppStateProvider>
      </body>
    </html>
  );
}
