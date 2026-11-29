"use client";

/**
 * Onboarding (spec §5): one question per screen, grouped into three short
 * parts (your baby, food rules, finish) under one progress bar. Big targets,
 * the action sits in the thumb zone, every food-rule screen can be skipped
 * (defaults are safe), birthday and consent cannot. Babies under 4 months get
 * the readiness screen; their profile is still saved so /today can show its
 * own education state. Finishing saves the profile + consent and routes to
 * /today, where the first plan generates.
 */

import { ArrowRightIcon, CaretLeftIcon, InfoIcon } from "@phosphor-icons/react";
import { AnimatePresence, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Button, Callout, Dish, IconButton, Skeleton, cn, type DishTone } from "@/components/ds";
import { SourceBadge } from "@/components/source-badge";
import { useApp } from "@/lib/app-state";
import { track } from "@/lib/track";
import { ageInMonths } from "@/lib/domain/stages";
import type { BabyProfile } from "@/lib/domain/types";
import { BabyBasicsFields, EMPTY_BABY_BASICS, validateBirthDate, type BabyBasics } from "./baby-basics";
import { ConsentCheck } from "./consent-check";
import {
  AllergenPickGrid,
  ApproachPicker,
  DEFAULT_FOOD_RULES,
  DietStylePicker,
  DislikedFoodsPicker,
  type FoodRules,
} from "./food-rules";
import { UnitsPicker } from "./units-picker";

type StepId = "basics" | "approach" | "allergies" | "diet" | "dislikes" | "units" | "consent";

const STEPS: { id: StepId; part: string; skippable: boolean }[] = [
  { id: "basics", part: "Your baby", skippable: false },
  { id: "approach", part: "Food rules", skippable: true },
  { id: "allergies", part: "Food rules", skippable: true },
  { id: "diet", part: "Food rules", skippable: true },
  { id: "dislikes", part: "Food rules", skippable: true },
  { id: "units", part: "Finish", skippable: true },
  { id: "consent", part: "Finish", skippable: false },
];

const READINESS_SIGNS = [
  "Sits with support",
  "Holds their head up steady",
  "Watches your plate with interest",
  "Lost the tongue-push reflex",
];

