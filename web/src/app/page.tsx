import Link from "next/link";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui";
import { MedicalDisclaimer } from "@/components/disclaimer";
import { SourceBadge } from "@/components/source-badge";
import { TodaysPlanPeek } from "@/components/landing/todays-plan-peek";
import { FoodLookup } from "@/components/landing/food-lookup";
import { formatPrice, PLANS } from "@/lib/domain/billing";
import { ArrowRight, Check, ShieldCheck } from "lucide-react"; import type { SourceKey } from "@/components/source-badge";
const RULES: { rule: string; why: string; src: SourceKey[] }[] = [
  { rule: "Honey waits until 12 months", why: "Infant botulism risk", src: ["AAP", "NHS"] },
  { rule: "No added salt in the first year", why: "Developing kidneys", src: ["AAP", "NHS"] },
  { rule: "No added sugar before 24 months", why: "AAP guidance", src: ["AAP"] },
  { rule: "Grapes and cherry tomatoes are always quartered lengthwise", why: "Top choking hazard", src: ["NHS"] },
  { rule: "Shark, swordfish and bigeye tuna never appear", why: "FDA avoid list for children", src: ["FDA"] },
  { rule: "Rice is rotated with other grains", why: "Arsenic exposure", src: ["FDA"] },
]; export default function LandingPage() { const yearly = PLANS[1]; const monthly = PLANS[0]; return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-40 border-b border-line bg-bg/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex min-h-9 items-center"><Logo /></Link>
          <nav className="hidden items-center gap-1 text-sm font-medium text-ink-soft md:flex" aria-label="Main">
            <a href="#lookup" className="rounded-lg px-3 py-2 transition-colors hover:bg-bg-subtle hover:text-ink">Can baby eat</a>
            <a href="#how" className="rounded-lg px-3 py-2 transition-colors hover:bg-bg-subtle hover:text-ink">How it works</a>
            <a href="#rules" className="rounded-lg px-3 py-2 transition-colors hover:bg-bg-subtle hover:text-ink">Rules</a>
            <a href="#pricing" className="rounded-lg px-3 py-2 transition-colors hover:bg-bg-subtle hover:text-ink">Pricing</a> </nav>
          <div className="flex items-center gap-2">
            <Link href="/onboarding" className="hidden sm:block">
              <Button variant="ghost" size="sm">Sign in</Button> </Link>
            <Link href="/onboarding">
              <Button size="sm">Start free <ArrowRight className="h-3.5 w-3.5" aria-hidden /></Button> </Link> </div> </div> </header>

      <main id="main" className="flex-1">
        {/* Hero: two columns, plan on the right, no decorations */}
        <section className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-14 sm:px-6 md:grid-cols-[1fr_1fr] md:py-20">
          <div className="max-w-xl">
            <h1 className="font-display text-4xl font-semibold leading-[1.08] tracking-tight text-ink sm:text-5xl"> Know what to feed your baby tomorrow, and why it&apos;s safe. </h1>
            <p className="mt-5 text-base leading-relaxed text-ink-soft sm:text-lg"> TinyTable plans your baby&apos;s meals from 6 to 24 months. Every recipe is checked against your baby&apos;s exact age and your family&apos;s rules before it reaches the table. You can also just ask for a change in plain words. </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link href="/onboarding">
                <Button size="lg">Build a plan, free <ArrowRight className="h-4 w-4" aria-hidden /></Button> </Link>
              <a href="#how">
                <Button variant="secondary" size="lg">How it works</Button> </a> </div>
            <p className="mt-4 text-[13px] text-ink-faint"> Free tier forever. No app install. Pro from {formatPrice(yearly.priceCents)} a year. </p>
            <div className="mt-5 flex flex-wrap items-center gap-1.5 text-xs text-ink-faint">
              <span>Built on</span>
              <SourceBadge source="AAP" />
              <SourceBadge source="NHS" />
              <SourceBadge source="FDA" />
              <SourceBadge source="WHO" />
              <SourceBadge source="LEAP" /> </div> </div>

          <div className="animate-fade">
            <TodaysPlanPeek />
            <p className="mt-3 text-center text-xs text-ink-faint"> A real plan from the library. Each meal is screened twice. </p> </div> </section>

        {/* Free lookup */}
        <FoodLookup />

        {/* How it works: a numbered sequence because it IS a sequence */}
        <section id="how" className="border-t border-line bg-card">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-20">
            <h2 className="max-w-2xl font-display text-2xl font-semibold tracking-tight text-ink sm:text-3xl"> From empty plate to a meal in three steps </h2>
            <ol className="mt-10 grid gap-8 md:grid-cols-3 md:gap-10">
              {[
                ["Tell us about your baby", "Birthday, spoon-fed or baby-led, family food rules, known allergies. About a minute. Stored on your device only."],
                ["We screen, then we plan", "Every recipe is checked against your baby&apos;s age in months: honey, salt, choking shapes, mercury, your allergens. Then the planner balances iron, variety and the allergen schedule."],
                ["Adjust in plain words", "Type &ldquo;swap dinner, no beef&rdquo; or &ldquo;use the salmon&rdquo;. The request is understood, screened, and applied. Log what was eaten. Tomorrow already knows."],
              ].map(([title, body], i) => (
                <li key={title} className="relative pl-10">
                  <span className="nums absolute left-0 top-0 flex h-7 w-7 items-center justify-center rounded-full bg-clay text-[13px] font-semibold text-white">
                    {i + 1} </span>
                  <h3 className="font-semibold text-ink">{title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">{body}</p> </li>
              ))} </ol> </div> </section>

        {/* Rules table: the honest core, no icon cards */}
        <section id="rules" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-20">
          <div className="grid gap-10 md:grid-cols-[0.8fr_1.2fr]">
            <div>
              <h2 className="font-display text-2xl font-semibold tracking-tight text-ink sm:text-3xl"> The rules run first. The model runs second. </h2>
              <p className="mt-4 text-sm leading-relaxed text-ink-soft"> Most food apps improvise. TinyTable can&apos;t. A pediatric rules engine screens every recipe before anything is suggested, and re-checks the final plan. The language model only helps understand what you asked for and explain the result. It cannot pick a recipe that breaks a rule. Each rule names its source. </p>
              <div className="mt-6 flex items-center gap-2 text-sm font-medium text-clay">
                <ShieldCheck className="h-4 w-4" aria-hidden /> Every recipe in the library is tested at its minimum and maximum age. </div> </div>
            <div className="card-flat overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-line bg-bg-subtle/60 text-left text-xs font-medium text-ink-faint">
                    <th className="px-4 py-2.5 font-medium">Rule</th>
                    <th className="px-4 py-2.5 font-medium">Why</th>
                    <th className="px-4 py-2.5 text-right font-medium">Source</th> </tr> </thead>
                <tbody className="divide-y divide-line">
                  {RULES.map((r) => (
                    <tr key={r.rule}>
                      <td className="px-4 py-3 font-medium text-ink">{r.rule}</td>
                      <td className="px-4 py-3 text-ink-soft">{r.why}</td>
                      <td className="px-4 py-3 text-right">
                        <span className="inline-flex gap-1">
                          {r.src.map((s) => <SourceBadge key={s} source={s} />)} </span> </td> </tr>
                  ))} </tbody> </table> </div> </div> </section>

        {/* Alternating feature rows instead of a card grid */}
        <section className="border-t border-line bg-card">
          <div className="mx-auto max-w-6xl divide-y divide-line px-4 sm:px-6">
            {[
              { title: "Ask for a change in plain words", body: "&ldquo;Swap dinner, something quicker.&rdquo; &ldquo;No more beef today.&rdquo; &ldquo;Use up the salmon and broccoli.&rdquo; The request is parsed, the safe candidates are filtered by the rules engine, and the plan updates. If nothing safe fits, it says so instead of guessing.", src: null,
              },
              { title: "The nine allergens, introduced on purpose", body: "Peanut first, then egg, one per day, watched, then kept in rotation two or three times a week. Log a reaction and it is blocked from every plan until you change that. The tracker is free for everyone.", src: "LEAP" as const,
              },
              { title: "Cook from what you have", body: "Tick what is in the fridge. Plans favor it, and Pro shows the few things you would still need to buy. Less waste, fewer trips.", src: null,
              },
              { title: "Spoon-fed or baby-led, grams or cups", body: "Both paths meet the same safety bar. Finger foods come with the exact cut and the squish test. Every amount shows your preferred unit first.", src: "NHS" as const,
              },
            ].map((f, i) => (
              <article key={f.title} className="grid gap-4 py-8 md:grid-cols-[1fr_1.6fr] md:gap-10">
                <h3 className="font-display text-xl font-semibold tracking-tight text-ink">
                  {f.title}
                  {f.src && <span className="ml-2 align-middle"><SourceBadge source={f.src} /></span>} </h3>
                <p className="text-sm leading-relaxed text-ink-soft">{f.body}</p> </article>
            ))} </div> </section>

        {/* Pricing */}
        <section id="pricing" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-20">
          <div className="grid gap-8 md:grid-cols-[0.8fr_1.2fr]">
            <div>
              <h2 className="font-display text-2xl font-semibold tracking-tight text-ink sm:text-3xl"> Less than one delivered baby meal a month </h2>
              <p className="mt-3 text-sm leading-relaxed text-ink-soft"> Start free. Upgrade when the daily question stops being fun. </p> </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="card-flat p-5">
                <p className="text-sm font-semibold text-ink">Free</p>
                <p className="nums mt-1 text-3xl font-semibold text-ink">$0</p>
                <ul className="mt-4 space-y-2 text-[13px] text-ink-soft">
                  <li className="flex gap-2"><Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-clay" aria-hidden />One plan a day</li>
                  <li className="flex gap-2"><Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-clay" aria-hidden />Full recipe library with safety verdicts</li>
                  <li className="flex gap-2"><Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-clay" aria-hidden />Allergen tracker and reaction log</li>
                  <li className="flex gap-2"><Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-clay" aria-hidden />Both unit systems</li> </ul>
                <Link href="/onboarding" className="mt-5 block">
                  <Button variant="secondary" className="w-full">Start free</Button> </Link> </div>
              <div className="card p-5">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-semibold text-ink">Pro</p>
                  <span className="rounded-full bg-amber px-2 py-0.5 text-[11px] font-semibold text-white">7-day trial</span> </div>
                <p className="nums mt-1 text-3xl font-semibold text-ink">
                  {formatPrice(yearly.perMonthCents)}
                  <span className="text-sm font-normal text-ink-faint">/mo</span> </p>
                <p className="nums text-[12px] text-ink-faint">
                  {formatPrice(yearly.priceCents)} a year, or {formatPrice(monthly.priceCents)} monthly </p>
                <ul className="mt-4 space-y-2 text-[13px] text-ink-soft">
                  <li className="flex gap-2"><Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-clay" aria-hidden />Unlimited plans, swaps and regenerations</li>
                  <li className="flex gap-2"><Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-clay" aria-hidden />Ask to adjust in plain words</li>
                  <li className="flex gap-2"><Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-clay" aria-hidden />Two-week allergen schedule</li>
                  <li className="flex gap-2"><Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-clay" aria-hidden />Pantry matcher with shopping gaps</li> </ul>
                <Link href="/pricing" className="mt-5 block">
                  <Button className="w-full">Start free trial</Button> </Link> </div> </div> </div> </section>

        {/* FAQ */}
        <section id="faq" className="mx-auto max-w-3xl px-4 pb-16 sm:px-6 md:pb-20">
          <h2 className="font-display text-2xl font-semibold tracking-tight text-ink sm:text-3xl">Questions parents ask</h2>
          <div className="mt-6 divide-y divide-line border-y border-line">
            {[
              ["Is this medical advice?", "No. It is educational meal planning built on public health guidance from the AAP, NHS Start4Life, FDA and WHO. Your pediatrician has the final word, especially for babies with eczema, existing allergies or feeding difficulties."],
              ["Where does my baby's data go?", "Nowhere in v1. Everything is stored in your browser. No account, no cloud, no trackers."],
              ["Does the AI decide what my baby eats?", "No. The language model only reads your request and explains results. Recipes are chosen by a deterministic engine inside a pool the safety rules have already filtered. It cannot pick anything that breaks a rule."],
              ["Does it work for baby-led weaning?", "Yes. Choose baby-led in setup and every recipe includes the finger-food shape and the squish test. Spoon-fed families get the smooth side of the same engine."],
              ["US or metric?", "Both, always. Your preferred unit shows first on every amount, and you can switch any time."],
            ].map(([q, a]) => (
              <details key={q} className="group py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[15px] font-medium text-ink :hidden">
                  {q}
                  <span className="text-ink-faint transition-transform group-open:rotate-45" aria-hidden>+</span> </summary>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">{a}</p> </details>
            ))} </div>
          <div className="mt-8"><MedicalDisclaimer /></div> </section>

        <section className="mx-auto max-w-6xl px-4 pb-20 sm:px-6">
          <div className="card-flat flex flex-col items-start justify-between gap-5 bg-clay p-8 text-white sm:flex-row sm:items-center">
            <div>
              <p className="font-display text-2xl font-semibold tracking-tight">Tonight&apos;s dinner, decided.</p>
              <p className="mt-1 text-sm text-white/80">Set up once. Eat well for the next 18 months.</p> </div>
            <Link href="/onboarding">
              <Button size="lg" className="bg-white text-clay hover:bg-bg">Build a free plan <ArrowRight className="h-4 w-4" aria-hidden /></Button> </Link> </div> </section> </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 pb-28 sm:flex-row sm:items-start sm:justify-between sm:px-6 md:pb-8">
          <Logo compact />
          <div className="max-w-md"><MedicalDisclaimer compact /></div> </div> </footer> </div>
  );
}
