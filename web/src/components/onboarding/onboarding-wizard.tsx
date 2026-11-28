"use client";

/**
 * The 3-step Pip-led onboarding wizard (brief §4.8). One question per screen,
 * skippable except birthday + consent. Under-4-months babies get the readiness
 * education screen instead of a plan; the profile is still saved so /today can
 * show its own education state.
 */

import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Pip } from "@/components/pip/pip";
import { Button, IconButton } from "@/components/ui/button";
import { SourceLine } from "@/components/source-badge";
import { useApp } from "@/lib/app-state";
import { ageInMonths } from "@/lib/domain/stages";
import type { BabyProfile } from "@/lib/domain/types";
import { BabyBasicsFields, EMPTY_BABY_BASICS, validateBirthDate, type BabyBasics } from "./baby-basics";
import { ConsentCheck } from "./consent-check";
import { DEFAULT_FOOD_RULES, FoodRulesFields, type FoodRules } from "./food-rules";
import { UnitsPicker } from "./units-picker";

const STEP_TITLES = ["Who's at the table?", "Any food rules?", "Units + consent"] as const;

const READINESS_SIGNS = [
  "Sits with support",
  "Holds their head up steady",
  "Watches your plate with interest",
  "Lost the tongue-push reflex",
];

export function OnboardingWizard() {
  const router = useRouter();
  const { hydrated, state, setProfile, acceptConsent } = useApp();

  const [step, setStep] = useState(0);
  const [showEducation, setShowEducation] = useState(false);
  const [attempted, setAttempted] = useState(false);
  const [basics, setBasics] = useState<BabyBasics>(EMPTY_BABY_BASICS);
  const [rules, setRules] = useState<FoodRules>(DEFAULT_FOOD_RULES);
  const [units, setUnits] = useState<BabyProfile["units"]>("us");
  const [consent, setConsent] = useState(false);

  // Already onboarded? Straight to the table.
  useEffect(() => {
    if (hydrated && state.profile) router.replace("/today");
  }, [hydrated, state.profile, router]);

  const birthError = validateBirthDate(basics.birthDate);
  const step1Valid = birthError === null;

  function nextFromStep1() {
    setAttempted(true);
    if (birthError !== null) return;
    if (ageInMonths(basics.birthDate) < 4) {
      setShowEducation(true);
    } else {
      setStep(1);
    }
  }

  function finish() {
    const profile: BabyProfile = {
      name: basics.name.trim() || "Little one",
      birthDate: basics.birthDate,
      feedingApproach: rules.feedingApproach,
      dietStyle: rules.dietStyle,
      allergenAvoid: rules.allergenAvoid,
      dislikedFoodIds: [],
      likedFoodIds: [],
      units,
    };
    setProfile(profile);
    acceptConsent();
    router.push("/today");
  }

  if (!hydrated || state.profile) {
    return (
      <div className="flex min-h-dvh items-center justify-center">
        <Pip mood="thinking" size={64} animated />
      </div>
    );
  }

  if (showEducation) {
    return (
      <Frame
        step={0}
        onBack={() => setShowEducation(false)}
        pip={<>Milk is the whole menu right now, and that&apos;s exactly right.</>}
        mood="happy"
        title="Not quite at the table yet"
        footer={
          <>
            <Button size="lg" full disabled={!consent} onClick={finish}>
              {consent ? "Finish" : "I agree"}
            </Button>
            <Button variant="ghost" onClick={() => setShowEducation(false)}>
              Change birthday
            </Button>
          </>
        }
      >
        <p className="text-[16px] leading-relaxed text-cocoa-soft">
          Most babies start first foods around 6 months, when a few readiness signs show up together:
        </p>
        <ol className="mt-5 overflow-hidden rounded-card bg-paper shadow-card">
          {READINESS_SIGNS.map((sign, i) => (
            <li key={sign} className="flex min-h-14 items-center gap-4 border-b border-line px-4 last:border-b-0">
              <span aria-hidden className="nums flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-mint-soft font-display text-[15px] font-extrabold text-mint-deep">
                {i + 1}
              </span>
              <span className="text-[16px] font-semibold text-cocoa">{sign}</span>
            </li>
          ))}
        </ol>
        <div className="mt-4 rounded-card bg-mint-soft p-4">
          <SourceLine sources={["WHO", "AAP"]}>
            Until then, breast milk or formula covers everything a baby needs.
          </SourceLine>
        </div>
        <p className="mt-5 text-[14px] leading-relaxed text-cocoa-soft">
          Finish setting the table anyway. Pip will keep the library and the &ldquo;can baby eat X?&rdquo;
          lookup ready, and start planning when the time comes.
        </p>
        <div className="mt-5">
          <ConsentCheck checked={consent} onChange={setConsent} />
        </div>
      </Frame>
    );
  }

  if (step === 0) {
    return (
      <Frame
        step={0}
        pip={<>Hi! I&apos;m Pip. I&apos;ll help set the table.</>}
        mood="excited"
        title="Who's at the table?"
        footer={
          <Button size="lg" full disabled={!step1Valid} onClick={nextFromStep1}>
            Next
          </Button>
        }
      >
        <BabyBasicsFields value={basics} onChange={setBasics} attempted={attempted} />
      </Frame>
    );
  }

  if (step === 1) {
    return (
      <Frame
        step={1}
        onBack={() => setStep(0)}
        pip={<>Skip what you&apos;re not sure about. The defaults are lovely.</>}
        mood="happy"
        title="Any food rules?"
        footer={
          <>
            <Button size="lg" full onClick={() => setStep(2)}>
              Next
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                setRules(DEFAULT_FOOD_RULES);
                setStep(2);
              }}
            >
              Skip, use defaults
            </Button>
          </>
        }
      >
        <FoodRulesFields value={rules} onChange={setRules} />
      </Frame>
    );
  }

  return (
    <Frame
      step={2}
      onBack={() => setStep(1)}
      pip={<>Last bit: how I measure, and one important line.</>}
      mood="happy"
      title="Units + consent"
      footer={
        <Button size="lg" full disabled={!consent} onClick={finish}>
          {consent ? "Set the table" : "I agree"}
        </Button>
      }
    >
      <h2 className="mb-3 font-display text-[19px] font-bold text-cocoa">Measure in</h2>
      <UnitsPicker value={units} onChange={setUnits} />
      <h2 className="mb-3 mt-8 font-display text-[19px] font-bold text-cocoa">One important line</h2>
      <ConsentCheck checked={consent} onChange={setConsent} />
    </Frame>
  );
}

