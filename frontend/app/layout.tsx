import type { Metadata, Viewport } from "next";
import { Inter, Noto_Sans_SC } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "@/lib/auth";

/*
 * Inter carries the Latin glyphs; Noto Sans SC carries Simplified Chinese.
 * Both expose a CSS variable consumed by the --font-sans token in globals.css.
 * Noto Sans SC is a large CJK font, so we disable preloading (the latin subset
 * would otherwise bloat the initial download) and let it swap in on demand.
 */
const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const notoSansSC = Noto_Sans_SC({
  subsets: ["latin"],
  variable: "--font-sc",
  display: "swap",
  preload: false,
  weight: ["400", "500", "700"],
});

export const metadata: Metadata = {
  title: {
    default: "宝宝辅食推荐",
    template: "%s · 宝宝辅食推荐",
  },
  description: "为 6–24 个月宝宝的妈妈提供贴心的辅食推荐。",
};

export const viewport: Viewport = {
  themeColor: "#FFFBF5",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="zh-CN"
      className={`${inter.variable} ${notoSansSC.variable} h-full antialiased`}
    >
      <body className="font-sans min-h-full flex flex-col">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