export function OnboardingWizard() {
  const router = useRouter();
  const { hydrated, state, setProfile, acceptConsent } = useApp();

  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [showEducation, setShowEducation] = useState(false);
  const [attempted, setAttempted] = useState(false);
  const [basics, setBasics] = useState<BabyBasics>(EMPTY_BABY_BASICS);
  const [rules, setRules] = useState<FoodRules>(DEFAULT_FOOD_RULES);
  const [dislikes, setDislikes] = useState<string[]>([]);
  const [units, setUnits] = useState<BabyProfile["units"]>("us");
  const [consent, setConsent] = useState(false);
  const [finishing, setFinishing] = useState(false);

  // Already onboarded? Straight to the table.
  useEffect(() => {
    if (hydrated && state.profile && !finishing) router.replace("/today");
  }, [hydrated, state.profile, router, finishing]);

  // Count setup starts once per visit (anonymous; no baby data).
  const [startedTracked, setStartedTracked] = useState(false);
  useEffect(() => {
    if (hydrated && !state.profile && !startedTracked) {
      setStartedTracked(true);
      track("onboarding_started");
    }
  }, [hydrated, state.profile, startedTracked]);

  // Each screen starts at the top (one question, read from the title down).
  useEffect(() => {
    document.scrollingElement?.scrollTo?.({ top: 0 });
  }, [index, showEducation]);

  const step = STEPS[index];
  const birthError = validateBirthDate(basics.birthDate);
  const babyName = basics.name.trim();

  function go(to: number) {
    setDirection(to > index ? 1 : -1);
    setIndex(Math.max(0, Math.min(STEPS.length - 1, to)));
  }

  function next() {
    if (step.id === "basics") {
      setAttempted(true);
      if (birthError !== null) return;
      if (ageInMonths(basics.birthDate) < 4) {
        setDirection(1);
        setShowEducation(true);
        return;
      }
    }
    if (step.id === "consent") {
      finish();
      return;
    }
    go(index + 1);
  }

  function skip() {
    if (step.id === "approach") setRules((r) => ({ ...r, feedingApproach: DEFAULT_FOOD_RULES.feedingApproach }));
    if (step.id === "allergies") setRules((r) => ({ ...r, allergenAvoid: [] }));
    if (step.id === "diet") setRules((r) => ({ ...r, dietStyle: DEFAULT_FOOD_RULES.dietStyle }));
    if (step.id === "dislikes") setDislikes([]);
    go(index + 1);
  }

  function finish() {
    if (!consent) return;
    setFinishing(true);
    const profile: BabyProfile = {
      name: babyName || "Little one",
      birthDate: basics.birthDate,
      feedingApproach: rules.feedingApproach,
      dietStyle: rules.dietStyle,
      allergenAvoid: rules.allergenAvoid,
      dislikedFoodIds: dislikes,
      likedFoodIds: [],
      units,
    };
    setProfile(profile);
    acceptConsent();
    track("onboarding_completed", { age_months: ageInMonths(basics.birthDate) });
    router.push("/today");
  }

  if (!hydrated || (state.profile && !finishing)) {
    return <WizardSkeleton />;
  }

  if (showEducation) {
    return (
      <Frame
        progress={1 / STEPS.length}
        part="Your baby"
        stepLabel="Readiness"
        onBack={() => setShowEducation(false)}
        title="Not quite at the table yet"
        lead="Milk is the whole menu right now, and that's exactly right."
        art={[{ foodId: "milk-cows", tone: "brand" }]}
        motionKey="education"
        direction={direction}
        onSubmit={finish}
        footer={
          <FinishFooter consent={consent} busy={finishing} label="Finish setup" />
        }
      >
        <p className="t-body text-fg-muted">Most babies start first foods around 6 months, when these signs show up together:</p>
        <ol className="mt-4 overflow-hidden rounded-panel bg-surface shadow-raised divide-y divide-hairline">
          {READINESS_SIGNS.map((sign, i) => (
            <li key={sign} className="flex min-h-14 items-center gap-3.5 px-4 py-3">
              <span aria-hidden className="tabular flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-soft text-[14px] font-semibold text-brand-fg">
                {i + 1}
              </span>
              <span className="t-body-strong text-fg">{sign}</span>
            </li>
          ))}
        </ol>
        <Callout tone="info" className="mt-4">
          Until then, breast milk or formula covers everything a baby needs.{" "}
          <span className="inline-flex gap-1 align-middle">
            <SourceBadge source="WHO" />
            <SourceBadge source="AAP" />
          </span>
        </Callout>
        <p className="t-callout mt-5 text-fg-muted">
          Finish setup anyway. The recipe library and the &ldquo;can my baby eat&rdquo; lookup are ready now, and
          planning starts when the time comes.
        </p>
        <div className="mt-5">
          <ConsentCheck checked={consent} onChange={setConsent} />
        </div>
      </Frame>
    );
  }

  const who = babyName || "your baby";
  const copy: Record<StepId, { title: string; lead?: string; why: string; art: ArtSpec }> = {
    basics: {
      title: "Who's at the table?",
      lead: "Just a first name and a birthday. Nothing leaves your phone.",
      why: "Age decides textures, portions and which foods are safe yet.",
      art: [{ foodId: "banana", tone: "breakfast" }, { foodId: "avocado", tone: "lunch" }, { foodId: "blueberry", tone: "dinner" }],
    },
    approach: {
      title: `How will ${who} eat?`,
      lead: "Purées, finger foods, or a mix. Every recipe shows how to serve it.",
      why: "It sets the texture and serving shape of every recipe.",
      art: [{ foodId: "sweet-potato", tone: "snack" }, { foodId: "broccoli", tone: "lunch" }],
    },
    allergies: {
      title: "Any allergies to avoid?",
      lead: "Only known or suspected ones. These are blocked from every plan.",
      why: "Safety rules hard-block these in every plan. They are never just hidden.",
      art: [{ foodId: "egg", tone: "breakfast" }, { foodId: "peanut-butter", tone: "snack" }],
    },
    diet: {
      title: "Does your family follow a diet?",
      lead: "Plans follow it for every meal.",
      why: "Every meal, swap and shopping list respects it.",
      art: [{ foodId: "tofu", tone: "lunch" }, { foodId: "peas", tone: "dinner" }],
    },
    dislikes: {
      title: `Anything ${who} pushes away?`,
      lead: "Optional. These are left out of plans for now. You can change them anytime in Me.",
      why: "Babies often need many tries to accept a food, so you can bring these back later.",
      art: [{ foodId: "peas", tone: "lunch" }, { foodId: "spinach", tone: "dinner" }],
    },
    units: {
      title: "How do you measure?",
      lead: "Pick the numbers you want to see first.",
      why: "Every amount shows both. This only picks the order.",
      art: [{ recipeId: "sweet-potato-puree", tone: "snack" }],
    },
    consent: {
      title: "One last thing",
      lead: "Your answers stay on this device. Confirm and we'll plan today's meals.",
      why: "No account and no cloud copy. You can delete everything from Me.",
      art: [{ recipeId: "blueberry-yogurt-bowl", tone: "breakfast" }, { recipeId: "lentil-veggie-dahl", tone: "lunch" }, { recipeId: "avocado-banana-smash", tone: "snack" }],
    },
  };

  const isLast = step.id === "consent";

  return (
    <Frame
      progress={(index + 1) / STEPS.length}
      part={step.part}
      stepLabel={`Question ${index + 1} of ${STEPS.length}`}
      onBack={index > 0 ? () => go(index - 1) : undefined}
      onSkip={step.skippable ? skip : undefined}
      title={copy[step.id].title}
      lead={copy[step.id].lead}
      why={copy[step.id].why}
      art={copy[step.id].art}
      motionKey={step.id}
      direction={direction}
      onSubmit={next}
      footer={
        isLast ? (
          <FinishFooter consent={consent} busy={finishing} label="Set the table" />
        ) : (
          <Button type="submit" size="lg" block trailingIcon={<ArrowRightIcon size={18} weight="bold" aria-hidden />}>
            Continue
          </Button>
        )
      }
    >
      {step.id === "basics" ? <BabyBasicsFields value={basics} onChange={setBasics} attempted={attempted} /> : null}
      {step.id === "approach" ? (
        <ApproachPicker value={rules.feedingApproach} onChange={(feedingApproach) => setRules({ ...rules, feedingApproach })} />
      ) : null}
      {step.id === "allergies" ? (
        <AllergenPickGrid value={rules.allergenAvoid} onChange={(allergenAvoid) => setRules({ ...rules, allergenAvoid })} />
      ) : null}
      {step.id === "diet" ? (
        <DietStylePicker value={rules.dietStyle} onChange={(dietStyle) => setRules({ ...rules, dietStyle })} />
      ) : null}
      {step.id === "dislikes" ? <DislikedFoodsPicker value={dislikes} onChange={setDislikes} /> : null}
      {step.id === "units" ? <UnitsPicker value={units} onChange={setUnits} /> : null}
      {step.id === "consent" ? <ConsentCheck checked={consent} onChange={setConsent} /> : null}
    </Frame>
  );
}

