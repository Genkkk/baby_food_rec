"use client";

/**
 * /me (brief §4.7) — baby profile, what Pip learned, quick editors, Pro,
 * pediatrician summary and privacy. The disclaimer footer lives in the
 * (app) layout, so it is not repeated here.
 */

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { BabyCard } from "@/components/profile/baby-card";
import { LearnedFoodsCard } from "@/components/profile/learned-foods";
import { PediatricianCard } from "@/components/profile/pediatrician-card";
import { PrivacyCard } from "@/components/profile/privacy-card";
import { ProCard } from "@/components/profile/pro-card";
import { AllergiesCard, DietStyleCard, FeedingApproachCard, UnitsCard } from "@/components/profile/quick-editors";
import { Pip } from "@/components/pip/pip";
import { SectionTitle } from "@/components/ui/layout";
import { useApp } from "@/lib/app-state";

export default function MePage() {
  const { hydrated, state } = useApp();
  const router = useRouter();

  useEffect(() => {
    if (hydrated && !state.profile) router.replace("/onboarding");
  }, [hydrated, state.profile, router]);

  if (!hydrated || !state.profile) {
    return (
      <div className="flex min-h-[60dvh] items-center justify-center">
        <Pip mood="thinking" size={64} animated />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 pb-4">
      <h1 className="sr-only">Me</h1>

      <BabyCard />

      <SectionTitle>What Pip knows</SectionTitle>
      <LearnedFoodsCard />

      <SectionTitle>Food rules</SectionTitle>
      <div className="flex flex-col gap-4">
        <FeedingApproachCard />
        <DietStyleCard />
        <AllergiesCard />
        <UnitsCard />
      </div>

      <SectionTitle>Pro</SectionTitle>
      <ProCard />
      <PediatricianCard />

      <SectionTitle>Privacy</SectionTitle>
      <PrivacyCard />
    </div>
  );
}
