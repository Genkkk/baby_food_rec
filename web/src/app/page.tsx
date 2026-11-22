import Link from "next/link";
import { Logo } from "@/components/logo";
import { Button, Chip, StickerBadge } from "@/components/ui";
import { MedicalDisclaimer } from "@/components/disclaimer";
import { SourceBadge } from "@/components/source-badge";
import { formatPrice, PLANS } from "@/lib/domain/billing";
import {
  ArrowRight,
  Baby,
  ChefHat,
  Egg,
  HeartPulse,
  ShieldCheck,
  Sparkles,
  Utensils,
} from "lucide-react";

const REDLINES = [
  { text: "No honey before 12 months — infant botulism", sources: ["AAP", "NHS"] },
  { text: "No added salt in year one — tiny kidneys", sources: ["AAP", "NHS"] },
  { text: "No added sugar before 24 months", sources: ["AAP"] },
  { text: "Grapes & cherry tomatoes always quartered lengthwise", sources: ["NHS"] },
  { text: "High-mercury fish never shown — shark, swordfish, bigeye tuna", sources: ["FDA"] },
  { text: "Rice rotated with other grains — arsenic-aware", sources: ["FDA"] },
] as const;

const FEATURES = [
  {
    icon: ShieldCheck,
    tone: "sage",
    title: "A safety engine, not a chatbot",
    body: "Every meal is screened against hard-coded pediatric redlines before the AI ever sees it — and again after. Honey, salt, choking shapes, mercury, allergens: blocked at the source, with citations.",
    badge: <SourceBadge source="AAP" />,
  },
  {
    icon: Egg,
    tone: "apricot",
    title: "The Big-9 allergen scheduler",
    body: "Peanut first, then egg, then the rest — introduced on purpose at breakfast, watched, and kept in rotation 2–3× a week once tolerated. Log a reaction and every future plan adapts instantly.",
    badge: <SourceBadge source="LEAP" />,
  },
  {
    icon: ChefHat,
    tone: "clay",
    title: "Pantry-first planning",
    body: "Tell TinyTable what's in the fridge. Plans favor what you already have — because the best meal is the one you can actually cook tonight.",
    badge: <SourceBadge source="USDA" />,
  },
  {
    icon: Utensils,
    tone: "sky",
    title: "Puree or baby-led — you choose",
    body: "Spoon-led, BLW, or mixed. Textures match your baby's exact month with finger-food shapes that pass the squish test. Cups and ounces ⇄ grams, one tap.",
    badge: <SourceBadge source="NHS" />,
  },
] as const;

