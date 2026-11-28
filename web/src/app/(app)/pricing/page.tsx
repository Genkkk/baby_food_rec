"use client";

/**
 * /pricing: the full-page home of the same paywall panel that ships as a
 * sheet anywhere else (brief §4.9/§9), plus the honest Free-vs-Pro table.
 */

import { useRouter } from "next/navigation";
import { Pip } from "@/components/pip/pip";
import { PaywallPanel } from "@/components/pricing/paywall";
import { PricingTable } from "@/components/pricing/pricing-table";
import { PageTitle, SectionTitle } from "@/components/ui/layout";
import { useApp } from "@/lib/app-state";

export default function PricingPage() {
  const { hydrated } = useApp();
  const router = useRouter();

  if (!hydrated) {
    return (
      <div className="flex min-h-[60dvh] items-center justify-center">
        <Pip mood="thinking" size={64} animated />
      </div>
    );
  }

  return (
    <div className="flex flex-col pb-4">
      <PageTitle
        kicker="Pricing"
        sub="The daily plan, the library, the tracker and every safety check stay free. Pro is for the busy extras."
      >
        TinyTable Pro
      </PageTitle>

      <div className="rounded-sheet bg-paper p-5 shadow-card">
        <PaywallPanel onDone={() => router.push("/today")} />
      </div>

      <SectionTitle>Free vs Pro</SectionTitle>
      <PricingTable />
    </div>
  );
}
