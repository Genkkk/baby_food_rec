"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Logo } from "@/components/logo";
import { Button, Card } from "@/components/ui";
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
import { ArrowLeft, ArrowRight, Check, Heart } from "lucide-react";

const STEPS = ["Baby", "Approach", "Diet", "Allergies", "Ready"] as const;

const APPROACHES: { id: FeedingApproach; emoji: string; title: string; body: string }[] = [
  { id: "puree", emoji: "🥄", title: "Spoon-led purées", body: "A smooth, classic start — textures step up month by month." },
  { id: "blw", emoji: "🥕", title: "Baby-led weaning", body: "Soft finger foods from the start. Baby feeds themselves; you sit close." },
  { id: "mixed", emoji: "🌈", title: "A bit of both", body: "Purées some meals, finger foods others. Most families land here." },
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

  const headings: Record<number, { eyebrow: string; title: React.ReactNode }> = {
    0: { eyebrow: "Step 1 · Your baby", title: <>Who are we <span className="marker">feeding?</span></> },
    1: { eyebrow: "Step 2 · Feeding style", title: <>Spoon, hands, <span className="marker">or both?</span></> },
    2: { eyebrow: "Step 3 · Food rules", title: <>Any food rules <span className="marker">in the family?</span></> },
    3: { eyebrow: "Step 4 · Allergies", title: <>Any known or <span className="marker">suspected allergies?</span></> },
    4: { eyebrow: "Step 5 · Ready", title: <>All set, <span className="marker">{name.trim() || "chef"}&apos;s parent.</span></> },
  };

  return (
    <div className="mx-auto flex min-h-dvh max-w-2xl flex-col px-4 py-6 sm:px-6">
      <header className="flex items-center justify-between">
        <Link href="/"><Logo compact /></Link>
        <p className="label text-ink-faint">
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
              (i < step ? "bg-sage" : i === step ? "bg-sage-deep" : "bg-line")
            }
            title={s}
          />
        ))}
      </div>

      <div key={step} className="animate-rise mt-8 flex-1">
        <p className="label text-peach-deep">{headings[step].eyebrow}</p>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
          {headings[step].title}
        </h1>

        {step === 0 && (
          <div className="mt-7 space-y-5">
            <p className="text-sm leading-relaxed text-ink-soft">
              Plans track your baby&apos;s age in months — the unit pediatric
              guidance actually uses.
            </p>
            <div>
              <label htmlFor="baby-name" className="label text-ink-soft">
                Baby&apos;s name or nickname
              </label>
              <input
                id="baby-name"
                name="baby-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Luna…"
                maxLength={24}
                autoComplete="off"
                spellCheck={false}
                className="field mt-2 text-lg"
                autoFocus
              />
            </div>
            <div>
              <label htmlFor="birth-date" className="label text-ink-soft">
                Date of birth
              </label>
              <input
                id="birth-date"
                name="birth-date"
                type="date"
                value={birthDate}
                max={new Date().toISOString().slice(0, 10)}
                min="2020-01-01"
                onChange={(e) => setBirthDate(e.target.value)}
                className="field mt-2 text-lg [color-scheme:light]"
              />
              {birthIsFuture && (
                <p className="mt-2 text-sm font-bold text-rose">
                  That&apos;s in the future — babies can&apos;t time travel yet.
                </p>
              )}
              {ageMonths !== null && !birthIsFuture && (
                <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-sage-soft px-3 py-1 text-sm font-bold text-sage-deep">
                  <Heart className="h-3.5 w-3.5 fill-current" aria-hidden />
                  {ageMonths} months old
                  {tooYoung ? " — a little early for solids" : toddler ? " — toddler table time" : ""}
                </p>
              )}
            </div>
            {tooYoung && (
              <Card className="border-peach/50 bg-peach-soft/50">
                <p className="text-sm leading-relaxed text-ink">
                  <strong className="font-display text-base">Milk is the whole menu right now — and that&apos;s perfect.</strong>{" "}
                  Solids usually start around 6 months, when baby sits with support
                  and shows interest in your plate.
                </p>
                <p className="mt-2 flex items-center gap-1.5 text-xs text-ink-soft">
                  <SourceBadge source="WHO" /> <SourceBadge source="AAP" />
                  <span>Finish setup — we&apos;ll show what&apos;s coming instead of plans.</span>
                </p>
              </Card>
            )}
          </div>
        )}

        {step === 1 && (
          <div className="mt-7">
            <p className="text-sm leading-relaxed text-ink-soft">
              No wrong answer — this shapes textures and shapes, not judgment.
            </p>
            <div className="mt-6 grid gap-3 sm:grid-cols-3">
              {APPROACHES.map(({ id, emoji, title, body }) => {
                const active = approach === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setApproach(id)}
                    aria-pressed={active}
                    className={
                      "rounded-3xl border-2 p-5 text-left transition-[color,background-color,border-color,box-shadow,transform,opacity] " +
                      (active
                        ? "border-sage bg-sage-soft/60 shadow-lift -rotate-1"
                        : "border-line bg-card hover:border-line-strong")
                    }
                  >
                    <span className="text-3xl">{emoji}</span>
                    <p className="mt-3 font-display text-lg font-bold text-ink">{title}</p>
                    <p className="mt-1 text-xs leading-relaxed text-ink-soft">{body}</p>
                    {active && (
                      <span className="mt-3 inline-flex items-center gap-1 rounded-full bg-sage-deep px-2.5 py-1 text-[11px] font-bold text-white">
                        <Check className="h-3 w-3" aria-hidden /> chosen
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
            <p className="mt-4 flex items-center gap-1.5 text-xs text-ink-soft">
              Both paths meet the same safety bar. <SourceBadge source="NHS" />
            </p>
          </div>
        )}

        {step === 2 && (
          <div className="mt-7">
            <p className="text-sm leading-relaxed text-ink-soft">
              We&apos;ll only suggest recipes that respect them.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              {DIETS.map((d) => {
                const active = diet === d.id;
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setDiet(d.id)}
                    aria-pressed={active}
                    className={
                      "rounded-full border-2 px-5 py-2.5 text-sm font-bold transition-[color,background-color,border-color,box-shadow,transform,opacity] " +
                      (active
                        ? "border-sage-deep bg-sage-deep text-white"
                        : "border-line bg-card text-ink-soft hover:border-line-strong")
                    }
                  >
                    {d.label}
                  </button>
                );
              })}
            </div>
            {diet === "vegan" && (
              <Card className="mt-6 border-honey/60 bg-honey-soft/60">
                <p className="text-sm leading-relaxed text-ink">
                  <strong className="font-display text-base">A gentle heads-up for vegan babies:</strong> B12
                  must come from supplements, and iron + zinc need extra care.
                  TinyTable plans around it — but please loop in your pediatrician
                  or a registered dietitian. <SourceBadge source="AAP" />
                </p>
              </Card>
            )}
            <div className="mt-10">
              <p className="label text-ink-soft">Units</p>
              <div className="mt-2 flex gap-2">
                {([["us", "Cups & oz (US)"], ["metric", "Grams & ml"]] as const).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setUnits(id)}
                    aria-pressed={units === id}
                    className={
                      "rounded-full border-2 px-5 py-2.5 text-sm font-bold transition-[color,background-color,border-color,box-shadow,transform,opacity] " +
                      (units === id
                        ? "border-peach-deep bg-peach-soft text-peach-deep"
                        : "border-line bg-card text-ink-soft hover:border-line-strong")
                    }
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="mt-7">
            <p className="text-sm leading-relaxed text-ink-soft">
              Selected groups are <strong className="text-rose">hard-blocked everywhere</strong> —
              never suggested, never an ingredient. Tap none if all clear.
            </p>
            <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {ALLERGEN_GROUPS.map((g) => {
                const active = avoid.includes(g);
                return (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setAvoid((a) => (active ? a.filter((x) => x !== g) : [...a, g]))}
                    aria-pressed={active}
                    className={
                      "flex items-center justify-between rounded-2xl border-2 px-4 py-3 text-sm font-bold transition-[color,background-color,border-color,box-shadow,transform,opacity] " +
                      (active
                        ? "border-rose bg-rose-soft text-rose"
                        : "border-line bg-card text-ink hover:border-line-strong")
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
                <span className="text-2xl">🥜</span>
                <p className="text-sm leading-relaxed text-ink-soft">
                  No allergies? Wonderful — TinyTable will <strong>gently introduce</strong> each
                  of these one at a time, starting with peanut and egg. Early,
                  planned exposure is how you prevent allergies, not cause them.{" "}
                  <SourceBadge source="LEAP" /> <SourceBadge source="AAP" />
                </p>
              </div>
            </Card>
          </div>
        )}

        {step === 4 && (
          <div className="mt-7 space-y-3">
            {[
              ["💛", "Stays on this device", "No account, no cloud, no trackers in v1 — data about your baby never leaves your browser."],
              ["🛡️", "Screened twice, every plan", "Honey, salt, choking shapes, mercury, your blocked allergens — checked before planning and again before serving, for " + (name.trim() || "your baby") + "'s exact age."],
              ["🌱", "Balanced by design", "Iron twice a day, variety through the week, and the allergen schedule woven in automatically."],
            ].map(([emoji, t, b]) => (
              <div key={t} className="card flex items-start gap-4 p-4">
                <span className="text-2xl">{emoji}</span>
                <div>
                  <p className="text-sm font-bold text-ink">{t}</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-ink-soft">{b}</p>
                </div>
              </div>
            ))}
            <label className="card mt-5 flex cursor-pointer items-start gap-3 p-4 hover:bg-card-soft">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                className="mt-0.5 h-5 w-5 accent-[var(--color-sage-deep)]"
              />
              <span className="text-xs leading-relaxed text-ink-soft">
                I understand TinyTable offers <strong className="text-ink">educational guidance, not
                medical advice</strong>, and I&apos;ll confirm choices with our
                pediatrician — especially for allergies. Data about my baby
                stays on this device.
              </span>
            </label>
          </div>
        )}
      </div>

      <div className="sticky bottom-0 mt-8 flex items-center justify-between gap-3 bg-gradient-to-t from-bg via-bg py-4">
        {step > 0 ? (
          <Button variant="ghost" onClick={() => setStep((s) => s - 1)}>
            <ArrowLeft className="h-4 w-4" aria-hidden /> Back
          </Button>
        ) : (
          <Link href="/"><Button variant="ghost">Cancel</Button></Link>
        )}
        {step < 4 ? (
          <Button size="lg" disabled={!canNext} onClick={() => setStep((s) => s + 1)}>
            Continue <ArrowRight className="h-4 w-4" aria-hidden />
          </Button>
        ) : (
          <Button size="lg" disabled={!consent || !approach || !birthDate} onClick={finish}>
            Let&apos;s eat <ArrowRight className="h-4 w-4" aria-hidden />
          </Button>
        )}
      </div>
    </div>
  );
}
