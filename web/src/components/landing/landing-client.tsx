"use client";

/**
 * LandingClient (TT-18), v4 "Kitchen Table": an editorial hero (huge type,
 * the inline "Can baby eat…?" lookup), a table composition of four
 * placemats (the day, as plates), the safety proof as an ink field, the
 * three jobs as an editorial numbered list, food guides as a shelf of
 * plates, and the FAQ as an accordion. The FAQ JSON-LD is emitted by the
 * server wrapper (app/page.tsx). A returning parent (profile exists) is
 * sent straight to /today.
 */

import Link from "next/link";
import { useEffect, useState } from "react";
import { FoodArt } from "@/components/food-art/food-art";
import { MealArt } from "@/components/food-art/meal-art";
import { Pip } from "@/components/pip/pip";
import { Logo } from "@/components/pip/logo";
import { SourceBadge, type SourceKey } from "@/components/source-badge";
import { ButtonLink, Plate, type PlateTone } from "@/components/ui";
import { PLANS, formatPrice } from "@/lib/domain/billing";
import { useApp } from "@/lib/app-state";
import { LANDING_FAQS } from "./faq";
import { HeroLookup } from "./hero-lookup";
import { topFoods } from "./top-foods";

const TRUST_SOURCES: SourceKey[] = ["AAP", "NHS", "FDA", "WHO", "CDC"];

/** The rules the engine enforces before any AI runs (README, safety.ts). */
const REDLINES: { rule: string; detail: string }[] = [
  { rule: "No honey before 12 months", detail: "Infant botulism risk" },
  { rule: "No added salt or sugar", detail: "Screened in every recipe" },
  { rule: "Choking shapes cut safe", detail: "Grapes quartered, nuts as butter" },
  { rule: "High-mercury fish blocked", detail: "FDA advice list" },
  { rule: "Big-9 allergens, one at a time", detail: "With an observation window" },
  { rule: "Rice rotated", detail: "Arsenic-aware grains" },
];

