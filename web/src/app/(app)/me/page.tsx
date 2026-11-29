"use client";

/**
 * /me (spec §5 Me, v6 free + rules-only): inset grouped settings. The baby
 * and siblings in one group (TT-27), food rules and units, cooking time and
 * daycare (TT-26/TT-10), reminders, foods learned from logs (TT-03), the
 * pediatrician summary and allergen order (TT-15), encrypted backup (TT-13),
 * About (free, rules-based, anonymous stats) with "Taking a break?", privacy
 * and reset. The exit survey (TT-25) also opens by itself after a week away.
 * The disclaimer footer lives in the (app) shell, so it is not repeated here.
 */

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { CoffeeIcon, InfoIcon } from "@phosphor-icons/react";
import { Button, PageHeader, Sheet, Skeleton } from "@/components/ds";
import { BackupCard } from "@/components/profile/backup-card";
import { ChildrenSwitcher } from "@/components/profile/children-switcher";
import { LearnedFoodsCard } from "@/components/profile/learned-foods";
import { PediatricianCard } from "@/components/profile/pediatrician-card";
import { PrivacyCard } from "@/components/profile/privacy-card";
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
      <Skeleton className="mt-3 h-6 w-28" />
      <Skeleton className="mt-3 h-[148px] w-full rounded-panel" />
      <Skeleton className="mt-8 h-6 w-32" />
      <Skeleton className="mt-3 h-[224px] w-full rounded-panel" />
    </div>
  );
}

function AboutSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="About TinyTable"
      footer={
        <Button block variant="secondary" onClick={onClose}>
          Done
        </Button>
      }
    >
      <div className="flex flex-col gap-4">
        <section>
          <h3 className="t-body-strong text-fg">Free for everyone</h3>
          <p className="t-callout mt-1 text-fg-muted">Every feature is available to every family. There&apos;s no account and nothing to buy.</p>
        </section>
        <section>
          <h3 className="t-body-strong text-fg">Built on safety rules</h3>
          <p className="t-callout mt-1 text-fg-muted">
            Meals are picked at random from recipes that pass the safety rules for your baby&apos;s age, your food rules and
            allergies. No AI writes or chooses them.
          </p>
        </section>
        <section>
          <h3 className="t-body-strong text-fg">Anonymous usage stats</h3>
          <p className="t-callout mt-1 text-fg-muted">
            We count which features get used, tied to a random device ID, to decide what to build next. Your baby&apos;s name,
            birthday, foods and notes never leave this device.
          </p>
          <Link href="/privacy" className="t-callout mt-2 inline-flex min-h-11 items-center font-semibold text-brand hover:underline">
            Read the privacy policy
          </Link>
        </section>
      </div>
    </Sheet>
  );
}

export default function MePage() {
  const { hydrated, state, lastSeenAt, lapse } = useApp();
  const router = useRouter();
  // The automatic exit-survey question shows once per visit, however it's closed.
  const [surveyDismissed, setSurveyDismissed] = useState(false);
  const [surveyRequested, setSurveyRequested] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const askExitSurvey = !surveyDismissed && shouldAskExitSurvey(lastSeenAt, localIsoDate(), lapse?.askedAt);

  useEffect(() => {
    if (hydrated && !state.profile) router.replace("/onboarding");
  }, [hydrated, state.profile, router]);

  if (!hydrated || !state.profile) return <MeSkeleton />;

  return (
    <div className="flex flex-col pb-8">
      <PageHeader title="Me" />

      <ChildrenSwitcher />

      <FoodRulesGroup />

      <TimeBudgetPicker />

      <DaycareSettings />

      <ReminderSettings />

      <LearnedFoodsCard />

      <PediatricianCard />

      <BackupCard />

      <GroupSection title="About">
        <SettingsRow
          icon={<InfoIcon size={18} />}
          label="About TinyTable"
          hint="Free, rules-based, anonymous stats"
          onClick={() => setAboutOpen(true)}
        />
        <SettingsRow
          icon={<CoffeeIcon size={18} />}
          label="Taking a break?"
          hint="Tell us what changed, or pause for a while. Nothing is deleted."
          onClick={() => setSurveyRequested(true)}
        />
      </GroupSection>

      <PrivacyCard />

      <AboutSheet open={aboutOpen} onClose={() => setAboutOpen(false)} />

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
