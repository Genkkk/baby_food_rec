import Link from "next/link";
import { Logo } from "@/components/logo";
import { Button, Chip } from "@/components/ui";
import { MedicalDisclaimer } from "@/components/disclaimer";
import { SourceBadge } from "@/components/source-badge";
import { PlanTerminal } from "@/components/landing/plan-terminal";
import { formatPrice, PLANS } from "@/lib/domain/billing";
import { ArrowRight, ShieldCheck, Egg, ChefHat, Utensils } from "lucide-react";

const REDLINES = [
  { code: "BLK-01", text: "Honey before 12 months — infant botulism", sources: ["AAP", "NHS"] },
  { code: "BLK-02", text: "Added salt in year one — tiny kidneys", sources: ["AAP", "NHS"] },
  { code: "BLK-03", text: "Added sugar before 24 months", sources: ["AAP"] },
  { code: "BLK-04", text: "Grapes & cherry tomatoes not quartered lengthwise", sources: ["NHS"] },
  { code: "BLK-05", text: "Shark, swordfish, bigeye tuna — FDA avoid list", sources: ["FDA"] },
  { code: "BLK-06", text: "Rice two meals in a row — arsenic rotation", sources: ["FDA"] },
  { code: "BLK-07", text: "Whole nuts, popcorn, marshmallows — airway plugs", sources: ["AAP"] },
  { code: "BLK-08", text: "Juice before 12 months", sources: ["AAP"] },
  { code: "BLK-09", text: "Sesame — the Big-9 allergen most parents miss", sources: ["FDA"] },
] as const;

const TICKER = [
  "honey < 12m",
  "no added salt < 12m",
  "no added sugar < 24m",
  "grapes → quartered lengthwise",
  "bigeye tuna → blocked",
  "peanut → early, on purpose",
  "rice → arsenic-aware rotation",
  "sesame → Big-9 tracked",
  "iron ×2 daily from 6m",
];

