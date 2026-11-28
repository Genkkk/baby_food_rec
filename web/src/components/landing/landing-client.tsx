"use client";

/**
 * LandingClient (TT-18) — the interactive landing: hero with the inline
 * "Can baby eat…?" lookup, the honest price line, the trust row, the three
 * jobs, food-guide links into the /foods pages, and the footer FAQ. The
 * JSON-LD for the FAQ is emitted by the server wrapper (app/page.tsx).
 * A returning parent (profile exists) is sent straight to /today.
 */

import Link from "next/link";
import { useEffect, useState } from "react";
import { FoodArt } from "@/components/food-art/food-art";
import { MealArt } from "@/components/food-art/meal-art";
import { Pip } from "@/components/pip/pip";
import { Logo } from "@/components/pip/logo";
import { SourceBadge, type SourceKey } from "@/components/source-badge";
import { ButtonLink, Card, Sticker } from "@/components/ui";
import { PLANS, formatPrice } from "@/lib/domain/billing";
import { useApp } from "@/lib/app-state";
import { LANDING_FAQS } from "./faq";
import { HeroLookup } from "./hero-lookup";
import { topFoods } from "./top-foods";

const TRUST_SOURCES: SourceKey[] = ["AAP", "NHS", "FDA", "WHO", "CDC"];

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
    <div className="mx-auto w-full max-w-3xl px-4 pb-16">
      <header className="flex items-center justify-between py-4">
        <Logo />
      </header>

      <section className="relative mt-2 overflow-hidden rounded-card border-2 border-line bg-paper px-5 py-8 text-center shadow-card">
        <div className="pointer-events-none absolute -left-6 -top-8 h-28 w-28 rounded-full bg-butter-soft" aria-hidden />
        <div className="pointer-events-none absolute -bottom-10 -right-8 h-32 w-32 rounded-full bg-mint-soft" aria-hidden />
        <Pip mood="wave" size={84} animated />
        <h1 className="mt-3 font-display text-[30px] font-extrabold leading-tight tracking-tight text-cocoa">
          What&apos;s on your baby&apos;s table today?
        </h1>
        <p className="mx-auto mt-2 max-w-md text-[15px] leading-relaxed text-cocoa-soft">
          Pip plans today&apos;s meals, shows you how to make them, and remembers how eating went —
          for babies from 6 to 24 months.
        </p>
        <HeroLookup />
        <div className="mt-5 flex flex-col items-center gap-2 sm:flex-row sm:justify-center">
          <ButtonLink href="/onboarding" size="lg">Set the table — it takes a minute</ButtonLink>
          <ButtonLink href="/explore" size="lg" variant="secondary">
            Peek at the recipes
          </ButtonLink>
        </div>
        <p className="mt-4 text-[13px] font-bold text-cocoa">{priceLine}</p>
        <p className="mt-1 text-[12px] leading-relaxed text-cocoa-soft">
          Free forever: the daily plan, the whole library, the meal tracker and safety screening.
        </p>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          <span className="text-[13px] font-bold text-cocoa-soft">
            No account — everything stays on your phone
          </span>
          <span className="inline-flex gap-1 align-middle">
            {TRUST_SOURCES.map((s) => (
              <SourceBadge key={s} source={s} />
            ))}
          </span>
        </div>
      </section>

      <section className="mt-6 grid gap-3 sm:grid-cols-3">
        <Card className="p-4" tone="butter">
          <Sticker tone="butter">1</Sticker>
          <h2 className="mt-2 font-display text-[17px] font-bold text-cocoa">Know today&apos;s menu</h2>
          <p className="mt-1 text-[13px] leading-relaxed text-cocoa-soft">
            Four meals, ready when you wake up — each with a one-line &ldquo;why&rdquo; from Pip.
          </p>
        </Card>
        <Card className="p-4" tone="peach">
          <Sticker tone="peach" rotate={2}>2</Sticker>
          <h2 className="mt-2 font-display text-[17px] font-bold text-cocoa">Know how to make it</h2>
          <p className="mt-1 text-[13px] leading-relaxed text-cocoa-soft">
            Big-step cook mode with a timer, safe shapes, and amounts in your units.
          </p>
        </Card>
        <Card className="p-4" tone="mint">
          <Sticker tone="mint" rotate={-3}>3</Sticker>
          <h2 className="mt-2 font-display text-[17px] font-bold text-cocoa">Know how it went</h2>
          <p className="mt-1 text-[13px] leading-relaxed text-cocoa-soft">
            One tap — loved it, tried some, not today — and Pip learns for tomorrow.
          </p>
        </Card>
      </section>

      <section className="mt-6" aria-labelledby="food-guides-title">
        <Card className="flex flex-col gap-4 p-5 sm:flex-row">
          <MealArt recipeId="salmon-sweetpotato-mash" size={96} className="shrink-0" />
          <div className="min-w-0">
            <h2 id="food-guides-title" className="font-display text-[18px] font-bold text-cocoa">
              Food guides for the things parents ask
            </h2>
            <p className="mt-1 text-[13px] leading-relaxed text-cocoa-soft">
              Every answer comes from the safety engine — ages, allergens and safe shapes, with the
              source next to it.
            </p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {topFoods().map((food) => (
                <Link
                  key={food.id}
                  href={"/foods/" + food.id}
                  className="inline-flex items-center gap-1.5 rounded-full border-2 border-line bg-cream px-2.5 py-1.5 text-[13px] font-bold text-cocoa transition-colors hover:border-peach focus-visible:border-peach focus-visible:outline-none"
                >
                  <FoodGuideArt foodId={food.id} />
                  {shortName(food.name)}
                </Link>
              ))}
            </div>
            <Link
              href="/explore"
              className="mt-3 inline-flex min-h-11 items-center font-display text-[14px] font-bold text-peach-deep underline decoration-2 underline-offset-4"
            >
              Ask about any food in the app
            </Link>
          </div>
        </Card>
      </section>

      <section className="mt-6" aria-labelledby="faq-title">
        <h2 id="faq-title" className="font-display text-[20px] font-bold tracking-tight text-cocoa">
          Good questions
        </h2>
        <div className="mt-3 space-y-3">
          {LANDING_FAQS.map((faq) => (
            <Card key={faq.question} className="p-4">
              <h3 className="font-display text-[16px] font-bold text-cocoa">{faq.question}</h3>
              <p className="mt-1 text-[13px] leading-relaxed text-cocoa-soft">{faq.answer}</p>
            </Card>
          ))}
        </div>
      </section>

      <footer className="mt-8 text-center text-[12px] leading-relaxed text-cocoa-faint">
        TinyTable offers educational information, not medical advice. Always check with your
        pediatrician, especially for allergies and feeding concerns. Baby data stays on your
        device.{" "}
        <Link href="/privacy" className="whitespace-nowrap font-bold text-cocoa-soft underline underline-offset-2">
          Privacy policy
        </Link>
      </footer>
    </div>
  );
}

function FoodGuideArt({ foodId }: { foodId: string }) {
  return <FoodArt id={foodId} size={20} className="shrink-0" />;
}

function shortName(name: string): string {
  return name.replace(/\s*\([^)]*\)\s*/g, " ").trim();
}
