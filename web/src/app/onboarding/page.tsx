"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Logo } from "@/components/logo";
import { Button, Card, Chip } from "@/components/ui";
import { SourceBadge } from "@/components/source-badge";
import { useApp } from "@/lib/app-state";
import { ageInMonths } from "@/lib/domain/stages";
import {
  ALLERGEN_GROUPS,
  ALLERGEN_LABELS,
  type AllergenGroup,
  type BabyProfile,
  type DietStyle,
  type FeedingApproach,
} from "@/lib/domain/types";
import {
  ArrowLeft,
  ArrowRight,
  Baby,
  Check,
  Egg,
  Milk,
  Scale,
  Soup,
  UtensilsCrossed,
} from "lucide-react";

const STEPS = ["Baby", "Approach", "Diet", "Allergies", "Ready"] as const;

const APPROACHES: { id: FeedingApproach; icon: typeof Soup; title: string; body: string }[] = [
  {
    id: "puree",
    icon: Soup,
    title: "Spoon-led purées",
    body: "Classic smooth start, textures stepped up month by month.",
  },
  {
    id: "blw",
    icon: UtensilsCrossed,
    title: "Baby-led weaning",
    body: "Soft finger foods from the start — baby feeds themselves, you supervise.",
  },
  {
    id: "mixed",
    icon: Baby,
    title: "A bit of both",
    body: "Purées some meals, finger foods others. Most families end up here.",
  },
];

const DIETS: { id: DietStyle; label: string }[] = [
  { id: "none", label: "No restrictions" },
  { id: "vegetarian", label: "Vegetarian" },
  { id: "vegan", label: "Vegan" },
  { id: "pescatarian", label: "Pescatarian" },
  { id: "halal", label: "Halal" },
  { id: "kosher", label: "Kosher" },
  { id: "gluten_free", label: "Gluten-free" },
];

