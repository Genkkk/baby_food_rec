"use client";

/**
 * /pricing — the full-page home of the same paywall panel that ships as a
 * sheet anywhere else (brief §4.9/§9), plus the honest Free-vs-Pro table.
 */

import { useRouter } from "next/navigation";
import { Pip } from "@/components/pip/pip";
import { PaywallPanel } from "@/components/pricing/paywall";
import { PricingTable } from "@/components/pricing/pricing-table";
import { SectionTitle } from "@/components/ui/layout";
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
    <div className="flex flex-col gap-4 pb-4">
      <h1 className="sr-only">Pricing</h1>
      <div>
        <h2 className="font-display text-[24px] font-extrabold leading-tight tracking-tight text-cocoa">
          TinyTable Pro
        </h2>
        <p className="mt-1 text-[13px] leading-relaxed text-cocoa-soft">
          The daily plan, the library, the tracker and every safety check stay free. Pro is for
          the busy extras.
        </p>
      </div>

      <PaywallPanel onDone={() => router.push("/today")} />

      <SectionTitle>Free vs Pro</SectionTitle>
      <PricingTable />
    </div>
  );
}