export default function LandingPage() {
  const yearly = PLANS[1];
  const monthly = PLANS[0];
  return (
    <div className="flex min-h-dvh flex-col">
      {/* Nav */}
      <header className="sticky top-0 z-40 border-b-2 border-ink/10 bg-cream/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Logo />
          <nav className="hidden items-center gap-6 text-sm font-bold text-ink-soft md:flex">
            <a href="#how" className="hover:text-ink transition-colors">How it works</a>
            <a href="#safety" className="hover:text-ink transition-colors">Safety</a>
            <a href="#pricing" className="hover:text-ink transition-colors">Pricing</a>
            <a href="#faq" className="hover:text-ink transition-colors">FAQ</a>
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

      <main className="flex-1">
        {/* Hero */}
        <section className="relative overflow-hidden">
          <div aria-hidden className="pointer-events-none absolute -right-32 -top-24 h-96 w-96 rounded-full bg-sage-soft blur-3xl opacity-70" />
          <div aria-hidden className="pointer-events-none absolute -left-24 top-40 h-64 w-64 rounded-full bg-apricot-soft blur-3xl opacity-80" />
          <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 py-14 sm:px-6 md:grid-cols-[1.05fr_0.95fr] md:py-20">
            <div className="stagger">
              <div className="mb-5 flex flex-wrap items-center gap-2">
                <StickerBadge rotate="-rotate-2">Starting solids, sorted</StickerBadge>
                <Chip tone="sage"><ShieldCheck className="h-3 w-3" aria-hidden /> Safety-screened</Chip>
              </div>
              <h1 className="font-display text-[2.6rem] leading-[1.05] font-semibold tracking-tight text-ink sm:text-6xl">
                First foods,
                <br />
                <span className="marker">minus the fear.</span>
              </h1>
              <p className="mt-5 max-w-lg text-lg leading-relaxed text-ink-soft">
                TinyTable is the AI meal-planning sidekick for your baby&apos;s
                first 1,000 days. One minute of setup, and every day you get a
                pediatric-guidance-aligned plan: what to serve, how to cut it,
                which allergen to introduce — and why.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link href="/onboarding">
                  <Button size="lg">
                    <Baby className="h-5 w-5" aria-hidden />
                    Build my baby&apos;s plan — free
                  </Button>
                </Link>
                <a href="#how">
                  <Button variant="secondary" size="lg">See how it works</Button>
                </a>
              </div>
              <p className="mt-4 text-xs font-semibold text-ink-soft/80">
                Free forever tier · No app install · {formatPrice(yearly.priceCents)}/yr Pro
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

            {/* Product collage — real plan cards, slightly imperfect */}
            <div className="relative mx-auto w-full max-w-md md:max-w-none" aria-hidden>
              <div className="relative rotate-2 rounded-[2rem] border-2 border-ink/15 bg-paper p-5 shadow-[var(--shadow-lift)] animate-bob">
                <div className="flex items-center justify-between">
                  <p className="font-display text-lg font-semibold text-ink">Today&apos;s plan · 8 months</p>
                  <Chip tone="sage">Stage 2</Chip>
                </div>
                <div className="mt-4 space-y-3">
                  <div className="rounded-2xl border-2 border-forest/20 bg-sage-soft/50 p-3.5">
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-extrabold text-ink">Breakfast</p>
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-clay-deep">new allergen</span>
                    </div>
                    <p className="mt-1 font-display font-semibold text-forest">Peanut butter oatmeal</p>
                    <p className="mt-1 text-xs leading-relaxed text-ink-soft">
                      First peanut taste — 1 tsp thinned into oatmeal. Watch ~2 h, then keep serving 2–3×/week.
                    </p>
                  </div>
                  <div className="rounded-2xl border-2 border-ink/10 bg-cream p-3.5">
                    <p className="text-sm font-extrabold text-ink">Lunch</p>
                    <p className="mt-1 font-display font-semibold text-ink">Beef &amp; broccoli iron purée</p>
                    <p className="mt-1 text-xs text-ink-soft">1.8 mg iron — the nutrient that matters most right now.</p>
                  </div>
                  <div className="rounded-2xl border-2 border-ink/10 bg-cream p-3.5">
                    <p className="text-sm font-extrabold text-ink">Snack</p>
                    <p className="mt-1 font-display font-semibold text-ink">Avocado-banana smash</p>
                    <p className="mt-1 text-xs text-ink-soft">Ready in 3 min, no cooking.</p>
                  </div>
                </div>
              </div>
              <div className="absolute -left-4 -top-5 rotate-[-6deg] rounded-2xl border-2 border-ink bg-apricot px-3.5 py-2 text-xs font-extrabold text-ink sticker animate-wiggle">
                honey blocked · under 12 m
              </div>
              <div className="absolute -bottom-5 -right-3 rotate-3 rounded-2xl border-2 border-ink bg-white px-3.5 py-2 text-xs font-extrabold text-berry sticker">
                grapes → quartered ✂
              </div>
              <div className="absolute -right-6 top-1/3 hidden sm:block rounded-2xl border-2 border-ink/15 bg-paper px-3 py-2 text-[11px] font-bold text-ink-soft shadow-[var(--shadow-lift)] rotate-6">
                2 iron servings ✓
              </div>
            </div>
          </div>
        </section>

        {/* Social proof strip */}
        <section className="border-y-2 border-ink/10 bg-forest text-cream">
          <div className="mx-auto grid max-w-6xl gap-6 px-4 py-8 sm:grid-cols-3 sm:px-6">
            {[
              ["6.7M+", "parents use stage-based baby apps — the habit exists"],
              ["$3.50–6.50", "per delivered baby meal — one TinyTable plan replaces dozens"],
              ["9 allergens", "scheduled, logged and kept in rotation automatically"],
            ].map(([big, small]) => (
              <div key={big} className="flex items-baseline gap-3">
                <p className="font-display text-3xl font-semibold text-apricot">{big}</p>
                <p className="text-sm leading-snug text-cream/85">{small}</p>
              </div>
            ))}
          </div>
        </section>

        {/* How it works */}
        <section id="how" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-24">
          <div className="max-w-2xl">
            <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-clay">How it works</p>
            <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
              From blank stare to plated meal in three steps
            </h2>
          </div>
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {[
              {
                n: "1",
                title: "Tell us about your tiny human",
                body: "Birth date (plans track age in months, not years), puree vs baby-led, diet style, known allergies. 60 seconds, everything stays on your device.",
              },
              {
                n: "2",
                title: "Your agent screens, then plans",
                body: "The safety engine filters everything unsafe for your baby's exact month. The planner then balances iron, variety, your pantry and the allergen schedule.",
              },
              {
                n: "3",
                title: "Cook, log, repeat",
                body: "Swap any meal, mark what baby loved (or launched at the wall), log reactions. Tomorrow's plan gets smarter.",
              },
            ].map((s) => (
              <div key={s.n} className="relative rounded-3xl border-2 border-ink/10 bg-paper p-6 lift">
                <span className="absolute -top-4 left-6 flex h-9 w-9 items-center justify-center rounded-full border-2 border-ink bg-apricot font-display text-lg font-bold text-ink sticker">
                  {s.n}
                </span>
                <h3 className="mt-3 font-display text-xl font-semibold text-ink">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">{s.body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Features bento */}
        <section className="mx-auto max-w-6xl px-4 pb-16 sm:px-6 md:pb-24">
          <div className="grid gap-5 md:grid-cols-2">
            {FEATURES.map(({ icon: Icon, tone, title, body, badge }) => (
              <div key={title} className="rounded-3xl border-2 border-ink/10 bg-paper p-6 lift">
                <div className="flex items-start justify-between gap-3">
                  <span className={
                    "flex h-11 w-11 items-center justify-center rounded-2xl border-2 " +
                    (tone === "sage"
                      ? "border-forest/25 bg-sage-soft text-forest"
                      : tone === "apricot"
                        ? "border-[#c9973a]/40 bg-apricot-soft text-[#7a5410]"
                        : tone === "clay"
                          ? "border-clay/30 bg-[#fbe4da] text-clay-deep"
                          : "border-sky-ink/20 bg-sky-soft text-sky-ink")
                  }>
                    <Icon className="h-5 w-5" aria-hidden />
                  </span>
                  {badge}
                </div>
                <h3 className="mt-4 font-display text-xl font-semibold text-ink">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">{body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Safety section — the wedge */}
        <section id="safety" className="border-y-2 border-ink/10 bg-cream-deep/50">
          <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-16 sm:px-6 md:grid-cols-[0.9fr_1.1fr] md:py-24">
            <div>
              <div className="mb-4"><StickerBadge tone="sage" rotate="rotate-2">The trust layer</StickerBadge></div>
              <h2 className="font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
                Rules run first. AI runs second.
              </h2>
              <p className="mt-4 leading-relaxed text-ink-soft">
                Most AI food tools improvise. TinyTable can&apos;t: a hard-coded
                pediatric rules engine screens every recipe against your baby&apos;s
                exact age before anything is recommended — and re-checks the
                final plan as a last guardrail. Each block cites its source, so
                you can verify everything yourself.
              </p>
              <div className="mt-6 flex items-center gap-2 text-sm font-bold text-forest">
                <HeartPulse className="h-5 w-5" aria-hidden />
                Built with published guidance — never vibes.
              </div>
            </div>
            <ul className="grid gap-3 sm:grid-cols-2">
              {REDLINES.map((r) => (
                <li key={r.text} className="flex items-start gap-3 rounded-2xl border-2 border-ink/10 bg-paper p-4">
                  <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-forest" aria-hidden />
                  <div>
                    <p className="text-sm font-semibold leading-snug text-ink">{r.text}</p>
                    <p className="mt-1.5 flex gap-1">
                      {r.sources.map((s) => (
                        <SourceBadge key={s} source={s} />
                      ))}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Pricing */}
        <section id="pricing" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-24">
          <div className="text-center max-w-2xl mx-auto">
            <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-clay">Pricing</p>
            <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
              Less than one delivered baby meal a month
            </h2>
            <p className="mt-3 text-ink-soft">
              Start free. Upgrade when the daily grind gets real.
            </p>
          </div>
          <div className="mx-auto mt-10 grid max-w-3xl gap-5 sm:grid-cols-2">
            <div className="rounded-3xl border-2 border-ink/10 bg-paper p-6">
              <h3 className="font-display text-xl font-semibold text-ink">Free</h3>
              <p className="mt-1 font-display text-4xl font-semibold text-ink">$0</p>
              <ul className="mt-5 space-y-2.5 text-sm text-ink-soft">
                <li>✓ Onboarding + daily plan (1 per day)</li>
                <li>✓ Full recipe library + safety lookups</li>
                <li>✓ Allergen tracker + reaction logging — always free</li>
                <li>✓ Both unit systems</li>
              </ul>
              <Link href="/onboarding" className="mt-6 block">
                <Button variant="secondary" className="w-full">Start free</Button>
              </Link>
            </div>
            <div className="relative rounded-3xl border-2 border-ink bg-forest p-6 text-cream shadow-[var(--shadow-lift)]">
              <div className="absolute -top-3.5 right-6"><StickerBadge>7-day free trial</StickerBadge></div>
              <h3 className="font-display text-xl font-semibold">TinyTable Pro</h3>
              <p className="mt-1 font-display text-4xl font-semibold">
                {formatPrice(yearly.perMonthCents)}
                <span className="text-base font-normal text-cream/70">/mo</span>
              </p>
              <p className="text-xs font-bold text-apricot">billed {formatPrice(yearly.priceCents)}/yr · or {formatPrice(monthly.priceCents)} monthly</p>
              <ul className="mt-5 space-y-2.5 text-sm text-cream/90">
                <li>✓ Unlimited plans, regenerations &amp; swaps</li>
                <li>✓ Big-9 allergen scheduler + reaction-adaptive plans</li>
                <li>✓ Pantry mode — cook what you have</li>
                <li>✓ Printable plans &amp; pediatrician summary</li>
              </ul>
              <Link href="/pricing" className="mt-6 block">
                <Button className="w-full !bg-apricot !text-ink !border-ink/30 hover:!brightness-105">
                  <Sparkles className="h-4 w-4" aria-hidden /> Start free trial
                </Button>
              </Link>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="mx-auto max-w-3xl px-4 pb-16 sm:px-6 md:pb-24">
          <h2 className="font-display text-3xl font-semibold tracking-tight text-ink">
            Fair questions
          </h2>
          <div className="mt-6 space-y-3">
            {[
              ["Is this medical advice?", "No — it's educational meal planning built on public health guidance (AAP, NHS Start4Life, FDA, WHO). Your pediatrician always has the final word, especially for babies with eczema, existing allergies, or feeding difficulties."],
              ["Where does my baby's data go?", "Nowhere, for now: v1 keeps everything in your browser's local storage — no accounts, no trackers, no ad SDKs. Server-side sync arrives as an explicit opt-in."],
              ["Does it work for baby-led weaning?", "Yes — choose BLW in onboarding and every recipe comes with finger-food shapes, the squish test, and preloaded-spoon guidance. Puree-first families get the smooth side of the same engine."],
              ["What if my baby has an allergy?", "Confirmed allergies are hard-blocked everywhere, and logged reactions instantly reshape future plans. The allergen scheduler skips what's ruled out and prioritizes what isn't."],
              ["US or metric?", "Both, always. Every recipe shows cups/ounces and grams/milliliters side by side — pick your default, swap anytime."],
            ].map(([q, a]) => (
              <details key={q} className="group rounded-2xl border-2 border-ink/10 bg-paper p-4 open:bg-cream-deep/40 transition-colors">
                <summary className="cursor-pointer list-none font-display font-semibold text-ink marker:hidden">
                  <span className="inline-block transition-transform group-open:rotate-90 mr-2 text-clay">▸</span>
                  {q}
                </summary>
                <p className="mt-2.5 pl-6 text-sm leading-relaxed text-ink-soft">{a}</p>
              </details>
            ))}
          </div>
          <div className="mt-10"><MedicalDisclaimer /></div>
        </section>

        {/* Final CTA */}
        <section className="mx-auto max-w-6xl px-4 pb-20 sm:px-6">
          <div className="relative overflow-hidden rounded-[2.5rem] border-2 border-ink bg-apricot-soft p-10 text-center">
            <div aria-hidden className="pointer-events-none absolute -left-10 -top-10 h-40 w-40 rounded-full bg-apricot/60 blur-2xl" />
            <div aria-hidden className="pointer-events-none absolute -bottom-12 -right-8 h-44 w-44 rounded-full bg-sage-soft blur-2xl" />
            <h2 className="relative font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
              Tonight&apos;s dinner, decided.
            </h2>
            <p className="relative mx-auto mt-3 max-w-md text-ink-soft">
              Set up once. Eat well for the next 18 months.
            </p>
            <div className="relative mt-6 flex justify-center gap-3">
              <Link href="/onboarding">
                <Button size="lg">Build my free plan <ArrowRight className="h-5 w-5" aria-hidden /></Button>
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t-2 border-ink/10 bg-cream-deep/40">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 pb-28 sm:flex-row sm:items-center sm:justify-between sm:px-6 md:pb-8">
          <Logo compact />
          <MedicalDisclaimer compact />
        </div>
      </footer>
    </div>
  );
}
