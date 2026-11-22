"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui";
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
import { ArrowLeft, ArrowRight, Check } from "lucide-react";

const STEPS = ["Subject", "Method", "Rules", "Threats", "Launch"] as const;

const APPROACHES: { id: FeedingApproach; title: string; body: string }[] = [
  {
    id: "puree",
    title: "Spoon-led purées",
    body: "Smooth start, textures stepped up month by month.",
  },
  {
    id: "blw",
    title: "Baby-led weaning",
    body: "Soft finger foods from day one — baby drives, you supervise.",
  },
  {
    id: "mixed",
    title: "A bit of both",
    body: "Purées some meals, finger foods others. Most families land here.",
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
    <div className="mx-auto flex min-h-dvh max-w-3xl flex-col px-4 py-6 sm:px-6">
      <header className="flex items-center justify-between">
        <Link href="/"><Logo compact /></Link>
        <p className="hud text-text-low">
          step {String(step + 1).padStart(2, "0")} / 0{STEPS.length} · {STEPS[step]}
        </p>
      </header>

      {/* progress rail */}
      <div className="mt-6 flex items-center gap-1.5" role="progressbar" aria-valuenow={step + 1} aria-valuemin={1} aria-valuemax={STEPS.length}>
        {STEPS.map((s, i) => (
          <div
            key={s}
            className={
              "h-[3px] flex-1 rounded-full transition-all duration-500 " +
              (i < step ? "bg-lime/50" : i === step ? "bg-lime shadow-[0_0_12px_var(--color-lime-glow)]" : "bg-white/10")
            }
            title={s}
          />
        ))}
      </div>

      <div key={step} className="animate-rise mt-12 flex-1">
        {step === 0 && (
          <div>
            <p className="hud text-lime">Subject profile</p>
            <h1 className="mt-3 font-display text-5xl leading-[1.02] tracking-tight text-text-hi sm:text-6xl">
              Who are we <em className="text-lime">feeding?</em>
            </h1>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-text-mid">
              Plans track age in completed months — the unit pediatric guidance
              actually uses. This stays on your device.
            </p>
            <div className="mt-10 space-y-6">
              <div>
                <label htmlFor="baby-name" className="hud text-text-low">
                  Name or nickname
                </label>
                <input
                  id="baby-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Luna"
                  maxLength={24}
                  className="mt-2.5 w-full rounded-xl border border-line bg-ink-1 px-4 py-3.5 text-lg font-medium text-text-hi placeholder:text-text-low/50 focus:border-lime/60 outline-none transition-colors"
                  autoFocus
                />
              </div>
              <div>
                <label htmlFor="birth-date" className="hud text-text-low">
                  Date of birth
                </label>
                <input
                  id="birth-date"
                  type="date"
                  value={birthDate}
                  max={new Date().toISOString().slice(0, 10)}
                  min="2020-01-01"
                  onChange={(e) => setBirthDate(e.target.value)}
                  className="mt-2.5 w-full rounded-xl border border-line bg-ink-1 px-4 py-3.5 text-lg font-medium text-text-hi focus:border-lime/60 outline-none [color-scheme:dark] transition-colors"
                />
                <div className="mt-3 flex flex-wrap items-center gap-2.5">
                  {birthIsFuture && (
                    <p className="hud text-berry">
                      that&apos;s in the future — babies can&apos;t time travel yet
                    </p>
                  )}
                  {ageMonths !== null && !birthIsFuture && (
                    <p className="font-mono text-sm text-lime">
                      AGE = {ageMonths} MO
                      {tooYoung ? " · early for solids" : toddler ? " · toddler table" : " · cleared to plan"}
                    </p>
                  )}
                </div>
              </div>
              {tooYoung && (
                <div className="rounded-2xl border border-apricot/30 bg-apricot/5 p-5">
                  <p className="text-sm leading-relaxed text-text-hi">
                    <span className="font-display text-lg italic text-apricot">Milk is the whole menu right now.</span>{" "}
                    Solids usually start around 6 months — when baby sits with
                    support and eyes your plate.
                  </p>
                  <p className="mt-2.5 flex items-center gap-2 text-xs text-text-mid">
                    <SourceBadge source="WHO" /> <SourceBadge source="AAP" />
                    <span>Finish setup — we&apos;ll show what&apos;s coming instead of plans.</span>
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {step === 1 && (
          <div>
            <p className="hud text-lime">Feeding method</p>
            <h1 className="mt-3 font-display text-5xl leading-[1.02] tracking-tight text-text-hi sm:text-6xl">
              Spoon, hands, <em className="text-lime">or both?</em>
            </h1>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-text-mid">
              No wrong answer — this shapes textures and shapes, not judgment.
            </p>
            <div className="mt-10 grid gap-3.5 sm:grid-cols-3">
              {APPROACHES.map(({ id, title, body }) => {
                const active = approach === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setApproach(id)}
                    aria-pressed={active}
                    className={
                      "rounded-2xl border p-6 text-left transition-all " +
                      (active
                        ? "border-lime/60 bg-lime/[0.07] shadow-[0_0_32px_-10px_var(--color-lime-glow)]"
                        : "border-line bg-white/[0.02] hover:border-line-strong")
                    }
                  >
                    <span className="flex items-center justify-between">
                      <span className="hud text-text-low">0{APPROACHES.findIndex((a) => a.id === id) + 1}</span>
                      {active && <Check className="h-4 w-4 text-lime" aria-hidden />}
                    </span>
                    <p className="mt-4 font-display text-xl text-text-hi">{title}</p>
                    <p className="mt-1.5 text-xs leading-relaxed text-text-mid">{body}</p>
                  </button>
                );
              })}
            </div>
            <p className="mt-5 flex items-center gap-2 text-xs text-text-low">
              Both paths meet the same safety bar. <SourceBadge source="NHS" />
            </p>
          </div>
        )}

        {step === 2 && (
          <div>
            <p className="hud text-lime">House rules</p>
            <h1 className="mt-3 font-display text-5xl leading-[1.02] tracking-tight text-text-hi sm:text-6xl">
              Any food rules <em className="text-lime">in the family?</em>
            </h1>
            <div className="mt-10 flex flex-wrap gap-2.5">
              {DIETS.map((d) => {
                const active = diet === d.id;
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setDiet(d.id)}
                    aria-pressed={active}
                    className={
                      "rounded-xl border px-5 py-3 text-sm font-semibold transition-all " +
                      (active
                        ? "border-lime/60 bg-lime/10 text-lime"
                        : "border-line bg-white/[0.02] text-text-mid hover:border-line-strong hover:text-text-hi")
                    }
                  >
                    {d.label}
                  </button>
                );
              })}
            </div>
            {diet === "vegan" && (
              <div className="mt-6 rounded-2xl border border-apricot/30 bg-apricot/5 p-5 text-sm leading-relaxed text-text-hi">
                <span className="font-display italic text-apricot">Heads-up for vegan babies:</span> B12
                must come from supplements, and iron + zinc need extra care.
                Plans work around it — but loop in your pediatrician or a
                registered dietitian. <SourceBadge source="AAP" />
              </div>
            )}
            <div className="mt-12">
              <p className="hud text-text-low">Units of measure</p>
              <div className="mt-3 flex gap-2.5">
                {([["us", "Cups & oz · US"], ["metric", "Grams & ml"]] as const).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setUnits(id)}
                    aria-pressed={units === id}
                    className={
                      "rounded-xl border px-5 py-3 font-mono text-xs font-medium tracking-wide transition-all " +
                      (units === id
                        ? "border-apricot/60 bg-apricot/10 text-apricot"
                        : "border-line bg-white/[0.02] text-text-mid hover:border-line-strong")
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
          <div>
            <p className="hud text-lime">Known threats</p>
            <h1 className="mt-3 font-display text-5xl leading-[1.02] tracking-tight text-text-hi sm:text-6xl">
              Confirmed or <em className="text-berry">suspected allergies?</em>
            </h1>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-text-mid">
              Selected groups are <span className="text-berry font-semibold">hard-blocked everywhere</span> —
              never suggested, never an ingredient, not even a trace. Tap
              nothing if all clear.
            </p>
            <div className="mt-10 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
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
                      "flex items-center justify-between rounded-xl border px-4 py-3.5 text-sm font-semibold transition-all " +
                      (active
                        ? "border-berry/60 bg-berry/10 text-berry"
                        : "border-line bg-white/[0.02] text-text-mid hover:border-line-strong hover:text-text-hi")
                    }
                  >
                    {ALLERGEN_LABELS[g]}
                    {active && <Check className="h-4 w-4" aria-hidden />}
                  </button>
                );
              })}
            </div>
            <div className="mt-8 rounded-2xl border border-line bg-white/[0.02] p-5">
              <p className="text-sm leading-relaxed text-text-mid">
                <span className="font-display italic text-lime text-base">No allergies?</span> Even
                better — TinyTable will deliberately introduce each of these
                one at a time, starting with peanut and egg. Early, planned
                exposure is how you <em>prevent</em> allergies, not cause
                them. <SourceBadge source="LEAP" /> <SourceBadge source="AAP" />
              </p>
            </div>
          </div>
        )}

        {step === 4 && (
          <div>
            <p className="hud text-lime">Launch checklist</p>
            <h1 className="mt-3 font-display text-5xl leading-[1.02] tracking-tight text-text-hi sm:text-6xl">
              Ready, <em className="text-lime">{name.trim() || "chef"}&apos;s</em> parent.
            </h1>
            <div className="mt-10 space-y-3">
              {[
                ["Local-only storage", "No account, no cloud, no trackers in v1 — data about your baby never leaves this device."],
                ["Dual-pass screening", "Every meal checked before planning and again as guardrail, for " + (name.trim() || "your baby") + "'s exact age in months."],
                ["Balanced by design", "Iron twice a day, variety vs this week, allergen schedule woven in automatically."],
              ].map(([t, b], i) => (
                <div key={t} className="flex items-start gap-4 rounded-2xl border border-line bg-white/[0.02] p-5">
                  <span className="font-mono text-xs font-semibold text-lime mt-0.5">[{String(i + 1).padStart(2, "0")}]</span>
                  <div>
                    <p className="font-semibold text-text-hi">{t}</p>
                    <p className="mt-1 text-xs leading-relaxed text-text-mid">{b}</p>
                  </div>
                </div>
              ))}
            </div>
            <label className="mt-7 flex cursor-pointer items-start gap-3.5 rounded-2xl border border-line bg-ink-1 p-5">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                className="mt-0.5 h-5 w-5 accent-[var(--color-lime)]"
              />
              <span className="text-xs leading-relaxed text-text-mid">
                I understand TinyTable offers <span className="text-text-hi font-semibold">educational
                guidance, not medical advice</span>, and I&apos;ll confirm choices
                with our pediatrician — especially for allergies. Data about my
                baby stays on this device.
              </span>
            </label>
          </div>
        )}
      </div>

      <div className="sticky bottom-0 mt-10 flex items-center justify-between gap-3 bg-gradient-to-t from-ink-0 via-ink-0 py-5">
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
