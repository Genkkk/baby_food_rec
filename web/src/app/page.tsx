import type { Metadata } from "next";
import { LandingClient } from "@/components/landing/landing-client";
import { LANDING_FAQS, faqJsonLd } from "@/components/landing/faq";

/**
 * Landing (TT-18) — a server wrapper so the FAQ ships as FAQPage JSON-LD in
 * the served HTML; the interactive page lives in LandingClient.
 */

export const metadata: Metadata = {
  title: "TinyTable — what's on your baby's table today?",
  description:
    "Pip plans your baby's first meals (6–24 months), shows you how to make them, and remembers how eating went — safety-screened on AAP, NHS, FDA and WHO guidance. Ask \u201ccan baby eat…?\u201d right on this page.",
  alternates: { canonical: "/" },
};

export default function LandingPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: faqJsonLd(LANDING_FAQS) }}
      />
      <LandingClient />
    </>
  );
}
