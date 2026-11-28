"use client";

/**
 * /pricing: the full-page home of the paywall panel that ships as a sheet
 * everywhere else (brief §4.9/§9), the honest Free vs Pro table, and the
 * three things a careful parent checks before paying.
 */

import { ArrowCounterClockwiseIcon, LockKeyIcon, ShieldCheckIcon } from "@phosphor-icons/react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Callout, List, ListItem, PageHeader, Panel, Section, SectionHeader, Skeleton } from "@/components/ds";
import { PaywallPanel } from "@/components/pricing/paywall";
import { PricingTable } from "@/components/pricing/pricing-table";
import { useApp } from "@/lib/app-state";

export default function PricingPage() {
  const { hydrated } = useApp();
  const router = useRouter();
  const [returnedFromStripe, setReturnedFromStripe] = useState(false);

  useEffect(() => {
    setReturnedFromStripe(new URLSearchParams(window.location.search).has("session_id"));
  }, []);

  return (
    <div className="pb-8">
      <PageHeader
        overline="Plans"
        title="TinyTable Pro"
        subtitle="The daily plan, the library, the tracker and every safety check stay free. Pro is for the busy extras."
      />

      {returnedFromStripe ? (
        <Callout tone="safe" title="Thanks, your trial is confirmed" className="mb-5">
          Pro turns on as soon as Stripe lets us know, usually within a minute.
        </Callout>
      ) : null}

      <Panel className="md:p-6">
        {hydrated ? (
          <PaywallPanel onDone={() => router.push("/today")} />
        ) : (
          <div aria-busy="true" aria-label="Loading plans" className="flex flex-col gap-4">
            <Skeleton className="h-6 w-3/4" />
            <Skeleton className="h-28 w-full" />
            <div className="grid grid-cols-2 gap-2.5">
              <Skeleton className="h-[132px] rounded-panel" />
              <Skeleton className="h-[132px] rounded-panel" />
            </div>
            <Skeleton className="h-[52px] rounded-full" />
          </div>
        )}
      </Panel>

      <Section aria-labelledby="compare-title">
        <SectionHeader id="compare-title" title="Free and Pro, side by side" />
        <PricingTable />
      </Section>

      <Section aria-labelledby="good-to-know-title">
        <SectionHeader id="good-to-know-title" title="Good to know" />
        <List>
          <ListItem
            leading={<ArrowCounterClockwiseIcon size={22} aria-hidden />}
            title="Cancel anytime"
            subtitle="No charge if you cancel during the 7-day free trial."
          />
          <ListItem
            leading={<ShieldCheckIcon size={22} aria-hidden />}
            title="Safety is never paywalled"
            subtitle="Every recipe on every plan is screened against the same pediatric rules."
          />
          <ListItem
            href="/privacy"
            leading={<LockKeyIcon size={22} aria-hidden />}
            title="Your baby's data stays on your phone"
            subtitle="Payments go through Stripe. We never see card numbers."
          />
        </List>
      </Section>
    </div>
  );
}