export default function LandingPage() {
  const yearly = PLANS[1];
  const monthly = PLANS[0];
  return (
    <div className="flex min-h-dvh flex-col">
      {/* Nav */}
      <header className="sticky top-0 z-40 border-b border-line bg-ink-0/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Logo />
          <nav className="hidden items-center gap-7 text-sm font-medium text-text-mid md:flex">
            <a href="#how" className="hover:text-lime transition-colors">Protocol</a>
            <a href="#safety" className="hover:text-lime transition-colors">Rules</a>
            <a href="#pricing" className="hover:text-lime transition-colors">Pricing</a>
            <a href="#faq" className="hover:text-lime transition-colors">FAQ</a>
          </nav>
          <div className="flex items-center gap-2.5">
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
        <section className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 sm:px-6 md:grid-cols-[1.05fr_0.95fr] md:py-24">
          <div className="stagger">
            <div className="mb-6 flex flex-wrap items-center gap-2">
              <Chip tone="lime">
                <span className="h-1.5 w-1.5 rounded-full bg-lime animate-pulse-soft" aria-hidden />
                v1.0 · live
              </Chip>
              <Chip tone="neutral">no install · no account · no ads</Chip>
            </div>
            <h1 className="font-display text-[3.2rem] leading-[0.98] tracking-tight text-text-hi sm:text-7xl">
              First foods,
              <br />
              <em className="text-lime">minus the fear.</em>
            </h1>
            <p className="mt-6 max-w-lg text-base leading-relaxed text-text-mid">
              TinyTable is the meal-planning agent for your baby&apos;s first
              1,000 days. A pediatric safety engine screens every recipe —
              twice — then the planner builds today&apos;s menu: what to serve,
              how to cut it, which allergen is due, and exactly why.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link href="/onboarding">
                <Button size="lg">
                  Build my baby&apos;s plan — free
                  <ArrowRight className="h-4 w-4" aria-hidden />
                </Button>
              </Link>
              <a href="#how">
                <Button variant="outline" size="lg">See the protocol</Button>
              </a>
            </div>
            <div className="mt-8 flex flex-wrap items-center gap-2">
              <span className="hud text-text-low">Grounded in</span>
              <SourceBadge source="AAP" />
              <SourceBadge source="NHS" />
              <SourceBadge source="FDA" />
              <SourceBadge source="WHO" />
              <SourceBadge source="LEAP" />
            </div>
          </div>

          <div className="animate-fade">
            <PlanTerminal />
          </div>
        </section>

        {/* Safety ticker */}
        <section className="overflow-hidden border-y border-line bg-ink-05 py-3.5" aria-label="Safety rules ticker">
          <div className="ticker-track gap-10 px-6">
            {[...TICKER, ...TICKER].map((t, i) => (
              <span key={i} className="hud flex shrink-0 items-center gap-2.5 text-text-mid">
                <ShieldCheck className="h-3.5 w-3.5 text-lime" aria-hidden />
                {t}
              </span>
            ))}
          </div>
        </section>

        {/* Proof strip */}
        <section className="mx-auto grid max-w-6xl gap-6 px-4 py-14 sm:grid-cols-3 sm:px-6">
          {[
            ["6.7M+", "parents already use stage-based baby apps — the habit exists"],
            ["$3.50–6.50", "per delivered baby meal — one TinyTable plan replaces dozens"],
            ["9 allergens", "scheduled, logged, and kept in rotation automatically"],
          ].map(([big, small]) => (
            <div key={big} className="border-l-2 border-lime/40 pl-5">
              <p className="font-display text-4xl text-text-hi">{big}</p>
              <p className="mt-2 text-sm leading-snug text-text-mid">{small}</p>
            </div>
          ))}
        </section>

        {/* Protocol */}
        <section id="how" className="mx-auto max-w-6xl px-4 pb-20 sm:px-6">
          <p className="hud text-lime">The protocol</p>
          <h2 className="mt-3 font-display text-4xl tracking-tight text-text-hi sm:text-5xl">
            Blank stare to plated meal,
            <em className="text-apricot"> three moves.</em>
          </h2>
          <div className="mt-12 grid gap-5 md:grid-cols-3">
            {[
              {
                n: "01",
                title: "Brief the agent",
                body: "Birth date, puree or baby-led, family food rules, known allergies. Sixty seconds — everything stays on your device.",
              },
              {
                n: "02",
                title: "Rules screen. Then plan.",
                body: "Every recipe is filtered against your baby's exact month — honey, salt, mercury, choking shapes, your blocked allergens. The planner then balances iron, variety, and the allergen schedule.",
              },
              {
                n: "03",
                title: "Cook, log, adapt",
                body: "Swap any meal. Mark what got eaten or launched at the wall. Log reactions. Tomorrow's plan is already different.",
              },
            ].map((s) => (
              <div key={s.n} className="panel-raised group relative overflow-hidden rounded-2xl p-7">
                <p className="font-display text-6xl text-lime/25 transition-colors group-hover:text-lime/50">{s.n}</p>
                <h3 className="mt-4 font-display text-2xl text-text-hi">{s.title}</h3>
                <p className="mt-2.5 text-sm leading-relaxed text-text-mid">{s.body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Features — asymmetric bento */}
        <section className="mx-auto max-w-6xl px-4 pb-20 sm:px-6">
          <div className="grid gap-5 md:grid-cols-5">
            <div className="panel-raised halo rounded-2xl p-7 md:col-span-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-lime/40 bg-lime/10">
                <ShieldCheck className="h-5 w-5 text-lime" aria-hidden />
              </span>
              <h3 className="mt-5 font-display text-2xl text-text-hi">A safety engine, not a chatbot</h3>
              <p className="mt-2.5 max-w-md text-sm leading-relaxed text-text-mid">
                Hard-coded pediatric redlines run before the recommender and
                again as a final guardrail on every pick. Data can&apos;t talk
                its way past them — and neither can an LLM. Every block cites
                its source.
              </p>
              <div className="mt-4 flex flex-wrap gap-1.5">
                <SourceBadge source="AAP" />
                <SourceBadge source="NHS" />
                <SourceBadge source="FDA" />
                <SourceBadge source="WHO" />
              </div>
            </div>
            <div className="panel-raised rounded-2xl p-7 md:col-span-2">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-apricot/40 bg-apricot/10">
                <Egg className="h-5 w-5 text-apricot" aria-hidden />
              </span>
              <h3 className="mt-5 font-display text-2xl text-text-hi">The Big-9 scheduler</h3>
              <p className="mt-2.5 text-sm leading-relaxed text-text-mid">
                Peanut first, then egg — introduced on purpose, one per day,
                watched, then kept in rotation 2–3×/week. Log a reaction and
                every future plan adapts instantly.
              </p>
              <div className="mt-4"><SourceBadge source="LEAP" /></div>
            </div>
            <div className="panel-raised rounded-2xl p-7 md:col-span-2">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-mint/40 bg-mint/10">
                <ChefHat className="h-5 w-5 text-mint" aria-hidden />
              </span>
              <h3 className="mt-5 font-display text-2xl text-text-hi">Pantry-first</h3>
              <p className="mt-2.5 text-sm leading-relaxed text-text-mid">
                Tell it what&apos;s in the fridge. Plans favor what you have —
                the best meal is the one you can cook tonight, not another
                pouch subscription.
              </p>
              <div className="mt-4"><SourceBadge source="USDA" /></div>
            </div>
            <div className="panel-raised rounded-2xl p-7 md:col-span-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-line-strong bg-white/5">
                <Utensils className="h-5 w-5 text-text-mid" aria-hidden />
              </span>
              <h3 className="mt-5 font-display text-2xl text-text-hi">Puree or baby-led — dual units always</h3>
              <p className="mt-2.5 text-sm leading-relaxed text-text-mid">
                Both paths meet the same safety bar. Finger-food shapes that
                pass the squish test; preloaded-spoon guidance; cups &amp; oz
                beside grams &amp; ml on every recipe, for US kitchens and
                everyone else&apos;s.
              </p>
              <div className="mt-4"><SourceBadge source="NHS" /></div>
            </div>
          </div>
        </section>

        {/* Rules wall */}
        <section id="safety" className="border-y border-line bg-ink-05/60">
          <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
            <div className="flex flex-wrap items-end justify-between gap-6">
              <div>
                <p className="hud text-lime">The rulebook · enforced twice per plan</p>
                <h2 className="mt-3 font-display text-4xl tracking-tight text-text-hi sm:text-5xl">
                  Rules run first.
                  <em className="text-lime"> AI runs second.</em>
                </h2>
              </div>
              <p className="max-w-sm text-sm leading-relaxed text-text-mid">
                These aren&apos;t prompts — they&apos;re code. Every recipe in
                the library was screened at both its minimum and maximum age,
                and the test suite enforces it forever.
              </p>
            </div>

            <div className="mt-10 overflow-hidden rounded-2xl border border-line">
              {REDLINES.map((r, i) => (
                <div
                  key={r.code}
                  className={
                    "flex flex-wrap items-center gap-x-5 gap-y-2 px-5 py-4 " +
                    (i % 2 === 0 ? "bg-white/[0.02]" : "bg-transparent")
                  }
                >
                  <span className="font-mono text-[11px] font-semibold tracking-widest text-lime">{r.code}</span>
                  <p className="min-w-0 flex-1 text-sm font-medium text-text-hi">{r.text}</p>
                  <span className="flex gap-1">
                    {r.sources.map((s) => (
                      <SourceBadge key={s} source={s} />
                    ))}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Pricing */}
        <section id="pricing" className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <div className="text-center">
            <p className="hud text-lime">Pricing</p>
            <h2 className="mt-3 font-display text-4xl tracking-tight text-text-hi sm:text-5xl">
              Less than one delivered pouch run.
            </h2>
            <p className="mx-auto mt-4 max-w-md text-sm text-text-mid">
              Start free. Upgrade when the 6am question stops being cute.
            </p>
          </div>
          <div className="mx-auto mt-12 grid max-w-3xl gap-5 sm:grid-cols-2">
            <div className="panel-raised rounded-2xl p-7">
              <p className="hud text-text-low">Tier 0</p>
              <p className="mt-3 font-display text-5xl text-text-hi">$0</p>
              <p className="hud mt-2 text-text-low">forever · no card</p>
              <ul className="mt-6 space-y-2.5 text-sm text-text-mid">
                <li className="flex gap-2.5"><span className="text-lime">→</span> 1 safety-screened plan per day</li>
                <li className="flex gap-2.5"><span className="text-lime">→</span> Full library + per-baby verdicts</li>
                <li className="flex gap-2.5"><span className="text-lime">→</span> Big-9 tracker + reaction logging — always free</li>
                <li className="flex gap-2.5"><span className="text-lime">→</span> Both unit systems</li>
              </ul>
              <Link href="/onboarding" className="mt-7 block">
                <Button variant="outline" className="w-full">Start free</Button>
              </Link>
            </div>
            <div className="panel-raised halo relative rounded-2xl p-7">
              <p className="hud absolute right-6 top-6 rounded-full border border-lime/40 bg-lime/10 px-3 py-1 text-lime">
                7-day trial
              </p>
              <p className="hud text-text-low">Pro</p>
              <p className="mt-3 font-display text-5xl text-lime">
                {formatPrice(yearly.perMonthCents)}
                <span className="text-lg text-text-low">/mo</span>
              </p>
              <p className="hud mt-2 text-text-low">
                billed {formatPrice(yearly.priceCents)}/yr · or {formatPrice(monthly.priceCents)} monthly
              </p>
              <ul className="mt-6 space-y-2.5 text-sm text-text-mid">
                <li className="flex gap-2.5"><span className="text-lime">→</span> Unlimited plans, regenerations &amp; swaps</li>
                <li className="flex gap-2.5"><span className="text-lime">→</span> Allergen scheduler woven into every plan</li>
                <li className="flex gap-2.5"><span className="text-lime">→</span> Pantry matcher + shopping gaps</li>
                <li className="flex gap-2.5"><span className="text-lime">→</span> Printable menus &amp; pediatrician summary</li>
              </ul>
              <Link href="/pricing" className="mt-7 block">
                <Button className="w-full">Start free trial</Button>
              </Link>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="mx-auto max-w-3xl px-4 pb-20 sm:px-6">
          <h2 className="font-display text-4xl tracking-tight text-text-hi">Fair questions</h2>
          <div className="mt-8 divide-y divide-line border-y border-line">
            {[
              ["Is this medical advice?", "No — it's educational meal planning built on public health guidance (AAP, NHS Start4Life, FDA, WHO). Your pediatrician always has the final word, especially for babies with eczema, existing allergies, or feeding difficulties."],
              ["Where does my baby's data go?", "Nowhere. v1 keeps everything in your browser's local storage — no account, no cloud, no trackers, no ad SDKs. Server sync arrives later as an explicit opt-in."],
              ["Does it work for baby-led weaning?", "Yes — choose BLW in setup and every recipe comes with finger-food shapes, the squish test, and preloaded-spoon guidance. Puree-first families get the smooth side of the same engine."],
              ["What if my baby has an allergy?", "Confirmed allergies are hard-blocked everywhere, and logged reactions instantly reshape future plans. The scheduler skips what's ruled out and prioritizes what isn't."],
              ["US or metric?", "Both, always — every recipe shows cups/oz and grams/ml side by side. Pick your default, swap anytime."],
              ["Why dark mode?", "Because feeds happen at 2AM. TinyTable is built for the glow of the night kitchen — soft on tired eyes, easy on OLED."],
            ].map(([q, a]) => (
              <details key={q} className="group py-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-display text-xl text-text-hi marker:hidden">
                  {q}
                  <span className="font-mono text-lime transition-transform group-open:rotate-45" aria-hidden>+</span>
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-text-mid">{a}</p>
              </details>
            ))}
          </div>
          <div className="mt-10"><MedicalDisclaimer /></div>
        </section>

        {/* Final CTA */}
        <section className="mx-auto max-w-6xl px-4 pb-24 sm:px-6">
          <div className="panel-raised halo relative overflow-hidden rounded-3xl p-12 text-center">
            <p className="hud text-lime">Tonight&apos;s dinner · decided</p>
            <h2 className="mt-4 font-display text-4xl tracking-tight text-text-hi sm:text-5xl">
              Set up once. <em className="text-apricot">Eat well</em> for 18 months.
            </h2>
            <Link href="/onboarding" className="mt-8 inline-block">
              <Button size="lg">
                Build my free plan <ArrowRight className="h-4 w-4" aria-hidden />
              </Button>
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-line bg-ink-05/50">
        <div className="mx-auto flex max-w-6xl flex-col gap-5 px-4 py-10 pb-28 sm:flex-row sm:items-start sm:justify-between sm:px-6 md:pb-10">
          <div className="max-w-sm">
            <Logo compact />
            <p className="mt-3 text-xs leading-relaxed text-text-low">
              Built for the night shift. Screened twice, cited always, stored
              locally.
            </p>
          </div>
          <div className="max-w-md">
            <MedicalDisclaimer compact />
          </div>
        </div>
      </footer>
    </div>
  );
}
