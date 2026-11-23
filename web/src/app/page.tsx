import Link from "next/link";
import { Logo } from "@/components/logo";
import { Button, Chip, Tag } from "@/components/ui";
import { MedicalDisclaimer } from "@/components/disclaimer";
import { SourceBadge } from "@/components/source-badge";
import { TodaysPlanPeek } from "@/components/landing/todays-plan-peek";
import { FoodLookup } from "@/components/landing/food-lookup";
import { formatPrice, PLANS } from "@/lib/domain/billing";
import { ArrowRight, Check, Heart, ShieldCheck, Sparkles } from "lucide-react";

const REDLINES = [
  { text: "No honey before 12 months — infant botulism risk", sources: ["AAP", "NHS"] },
  { text: "No added salt in year one — tiny kidneys", sources: ["AAP", "NHS"] },
  { text: "No added sugar before 24 months", sources: ["AAP"] },
  { text: "Grapes & cherry tomatoes always quartered lengthwise", sources: ["NHS"] },
  { text: "High-mercury fish never suggested — shark, swordfish, bigeye tuna", sources: ["FDA"] },
  { text: "Rice rotated with other grains — arsenic-aware", sources: ["FDA"] },
] as const;

const TICKER = [
  "honey waits until 12 months",
  "no added salt in year one",
  "grapes → quartered lengthwise",
  "peanut early, on purpose",
  "iron twice a day from 6 months",
  "one new allergen per day",
  "rice rotated, arsenic-aware",
  "sesame is a Big-9 too",
];

