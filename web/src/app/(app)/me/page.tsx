"use client";

/**
 * /me (brief §4.7 + Part C backlog) — baby profile, siblings (TT-27), daycare
 * & time budget (TT-10/TT-26), reminders, what Pip learned, quick editors,
 * encrypted backup (TT-13), exit survey (TT-25), Pro (TT-14) and privacy.
 * The disclaimer footer lives in the (app) layout, so it is not repeated here.
 */

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { BabyCard } from "@/components/profile/baby-card";
import { BackupCard } from "@/components/profile/backup-card";
import { ChildrenSwitcher } from "@/components/profile/children-switcher";
import { LearnedFoodsCard } from "@/components/profile/learned-foods";
import { PediatricianCard } from "@/components/profile/pediatrician-card";
import { PrivacyCard } from "@/components/profile/privacy-card";
import { ProCard } from "@/components/profile/pro-card";
import { FoodRulesGroup } from "@/components/profile/quick-editors";
import { DaycareSettings } from "@/components/daycare/daycare-settings";
import { TimeBudgetPicker } from "@/components/daycare/time-budget";
import { ReminderSettings } from "@/components/pwa/reminder-settings";
import { ExitSurvey, shouldAskExitSurvey } from "@/components/habit/exit-survey";
import { Pip } from "@/components/pip/pip";
import { PageTitle } from "@/components/ui/layout";
import { useApp } from "@/lib/app-state";
import { localIsoDate } from "@/lib/domain/tracking";

export default function MePage() {
  const { hydrated, state, lastSeenAt, lapse } = useApp();
  const router = useRouter();
  // One exit-survey question per visit, no matter how it's closed.
  const [surveyDismissed, setSurveyDismissed] = useState(false);
  const askExitSurvey = !surveyDismissed && shouldAskExitSurvey(lastSeenAt, localIsoDate(), lapse?.askedAt);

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
    <div className="flex flex-col pb-4">
      <PageTitle>Me</PageTitle>

      <BabyCard />

      <div className="mt-8">
        <ChildrenSwitcher />
      </div>

      <FoodRulesGroup />

      <section aria-labelledby="me-routines" className="mt-8">
        <h2 id="me-routines" className="mb-2 px-1 font-display text-[20px] font-bold leading-tight text-cocoa">
          Daycare &amp; routines
        </h2>
        <div className="flex flex-col gap-3">
          <TimeBudgetPicker />
          <DaycareSettings />
        </div>
      </section>

      <div className="mt-8">
        <ReminderSettings />
      </div>

      <div className="mt-8">
        <LearnedFoodsCard />
      </div>

      <ProCard />

      <div className="mt-8">
        <PediatricianCard />
      </div>

      <div className="mt-8">
        <BackupCard />
      </div>

      <ExitSurvey open={askExitSurvey} onClose={() => setSurveyDismissed(true)} />

      <div className="mt-8">
        <PrivacyCard />
      </div>
    </div>
  );
}
