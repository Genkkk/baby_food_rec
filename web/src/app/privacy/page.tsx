import type { Metadata } from "next";
import { PrivacyPolicy } from "@/components/legal/privacy-policy";
import Link from "next/link";
import { Logo } from "@/components/pip/logo";
import { ButtonLink } from "@/components/ui/button-link";

export const metadata: Metadata = {
  title: "Privacy policy",
  description:
    "TinyTable keeps your baby's data on your phone. No account, no cookies, no ads, cookieless analytics. Read exactly what leaves the device and why.",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
  return (
    <div className="mx-auto w-full max-w-3xl px-5 pb-16">
      <header className="flex h-16 items-center justify-between">
        <Link href="/" aria-label="TinyTable home" className="inline-flex min-h-11 items-center">
          <Logo />
        </Link>
      </header>
      <main id="main">
      <div className="pb-8 pt-8">
        <p className="kicker text-peach-deep">Your baby, your phone</p>
        <h1 className="mt-2 font-display text-[clamp(40px,11vw,64px)] font-extrabold leading-[0.95] tracking-[-0.035em] text-cocoa">
          Privacy policy
        </h1>
      </div>
      <PrivacyPolicy />
      <div className="mt-12 flex flex-wrap gap-2">
        <ButtonLink href="/" variant="ink">Back to TinyTable</ButtonLink>
      </div>
      </main>
    </div>
  );
}
