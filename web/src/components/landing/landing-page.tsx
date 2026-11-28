/**
 * Landing (TT-18), v5 "Daylight". Server-rendered sections, each a different
 * layout family so the page reads as a story, not a template:
 *
 *   hero          asymmetric split: the promise left, the live Today screen right
 *   lookup        interactive tool: "Can my baby eat…?" answered by the engine
 *   safety        rule grid with linked sources, on a full-bleed surface band
 *   how it works  sticky heading + a numbered loop with small product fragments
 *   food guides   a shelf of plates linking into /foods/<id>
 *   pricing       free vs Pro, side by side, prices stated plainly
 *   FAQ           heading + accordion (also shipped as FAQPage JSON-LD)
 *
 * One label per intent: "Get started" is the only signup CTA (hero, header,
 * pricing). No fake stats, no testimonials.
 */

import {
  ArrowRightIcon,
  CheckCircleIcon,
  CheckIcon,
  LockKeyIcon,
  PlusIcon,
  ShieldCheckIcon,
  TimerIcon,
} from "@phosphor-icons/react/dist/ssr";
import Link from "next/link";
import type { ReactNode } from "react";
import { ButtonLink, Dish } from "@/components/ds";
import { FREE_FEATURES, PRO_UNLOCKS } from "@/components/pricing/pro-features";
import { SourceBadge, type SourceKey } from "@/components/source-badge";
import { PLANS, formatPrice } from "@/lib/domain/billing";
import { LANDING_FAQS } from "./faq";
import { HeroLookup } from "./hero-lookup";
import { PublicFooter, PublicHeader } from "./public-header";
import { TodayPreview } from "./today-preview";
import { topFoods } from "./top-foods";

const CTA_LABEL = "Get started";

/** The rules the engine enforces before any AI runs (lib/domain/safety.ts). */
const RULES: { rule: string; detail: string; sources: SourceKey[] }[] = [
  { rule: "No honey before 12 months", detail: "Infant botulism risk", sources: ["FDA", "AAP"] },
  { rule: "No added salt or sugar", detail: "No salt in year one, no added sugar before 2", sources: ["NHS", "AAP"] },
  { rule: "Choking shapes served safe", detail: "Grapes quartered, nuts as butter", sources: ["AAP"] },
  { rule: "High-mercury fish blocked", detail: "Following the FDA fish advice list", sources: ["FDA"] },
  { rule: "Big 9 allergens, one at a time", detail: "Each with a watch window", sources: ["AAP", "LEAP"] },
  { rule: "Rice rotated", detail: "Arsenic-aware grains", sources: ["FDA"] },
];

function shortName(name: string): string {
  return name.replace(/\s*\([^)]*\)\s*/g, " ").trim();
}

