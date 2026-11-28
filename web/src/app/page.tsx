import type { Metadata } from "next";
import { LandingClient } from "@/components/landing/landing-client";
import { LandingPage } from "@/components/landing/landing-page";
import { LANDING_FAQS, faqJsonLd } from "@/components/landing/faq";

/**
 * Landing (TT-18). Server-rendered so search engines get the full page and
 * the FAQ as FAQPage JSON-LD; LandingClient only redirects returning parents
 * to /today once storage hydrates.
 */

export const metadata: Metadata = {
  title: { absolute: "TinyTable: what's on your baby's table today?" },
  description:
    "Today's meals for your 6 to 24 month old, how to make them, and one-tap logging. Safety-screened on AAP, NHS, FDA and WHO guidance. Ask \u201ccan my baby eat\u201d right on this page.",
  alternates: { canonical: "/" },
};

export default function Landing() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: faqJsonLd(LANDING_FAQS) }} />
      <LandingClient>
        <LandingPage />
      </LandingClient>
    </>
  );
}