export default function LandingPage() {
  const yearly = PLANS[1];
  const monthly = PLANS[0];
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-40 border-b border-line/80 bg-bg/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Logo />
          <nav className="hidden items-center gap-1 text-sm font-bold text-ink-soft md:flex">
            <a href="#lookup" className="rounded-full px-3 py-2.5 hover:bg-bg-warm hover:text-ink transition-colors">Can baby eat…?</a>
            <a href="#how" className="rounded-full px-3 py-2.5 hover:bg-bg-warm hover:text-ink transition-colors">How it works</a>
            <a href="#safety" className="rounded-full px-3 py-2.5 hover:bg-bg-warm hover:text-ink transition-colors">Safety</a>
            <a href="#pricing" className="rounded-full px-3 py-2.5 hover:bg-bg-warm hover:text-ink transition-colors">Pricing</a>
            <a href="#faq" className="rounded-full px-3 py-2.5 hover:bg-bg-warm hover:text-ink transition-colors">FAQ</a>
          </nav>
          <div className="flex items-center gap-2">
            <Link href="/onboarding" className="hidden sm:block">
              <Button variant="ghost" size="sm">Start free</Button>
            </Link>
            <Link href="/onboarding">
              <Button size="sm">
                Plan my first meal <ArrowRight className="h-4 w-4" aria-hidden />
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <main id="main" className="flex-1">
        {/* Hero */}
        <section className="mx-auto grid max-w-6xl items-center gap-12 overflow-x-clip px-4 py-14 sm:px-6 md:grid-cols-[1.05fr_0.95fr] md:py-20">
          <div className="stagger">
            <div className="mb-5 flex flex-wrap items-center gap-2">
              <Tag tone="peach" rotate="-rotate-2">Starting solids, gently</Tag>
              <Chip tone="sage"><ShieldCheck className="h-3 w-3" aria-hidden /> Safety-screened</Chip>
            </div>
            <h1 className="font-display text-[2.7rem] leading-[1.05] font-bold tracking-tight text-ink sm:text-6xl">
              First foods,
              <br />
              <span className="marker">minus the worry.</span>
            </h1>
            <p className="mt-5 max-w-lg text-lg leading-relaxed text-ink-soft">
              TinyTable is a warm little companion for your baby&apos;s first
              1,000 days. One minute of setup, and each morning you get a plan
              built around your baby — what to serve, how to cut it, which
              allergen is due, and why it&apos;s safe.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link href="/onboarding">
                <Button size="lg">
                  Build my baby&apos;s plan — free
                  <ArrowRight className="h-4 w-4" aria-hidden />
                </Button>
              </Link>
              <a href="#how">
                <Button variant="secondary" size="lg">See how it works</Button>
              </a>
            </div>
            <p className="mt-4 text-xs font-semibold text-ink-faint">
              Free forever tier · No app install · Pro from {formatPrice(yearly.priceCents)}/yr
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-2 text-xs text-ink-soft">
              <span className="font-bold">Grounded in</span>
              <SourceBadge source="AAP" />
              <SourceBadge source="NHS" />
              <SourceBadge source="FDA" />
              <SourceBadge source="WHO" />
              <SourceBadge source="LEAP" />
            </div>
          </div>

          <div className="animate-fade mx-auto w-full max-w-md md:max-w-none">
            <TodaysPlanPeek />
          </div>
        </section>

        {/* Safety ticker */}
        <section className="overflow-hidden border-y border-line/80 bg-bg-warm py-3.5" aria-label="Safety rules">
          <div className="ticker-track gap-10 px-6">
            {[...TICKER, ...TICKER].map((t, i) => (
              <span key={i} className="label flex shrink-0 items-center gap-2.5 text-ink-soft">
                <ShieldCheck className="h-3.5 w-3.5 text-sage-deep" aria-hidden />
                {t}
              </span>
            ))}
          </div>
        </section>

        {/* Proof */}
        <section className="mx-auto grid max-w-6xl gap-6 px-4 py-14 sm:grid-cols-3 sm:px-6">
          {[
            ["6.7M+", "parents already use stage-based baby apps — the habit exists"],
            ["$3.50–6.50", "per delivered baby meal — one TinyTable plan replaces dozens"],
            ["9 allergens", "scheduled, logged, and kept in rotation automatically"],
          ].map(([big, small]) => (
            <div key={big} className="flex items-baseline gap-3">
              <p className="font-display text-3xl font-bold text-peach-deep">{big}</p>
              <p className="text-sm leading-snug text-ink-soft">{small}</p>
            </div>
          ))}
        </section>

        <FoodLookup />

        {/* How it works */}
        <section id="how" className="mx-auto max-w-6xl px-4 pb-20 sm:px-6">
          <div className="max-w-2xl">
            <p className="label text-peach-deep">How it works</p>
            <h2 className="mt-3 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
              From blank stare to plated meal in three steps
            </h2>
          </div>
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {[
              {
                n: "1",
                title: "Tell us about your tiny human",
                body: "Birthday, puree or baby-led, family food rules, known allergies. Sixty seconds — and everything stays on your device.",
              },
              {
                n: "2",
                title: "We screen, then we plan",
                body: "Every recipe is checked against your baby's exact month — honey, salt, choking shapes, mercury, your allergens. Then the planner balances iron, variety and the allergen schedule.",
              },
              {
                n: "3",
                title: "Cook, log, adapt",
                body: "Swap any meal. Mark what got eaten (or launched at the wall). Log reactions. Tomorrow's plan already knows.",
              },
            ].map((s) => (
              <div key={s.n} className="card-lift card relative p-6">
                <span className="absolute -top-4 left-6 flex h-9 w-9 items-center justify-center rounded-full border-2 border-ink bg-honey font-display text-lg font-bold text-ink shadow-[0_3px_0_0_var(--color-ink)]">
                  {s.n}
                </span>
                <h3 className="mt-3 font-display text-xl font-bold text-ink">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">{s.body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Features bento */}
        <section className="mx-auto max-w-6xl px-4 pb-20 sm:px-6">
          <div className="grid gap-5 md:grid-cols-2">
            {[
              {
                emoji: "🛡️",
                tone: "sage",
                title: "A safety net, not a chatbot",
                body: "Hard-coded pediatric rules screen every recipe before the planner sees it — and again before it reaches your table. Honey, salt, choking shapes, mercury, allergens: blocked at the source, with citations you can check.",
                badge: <SourceBadge source="AAP" />,
              },
              {
                emoji: "🥜",
                tone: "peach",
                title: "The Big-9 allergen schedule",
                body: "Peanut first, then egg — introduced gently on purpose, one per day, watched, then kept in rotation 2–3× a week. Log a reaction and every future plan adapts instantly.",
                badge: <SourceBadge source="LEAP" />,
              },
              {
                emoji: "🧺",
                tone: "honey",
                title: "Pantry-first planning",
                body: "Tell TinyTable what's in the fridge. Plans favor what you already have — because the best meal is the one you can actually cook tonight.",
                badge: <SourceBadge source="USDA" />,
              },
              {
                emoji: "🥄",
                tone: "sky",
                title: "Puree or baby-led — you choose",
                body: "Spoon-led, BLW, or a bit of both. Textures match your baby's exact month, with finger-food shapes that pass the squish test. Cups and ounces beside grams and millilitres, always.",
                badge: <SourceBadge source="NHS" />,
              },
            ].map(({ emoji, tone, title, body, badge }) => (
              <div key={title} className="card-lift card p-6">
                <div className="flex items-start justify-between gap-3">
                  <span className={
                    "flex h-12 w-12 items-center justify-center rounded-2xl border-[1.5px] text-2xl " +
                    (tone === "sage" ? "border-sage/40 bg-sage-soft"
                      : tone === "peach" ? "border-peach/50 bg-peach-soft"
                      : tone === "honey" ? "border-honey/50 bg-honey-soft"
                      : "border-sky/40 bg-sky-soft")
                  }>
                    {emoji}
                  </span>
                  {badge}
                </div>
                <h3 className="mt-4 font-display text-xl font-bold text-ink">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">{body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Safety */}
        <section id="safety" className="border-y border-line/80 bg-bg-warm/60">
          <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-16 sm:px-6 md:grid-cols-[0.9fr_1.1fr] md:py-24">
            <div>
              <div className="mb-4"><Tag tone="sage" rotate="rotate-2">The trust layer</Tag></div>
              <h2 className="font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
                Rules run first. AI runs second.
              </h2>
              <p className="mt-4 leading-relaxed text-ink-soft">
                Most AI food tools improvise. TinyTable can&apos;t. A hard-coded
                pediatric rules engine screens every recipe against your baby&apos;s
                exact age before anything is suggested — and re-checks the final
                plan before it reaches you. Every rule cites its source, so you
                can verify it yourself.
              </p>
              <div className="mt-6 flex items-center gap-2 text-sm font-bold text-sage-deep">
                <Heart className="h-5 w-5 fill-current" aria-hidden />
                Built with published guidance — never vibes.
              </div>
            </div>
            <ul className="grid gap-3 sm:grid-cols-2">
              {REDLINES.map((r) => (
                <li key={r.text} className="card flex items-start gap-3 p-4">
                  <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-sage-deep" aria-hidden />
                  <div>
                    <p className="text-sm font-semibold leading-snug text-ink">{r.text}</p>
                    <p className="mt-1.5 flex gap-1">
                      {r.sources.map((s) => <SourceBadge key={s} source={s} />)}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Pricing */}
        <section id="pricing" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-24">
          <div className="mx-auto max-w-2xl text-center">
            <p className="label text-peach-deep">Pricing</p>
            <h2 className="mt-3 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
              Less than one delivered baby meal a month
            </h2>
            <p className="mt-3 text-ink-soft">Start free. Upgrade when the daily question gets real.</p>
          </div>
          <div className="mx-auto mt-10 grid max-w-3xl gap-5 sm:grid-cols-2">
            <div className="card p-6">
              <h3 className="font-display text-xl font-bold text-ink">Free</h3>
              <p className="mt-1 font-display text-4xl font-bold text-ink">$0</p>
              <ul className="mt-5 space-y-2.5 text-sm text-ink-soft">
                <li className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-sage-deep" aria-hidden /> 1 safety-screened plan a day</li>
                <li className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-sage-deep" aria-hidden /> Full recipe library + safety verdicts</li>
                <li className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-sage-deep" aria-hidden /> Allergen tracker + reaction logging — always free</li>
                <li className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-sage-deep" aria-hidden /> Both unit systems</li>
              </ul>
              <Link href="/onboarding" className="mt-6 block">
                <Button variant="secondary" className="w-full">Start free</Button>
              </Link>
            </div>
            <div className="relative">
              <div className="absolute -top-3.5 right-6 z-10"><Tag tone="peach">7-day free trial</Tag></div>
              <div className="card-lift card flex h-full flex-col border-sage/40 bg-gradient-to-b from-sage-soft to-card p-6">
                <h3 className="font-display text-xl font-bold text-sage-deep">TinyTable Pro</h3>
                <p className="mt-1 font-display text-4xl font-bold text-ink">
                  {formatPrice(yearly.perMonthCents)}
                  <span className="text-base font-semibold text-ink-soft">/mo</span>
                </p>
                <p className="text-xs font-bold text-ink-soft">
                  billed {formatPrice(yearly.priceCents)}/yr · or {formatPrice(monthly.priceCents)} monthly
                </p>
                <ul className="mt-5 flex-1 space-y-2.5 text-sm text-ink-soft">
                  <li className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-sage-deep" aria-hidden /> Unlimited plans, regenerations &amp; swaps</li>
                  <li className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-sage-deep" aria-hidden /> Allergen scheduler woven into every plan</li>
                  <li className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-sage-deep" aria-hidden /> Pantry matcher with shopping gaps</li>
                  <li className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-sage-deep" aria-hidden /> Printable menus &amp; pediatrician summary</li>
                </ul>
                <Link href="/pricing" className="mt-6 block">
                  <Button className="w-full"><Sparkles className="h-4 w-4" aria-hidden /> Start free trial</Button>
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="mx-auto max-w-3xl px-4 pb-16 sm:px-6 md:pb-24">
          <h2 className="font-display text-3xl font-bold tracking-tight text-ink">Fair questions</h2>
          <div className="mt-6 space-y-3">
            {[
              ["Is this medical advice?", "No — it's educational meal planning built on public health guidance (AAP, NHS Start4Life, FDA, WHO). Your pediatrician always has the final word, especially for babies with eczema, existing allergies, or feeding difficulties."],
              ["Where does my baby's data go?", "Nowhere, for now: v1 keeps everything in your browser's local storage — no accounts, no trackers, no ad SDKs. Server sync arrives later as an explicit opt-in."],
              ["Does it work for baby-led weaning?", "Yes — choose BLW in onboarding and every recipe comes with finger-food shapes, the squish test, and preloaded-spoon guidance. Puree-first families get the smooth side of the same engine."],
              ["What if my baby has an allergy?", "Confirmed allergies are hard-blocked everywhere, and logged reactions instantly reshape future plans. The scheduler skips what's ruled out and prioritizes what isn't."],
              ["US or metric?", "Both, always. Every recipe shows cups/ounces and grams/millilitres side by side — pick your default, swap anytime."],
            ].map(([q, a]) => (
              <details key={q} className="card group p-5 open:bg-card-soft">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-display text-lg font-bold text-ink marker:hidden">
                  {q}
                  <span className="text-peach-deep transition-transform group-open:rotate-45" aria-hidden>+</span>
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-ink-soft">{a}</p>
              </details>
            ))}
          </div>
          <div className="mt-10"><MedicalDisclaimer /></div>
        </section>

        {/* CTA */}
        <section className="mx-auto max-w-6xl px-4 pb-20 sm:px-6">
          <div className="relative overflow-hidden rounded-[2.5rem] border-[1.5px] border-line bg-gradient-to-br from-peach-soft via-card to-sage-soft p-10 text-center">
            <div aria-hidden className="pointer-events-none absolute -left-10 -top-10 h-40 w-40 rounded-full bg-honey/40 blur-3xl animate-breathe" />
            <div aria-hidden className="pointer-events-none absolute -bottom-12 -right-8 h-44 w-44 rounded-full bg-sage/30 blur-3xl animate-breathe" />
            <h2 className="relative font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
              Tonight&apos;s dinner, decided.
            </h2>
            <p className="relative mx-auto mt-3 max-w-md text-ink-soft">
              Set up once. Eat well for the next 18 months.
            </p>
            <div className="relative mt-6 flex justify-center">
              <Link href="/onboarding">
                <Button size="lg">Build my free plan <ArrowRight className="h-4 w-4" aria-hidden /></Button>
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-line/80 bg-bg-warm/60">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 pb-28 sm:flex-row sm:items-center sm:justify-between sm:px-6 md:pb-8">
          <Logo compact />
          <div className="max-w-md"><MedicalDisclaimer compact /></div>
        </div>
      </footer>
    </div>
  );
}