type ArtSpec = { foodId?: string; recipeId?: string; tone: DishTone }[];

/** A small cluster of plates: the step's warmth, never decoration on its own. */
function StepArt({ art }: { art: ArtSpec }) {
  return (
    <div aria-hidden className="flex items-center">
      {art.map((a, i) => (
        <Dish
          key={(a.foodId ?? a.recipeId ?? "") + i}
          foodId={a.foodId}
          recipeId={a.recipeId}
          tone={a.tone}
          size={i === 0 ? 68 : 56}
          className={cn("ring-4 ring-canvas", i > 0 && "-ml-3")}
        />
      ))}
    </div>
  );
}

function FinishFooter({ consent, busy, label }: { consent: boolean; busy: boolean; label: string }) {
  return (
    <div className="flex flex-col gap-2">
      <Button type="submit" size="lg" block disabled={!consent} loading={busy}>
        {label}
      </Button>
      <p className="t-footnote text-center text-fg-subtle" aria-live="polite">
        {consent ? "Today's meals are planned next." : "Check the box above to continue."}
      </p>
    </div>
  );
}

/** One onboarding screen: back, progress, skip; the question as the title; content; a thumb-zone footer. */
function Frame({
  progress,
  part,
  stepLabel,
  onBack,
  onSkip,
  title,
  lead,
  why,
  art,
  motionKey,
  direction,
  onSubmit,
  footer,
  children,
}: {
  why?: string;
  art?: ArtSpec;
  progress: number;
  part: string;
  stepLabel: string;
  onBack?: () => void;
  onSkip?: () => void;
  title: string;
  lead?: string;
  motionKey: string;
  direction: 1 | -1;
  onSubmit: () => void;
  footer: ReactNode;
  children: ReactNode;
}) {
  const pct = Math.round(progress * 100);
  const handle = (e: FormEvent) => {
    e.preventDefault();
    onSubmit();
  };
  return (
    <form onSubmit={handle} noValidate className="mx-auto flex min-h-dvh w-full max-w-[560px] flex-col bg-canvas px-5">
      <header className="sticky top-0 z-10 -mx-5 bg-canvas/90 px-3 backdrop-blur-md">
        <div className="flex h-14 items-center gap-2">
          {onBack ? (
            <IconButton label="Back" onClick={onBack}>
              <CaretLeftIcon size={22} weight="bold" aria-hidden />
            </IconButton>
          ) : (
            <span className="h-11 w-11 shrink-0" aria-hidden />
          )}
          <div
            role="progressbar"
            aria-label="Setup progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={pct}
            aria-valuetext={stepLabel}
            className="h-1.5 flex-1 overflow-hidden rounded-full bg-sunken"
          >
            <motion.div
              className="h-full rounded-full bg-brand"
              initial={false}
              animate={{ width: pct + "%" }}
              transition={{ type: "spring", stiffness: 260, damping: 32 }}
            />
          </div>
          {onSkip ? (
            <button
              type="button"
              onClick={onSkip}
              className="inline-flex h-11 min-w-11 shrink-0 items-center justify-center rounded-full px-3 text-[15px] font-semibold text-fg-muted transition-colors hover:bg-fg/[0.05] hover:text-fg"
            >
              Skip
            </button>
          ) : (
            <span className="h-11 w-11 shrink-0" aria-hidden />
          )}
        </div>
      </header>

      <main id="main" className="flex flex-1 flex-col pb-6 pt-6 md:pt-10">
        <AnimatePresence mode="wait" initial={false} custom={direction}>
          <motion.div
            key={motionKey}
            custom={direction}
            initial={{ opacity: 0, x: 24 * direction }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -16 * direction }}
            transition={{ type: "spring", stiffness: 420, damping: 38 }}
          >
            {art ? <StepArt art={art} /> : null}
            <p className="t-footnote mt-5 text-fg-subtle">
              {part} <span aria-hidden>·</span> <span className="tabular">{stepLabel}</span>
            </p>
            <h1 className="t-title mt-1.5 text-fg md:text-[2rem]">{title}</h1>
            {lead ? <p className="t-callout mt-2 max-w-[44ch] text-fg-muted">{lead}</p> : null}
            <div className="mt-7">{children}</div>
            {why ? (
              <p className="t-footnote mt-6 flex items-start gap-2 text-fg-muted">
                <InfoIcon size={16} weight="fill" aria-hidden className="mt-px shrink-0 text-brand" />
                <span>
                  <span className="font-semibold text-fg">Why we ask: </span>
                  {why}
                </span>
              </p>
            ) : null}
          </motion.div>
        </AnimatePresence>
      </main>

      <div
        className={cn(
          "sticky bottom-0 -mx-5 mt-auto bg-canvas/95 px-5 pt-3 backdrop-blur-md",
          "pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-[0_-1px_0_var(--color-hairline)]",
        )}
      >
        {footer}
      </div>
    </form>
  );
}

function WizardSkeleton() {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[560px] flex-col px-5" aria-busy="true" aria-label="Loading setup">
      <div className="flex h-14 items-center gap-3">
        <span className="h-11 w-11" />
        <Skeleton className="h-1.5 flex-1 rounded-full" />
        <span className="h-11 w-11" />
      </div>
      <div className="pt-6">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="mt-3 h-8 w-3/4" />
        <Skeleton className="mt-3 h-4 w-2/3" />
        <Skeleton className="mt-8 h-12 w-full" />
        <Skeleton className="mt-5 h-12 w-full" />
      </div>
    </div>
  );
}
