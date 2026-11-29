"use client";

/**
 * /me = Settings (v6 simplification plan). Not a tab: reached from the baby
 * chip (with gear) in the header and sidebar. Order: Baby (profile, siblings,
 * food rules incl. allergies, allergen order, foods to skip, cooking time,
 * units; foods learned from logs once there are some) -> Reminders ->
 * Daycare -> Data (pediatrician summary, backup/restore, data requests,
 * clear) -> About (about, privacy policy, taking a break). The exit survey
 * (TT-25) is only offered from About and before clearing data. The
 * disclaimer footer lives in the (app) shell.
 */

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { CoffeeIcon, InfoIcon, LockSimpleIcon } from "@phosphor-icons/react";
import { Button, PageHeader, Sheet, Skeleton } from "@/components/ds";
import { BACKUP_FOOTER, BackupRows } from "@/components/profile/backup-card";
import { ChildrenSwitcher } from "@/components/profile/children-switcher";
import { PediatricianSummaryRow } from "@/components/profile/pediatrician-card";
import { ClearDataRow, DataRequestsRow } from "@/components/profile/privacy-card";
import { LearnedFoodsCard } from "@/components/profile/learned-foods";
import { FoodRulesGroup } from "@/components/profile/quick-editors";
import { GroupSection, SettingsRow } from "@/components/profile/settings-row";
import { DaycareSettings } from "@/components/daycare/daycare-settings";
import { ReminderSettings } from "@/components/pwa/reminder-settings";
import { ExitSurvey } from "@/components/habit/exit-survey";
import { useApp } from "@/lib/app-state";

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

export default function SettingsPage() {
  const { hydrated, state } = useApp();
  const router = useRouter();
  const [surveyOpen, setSurveyOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);

  useEffect(() => {
    if (hydrated && !state.profile) router.replace("/onboarding");
  }, [hydrated, state.profile, router]);

  if (!hydrated || !state.profile) return <MeSkeleton />;

  return (
    <div className="flex flex-col pb-8">
      <PageHeader title="Settings" />

      {/* Baby: profile + siblings, then the food rules that refine the plan. */}
      <ChildrenSwitcher />
      <FoodRulesGroup />
      <LearnedFoodsCard />

      <ReminderSettings />

      <DaycareSettings />

      <GroupSection title="Data" footer={BACKUP_FOOTER}>
        <PediatricianSummaryRow />
        <BackupRows />
        <DataRequestsRow />
        <ClearDataRow onTakeBreak={() => setSurveyOpen(true)} />
      </GroupSection>

      <GroupSection title="About">
        <SettingsRow
          icon={<InfoIcon size={18} />}
          label="About TinyTable"
          hint="Free, rules-based, anonymous stats"
          onClick={() => setAboutOpen(true)}
        />
        <SettingsRow icon={<LockSimpleIcon size={18} />} label="Privacy policy" href="/privacy" />
        <SettingsRow
          icon={<CoffeeIcon size={18} />}
          label="Taking a break?"
          hint="Tell us what changed, or pause for a while. Nothing is deleted."
          onClick={() => setSurveyOpen(true)}
        />
      </GroupSection>

      <AboutSheet open={aboutOpen} onClose={() => setAboutOpen(false)} />

      {/* Offered only from About and before clearing data; never opens on its own. */}
      <ExitSurvey open={surveyOpen} onClose={() => setSurveyOpen(false)} />
    </div>
  );
}