function Wrap({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={"mx-auto w-full max-w-[1120px] px-5 md:px-8 " + className}>{children}</div>;
}

function H2({ id, children, className = "" }: { id: string; children: ReactNode; className?: string }) {
  return (
    <h2 id={id} className={"font-heading text-[1.75rem] font-semibold leading-[1.1] tracking-[-0.02em] text-fg md:text-[2.25rem] " + className}>
      {children}
    </h2>
  );
}

export function LandingPage() {
  const monthly = PLANS.find((p) => p.id === "monthly");
  const yearly = PLANS.find((p) => p.id === "yearly");

  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip bg-canvas">
      <PublicHeader
        links={[
          { href: "#how-it-works", label: "How it works" },
          { href: "#safety", label: "Safety" },
          { href: "#pricing", label: "Pricing" },
          { href: "/explore", label: "Food guides" },
        ]}
        action={
          <ButtonLink href="/onboarding" variant="secondary" size="md" className="ml-1">
            {CTA_LABEL}
          </ButtonLink>
        }
      />

      <main id="main" className="flex-1">
        {/* ---------- hero ---------- */}
        <Wrap className="grid items-center gap-12 pb-16 pt-8 md:pb-20 md:pt-14 lg:min-h-[min(780px,calc(100dvh-4rem))] lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:gap-10 lg:pt-12">
          <div className="max-w-[34rem]">
            <h1 className="font-heading text-[2.5rem] font-semibold leading-[1.04] tracking-[-0.03em] text-fg sm:text-[3rem] lg:text-[3.75rem]">
              What&apos;s on your baby&apos;s table today?
            </h1>
            <p className="mt-5 max-w-[40ch] text-[1.0625rem] leading-relaxed text-fg-muted md:text-[1.1875rem]">
              Today&apos;s meals for your 6 to 24 month old, screened by pediatric safety rules, with one-tap logging.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <ButtonLink href="/onboarding" size="lg" trailingIcon={<ArrowRightIcon size={18} weight="bold" aria-hidden />}>
                {CTA_LABEL}
              </ButtonLink>
              <ButtonLink href="#can-my-baby-eat" size="lg" variant="secondary">
                Can my baby eat&hellip;?
              </ButtonLink>
            </div>
          </div>
          <TodayPreview />
        </Wrap>

        {/* ---------- lookup: the interactive proof ---------- */}
        <section id="can-my-baby-eat" aria-labelledby="lookup-title" className="scroll-mt-20">
          <Wrap className="pb-14 md:pb-16">
            <div className="rounded-modal bg-sunken p-5 md:p-10">
              <div className="mb-7 max-w-[46ch]">
                <H2 id="lookup-title">Can my baby eat&hellip;?</H2>
                <p className="t-body mt-3 text-fg-muted">
                  Ask about any food. The answer comes from the same safety engine that screens every plan.
                </p>
              </div>
              <HeroLookup />
            </div>
          </Wrap>
        </section>

        {/* ---------- safety: rules first, linked sources ---------- */}
        <section id="safety" aria-labelledby="safety-title" className="scroll-mt-20 border-y border-hairline bg-surface">
          <Wrap className="grid gap-10 py-16 md:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] md:gap-16 md:py-24">
            <div>
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-soft text-brand">
                <ShieldCheckIcon size={26} weight="fill" aria-hidden />
              </span>
              <H2 id="safety-title" className="mt-5">
                Rules run first.
                <br />
                AI runs second.
              </H2>
              <p className="t-body mt-4 max-w-[40ch] text-fg-muted">
                A pediatric safety engine screens every recipe before Pip picks, and again before it reaches your plate. The
                AI never overrides a rule.
              </p>
            </div>
            <ul className="grid gap-x-8 sm:grid-cols-2">
              {RULES.map((r) => (
                <li key={r.rule} className="flex gap-3 border-t border-hairline py-5">
                  <CheckCircleIcon size={22} weight="fill" aria-hidden className="mt-0.5 shrink-0 text-brand" />
                  <div className="min-w-0">
                    <h3 className="t-body-strong text-fg">{r.rule}</h3>
                    <p className="t-footnote mt-0.5 text-fg-muted">{r.detail}</p>
                    <p className="mt-1.5 flex flex-wrap gap-1">
                      {r.sources.map((s) => (
                        <SourceBadge key={s} source={s} />
                      ))}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </Wrap>
        </section>

        {/* ---------- how it works ---------- */}
        <section id="how-it-works" aria-labelledby="how-title" className="scroll-mt-20">
          <Wrap className="grid gap-10 py-20 md:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] md:gap-16 md:py-28">
            <div className="md:sticky md:top-28 md:self-start">
              <H2 id="how-title">One loop, every day</H2>
              <p className="t-body mt-3 max-w-[36ch] text-fg-muted">
                Three answers a tired parent needs, in the order you need them.
              </p>
            </div>
            <ol className="flex flex-col">
              <Step n={1} title="Know today's menu" body="Four meals ready when you wake up, each with a one-line reason.">
                <div className="flex -space-x-3">
                  <Dish recipeId="blueberry-yogurt-bowl" tone="breakfast" size={56} className="ring-4 ring-canvas" />
                  <Dish recipeId="lentil-veggie-dahl" tone="lunch" size={56} className="ring-4 ring-canvas" />
                  <Dish recipeId="avocado-banana-smash" tone="snack" size={56} className="ring-4 ring-canvas" />
                  <Dish recipeId="salmon-sweet-potato-blw" tone="dinner" size={56} className="ring-4 ring-canvas" />
                </div>
              </Step>
              <Step n={2} title="Know how to make it" body="Big-step cook mode with timers, safe shapes and amounts in your units.">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="t-footnote tabular inline-flex h-8 items-center rounded-full bg-surface px-3 font-semibold text-fg shadow-raised">
                    Step 2 of 5
                  </span>
                  <span className="t-footnote tabular inline-flex h-8 items-center gap-1.5 rounded-full bg-fg px-3 font-semibold text-fg-inverse">
                    <TimerIcon size={15} weight="bold" aria-hidden />
                    12:00
                  </span>
                </div>
              </Step>
              <Step n={3} title="Know how it went" body="One tap: loved it, ate some, not today. Tomorrow's plan learns from it." last>
                <div className="flex flex-wrap gap-1.5">
                  {["Loved it", "Ate some", "Not today"].map((l, i) => (
                    <span
                      key={l}
                      className={
                        "inline-flex h-8 items-center gap-1 rounded-full px-3 text-[13px] font-semibold " +
                        (i === 0 ? "bg-brand text-fg-inverse" : "bg-surface text-fg ring-1 ring-inset ring-hairline-strong")
                      }
                    >
                      {i === 0 ? <CheckIcon size={13} weight="bold" aria-hidden /> : null}
                      {l}
                    </span>
                  ))}
                </div>
              </Step>
            </ol>
          </Wrap>
        </section>

        {/* ---------- food guides ---------- */}
        <section aria-labelledby="food-guides-title" className="border-t border-hairline">
          <Wrap className="py-20 md:py-24">
            <H2 id="food-guides-title">Food guides for the things parents ask</H2>
            <p className="t-body mt-3 max-w-[52ch] text-fg-muted">
              Ages, allergens and safe shapes for each food, with the source right next to every answer.
            </p>
            <ul className="mt-9 grid grid-cols-3 gap-x-2 gap-y-6 sm:grid-cols-4 md:grid-cols-6">
              {topFoods().map((food) => (
                <li key={food.id}>
                  <Link
                    href={"/foods/" + food.id}
                    className="group flex flex-col items-center gap-2.5 rounded-panel px-1 py-2 text-center transition-colors hover:bg-surface"
                  >
                    <Dish foodId={food.id} size={76} className="transition-transform duration-200 ease-[var(--ease-snappy)] group-hover:-translate-y-1" />
                    <span className="t-callout font-semibold leading-tight text-fg group-hover:text-brand">{shortName(food.name)}</span>
                  </Link>
                </li>
              ))}
            </ul>
            <Link
              href="/explore"
              className="t-callout mt-8 inline-flex min-h-11 items-center gap-1.5 font-semibold text-brand hover:underline"
            >
              Browse every food and recipe
              <ArrowRightIcon size={16} weight="bold" aria-hidden />
            </Link>
          </Wrap>
        </section>

        {/* ---------- pricing ---------- */}
        <section id="pricing" aria-labelledby="pricing-title" className="scroll-mt-20 border-t border-hairline bg-surface">
          <Wrap className="py-20 md:py-28">
            <H2 id="pricing-title">Free to start. Pro if you want the extras.</H2>
            <p className="t-body mt-3 max-w-[52ch] text-fg-muted">Safety is never paywalled. Every plan, free or Pro, passes the same rules.</p>

            <div className="mt-10 grid gap-4 md:grid-cols-2">
              <div className="rounded-panel p-6 ring-1 ring-inset ring-hairline-strong md:p-8">
                <h3 className="t-headline text-fg">Free</h3>
                <p className="tabular mt-2 font-heading text-[2.25rem] font-semibold leading-none tracking-[-0.02em] text-fg">$0</p>
                <p className="t-footnote mt-1.5 text-fg-muted">Forever. No card, no account.</p>
                <ul className="mt-6 flex flex-col gap-3">
                  {FREE_FEATURES.map((f) => (
                    <li key={f} className="t-callout flex items-start gap-3 text-fg">
                      <CheckIcon size={18} weight="bold" aria-hidden className="mt-0.5 shrink-0 text-fg-muted" />
                      {f}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-panel bg-brand-soft p-6 md:p-8">
                <h3 className="t-headline text-brand-fg">Pro</h3>
                <p className="mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-1">
                  <span className="tabular font-heading text-[2.25rem] font-semibold leading-none tracking-[-0.02em] text-fg">
                    {monthly ? formatPrice(monthly.priceCents) : ""}
                    <span className="t-callout font-semibold tracking-normal text-fg-muted">/mo</span>
                  </span>
                  <span className="t-callout tabular text-fg-muted">
                    or {yearly ? formatPrice(yearly.priceCents) : ""}/yr {yearly?.savingsLabel ? "(" + yearly.savingsLabel.toLowerCase() + ")" : ""}
                  </span>
                </p>
                <p className="t-footnote mt-1.5 font-semibold text-brand-fg">{yearly?.trialDays ?? 7}-day free trial on every plan</p>
                <ul className="mt-6 flex flex-col gap-3">
                  {PRO_UNLOCKS.map((f) => (
                    <li key={f} className="t-callout flex items-start gap-3 text-fg">
                      <PlusIcon size={18} weight="bold" aria-hidden className="mt-0.5 shrink-0 text-brand" />
                      {f}
                    </li>
                  ))}
                </ul>
                <ButtonLink href="/onboarding" size="lg" className="mt-8">
                  {CTA_LABEL}
                </ButtonLink>
              </div>
            </div>

            <p className="t-footnote mt-6 flex items-center gap-2 text-fg-muted">
              <LockKeyIcon size={16} weight="bold" aria-hidden className="shrink-0" />
              No account. Your baby&apos;s data stays on your phone.
              <Link href="/privacy" className="inline-flex min-h-11 items-center font-semibold text-brand underline underline-offset-2">
                Privacy policy
              </Link>
            </p>
          </Wrap>
        </section>

        {/* ---------- FAQ ---------- */}
        <section aria-labelledby="faq-title" className="border-t border-hairline">
          <Wrap className="grid gap-8 py-20 md:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] md:gap-16 md:py-28">
            <H2 id="faq-title">Good questions</H2>
            <div className="divide-y divide-hairline border-y border-hairline">
              {LANDING_FAQS.map((faq, i) => (
                <details key={faq.question} className="group" open={i === 0}>
                  <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-4 [&::-webkit-details-marker]:hidden">
                    <h3 className="t-body-strong text-fg md:text-[17px]">{faq.question}</h3>
                    <span
                      aria-hidden
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-sunken text-fg transition-transform duration-200 ease-[var(--ease-snappy)] group-open:rotate-45"
                    >
                      <PlusIcon size={16} weight="bold" />
                    </span>
                  </summary>
                  <p className="t-callout max-w-[62ch] pb-5 pr-10 text-fg-muted">{faq.answer}</p>
                </details>
              ))}
            </div>
          </Wrap>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}

function Step({ n, title, body, children, last = false }: { n: number; title: string; body: string; children: ReactNode; last?: boolean }) {
  return (
    <li className="relative grid grid-cols-[40px_minmax(0,1fr)] gap-x-5 pb-10 last:pb-0">
      {!last ? <span aria-hidden className="absolute bottom-0 left-[19px] top-11 w-px bg-hairline-strong" /> : null}
      <span aria-hidden className="tabular flex h-10 w-10 items-center justify-center rounded-full bg-brand-soft font-heading text-[17px] font-semibold text-brand-fg">
        {n}
      </span>
      <div className="min-w-0 pt-1.5">
        <h3 className="t-headline text-fg">{title}</h3>
        <p className="t-callout mt-1 max-w-[46ch] text-fg-muted">{body}</p>
        <div className="mt-4">{children}</div>
      </div>
    </li>
  );
}