/** A full-screen onboarding step: progress, Pip as host, a large title, content, a pinned footer. */
function Frame({
  step,
  onBack,
  pip,
  mood,
  title,
  footer,
  children,
}: {
  step: number;
  onBack?: () => void;
  pip: ReactNode;
  mood: "happy" | "excited";
  title: string;
  footer: ReactNode;
  children: ReactNode;
}) {
  const total = STEP_TITLES.length;
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-lg flex-col px-5">
      <header className="flex h-16 items-center gap-3">
        {onBack ? (
          <IconButton label="Back" tone="ghost" onClick={onBack} className="-ml-2">
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M15 5l-7 7 7 7" />
            </svg>
          </IconButton>
        ) : (
          <span className="h-11 w-9" aria-hidden />
        )}
        <div
          role="progressbar"
          aria-label="Onboarding progress"
          aria-valuemin={1}
          aria-valuemax={total}
          aria-valuenow={step + 1}
          className="flex flex-1 gap-1.5"
        >
          {STEP_TITLES.map((t, i) => (
            <span
              key={t}
              className={
                "h-1.5 flex-1 rounded-full transition-colors duration-300 " + (i <= step ? "bg-peach" : "bg-cocoa/10")
              }
            />
          ))}
        </div>
        <span className="nums w-9 text-right text-[13px] font-bold text-cocoa-faint">
          {step + 1}/{total}
        </span>
      </header>

      <main id="main" key={title} className="flex flex-1 flex-col pb-6 pt-4 animate-rise">
        <div className="flex items-center gap-3">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-butter">
            <Pip mood={mood} size={40} />
          </span>
          <p className="font-display text-[16px] font-semibold leading-snug text-cocoa-soft">{pip}</p>
        </div>
        <p className="kicker mt-8 text-cocoa-faint">
          Step {step + 1} of {total}
        </p>
        <h1 className="mt-1.5 font-display text-[40px] font-extrabold leading-[1] tracking-[-0.03em] text-cocoa">
          {title}
        </h1>
        <div className="mt-7">{children}</div>
      </main>

      <div className="sticky bottom-0 -mx-5 mt-auto flex flex-col gap-1 bg-gradient-to-t from-oat from-70% to-transparent px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-6">
        {footer}
      </div>
    </div>
  );
}
