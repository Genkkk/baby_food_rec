"use client";

import Link from "next/link";
import { useState } from "react";
import { Button, Card } from "@/components/ui";
import { SourceBadge } from "@/components/source-badge";
import { useApp } from "@/lib/app-state";
import { RECIPES } from "@/data/recipes";
import {
  canIntroduceNewToday,
  groupStates,
  nextToIntroduce,
  spotlightRecipeIdFor,
} from "@/lib/domain/allergens";
import { isoDate } from "@/lib/domain/stages";
import { ALLERGEN_LABELS, type AllergenGroup } from "@/lib/domain/types";
import { Check, Heart, Sparkles } from "lucide-react";

/**
 * The allergen garden — nine little pots. A seed that hasn't been sown, a
 * sprout being watched, a blooming plant that's cleared, or a pot set aside.
 * Growing things is the right metaphor for building tolerance.
 */

const POT: Record<AllergenGroup, { emoji: string; hint: string }> = {
  peanut: { emoji: "🥜", hint: "thinned peanut butter" },
  egg: { emoji: "🥚", hint: "soft scrambled egg" },
  milk: { emoji: "🥛", hint: "plain whole-milk yogurt" },
  wheat: { emoji: "🌾", hint: "soft pasta or toast strips" },
  soy: { emoji: "🫘", hint: "silken tofu in purée" },
  sesame: { emoji: "🌸", hint: "tahini stirred into yogurt" },
  fish: { emoji: "🐟", hint: "flaked low-mercury fish" },
  tree_nut: { emoji: "🌰", hint: "almond butter, thinned" },
  shellfish: { emoji: "🦐", hint: "finely chopped, well-cooked" },
};

const STAGE_EMOJI = {
  untried: "🌱",
  observing: "🌿",
  cleared: "🌻",
  reacted: "🥀",
  avoided: "🪹",
} as const;

