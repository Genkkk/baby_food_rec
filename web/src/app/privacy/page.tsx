import type { Metadata } from "next";
import Link from "next/link";
import { PRIVACY_SECTIONS, PrivacyPolicy } from "@/components/legal/privacy-policy";
import { PublicFooter, PublicHeader } from "@/components/landing/public-header";

export const metadata: Metadata = {
  title: "Privacy policy",
  description:
    "TinyTable keeps your baby's data on your phone. No account, no cookies, no ads, cookieless analytics. Read exactly what leaves the device and why.",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
  return (
    <div className="flex min-h-dvh flex-col bg-canvas">
      <PublicHeader links={[{ href: "/explore", label: "Food guides", mobile: true }]} />
      <main id="main" className="mx-auto w-full max-w-[1120px] flex-1 px-5 pb-16 pt-8 md:px-8 md:pt-12">
        <div className="max-w-[68ch]">
          <p className="t-footnote text-fg-subtle">Your baby, your phone</p>
          <h1 className="t-display mt-1.5 text-fg">Privacy policy</h1>
        </div>
        <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,68ch)_240px] lg:justify-between">
          <PrivacyPolicy />
          <nav aria-label="On this page" className="hidden lg:block">
            <div className="lg:sticky lg:top-24">
              <p className="t-footnote font-semibold text-fg">On this page</p>
              <ol className="mt-2 flex flex-col">
                {PRIVACY_SECTIONS.map((s, i) => (
                  <li key={s.id}>
                    <Link
                      href={"#" + s.id}
                      className="t-footnote -mx-2 flex min-h-9 items-center gap-2 rounded-control px-2 text-fg-muted hover:bg-fg/[0.04] hover:text-fg"
                    >
                      <span className="tabular w-5 shrink-0 text-fg-subtle">{i + 1}.</span>
                      {s.title}
                    </Link>
                  </li>
                ))}
              </ol>
            </div>
          </nav>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
