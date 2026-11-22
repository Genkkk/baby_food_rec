"use client";

import Link from "next/link";
import { useState } from "react";
import { Button, Card, Chip, StickerBadge } from "@/components/ui";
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
import {
  ALLERGEN_LABELS,
  type AllergenGroup,
} from "@/lib/domain/types";
import { AlertOctagon, Check, Clock3, Egg, ShieldOff, Sparkles } from "lucide-react";

const STATE_STYLES: Record<string, { chip: string; icon: typeof Check; label: string }> = {
  untried: { chip: "border-ink/12 bg-paper text-ink-soft", icon: Egg, label: "Not tried yet" },
  observing: { chip: "border-[#c9973a]/40 bg-apricot-soft text-[#7a5410]", icon: Clock3, label: "Observing" },
  cleared: { chip: "border-forest/30 bg-sage-soft text-forest", icon: Check, label: "Cleared" },
  reacted: { chip: "border-berry/40 bg-berry-soft text-berry", icon: AlertOctagon, label: "Reacted" },
  avoided: { chip: "border-ink/12 bg-cream-deep text-ink-soft/70", icon: ShieldOff, label: "Avoiding" },
};

export default function AllergensPage() {
  const app = useApp();
  const { state, hydrated } = app;
  const [confirmGroup, setConfirmGroup] = useState<AllergenGroup | null>(null);

  if (!hydrated) {
    return (
      <div className="flex justify-center pt-24">
        <div className="h-8 w-8 animate-spin rounded-full border-[3px] border-sage border-t-forest" aria-label="Loading" />
      </div>
    );
  }

  const profile = state.profile;
  const groups = groupStates(state.exposures, profile?.allergenAvoid ?? []);
  const next = profile ? nextToIntroduce(state.exposures, profile.allergenAvoid) : null;
  const spotlight = next ? spotlightRecipeIdFor(next, RECIPES) : null;
  const canIntroduce = canIntroduceNewToday(state.exposures);
  const observing = groups.filter((g) => g.status === "observing");

  if (!profile) {
    return (
      <div className="mx-auto max-w-lg pt-16 text-center">
        <Egg className="mx-auto h-14 w-14 text-sage" aria-hidden />
        <h1 className="mt-5 font-display text-3xl font-semibold text-ink">
          The Big-9 scheduler needs a baby
        </h1>
        <p className="mt-3 text-ink-soft">
          Set up your baby to unlock the allergen introduction schedule —
          planned, paced and logged.
        </p>
        <Link href="/onboarding" className="mt-6 inline-block">
          <Button size="lg">Start setup</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <header>
        <div className="mb-3"><StickerBadge rotate="-rotate-2">Always free — safety isn&apos;t a paywall</StickerBadge></div>
        <h1 className="font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
          Big-9 allergen tracker
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-soft">
          Nine allergens cause ~90% of reactions. The schedule introduces them{" "}
          <strong>early and on purpose</strong> — one per day, small doses,
          watched — then keeps serving them 2–3×/week to cement tolerance.{" "}
          <SourceBadge source="LEAP" /> <SourceBadge source="AAP" />
        </p>
      </header>

      {/* Next-up card */}
      {next ? (
        <Card className={canIntroduce ? "border-clay/40 bg-gradient-to-br from-[#fbe4da] to-paper" : "border-apricot/50"}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-extrabold uppercase tracking-widest text-clay-deep">
                {canIntroduce ? "Next up today" : "Hold on — one at a time"}
              </p>
              <p className="mt-1 font-display text-2xl font-semibold text-ink">
                {canIntroduce
                  ? ALLERGEN_LABELS[next]
                  : observing.length > 0
                    ? "Finish watching " + ALLERGEN_LABELS[observing[0].group].toLowerCase() + " first"
                    : "One per day"}
              </p>
              {canIntroduce ? (
                <p className="mt-1 text-sm text-ink-soft">
                  Offer a small amount in the morning; watch ~2 hours. If all is
                  well, mark it below and keep it in rotation.
                </p>
              ) : (
                <p className="mt-1 text-sm text-ink-soft">
                  {observing[0]?.daysLeft != null
                    ? observing[0].daysLeft + " day(s) left in the observation window."
                    : "New allergens start tomorrow."}
                </p>
              )}
            </div>
            {canIntroduce && spotlight && (
              <Link href={"/recipes/" + spotlight}>
                <Button size="sm">
                  <Sparkles className="h-4 w-4" aria-hidden /> Spotlight recipe
                </Button>
              </Link>
            )}
          </div>
        </Card>
      ) : (
        <Card className="border-forest/30 bg-sage-soft/50">
          <p className="font-display text-xl font-semibold text-forest">
            🎉 Every non-avoided allergen has been introduced.
          </p>
          <p className="mt-1 text-sm text-forest/80">
            Keep serving them all regularly — maintenance is the whole game.
          </p>
        </Card>
      )}

      {/* Grid */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {groups.map((g) => {
          const style = STATE_STYLES[g.status];
          const Icon = style.icon;
          const exposure = state.exposures.find((e) => e.group === g.group);
          return (
            <div
              key={g.group}
              className={"rounded-3xl border-2 p-5 transition-all " + style.chip}
              data-testid={"allergen-" + g.group}
            >
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-semibold">{ALLERGEN_LABELS[g.group]}</h2>
                <Icon className="h-5 w-5" aria-hidden />
              </div>
              <p className="mt-1 text-xs font-bold uppercase tracking-wider opacity-80">
                {style.label}
                {g.status === "observing" && g.daysLeft != null ? " · " + g.daysLeft + "d left" : ""}
              </p>

              {g.status === "untried" && (
                <div className="mt-3">
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={!canIntroduce || next !== g.group}
                    onClick={() => setConfirmGroup(g.group)}
                  >
                    {next === g.group ? "Mark first taste today" : "Queued"}
                  </Button>
                </div>
              )}

              {g.status === "observing" && (
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => app.resolveAllergen(g.group, "cleared")}
                  >
                    <Check className="h-3.5 w-3.5" aria-hidden /> All clear
                  </Button>
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={() => app.resolveAllergen(g.group, "reacted")}
                  >
                    Reaction
                  </Button>
                </div>
              )}

              {g.status === "cleared" && exposure && (
                <p className="mt-2 text-[11px] opacity-75">
                  First tried {exposure.firstTriedDate} — serve 2–3×/week.
                </p>
              )}

              {g.status === "reacted" && (
                <p className="mt-2 text-[11px] font-semibold">
                  Blocked from every plan. Discuss with your pediatrician and
                  ask about referral for testing.
                </p>
              )}

              {g.status === "avoided" && (
                <p className="mt-2 text-[11px] opacity-75">
                  On your avoid list — never suggested, never an ingredient.
                </p>
              )}
            </div>
          );
        })}
      </div>

      <Card>
        <h2 className="font-display text-lg font-semibold text-ink">How the schedule works</h2>
        <ol className="mt-3 grid gap-3 text-sm leading-relaxed text-ink-soft sm:grid-cols-3">
          <li><strong className="text-ink">1 · Early beats late.</strong> Around 6 months — earlier for high-eczema babies with pediatrician guidance — planned exposure prevents allergies. <SourceBadge source="LEAP" /></li>
          <li><strong className="text-ink">2 · One per day.</strong> New allergens never share a day, so reactions are traceable to one food.</li>
          <li><strong className="text-ink">3 · Keep it coming.</strong> Tolerance fades without maintenance — plans keep cleared allergens in rotation 2–3×/week.</li>
        </ol>
        <p className="mt-4 rounded-xl bg-berry-soft/60 px-4 py-3 text-xs font-semibold leading-relaxed text-berry">
          Suspected reaction: stop the food and call your pediatrician. For
          breathing trouble, swelling of lips/tongue, or widespread hives —
          emergency services immediately (911 US / 999 UK). Never delay care
          for an app.
        </p>
      </Card>

      {/* Confirm modal */}
      {confirmGroup && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          onClick={() => setConfirmGroup(null)}
        >
          <div
            className="w-full max-w-md rounded-3xl border-2 border-ink bg-paper p-6 animate-pop"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="font-display text-2xl font-semibold text-ink">
              First {ALLERGEN_LABELS[confirmGroup].toLowerCase()} taste
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-soft">
              Serve a small amount now (or earlier today), ideally not right
              before a nap. Watch for ~2 hours: hives, vomiting, swelling,
              breathing changes. Mild fussiness or a red bottom usually
              isn&apos;t allergy — note it and mention it at your next visit.
            </p>
            <p className="mt-2 text-xs text-ink-soft"><SourceBadge source="AAP" /> Common first-taste portions: ½ tsp purée, ¼ egg, 1 tsp thinned nut butter.</p>
            <div className="mt-5 flex gap-2">
              <Button
                className="flex-1"
                onClick={() => {
                  app.introduceAllergen(confirmGroup, isoDate());
                  setConfirmGroup(null);
                }}
              >
                <Check className="h-4 w-4" aria-hidden /> Served — start watching
              </Button>
              <Button variant="ghost" onClick={() => setConfirmGroup(null)}>Cancel</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
