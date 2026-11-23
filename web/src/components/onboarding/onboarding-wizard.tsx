"use client";

/**
 * The 3-step Pip-led onboarding wizard (brief §4.8). One question per screen,
 * skippable except birthday + consent. Under-4-months babies get the readiness
 * education screen instead of a plan; the profile is still saved so /today can
 * show its own education state.
 */

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Pip } from "@/components/pip/pip";
import { PipBubble } from "@/components/pip/pip-bubble";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ProgressBar } from "@/components/ui/controls";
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
      <div className="mx-auto flex min-h-dvh w-full max-w-lg flex-col px-4 pb-[max(2rem,env(safe-area-inset-bottom))] pt-6">
        <header className="mb-4">
          <ProgressBar value={1 / STEP_TITLES.length} label="Onboarding progress" />
          <p className="nums mt-1.5 text-center text-[12px] font-bold text-cocoa-faint">
            Step 1 of {STEP_TITLES.length}
          </p>
        </header>

        <PipBubble mood="happy" size={64}>
          Milk is the whole menu right now — and that&apos;s exactly right.
        </PipBubble>

        <h1 className="mt-4 font-display text-[24px] font-extrabold leading-tight tracking-tight text-cocoa">
          Not quite at the table yet
        </h1>
        <p className="mt-2 text-[15px] leading-relaxed text-cocoa-soft">
          Most babies start first foods around 6 months, when a few readiness signs show up
          together:
        </p>

        <Card className="mt-4 p-4">
          <ul className="flex flex-col gap-2">
            {READINESS_SIGNS.map((sign) => (
              <li
                key={sign}
                className="flex min-h-11 items-center gap-3 rounded-input bg-cream px-3 text-[14px] font-bold text-cocoa"
              >
                <span aria-hidden className="font-display text-[16px] font-extrabold text-mint-deep">
                  ✓
                </span>
                {sign}
              </li>
            ))}
          </ul>
          <div className="mt-3">
            <SourceLine sources={["WHO", "AAP"]}>
              Until then, breast milk or formula covers everything a baby needs.
            </SourceLine>
          </div>
        </Card>

        <p className="mt-4 text-[13px] leading-relaxed text-cocoa-soft">
          Finish setting the table anyway — Pip will keep the library and the &ldquo;can baby
          eat X?&rdquo; lookup ready, and start planning when the time comes.
        </p>

        <div className="mt-4">
          <ConsentCheck checked={consent} onChange={setConsent} />
        </div>

        <div className="mt-auto flex flex-col gap-2 pt-6">
          <Button size="lg" full disabled={!consent} onClick={finish}>
            {consent ? "Finish" : "I agree"}
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setShowEducation(false)}>
            Change birthday
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-lg flex-col px-4 pb-[max(2rem,env(safe-area-inset-bottom))] pt-6">
      <header className="mb-4">
        <ProgressBar value={(step + 1) / STEP_TITLES.length} label="Onboarding progress" />
        <p className="nums mt-1.5 text-center text-[12px] font-bold text-cocoa-faint">
          Step {step + 1} of {STEP_TITLES.length}
        </p>
      </header>

      {step === 0 ? (
        <>
          <PipBubble mood="excited" size={64}>
            Hi! I&apos;m Pip — I&apos;ll help set the table.
          </PipBubble>
          <h1 className="mt-4 font-display text-[24px] font-extrabold leading-tight tracking-tight text-cocoa">
            Who&apos;s at the table?
          </h1>
          <Card className="mt-4 p-5">
            <BabyBasicsFields value={basics} onChange={setBasics} attempted={attempted} />
          </Card>
          <div className="mt-auto flex flex-col gap-2 pt-6">
            <Button size="lg" full disabled={!step1Valid} onClick={nextFromStep1}>
              Next
            </Button>
          </div>
        </>
      ) : step === 1 ? (
        <>
          <PipBubble mood="happy" size={64}>
            Any food rules? Skip what you&apos;re not sure about — defaults are lovely.
          </PipBubble>
          <h1 className="mt-4 font-display text-[24px] font-extrabold leading-tight tracking-tight text-cocoa">
            Any food rules?
          </h1>
          <Card className="mt-4 p-5">
            <FoodRulesFields value={rules} onChange={setRules} />
          </Card>
          <div className="mt-auto flex flex-col gap-2 pt-6">
            <Button size="lg" full onClick={() => setStep(2)}>
              Next
            </Button>
            <div className="flex items-center justify-between">
              <Button variant="ghost" size="sm" onClick={() => setStep(0)}>
                Back
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setRules(DEFAULT_FOOD_RULES);
                  setStep(2);
                }}
              >
                Skip — use defaults
              </Button>
            </div>
          </div>
        </>
      ) : (
        <>
          <PipBubble mood="happy" size={64}>
            Last bit — how Pip measures, and one important line.
          </PipBubble>
          <h1 className="mt-4 font-display text-[24px] font-extrabold leading-tight tracking-tight text-cocoa">
            Units + consent
          </h1>
          <Card className="mt-4 flex flex-col gap-4 p-5">
            <UnitsPicker value={units} onChange={setUnits} />
            <ConsentCheck checked={consent} onChange={setConsent} />
          </Card>
          <div className="mt-auto flex flex-col gap-2 pt-6">
            <Button size="lg" full disabled={!consent} onClick={finish}>
              {consent ? "Set the table" : "I agree"}
            </Button>
            <div className="flex items-center justify-between">
              <Button variant="ghost" size="sm" onClick={() => setStep(1)}>
                Back
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setUnits("us");
                }}
              >
                Skip — use defaults
              </Button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
