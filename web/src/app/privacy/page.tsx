import type { Metadata } from "next";
import { PrivacyPolicy } from "@/components/legal/privacy-policy";
import { ButtonLink } from "@/components/ui/button-link";

export const metadata: Metadata = {
  title: "Privacy policy",
  description:
    "TinyTable keeps your baby's data on your phone. No account, no cookies, no ads, cookieless analytics. Read exactly what leaves the device and why.",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 pb-16 pt-8">
      <header>
        <p className="text-[13px] font-bold uppercase tracking-wide text-cocoa-faint">TinyTable</p>
        <h1 className="mt-1 font-display text-[32px] font-extrabold leading-tight tracking-tight text-cocoa">
          Privacy policy
        </h1>
      </header>
      <PrivacyPolicy />
      <div className="mt-10 flex flex-wrap gap-2">
        <ButtonLink href="/" variant="secondary">Back to TinyTable</ButtonLink>
      </div>
    </div>
  );
}
