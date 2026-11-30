"use client";

/**
 * Onboarding (simplification plan, 12-simplification-plan.md): three screens.
 *   1. Who's at the table?  optional name + birthday ("Everything stays on this device.")
 *   2. Any allergies?       the Big 9, default none ("Not sure? Skip for now.")
 *   3. Ready                what was set up, the verbatim consent line, and the CTA
 *                           "Set the table": tapping it is the agreement.
 * Feeding approach, diet, dislikes and units take safe defaults (mixed, none,
 * none, US) and live in settings. Babies under 4 months get the readiness
 * screen instead of screen 2; their profile is still saved so /today can show
 * its own education state. Finishing saves profile + consent and routes to
 * /today, where the first plan is made.
 */

import { ArrowRightIcon, CaretLeftIcon, InfoIcon, LockSimpleIcon } from "@phosphor-icons/react";
import { AnimatePresence, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Button, Callout, Dish, IconButton, List, ListItem, Skeleton, cn, type DishTone } from "@/components/ds";
import { CheckedAgainst } from "@/components/safety/checked-against";
import { useApp } from "@/lib/app-state";
import { track } from "@/lib/track";
import { ageInMonths } from "@/lib/domain/stages";
import { ALLERGEN_LABELS, type AllergenGroup, type BabyProfile } from "@/lib/domain/types";
import { BabyBasicsFields, EMPTY_BABY_BASICS, validateBirthDate, type BabyBasics } from "./baby-basics";
import { ConsentNote } from "./consent-check";
import { AllergenPickGrid, DEFAULT_FOOD_RULES } from "./food-rules";

type StepId = "basics" | "allergies" | "ready";
const STEPS: StepId[] = ["basics", "allergies", "ready"];

/** Defaults for everything onboarding no longer asks (all editable in settings). */
const DEFAULT_UNITS: BabyProfile["units"] = "us";

const READINESS_SIGNS = [
  "Sits with support",
  "Holds their head up steady",
  "Watches your plate with interest",
  "Lost the tongue-push reflex",
];

type ArtSpec = { foodId?: string; recipeId?: string; tone: DishTone }[];

