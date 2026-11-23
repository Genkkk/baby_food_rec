"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Sticker } from "@/components/ui/chip";
import { SourceLine } from "@/components/source-badge";
import { Pip } from "@/components/pip/pip";
import { Logo } from "@/components/pip/logo";
import { MealArt } from "@/components/food-art/meal-art";
import { useApp } from "@/lib/app-state";

/**
 * Landing — the three jobs in one glance (know today's menu · how to make it ·
 * how eating has been going), the "Can baby eat X?" teaser, and a peek at a
 * set table. Parents with a profile go straight to /today.
 */

export default function LandingPage() {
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
        <div className="mt-5 flex flex-col items-center gap-2 sm:flex-row sm:justify-center">
          <Link href="/onboarding">
            <Button size="lg">Set the table — it takes a minute</Button>
          </Link>
          <Link href="/explore">
            <Button size="lg" variant="secondary">
              Peek at the recipes
            </Button>
          </Link>
        </div>
        <div className="mt-4">
          <SourceLine sources={["AAP", "NHS", "WHO"]}>
            Every meal is screened twice against pediatric guidance before it reaches the table.
          </SourceLine>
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

      <section className="mt-6">
        <Card className="flex flex-col items-center gap-4 p-5 sm:flex-row">
          <MealArt recipeId="salmon-sweetpotato-mash" size={96} />
          <div>
            <h2 className="font-display text-[18px] font-bold text-cocoa">&ldquo;Can baby eat strawberries?&rdquo;</h2>
            <p className="mt-1 text-[13px] leading-relaxed text-cocoa-soft">
              Ask Pip anything — ages, allergens, safe shapes, swaps, or what&apos;s for lunch.
              Answers come from the safety engine, not a guess.{" "}
              <Link
                href="/explore"
                className="inline-flex min-h-11 items-center font-display text-[14px] font-bold text-peach-deep underline decoration-2 underline-offset-4"
              >
                Try the food lookup
              </Link>
              .
            </p>
          </div>
        </Card>
      </section>

      <footer className="mt-8 text-center text-[12px] leading-relaxed text-cocoa-faint">
        TinyTable offers educational information, not medical advice. Always check with your
        pediatrician, especially for allergies and feeding concerns. Baby data stays on your
        device.
      </footer>
    </div>
  );
}