export default function OnboardingPage() {
  const router = useRouter();
  const { setProfile, acceptConsent, state } = useApp();
  const [step, setStep] = useState(0);

  // form state (seed from existing profile on re-run)
  const [name, setName] = useState(state.profile?.name ?? "");
  const [birthDate, setBirthDate] = useState(state.profile?.birthDate ?? "");
  const [approach, setApproach] = useState<FeedingApproach | null>(state.profile?.feedingApproach ?? null);
  const [diet, setDiet] = useState<DietStyle>(state.profile?.dietStyle ?? "none");
  const [avoid, setAvoid] = useState<AllergenGroup[]>(state.profile?.allergenAvoid ?? []);
  const [units, setUnits] = useState<"us" | "metric">(state.profile?.units ?? "us");
  const [consent, setConsent] = useState(false);

  const ageMonths = useMemo(() => {
    if (!birthDate) return null;
    try {
      return ageInMonths(birthDate);
    } catch {
      return null;
    }
  }, [birthDate]);

  const birthIsFuture = birthDate ? new Date(birthDate + "T00:00:00") > new Date() : false;
  const tooYoung = ageMonths !== null && ageMonths < 4;
  const toddler = ageMonths !== null && ageMonths > 24;

  const canNext =
    (step === 0 && name.trim().length > 0 && birthDate !== "" && !birthIsFuture) ||
    (step === 1 && approach !== null) ||
    step === 2 ||
    step === 3 ||
    (step === 4 && consent);

  function finish() {
    if (!approach || !birthDate) return;
    const profile: BabyProfile = {
      name: name.trim(),
      birthDate,
      feedingApproach: approach,
      dietStyle: diet,
      allergenAvoid: avoid,
      likedFoodIds: state.profile?.likedFoodIds ?? [],
      dislikedFoodIds: state.profile?.dislikedFoodIds ?? [],
      units,
    };
    setProfile(profile);
    acceptConsent();
    router.push("/today");
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-2xl flex-col px-4 py-6 sm:px-6">
      <header className="flex items-center justify-between">
        <Link href="/"><Logo compact /></Link>
        <p className="text-xs font-extrabold uppercase tracking-widest text-ink-soft">
          Step {step + 1} of {STEPS.length}
        </p>
      </header>

      {/* progress */}
      <div className="mt-5 flex items-center gap-1.5" role="progressbar" aria-valuenow={step + 1} aria-valuemin={1} aria-valuemax={STEPS.length}>
        {STEPS.map((s, i) => (
          <div
            key={s}
            className={
              "h-2.5 flex-1 rounded-full transition-colors duration-500 " +
              (i < step ? "bg-sage" : i === step ? "bg-forest" : "bg-ink/10")
            }
            title={s}
          />
        ))}
      </div>

      <div key={step} className="animate-rise mt-8 flex-1">
        {step === 0 && (
          <div>
            <h1 className="font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
              Who are we feeding?
            </h1>
            <p className="mt-2 text-ink-soft">
              Plans track your baby&apos;s age in months — the unit pediatric
              guidance actually uses.
            </p>
            <div className="mt-7 space-y-5">
              <div>
                <label htmlFor="baby-name" className="text-sm font-extrabold text-ink">
                  Baby&apos;s name or nickname
                </label>
                <input
                  id="baby-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Luna"
                  maxLength={24}
                  className="mt-2 w-full rounded-2xl border-2 border-ink/15 bg-paper px-4 py-3 text-lg font-semibold text-ink placeholder:text-ink-soft/50 focus:border-forest outline-none"
                  autoFocus
                />
              </div>
              <div>
                <label htmlFor="birth-date" className="text-sm font-extrabold text-ink">
                  Date of birth
                </label>
                <input
                  id="birth-date"
                  type="date"
                  value={birthDate}
                  max={new Date().toISOString().slice(0, 10)}
                  min="2020-01-01"
                  onChange={(e) => setBirthDate(e.target.value)}
                  className="mt-2 w-full rounded-2xl border-2 border-ink/15 bg-paper px-4 py-3 text-lg font-semibold text-ink focus:border-forest outline-none [color-scheme:light]"
                />
                {birthIsFuture && (
                  <p className="mt-2 text-sm font-bold text-berry">
                    That&apos;s in the future — babies can&apos;t time travel yet.
                  </p>
                )}
                {ageMonths !== null && !birthIsFuture && (
                  <p className="mt-2 text-sm font-semibold text-forest">
                    {ageMonths} month{ageMonths === 1 ? "" : "s"} old
                    {tooYoung ? " — a little early for solids" : toddler ? " — toddler table time" : ""}
                  </p>
                )}
              </div>
              {tooYoung && (
                <Card className="border-berry/30 bg-berry-soft/50">
                  <p className="text-sm leading-relaxed text-ink">
                    <strong>Solids usually start around 6 months</strong> — when
                    baby sits with support and shows interest in food.
                  </p>
                  <p className="mt-2 text-xs text-ink-soft">
                    <SourceBadge source="WHO" /> <SourceBadge source="AAP" />{" "}
                    Exclusive milk feeds are the plan until then. You can still
                    finish setup — we&apos;ll show what&apos;s coming instead of meal plans.
                  </p>
                </Card>
              )}
            </div>
          </div>
        )}

        {step === 1 && (
          <div>
            <h1 className="font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
              How do you want to feed?
            </h1>
            <p className="mt-2 text-ink-soft">
              No wrong answer — this shapes textures and shapes, not judgment.
            </p>
            <div className="mt-7 grid gap-3 sm:grid-cols-3">
              {APPROACHES.map(({ id, icon: Icon, title, body }) => {
                const active = approach === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setApproach(id)}
                    aria-pressed={active}
                    className={
                      "rounded-3xl border-2 p-5 text-left transition-all " +
                      (active
                        ? "border-forest bg-sage-soft shadow-[var(--shadow-lift)] -rotate-1"
                        : "border-ink/12 bg-paper hover:border-ink/30")
                    }
                  >
                    <span
                      className={
                        "flex h-10 w-10 items-center justify-center rounded-2xl " +
                        (active ? "bg-forest text-cream" : "bg-cream-deep text-ink-soft")
                      }
                    >
                      <Icon className="h-5 w-5" aria-hidden />
                    </span>
                    <p className="mt-3 font-display text-lg font-semibold text-ink">{title}</p>
                    <p className="mt-1 text-xs leading-relaxed text-ink-soft">{body}</p>
                  </button>
                );
              })}
            </div>
            <p className="mt-4 text-xs text-ink-soft">
              Both paths meet the same safety bar — choking shapes and textures
              are adapted either way. <SourceBadge source="NHS" />
            </p>
          </div>
        )}

        {step === 2 && (
          <div>
            <h1 className="font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
              Any food rules in your family?
            </h1>
            <p className="mt-2 text-ink-soft">
              We&apos;ll only suggest recipes that respect them.
            </p>
            <div className="mt-7 flex flex-wrap gap-2.5">
              {DIETS.map((d) => {
                const active = diet === d.id;
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setDiet(d.id)}
                    aria-pressed={active}
                    className={
                      "rounded-full border-2 px-5 py-2.5 text-sm font-bold transition-all " +
                      (active
                        ? "border-forest bg-forest text-cream"
                        : "border-ink/15 bg-paper text-ink-soft hover:border-ink/35")
                    }
                  >
                    {d.label}
                  </button>
                );
              })}
            </div>
            {diet === "vegan" && (
              <Card className="mt-6 border-apricot bg-apricot-soft/40">
                <p className="text-sm leading-relaxed text-ink">
                  <strong>Heads-up for vegan babies:</strong> B12 must come from
                  supplements, and iron + zinc need extra care. TinyTable plans
                  around it, but please loop in your pediatrician or a
                  registered dietitian. <SourceBadge source="AAP" />
                </p>
              </Card>
            )}
            <div className="mt-10">
              <p className="text-sm font-extrabold text-ink">Units</p>
              <div className="mt-2 flex gap-2.5">
                {([["us", "Cups & oz (US)"], ["metric", "Grams & ml"]] as const).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setUnits(id)}
                    aria-pressed={units === id}
                    className={
                      "rounded-full border-2 px-5 py-2.5 text-sm font-bold transition-all " +
                      (units === id
                        ? "border-clay bg-[#fbe4da] text-clay-deep"
                        : "border-ink/15 bg-paper text-ink-soft hover:border-ink/35")
                    }
                  >
                    <Scale className="mr-1.5 inline h-4 w-4" aria-hidden />
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <div>
            <h1 className="font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
              Any confirmed or suspected allergies?
            </h1>
            <p className="mt-2 text-ink-soft">
              These are <strong>hard-blocked everywhere</strong> — never
              suggested, never an ingredient. Tap none if all clear.
            </p>
            <div className="mt-7 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {ALLERGEN_GROUPS.map((g) => {
                const active = avoid.includes(g);
                return (
                  <button
                    key={g}
                    type="button"
                    onClick={() =>
                      setAvoid((a) => (active ? a.filter((x) => x !== g) : [...a, g]))
                    }
                    aria-pressed={active}
                    className={
                      "flex items-center justify-between rounded-2xl border-2 px-4 py-3 text-sm font-bold transition-all " +
                      (active
                        ? "border-berry bg-berry-soft text-berry"
                        : "border-ink/12 bg-paper text-ink hover:border-ink/30")
                    }
                  >
                    {ALLERGEN_LABELS[g]}
                    {active && <Check className="h-4 w-4" aria-hidden />}
                  </button>
                );
              })}
            </div>
            <Card className="mt-6">
              <div className="flex items-start gap-3">
                <Egg className="mt-0.5 h-5 w-5 shrink-0 text-clay" aria-hidden />
                <p className="text-sm leading-relaxed text-ink-soft">
                  No allergies? Great — TinyTable will <strong>deliberately
                  introduce</strong> each of these one at a time, starting with
                  peanut and egg. Early, planned exposure is how you prevent
                  allergies, not cause them.{" "}
                  <SourceBadge source="LEAP" /> <SourceBadge source="AAP" />
                </p>
              </div>
            </Card>
          </div>
        )}

        {step === 4 && (
          <div>
            <h1 className="font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
              Ready, {name.trim() || "chef"}&apos;s parent.
            </h1>
            <p className="mt-2 text-ink-soft">Here&apos;s what we&apos;ll do with this:</p>
            <ul className="mt-6 space-y-3">
              {[
                ["Store it on this device only", "No account, no cloud, no trackers in v1."],
                [
                  "Screen every meal for " + (name.trim() || "your baby") + "'s exact age",
                  "Honey, salt, choking shapes, mercury, your blocked allergens — checked twice, every plan.",
                ],
                ["Balance the week", "Iron twice a day, variety, and the allergen schedule woven in."],
              ].map(([t, b]) => (
                <li key={t} className="flex items-start gap-3 rounded-2xl border-2 border-ink/10 bg-paper p-4">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-forest text-cream">
                    <Check className="h-3.5 w-3.5" aria-hidden />
                  </span>
                  <div>
                    <p className="text-sm font-extrabold text-ink">{t}</p>
                    <p className="text-xs text-ink-soft">{b}</p>
                  </div>
                </li>
              ))}
            </ul>
            <label className="mt-6 flex cursor-pointer items-start gap-3 rounded-2xl border-2 border-ink/15 bg-cream-deep/50 p-4">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                className="mt-0.5 h-5 w-5 accent-[var(--color-forest)]"
              />
              <span className="text-xs leading-relaxed text-ink-soft">
                I understand TinyTable offers <strong>educational guidance, not
                medical advice</strong>, and I&apos;ll confirm choices with our
                pediatrician — especially for allergies. Data about my baby
                stays on this device.
              </span>
            </label>
          </div>
        )}
      </div>

      <div className="sticky bottom-0 mt-8 flex items-center justify-between gap-3 bg-gradient-to-t from-cream via-cream py-4">
        {step > 0 ? (
          <Button variant="ghost" onClick={() => setStep((s) => s - 1)}>
            <ArrowLeft className="h-4 w-4" aria-hidden /> Back
          </Button>
        ) : (
          <Link href="/"><Button variant="ghost">Cancel</Button></Link>
        )}
        <div className="flex items-center gap-3">
          {step === 4 && avoid.length === 0 && <Chip tone="sage">Allergens will be scheduled</Chip>}
          {step < 4 ? (
            <Button
              size="lg"
              disabled={!canNext}
              onClick={() => setStep((s) => s + 1)}
            >
              Continue <ArrowRight className="h-4 w-4" aria-hidden />
            </Button>
          ) : (
            <Button size="lg" disabled={!consent || !approach || !birthDate} onClick={finish}>
              <Milk className="h-5 w-5" aria-hidden /> Let&apos;s eat
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