export function OnboardingWizard() {
  const router = useRouter();
  const { hydrated, state, setProfile, acceptConsent } = useApp();

  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [showEducation, setShowEducation] = useState(false);
  const [attempted, setAttempted] = useState(false);
  const [basics, setBasics] = useState<BabyBasics>(EMPTY_BABY_BASICS);
  const [allergenAvoid, setAllergenAvoid] = useState<AllergenGroup[]>([]);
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

  // Each screen starts at the top.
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
    if (step === "basics") {
      setAttempted(true);
      if (birthError !== null) return;
      if (ageInMonths(basics.birthDate) < 4) {
        setDirection(1);
        setShowEducation(true);
        return;
      }
    }
    if (step === "ready") {
      finish();
      return;
    }
    go(index + 1);
  }

  function finish() {
    if (birthError !== null || finishing) return;
    setFinishing(true);
    const profile: BabyProfile = {
      name: babyName || "Little one",
      birthDate: basics.birthDate,
      feedingApproach: DEFAULT_FOOD_RULES.feedingApproach,
      dietStyle: DEFAULT_FOOD_RULES.dietStyle,
      allergenAvoid,
      dislikedFoodIds: [],
      likedFoodIds: [],
      units: DEFAULT_UNITS,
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
        stepLabel="Step 1 of 3"
        onBack={() => setShowEducation(false)}
        title="Not quite at the table yet"
        lead="Milk is the whole menu right now, and that's exactly right."
        art={[{ foodId: "milk-cows", tone: "neutral" }]}
        motionKey="education"
        direction={direction}
        onSubmit={finish}
        footer={
          <Button type="submit" size="lg" block loading={finishing}>
            Finish setup
          </Button>
        }
      >
        <p className="t-body text-fg-muted">Most babies start first foods around 6 months, when these signs show up together:</p>
        <ol className="mt-4 divide-y divide-hairline overflow-hidden rounded-panel bg-surface shadow-raised">
          {READINESS_SIGNS.map((sign, i) => (
            <li key={sign} className="flex min-h-14 items-center gap-3.5 px-4 py-3">
              <span aria-hidden className="tabular flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-ok-soft text-[14px] font-semibold text-ok-fg">
                {i + 1}
              </span>
              <span className="t-body-strong text-fg">{sign}</span>
            </li>
          ))}
        </ol>
        <Callout tone="info" className="mt-4">
          Until then, breast milk or formula covers everything a baby needs.
        </Callout>
        <CheckedAgainst sources={["WHO", "AAP"]} className="mt-2 px-1" />
        <p className="t-callout mt-5 text-fg-muted">
          Finish setup anyway. The recipes and the &ldquo;can my baby eat&rdquo; lookup are ready now, and meal
          planning starts when the time comes.
        </p>
        <div className="mt-5">
          <ConsentNote action="Finish setup" />
        </div>
      </Frame>
    );
  }

  const who = babyName || "your baby";

  if (step === "basics") {
    return (
      <Frame
        progress={1 / 3}
        stepLabel="Step 1 of 3"
        title="Who's at the table?"
        lead="A first name if you like, and a birthday."
        art={[{ foodId: "banana", tone: "breakfast" }, { foodId: "avocado", tone: "lunch" }, { foodId: "blueberry", tone: "dinner" }]}
        motionKey="basics"
        direction={direction}
        onSubmit={next}
        footer={
          <div className="flex flex-col gap-2">
            <ContinueButton />
            <p className="t-footnote flex items-center justify-center gap-1.5 text-fg-subtle">
              <LockSimpleIcon size={14} weight="bold" aria-hidden />
              Everything stays in this browser. Export a copy anytime in Settings.
            </p>
          </div>
        }
      >
        <BabyBasicsFields value={basics} onChange={setBasics} attempted={attempted} />
        <Why>Age decides textures, portions and which foods are safe yet.</Why>
      </Frame>
    );
  }

  if (step === "allergies") {
    return (
      <Frame
        progress={2 / 3}
        stepLabel="Step 2 of 3"
        onBack={() => go(0)}
        title="Any allergies?"
        lead="Tap only known or suspected ones. Most babies have none."
        art={[{ foodId: "egg", tone: "breakfast" }, { foodId: "peanut-butter", tone: "snack" }]}
        motionKey="allergies"
        direction={direction}
        onSubmit={next}
        footer={
          <div className="flex flex-col gap-1">
            <ContinueButton />
            <button
              type="button"
              onClick={() => {
                setAllergenAvoid([]);
                go(2);
              }}
              className="inline-flex min-h-11 items-center justify-center rounded-full text-[15px] font-semibold text-fg-muted transition-colors hover:bg-fg/[0.05] hover:text-fg"
            >
              Not sure? Skip for now.
            </button>
          </div>
        }
      >
        <AllergenPickGrid value={allergenAvoid} onChange={setAllergenAvoid} />
        <Why>Safety rules keep these out of every plan. You can change this anytime in settings.</Why>
      </Frame>
    );
  }

  const allergyLine =
    allergenAvoid.length === 0 ? "None" : allergenAvoid.map((g) => ALLERGEN_LABELS[g]).join(", ");

  return (
    <Frame
      progress={1}
      stepLabel="Step 3 of 3"
      onBack={() => go(1)}
      title={babyName ? `${babyName}'s table is ready` : "Your table is ready"}
      lead={`Next: today's meals for ${who}, safe for their age and picked fresh each day.`}
      art={[{ foodId: "sweet-potato", tone: "snack" }, { foodId: "broccoli", tone: "lunch" }, { foodId: "strawberry", tone: "breakfast" }]}
      motionKey="ready"
      direction={direction}
      onSubmit={next}
      footer={
        <Button type="submit" size="lg" block loading={finishing} trailingIcon={<ArrowRightIcon size={18} weight="bold" aria-hidden />}>
          Set the table
        </Button>
      }
    >
      <List label="Your setup">
        <ListItem title="Allergies to avoid" subtitle={allergyLine} />
        <ListItem title="Meals" subtitle="Purées and finger foods, no diet restrictions" />
        <ListItem title="Measurements" subtitle="US cups and spoons" />
      </List>
      <p className="t-footnote mt-2 px-1 text-fg-subtle">Change any of these anytime in settings.</p>
      <div className="mt-6">
        <ConsentNote action="Set the table" />
      </div>
    </Frame>
  );
}

function ContinueButton() {
  return (
    <Button type="submit" size="lg" block trailingIcon={<ArrowRightIcon size={18} weight="bold" aria-hidden />}>
      Continue
    </Button>
  );
}

function Why({ children }: { children: ReactNode }) {
  return (
    <p className="t-footnote mt-6 flex items-start gap-2 text-fg-muted">
      <InfoIcon size={16} weight="fill" aria-hidden className="mt-px shrink-0 text-fg-subtle" />
      <span>
        <span className="font-semibold text-fg">Why we ask: </span>
        {children}
      </span>
    </p>
  );
}

/** A small cluster of plates: the step's warmth. */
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

/** One onboarding screen: back + progress; art, the question as the title; content; a thumb-zone footer. */
function Frame({
  progress,
  stepLabel,
  onBack,
  title,
  lead,
  art,
  motionKey,
  direction,
  onSubmit,
  footer,
  children,
}: {
  progress: number;
  stepLabel: string;
  onBack?: () => void;
  title: string;
  lead?: string;
  art?: ArtSpec;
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
          <span className="h-11 w-11 shrink-0" aria-hidden />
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
            <p className="t-footnote tabular mt-5 text-fg-subtle">{stepLabel}</p>
            <h1 className="t-title mt-1.5 text-fg md:text-[2rem]">{title}</h1>
            {lead ? <p className="t-callout mt-2 max-w-[44ch] text-fg-muted">{lead}</p> : null}
            <div className="mt-7">{children}</div>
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
        <Skeleton className="h-16 w-40 rounded-full" />
        <Skeleton className="mt-5 h-4 w-24" />
        <Skeleton className="mt-3 h-8 w-3/4" />
        <Skeleton className="mt-8 h-12 w-full" />
        <Skeleton className="mt-5 h-12 w-full" />
      </div>
    </div>
  );
}
