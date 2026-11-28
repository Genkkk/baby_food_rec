"use client";

/**
 * /me (spec §5 Me): inset grouped settings. Pro status at the top, then the
 * baby and siblings (TT-27), food rules and units, cooking time and daycare
 * (TT-26/TT-10), reminders, what Pip learned (TT-03), the pediatrician
 * summary and allergen order (TT-15), encrypted backup (TT-13), privacy and
 * reset. The exit survey (TT-25) opens by itself after a week away and is
 * also reachable from "Taking a break?". The disclaimer footer lives in the
 * (app) shell, so it is not repeated here.
 */

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CoffeeIcon } from "@phosphor-icons/react";
import { PageHeader, Skeleton } from "@/components/ds";
import { BabyCard } from "@/components/profile/baby-card";
import { BackupCard } from "@/components/profile/backup-card";
import { ChildrenSwitcher } from "@/components/profile/children-switcher";
import { LearnedFoodsCard } from "@/components/profile/learned-foods";
import { PediatricianCard } from "@/components/profile/pediatrician-card";
import { PrivacyCard } from "@/components/profile/privacy-card";
import { ProCard } from "@/components/profile/pro-card";
import { FoodRulesGroup } from "@/components/profile/quick-editors";
import { GroupSection, SettingsRow } from "@/components/profile/settings-row";
import { DaycareSettings } from "@/components/daycare/daycare-settings";
import { TimeBudgetPicker } from "@/components/daycare/time-budget";
import { ReminderSettings } from "@/components/pwa/reminder-settings";
import { ExitSurvey, shouldAskExitSurvey } from "@/components/habit/exit-survey";
import { useApp } from "@/lib/app-state";
import { localIsoDate } from "@/lib/domain/tracking";

function MeSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading your settings" className="flex flex-col">
      <Skeleton className="mb-5 mt-2 h-9 w-24" />
      <Skeleton className="h-[148px] w-full rounded-panel" />
      <Skeleton className="mt-6 h-[168px] w-full rounded-panel" />
      <Skeleton className="mt-8 h-6 w-32" />
      <Skeleton className="mt-3 h-[224px] w-full rounded-panel" />
    </div>
  );
}

export default function MePage() {
  const { hydrated, state, lastSeenAt, lapse } = useApp();
  const router = useRouter();
  // The automatic exit-survey question shows once per visit, however it's closed.
  const [surveyDismissed, setSurveyDismissed] = useState(false);
  const [surveyRequested, setSurveyRequested] = useState(false);
  const askExitSurvey = !surveyDismissed && shouldAskExitSurvey(lastSeenAt, localIsoDate(), lapse?.askedAt);

  useEffect(() => {
    if (hydrated && !state.profile) router.replace("/onboarding");
  }, [hydrated, state.profile, router]);

  if (!hydrated || !state.profile) return <MeSkeleton />;

  return (
    <div className="flex flex-col pb-4">
      <PageHeader title="Me" />

      <ProCard />

      <div className="mt-6">
        <BabyCard />
      </div>

      <ChildrenSwitcher />

      <FoodRulesGroup />

      <TimeBudgetPicker />

      <DaycareSettings />

      <ReminderSettings />

      <LearnedFoodsCard />

      <PediatricianCard />

      <BackupCard />

      <GroupSection title="Feedback">
        <SettingsRow
          icon={<CoffeeIcon size={18} />}
          label="Taking a break?"
          hint="Tell us what changed, or pause for a while. Nothing is deleted."
          onClick={() => setSurveyRequested(true)}
        />
      </GroupSection>

      <PrivacyCard />

      <ExitSurvey
        open={askExitSurvey || surveyRequested}
        onClose={() => {
          setSurveyDismissed(true);
          setSurveyRequested(false);
        }}
      />
    </div>
  );
}