export function LandingClient() {
  const { hydrated, state } = useApp();
  const [redirected, setRedirected] = useState(false);

  useEffect(() => {
    if (hydrated && state.profile && !redirected) {
      setRedirected(true);
      window.location.replace("/today");
    }
  }, [hydrated, state.profile, redirected]);

  if (!hydrated || state.profile) {
    return (
      <div className="flex min-h-dvh items-center justify-center">
        <Pip mood="thinking" size={64} animated />
      </div>
    );
  }

  const monthly = PLANS.find((p) => p.id === "monthly");
  const yearly = PLANS.find((p) => p.id === "yearly");
  const priceLine =
    monthly && yearly
      ? formatPrice(monthly.priceCents) +
        "/mo · " +
        formatPrice(yearly.priceCents) +
        "/yr · " +
        yearly.trialDays +
        "-day free trial · no card for the trial"
      : "";

  return (
    <main id="main" className="overflow-x-clip">
      <div className="mx-auto w-full max-w-5xl px-5">
        <header className="flex h-16 items-center justify-between">
          <Logo />
          <Link
            href="/explore"
            className="inline-flex min-h-11 items-center rounded-full px-3 font-display text-[15px] font-bold text-cocoa hover:bg-cocoa/[0.06]"
          >
            Recipes
          </Link>
        </header>

        {/* ---------- hero ---------- */}
        <section className="grid items-center gap-10 pb-12 pt-6 md:grid-cols-[1.05fr_1fr] md:gap-12 md:pt-12">
          <div>
            <h1 className="font-display text-[clamp(44px,12vw,72px)] font-extrabold leading-[0.95] tracking-[-0.035em] text-cocoa">
              What&apos;s on your baby&apos;s table today?
            </h1>
            <p className="mt-5 max-w-[34ch] text-[17px] leading-relaxed text-cocoa-soft">
              Pip plans today&apos;s meals, shows you how to make them, and remembers how eating went.
              For babies from 6 to 24 months.
            </p>
            <HeroLookup />
            <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
              <ButtonLink href="/onboarding" size="lg">
                Set the table
              </ButtonLink>
              <ButtonLink href="/explore" size="lg" variant="secondary">
                Peek at the recipes
              </ButtonLink>
            </div>
            <p className="mt-3 text-[13px] text-cocoa-faint">Setup takes about a minute. No sign-up.</p>
          </div>

          <TableComposition />
        </section>

        {/* ---------- price + trust strip ---------- */}
        <section
          aria-label="Price and trust"
          className="grid gap-px overflow-hidden rounded-card bg-line shadow-card sm:grid-cols-2"
        >
          <div className="bg-paper p-5">
            <p className="kicker text-cocoa-faint">Honest pricing</p>
            <p className="nums mt-2 font-display text-[19px] font-bold leading-snug text-cocoa">{priceLine}</p>
            <p className="mt-1.5 text-[14px] leading-relaxed text-cocoa-soft">
              Free forever: the daily plan, the whole library, the meal tracker and safety screening.
            </p>
          </div>
          <div className="flex flex-col justify-between gap-3 bg-paper p-5">
            <p className="kicker text-cocoa-faint">Private by design</p>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-display text-[19px] font-bold leading-snug text-cocoa">
                No account — everything stays on your phone
              </span>
              <span className="inline-flex flex-wrap gap-1 align-middle">
                {TRUST_SOURCES.map((s) => (
                  <SourceBadge key={s} source={s} />
                ))}
              </span>
            </div>
          </div>
        </section>
      </div>

      {/* ---------- safety proof: the ink field ---------- */}
      <section aria-labelledby="safety-title" className="mx-auto mt-14 w-full max-w-5xl px-5">
        <div className="theme-ink relative overflow-hidden rounded-[32px] px-6 py-9 sm:px-10 sm:py-12">
          <div className="grid gap-8 md:grid-cols-[1fr_1.15fr] md:gap-12">
            <div>
              <p className="kicker text-butter">Safety first, always</p>
              <h2 id="safety-title" className="mt-3 font-display text-[clamp(32px,8vw,48px)] font-extrabold leading-[1] tracking-[-0.03em]">
                Rules run first.
                <br />
                <span className="text-butter">AI runs second.</span>
              </h2>
              <p className="mt-4 max-w-[38ch] text-[15px] leading-relaxed text-[#e6d9c9]">
                A hard-coded pediatric safety engine screens every recipe before Pip picks, and again
                before anything reaches your plate. The AI never overrides a rule.
              </p>
            </div>
            <ul className="divide-y divide-white/10 border-y border-white/10">
              {REDLINES.map((r) => (
                <li key={r.rule} className="flex items-center gap-4 py-3.5">
                  <span aria-hidden className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-mint text-ink">
                    <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M3.5 8.5l3 3 6-7" />
                    </svg>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-display text-[17px] font-bold leading-tight">{r.rule}</span>
                    <span className="block text-[13px] text-[#cdbfae]">{r.detail}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <div className="mx-auto w-full max-w-5xl px-5">
        {/* ---------- three jobs: editorial numbered list ---------- */}
        <section aria-labelledby="jobs-title" className="mt-16">
          <h2 id="jobs-title" className="max-w-[18ch] font-display text-[clamp(30px,7vw,44px)] font-extrabold leading-[1.02] tracking-[-0.03em] text-cocoa">
            One loop, three answers, every day.
          </h2>
          <ol className="mt-8 grid gap-0 border-t border-line-strong md:grid-cols-3 md:gap-8 md:border-t-0">
            {[
              {
                title: "Know today's menu",
                body: "Four meals, ready when you wake up. Each one comes with a one-line reason from Pip.",
                art: <MealArt recipeId="banana-pancakes-toddler" size={64} />,
                tone: "butter" as PlateTone,
              },
              {
                title: "Know how to make it",
                body: "Big-step cook mode with timers, safe shapes and amounts in your units.",
                art: <MealArt recipeId="sweet-potato-puree" size={64} />,
                tone: "peach" as PlateTone,
              },
              {
                title: "Know how it went",
                body: "One tap: loved it, tried some, not today. Pip learns for tomorrow.",
                art: <MealArt recipeId="blueberry-yogurt-bowl" size={64} />,
                tone: "mint" as PlateTone,
              },
            ].map((job, i) => (
              <li
                key={job.title}
                className="flex items-start gap-5 border-b border-line-strong py-6 md:flex-col md:gap-4 md:border-b-0 md:border-t md:pt-6"
              >
                <span aria-hidden className="nums font-display text-[56px] font-extrabold leading-[0.8] tracking-[-0.04em] text-peach">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <div className="min-w-0 flex-1">
                  <h3 className="font-display text-[22px] font-bold leading-tight text-cocoa">{job.title}</h3>
                  <p className="mt-1.5 text-[15px] leading-relaxed text-cocoa-soft">{job.body}</p>
                </div>
                <Plate size={84} tone={job.tone} className="hidden sm:inline-flex md:order-first md:self-end">
                  {job.art}
                </Plate>
              </li>
            ))}
          </ol>
        </section>

        {/* ---------- food guides: a shelf of plates ---------- */}
        <section className="mt-16" aria-labelledby="food-guides-title">
          <div className="grid gap-6 md:grid-cols-[1fr_1.6fr] md:items-end">
            <div>
              <h2 id="food-guides-title" className="font-display text-[clamp(28px,6.5vw,40px)] font-extrabold leading-[1.02] tracking-[-0.03em] text-cocoa">
                Food guides for the things parents ask
              </h2>
              <p className="mt-3 max-w-[40ch] text-[15px] leading-relaxed text-cocoa-soft">
                Every answer comes from the safety engine: ages, allergens and safe shapes, with the
                source right next to it.
              </p>
            </div>
            <Link
              href="/explore"
              className="inline-flex min-h-11 items-center gap-1.5 justify-self-start font-display text-[16px] font-bold text-peach-deep underline decoration-2 underline-offset-4 md:justify-self-end"
            >
              Ask about any food in the app
              <span aria-hidden>→</span>
            </Link>
          </div>
          <ul className="mt-7 grid grid-cols-3 gap-x-2 gap-y-5 sm:grid-cols-4 md:grid-cols-6">
            {topFoods().map((food) => (
              <li key={food.id}>
                <Link
                  href={"/foods/" + food.id}
                  className="group flex flex-col items-center gap-2 rounded-card py-1 text-center"
                >
                  <Plate size={76} className="transition-transform duration-200 ease-out group-hover:-translate-y-1">
                    <FoodArt id={food.id} size={46} />
                  </Plate>
                  <span className="text-[14px] font-semibold leading-tight text-cocoa group-hover:text-peach-deep">
                    {shortName(food.name)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        {/* ---------- FAQ accordion ---------- */}
        <section className="mt-16" aria-labelledby="faq-title">
          <h2 id="faq-title" className="font-display text-[clamp(28px,6.5vw,40px)] font-extrabold tracking-[-0.03em] text-cocoa">
            Good questions
          </h2>
          <div className="mt-5 border-t border-line-strong">
            {LANDING_FAQS.map((faq, i) => (
              <details key={faq.question} className="group border-b border-line-strong" open={i === 0}>
                <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-4 [&::-webkit-details-marker]:hidden">
                  <h3 className="font-display text-[19px] font-bold leading-snug text-cocoa">{faq.question}</h3>
                  <span
                    aria-hidden
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-cream-deep text-cocoa transition-transform duration-200 ease-out group-open:rotate-45"
                  >
                    <svg viewBox="0 0 16 16" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                      <path d="M8 3v10M3 8h10" />
                    </svg>
                  </span>
                </summary>
                <p className="max-w-[62ch] pb-5 pr-12 text-[15px] leading-relaxed text-cocoa-soft">{faq.answer}</p>
              </details>
            ))}
          </div>
        </section>

        {/* ---------- closing call ---------- */}
        <section className="mt-16 flex flex-col items-start gap-5 rounded-[32px] bg-peach px-6 py-9 text-white sm:flex-row sm:items-center sm:justify-between sm:px-10">
          <div>
            <h2 className="font-display text-[clamp(28px,6.5vw,40px)] font-extrabold leading-[1] tracking-[-0.03em]">
              Tonight&apos;s dinner, sorted.
            </h2>
            <p className="mt-2 text-[15px] font-medium text-white">Tell Pip your baby&apos;s age and we&apos;ll set the table.</p>
          </div>
          <ButtonLink href="/onboarding" size="lg" variant="ink">
            Start free
          </ButtonLink>
        </section>

        <footer className="mt-10 pb-12 text-[13px] leading-relaxed text-cocoa-faint">
          <p className="max-w-[70ch]">
            TinyTable offers educational information, not medical advice. Always check with your
            pediatrician, especially for allergies and feeding concerns. Baby data stays on your
            device.{" "}
            <Link href="/privacy" className="inline-flex min-h-11 items-center whitespace-nowrap font-bold text-cocoa-soft underline underline-offset-2">
              Privacy policy
            </Link>
          </p>
        </footer>
      </div>
    </main>
  );
}

/** The hero art: one day on the table, four placemats in the slot colours. */
function TableComposition() {
  return (
    <div aria-hidden className="relative">
      <div className="grid h-[420px] grid-cols-[1fr_1.25fr] grid-rows-[1.1fr_0.8fr_1fr] gap-2.5 sm:h-[480px]">
        <Mat className="row-span-2 bg-butter" label="Breakfast" time="7:30" labelTone="text-ink">
          <Plate size={150} tone="butter" className="absolute -bottom-6 -left-8">
            <MealArt recipeId="banana-pancakes-toddler" size={118} />
          </Plate>
        </Mat>
        <Mat className="bg-peach" label="Lunch" time="12:30" labelTone="text-white">
          <Plate size={168} tone="peach" className="absolute -bottom-10 -right-6">
            <MealArt recipeId="salmon-sweet-potato-blw" size={132} />
          </Plate>
        </Mat>
        <Mat className="bg-mint" label="Snack" time="3:30" labelTone="text-ink">
          <Plate size={104} tone="mint" className="absolute -right-3 -top-4">
            <MealArt recipeId="avocado-banana-smash" size={82} />
          </Plate>
        </Mat>
        <Mat className="col-span-2 bg-plum" label="Dinner" time="6:00" labelTone="text-cream">
          <Plate size={176} tone="plum" className="absolute -bottom-14 right-10">
            <MealArt recipeId="lentil-veggie-dahl" size={138} />
          </Plate>
        </Mat>
      </div>
      <div className="absolute left-1/2 top-[54%] flex -translate-x-1/2 -translate-y-1/2 items-center gap-2 rounded-full bg-ink py-1.5 pl-1.5 pr-4 text-cream shadow-float">
        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-butter">
          <Pip mood="happy" size={32} />
        </span>
        <span className="whitespace-nowrap font-display text-[14px] font-bold">Today, planned</span>
      </div>
    </div>
  );
}

function Mat({
  className,
  label,
  time,
  labelTone,
  children,
}: {
  className: string;
  label: string;
  time: string;
  labelTone: string;
  children: React.ReactNode;
}) {
  return (
    <div className={"relative overflow-hidden rounded-[28px] p-4 " + className}>
      <p className={"relative z-10 font-display text-[17px] font-bold leading-none " + labelTone}>{label}</p>
      <p className={"nums relative z-10 mt-1 text-[13px] font-semibold opacity-80 " + labelTone}>{time}</p>
      {children}
    </div>
  );
}

function shortName(name: string): string {
  return name.replace(/\s*\([^)]*\)\s*/g, " ").trim();
}