export default function AllergensPage() {
  const app = useApp();
  const { state, hydrated } = app;
  const [confirmGroup, setConfirmGroup] = useState<AllergenGroup | null>(null);

  if (!hydrated) {
    return (
      <div className="flex justify-center pt-24">
        <div className="h-8 w-8 animate-spin rounded-full border-[3px] border-sage-soft border-t-sage-deep" aria-label="Loading" />
      </div>
    );
  }

  const profile = state.profile;
  const groups = groupStates(state.exposures, profile?.allergenAvoid ?? []);
  const next = profile ? nextToIntroduce(state.exposures, profile.allergenAvoid) : null;
  const spotlight = next ? spotlightRecipeIdFor(next, RECIPES) : null;
  const canIntroduce = canIntroduceNewToday(state.exposures);
  const observing = groups.filter((g) => g.status === "observing");
  const cleared = groups.filter((g) => g.status === "cleared").length;
  const progress = Math.round((cleared / 9) * 100);

  if (!profile) {
    return (
      <div className="mx-auto max-w-lg pt-16 text-center">
        <span className="text-6xl">🌻</span>
        <h1 className="mt-5 font-display text-3xl font-bold text-ink">The allergen garden needs a gardener</h1>
        <p className="mt-3 text-ink-soft">
          Set up your baby to start the Big-9 introduction schedule — gently
          planned, paced and logged.
        </p>
        <Link href="/onboarding" className="mt-6 inline-block"><Button size="lg">Start setup</Button></Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <header>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <span className="label rounded-full bg-sage-soft px-3 py-1 text-sage-deep">Always free — safety is never a paywall</span>
        </div>
        <h1 className="font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
          The allergen garden
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-soft">
          Nine allergens cause most reactions. Like seedlings, tolerance grows
          with gentle, repeated exposure: introduce each one <strong className="text-ink">early and
          on purpose</strong> — one per day, small amounts, watched — then keep
          serving it 2–3× a week so it keeps blooming.{" "}
          <SourceBadge source="LEAP" /> <SourceBadge source="AAP" />
        </p>
        {/* progress bar */}
        <div className="mt-4 flex items-center gap-3">
          <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-bg-warm">
            <div className="h-full rounded-full bg-gradient-to-r from-sage to-honey transition-all duration-700" style={{ width: progress + "%" }} />
          </div>
          <span className="text-sm font-bold text-sage-deep">{cleared}/9 blooming</span>
        </div>
      </header>

      {/* Next-up */}
      {next ? (
        <Card className="border-peach/50 bg-peach-soft/50">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-4">
              <span className="text-4xl">{POT[next].emoji}</span>
              <div>
                <p className="label text-peach-deep">
                  {canIntroduce ? "Next to sow · today" : "Patience — one at a time"}
                </p>
                <p className="mt-1 font-display text-2xl font-bold text-ink">
                  {canIntroduce
                    ? ALLERGEN_LABELS[next]
                    : observing.length > 0
                      ? "Watching " + ALLERGEN_LABELS[observing[0].group].toLowerCase()
                      : "One per day"}
                </p>
                <p className="mt-1 text-sm text-ink-soft">
                  {canIntroduce
                    ? "Try " + POT[next].hint + ". A small amount in the morning; watch ~2 hours. If all is well, mark it below and keep it in rotation."
                    : observing[0]?.daysLeft != null
                      ? observing[0].daysLeft + " day(s) left in the observation window."
                      : "New allergens start again tomorrow."}
                </p>
              </div>
            </div>
            {canIntroduce && spotlight && (
              <Link href={"/recipes/" + spotlight}>
                <Button size="sm"><Sparkles className="h-4 w-4" aria-hidden /> Spotlight recipe</Button>
              </Link>
            )}
          </div>
        </Card>
      ) : (
        <Card className="border-sage/50 bg-sage-soft/50">
          <p className="font-display text-xl font-bold text-sage-deep">🌻 Every allergen has been introduced.</p>
          <p className="mt-1 text-sm text-ink-soft">
            Keep serving them all regularly — maintenance is what keeps the garden blooming.
          </p>
        </Card>
      )}

      {/* Garden grid */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-3">
        {groups.map((g) => {
          const exposure = state.exposures.find((e) => e.group === g.group);
          const isNext = next === g.group && canIntroduce;
          return (
            <div
              key={g.group}
              className={
                "card-lift card relative flex flex-col p-4 " +
                (g.status === "cleared" ? "border-sage/50 bg-sage-soft/40"
                  : g.status === "observing" ? "border-honey/60 bg-honey-soft/40"
                  : g.status === "reacted" ? "border-rose/50 bg-rose-soft/40"
                  : isNext ? "border-peach/60"
                  : "")
              }
              data-testid={"allergen-" + g.group}
            >
              <div className="flex items-start justify-between">
                <span className="text-3xl" aria-hidden>
                  {g.status === "untried" && !isNext ? POT[g.group].emoji : STAGE_EMOJI[g.status]}
                </span>
                {isNext && <span className="label rounded-full bg-peach px-2 py-0.5 text-white">next</span>}
                {g.status === "cleared" && <Heart className="h-4 w-4 fill-current text-rose" aria-hidden />}
              </div>
              <p className="mt-2 font-display text-base font-bold leading-snug text-ink">
                {ALLERGEN_LABELS[g.group]}
              </p>
              <p className="label mt-0.5 text-ink-soft">
                {g.status === "untried" ? "not tried yet"
                  : g.status === "observing" ? "watching" + (g.daysLeft != null ? " · " + g.daysLeft + "d" : "")
                  : g.status === "cleared" ? "blooming" + (exposure ? " · since " + exposure.firstTriedDate.slice(5) : "")
                  : g.status === "reacted" ? "reacted — paused"
                  : "set aside"}
              </p>

              {g.status === "untried" && (
                <div className="mt-3">
                  <Button
                    size="sm"
                    variant={isNext ? "primary" : "secondary"}
                    disabled={!isNext}
                    onClick={() => setConfirmGroup(g.group)}
                  >
                    {isNext ? "Sow today" : "Queued"}
                  </Button>
                </div>
              )}
              {g.status === "observing" && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <Button size="sm" variant="secondary" onClick={() => app.resolveAllergen(g.group, "cleared")}>
                    <Check className="h-3.5 w-3.5" aria-hidden /> All clear
                  </Button>
                  <Button size="sm" variant="danger" onClick={() => app.resolveAllergen(g.group, "reacted")}>
                    Reaction
                  </Button>
                </div>
              )}
              {g.status === "reacted" && (
                <p className="mt-2 text-[11px] font-semibold leading-relaxed text-rose">
                  Blocked from every plan. Talk with your pediatrician.
                </p>
              )}
            </div>
          );
        })}
      </div>

      {/* How it works */}
      <Card>
        <h2 className="font-display text-lg font-bold text-ink">How the garden grows</h2>
        <ol className="mt-3 grid gap-4 text-sm leading-relaxed text-ink-soft sm:grid-cols-3">
          <li>
            <p className="font-display font-bold text-ink">1 · Early beats late</p>
            <p className="mt-1">Around 6 months — earlier for eczema-prone babies with pediatrician guidance — planned exposure prevents allergies. <SourceBadge source="LEAP" /></p>
          </li>
          <li>
            <p className="font-display font-bold text-ink">2 · One per day</p>
            <p className="mt-1">New allergens never share a day, so a reaction traces to one food.</p>
          </li>
          <li>
            <p className="font-display font-bold text-ink">3 · Keep it blooming</p>
            <p className="mt-1">Tolerance fades without maintenance — plans keep cleared allergens in rotation 2–3× a week.</p>
          </li>
        </ol>
        <p className="mt-4 rounded-xl border border-rose/30 bg-rose-soft px-4 py-3 text-xs font-semibold leading-relaxed text-rose">
          Suspected reaction: stop the food and call your pediatrician. For
          breathing trouble, swelling of lips or tongue, or widespread hives —
          emergency services immediately (911 US / 999 UK). Never delay care
          for an app.
        </p>
      </Card>

      {/* Confirm modal */}
      {confirmGroup && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/30 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          onClick={() => setConfirmGroup(null)}
        >
          <div className="card animate-pop w-full max-w-md p-6" onClick={(e) => e.stopPropagation()}>
            <span className="text-4xl">{POT[confirmGroup].emoji}</span>
            <h2 className="mt-3 font-display text-2xl font-bold text-ink">
              First {ALLERGEN_LABELS[confirmGroup].toLowerCase()} taste
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-soft">
              Serve a small amount now (or earlier today), ideally not right
              before a nap. Watch for ~2 hours: hives, vomiting, swelling,
              breathing changes. Mild fussiness or a red bottom usually
              isn&apos;t allergy — note it and mention it at your next visit.
            </p>
            <p className="mt-2 flex items-center gap-2 text-xs text-ink-soft">
              <SourceBadge source="AAP" />
              First tastes: ½ tsp purée · ¼ egg · 1 tsp thinned nut butter.
            </p>
            <div className="mt-5 flex gap-2">
              <Button
                className="flex-1"
                onClick={() => {
                  app.introduceAllergen(confirmGroup, isoDate());
                  setConfirmGroup(null);
                }}
              >
                <Heart className="h-4 w-4 fill-current" aria-hidden /> Served — start watching
              </Button>
              <Button variant="ghost" onClick={() => setConfirmGroup(null)}>Cancel</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
