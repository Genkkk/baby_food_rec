"use client"; import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Logo } from "@/components/logo";
import { Button, Card } from "@/components/ui";
import { SourceBadge } from "@/components/source-badge";
import { useApp } from "@/lib/app-state";
import { ageInMonths } from "@/lib/domain/stages";
import { ALLERGEN_GROUPS, ALLERGEN_LABELS, type AllergenGroup, type BabyProfile, type DietStyle, type FeedingApproach,
} from "@/lib/domain/types";
import { ArrowLeft, ArrowRight, Check } from "lucide-react"; const STEPS = ["Baby", "Feeding", "Rules", "Allergies", "Done"] as const; const APPROACHES: { id: FeedingApproach; title: string; body: string }[] = [
  { id: "puree", title: "Spoon-fed", body: "Purées first, textures stepped up month by month." },
  { id: "blw", title: "Baby-led", body: "Soft finger foods from the start. Baby feeds themselves." },
  { id: "mixed", title: "Both", body: "Purées for some meals, finger foods for others. Most families end up here." },
]; const DIETS: { id: DietStyle; label: string }[] = [
  { id: "none", label: "None" },
  { id: "vegetarian", label: "Vegetarian" },
  { id: "vegan", label: "Vegan" },
  { id: "pescatarian", label: "Pescatarian" },
  { id: "halal", label: "Halal" },
  { id: "kosher", label: "Kosher" },
  { id: "gluten_free", label: "Gluten-free" },
]; export default function OnboardingPage() { const router = useRouter(); const { setProfile, acceptConsent, state } = useApp(); const [step, setStep] = useState(0); const [name, setName] = useState(state.profile?.name ?? ""); const [birthDate, setBirthDate] = useState(state.profile?.birthDate ?? ""); const [approach, setApproach] = useState<FeedingApproach | null>(state.profile?.feedingApproach ?? null); const [diet, setDiet] = useState<DietStyle>(state.profile?.dietStyle ?? "none"); const [avoid, setAvoid] = useState<AllergenGroup[]>(state.profile?.allergenAvoid ?? []); const [units, setUnits] = useState<"us" | "metric">(state.profile?.units ?? "us"); const [consent, setConsent] = useState(false); const ageMonths = useMemo(() => { if (!birthDate) return null; try { return ageInMonths(birthDate);
    } catch { return null;
    }
  }, [birthDate]); const birthIsFuture = birthDate ? new Date(birthDate + "T00:00:00") > new Date() : false; const tooYoung = ageMonths !== null && ageMonths < 4; const canNext =
    (step === 0 && name.trim().length > 0 && birthDate !== "" && !birthIsFuture) ||
    (step === 1 && approach !== null) || step === 2 || step === 3 ||
    (step === 4 && consent); function finish() { if (!approach || !birthDate) return; const profile: BabyProfile = { name: name.trim(), birthDate, feedingApproach: approach, dietStyle: diet, allergenAvoid: avoid, likedFoodIds: state.profile?.likedFoodIds ?? [], dislikedFoodIds: state.profile?.dislikedFoodIds ?? [], units,
    }; setProfile(profile); acceptConsent(); router.push("/today");
  } const titles = [
    <>Who are we feeding?</>,
    <>How do you want to feed?</>,
    <>Any food rules in the family?</>,
    <>Any known or suspected allergies?</>,
    <>Ready{name.trim() ? ", " + name.trim() + "'s parent" : ""}.</>,
  ]; return (
    <div className="mx-auto flex min-h-dvh max-w-2xl flex-col px-4 py-6 sm:px-6">
      <header className="flex items-center justify-between">
        <Link href="/" className="flex min-h-9 items-center"><Logo compact /></Link>
        <p className="nums text-xs text-ink-faint">Step {step + 1} of {STEPS.length}</p> </header>

      <div className="mt-5 flex items-center gap-1" role="progressbar" aria-valuenow={step + 1} aria-valuemin={1} aria-valuemax={STEPS.length}>
        {STEPS.map((s, i) => (
          <div key={s} className={"h-1 flex-1 rounded-full transition-colors " + (i <= step ? "bg-clay" : "bg-line")} title={s} />
        ))} </div>

      <div key={step} className="animate-rise mt-8 flex-1">
        <h1 className="font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">{titles[step]}</h1>

        {step === 0 && (
          <div className="mt-6 space-y-5">
            <p className="text-sm leading-relaxed text-ink-soft"> Plans track age in completed months, which is the unit pediatric guidance uses. </p>
            <div>
              <label htmlFor="baby-name" className="text-sm font-medium text-ink"> Baby&apos;s name or nickname</label>
              <input id="baby-name" name="baby-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Luna" maxLength={24} autoComplete="off" spellCheck={false} className="field mt-1.5" autoFocus
              /> </div>
            <div>
              <label htmlFor="birth-date" className="text-sm font-medium text-ink"> Date of birth</label>
              <input id="birth-date" name="birth-date" type="date" value={birthDate} max={new Date().toISOString().slice(0, 10)} min="2020-01-01" onChange={(e) => setBirthDate(e.target.value)} className="field mt-1.5 [color-scheme:light]"
              />
              {birthIsFuture && (
                <p role="alert" className="mt-2 text-sm font-medium text-berry">That date is in the future.</p>
              )}
              {ageMonths !== null && !birthIsFuture && (
                <p className="nums mt-2 inline-flex rounded-full bg-clay-soft px-3 py-1 text-[13px] font-medium text-clay">
                  {ageMonths} months old
                  {tooYoung ? ", early for solids" : ""} </p>
              )} </div>
            {tooYoung && (
              <Card className="bg-amber-soft/50">
                <p className="text-sm leading-relaxed text-ink">
                  <span className="font-semibold">Milk is the whole menu right now, and that is how it should be.</span>{" "} Solids usually start around 6 months, when baby sits with support and shows interest in your plate. </p>
                <p className="mt-2 flex items-center gap-1.5 text-xs text-ink-soft">
                  <SourceBadge source="WHO" /> <SourceBadge source="AAP" />
                  <span>You can finish setup. We will show what is coming instead of plans.</span> </p> </Card>
            )} </div>
        )}

        {step === 1 && (
          <div className="mt-6">
            <p className="text-sm leading-relaxed text-ink-soft">This shapes textures and shapes. There is no wrong answer.</p>
            <div className="mt-5 grid gap-3 sm:grid-cols-3" role="radiogroup" aria-label="Feeding approach">
              {APPROACHES.map(({ id, title, body }) => { const active = approach === id; return (
                  <button key={id} type="button" role="radio" aria-checked={active} onClick={() => setApproach(id)} className={
                      "rounded-xl border p-4 text-left transition-[border-color,background-color] " +
                      (active ? "border-clay bg-clay-soft/40" : "border-line bg-card hover:border-line-strong")
                    }
                  >
                    <div className="flex items-center justify-between">
                      <p className="font-semibold text-ink">{title}</p>
                      {active && <Check className="h-4 w-4 text-clay" aria-hidden />} </div>
                    <p className="mt-1 text-[13px] leading-relaxed text-ink-soft">{body}</p> </button>
                );
              })} </div>
            <p className="mt-4 flex items-center gap-1.5 text-xs text-ink-faint"> Both paths meet the same safety bar. <SourceBadge source="NHS" /> </p> </div>
        )}

        {step === 2 && (
          <div className="mt-6">
            <p className="text-sm leading-relaxed text-ink-soft">We only suggest recipes that respect them.</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {DIETS.map((d) => (
                <button key={d.id} type="button" aria-pressed={diet === d.id} onClick={() => setDiet(d.id)} className={"h-9 rounded-lg border px-3.5 text-[13px] font-medium transition-[border-color,background-color] " + (diet === d.id ? "border-clay bg-clay text-white" : "border-line-strong bg-card text-ink-soft hover:border-ink-soft")}
                >
                  {d.label} </button>
              ))} </div>
            {diet === "vegan" && (
              <Card className="mt-5 bg-amber-soft/50">
                <p className="text-sm leading-relaxed text-ink">
                  <span className="font-semibold">For vegan babies:</span> B12 must come from supplements and iron and zinc need extra care. Plans work around it, but please involve your pediatrician or a dietitian. <SourceBadge source="AAP" /> </p> </Card>
            )}
            <div className="mt-8">
              <p className="text-sm font-medium text-ink">Units</p>
              <div className="mt-2 flex gap-2">
                {([["us", "Cups and ounces"], ["metric", "Grams and millilitres"]] as const).map(([id, label]) => (
                  <button key={id} type="button" aria-pressed={units === id} onClick={() => setUnits(id)} className={"h-9 rounded-lg border px-3.5 text-[13px] font-medium transition-[border-color,background-color] " + (units === id ? "border-amber bg-amber-soft text-amber-deep" : "border-line-strong bg-card text-ink-soft hover:border-ink-soft")}
                  >
                    {label} </button>
                ))} </div> </div> </div>
        )}

        {step === 3 && (
          <div className="mt-6">
            <p className="text-sm leading-relaxed text-ink-soft"> Selected groups are <span className="font-semibold text-berry">blocked everywhere</span>. Tap none if all clear. </p>
            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {ALLERGEN_GROUPS.map((g) => { const active = avoid.includes(g); return (
                  <button key={g} type="button" aria-pressed={active} onClick={() => setAvoid((a) => (active ? a.filter((x) => x !== g) : [...a, g]))} className={"flex h-10 items-center justify-between rounded-lg border px-3 text-[13px] font-medium transition-[border-color,background-color] " + (active ? "border-berry bg-berry-soft text-berry" : "border-line-strong bg-card text-ink hover:border-ink-soft")}
                  >
                    {ALLERGEN_LABELS[g]}
                    {active && <Check className="h-3.5 w-3.5" aria-hidden />} </button>
                );
              })} </div>
            <Card className="mt-5 bg-card-soft">
              <p className="text-sm leading-relaxed text-ink-soft"> No allergies? We will introduce each of these one at a time, starting with peanut and egg. Early, planned exposure is how allergies are prevented, not caused. <SourceBadge source="LEAP" /> <SourceBadge source="AAP" /> </p> </Card> </div>
        )}

        {step === 4 && (
          <div className="mt-6 space-y-3">
            {[
              ["Stays on this device", "No account, no cloud, no trackers in v1."],
              ["Screened twice", "Honey, salt, choking shapes, mercury and your blocked allergens, checked before planning and again before serving."],
              ["Balanced by design", "Iron twice a day, variety through the week, the allergen schedule woven in."],
            ].map(([t, b]) => (
              <div key={t} className="flex gap-3 rounded-xl border border-line bg-card p-4">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-clay" aria-hidden />
                <div>
                  <p className="text-sm font-semibold text-ink">{t}</p>
                  <p className="mt-0.5 text-[13px] leading-relaxed text-ink-soft">{b}</p> </div> </div>
            ))}
            <label className="mt-2 flex cursor-pointer items-start gap-3 rounded-xl border border-line bg-card p-4">
              <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[var(--color-clay)]" />
              <span className="text-[13px] leading-relaxed text-ink-soft"> I understand TinyTable offers <span className="font-semibold text-ink">educational guidance, not medical advice</span>, and I will confirm choices with our pediatrician. Data about my baby stays on this device. </span></label> </div>
        )} </div>

      <div className="sticky bottom-0 mt-8 flex items-center justify-between gap-3 bg-gradient-to-t from-bg via-bg py-4">
        {step > 0 ? (
          <Button variant="ghost" onClick={() => setStep((s) => s - 1)}>
            <ArrowLeft className="h-4 w-4" aria-hidden /> Back </Button>
        ) : (
          <Link href="/"><Button variant="ghost">Cancel</Button></Link>
        )}
        {step < 4 ? (
          <Button size="lg" disabled={!canNext} onClick={() => setStep((s) => s + 1)}> Continue <ArrowRight className="h-4 w-4" aria-hidden /> </Button>
        ) : (
          <Button size="lg" disabled={!consent || !approach || !birthDate} onClick={finish}> See today&apos;s plan <ArrowRight className="h-4 w-4" aria-hidden /> </Button>
        )} </div> </div>
  );
}
