"use client";

import Link from "next/link";
import { useState } from "react";
import { Button, Card } from "@/components/ui";
import { SourceBadge } from "@/components/source-badge";
import { useApp } from "@/lib/app-state";
import { RECIPES } from "@/data/recipes";
import {
  awaitingVerdict,
  buildScheduler,
  canIntroduceNewToday,
  groupStates,
  nextToIntroduce,
  spotlightRecipeIdFor,
} from "@/lib/domain/allergens";
import { isoDate } from "@/lib/domain/stages";
import { ALLERGEN_LABELS, type AllergenGroup } from "@/lib/domain/types";
import { PrintSummaryButton } from "@/components/print-documents";
import { Check } from "lucide-react";

const HINT: Record<AllergenGroup, string> = {
  peanut: "thinned peanut butter",
  egg: "soft scrambled egg",
  milk: "plain whole-milk yogurt",
  wheat: "soft pasta or toast strips",
  soy: "silken tofu in purée",
  sesame: "tahini stirred into yogurt",
  fish: "flaked low-mercury fish",
  tree_nut: "almond butter, thinned",
  shellfish: "finely chopped, well cooked",
};

const STATUS_LABEL = {
  untried: "Not tried",
  observing: "Watching",
  cleared: "Cleared",
  reacted: "Reaction",
  avoided: "Avoiding",
} as const;

export default function AllergensPage() {
  const app = useApp();
  const { state, hydrated, isPro } = app;
  const [confirmGroup, setConfirmGroup] = useState<AllergenGroup | null>(null);
  const [reactGroup, setReactGroup] = useState<AllergenGroup | null>(null);
  const [reactNote, setReactNote] = useState("");

  if (!hydrated) {
    return (
      <div className="flex justify-center pt-24">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-line border-t-green" aria-label="Loading" />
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
  const awaiting = profile ? awaitingVerdict(state.exposures) : [];
  const schedule = profile ? buildScheduler(state.exposures, profile.allergenAvoid, isoDate(), 14) : [];

  if (!profile) {
    return (
      <div className="mx-auto max-w-lg pt-16 text-center">
        <h1 className="font-display text-2xl font-semibold tracking-tight text-ink">Set up your baby to track allergens</h1>
        <p className="mt-3 text-sm text-ink-soft">The introduction schedule is planned, paced and logged against your baby&apos;s profile.</p>
        <Link href="/onboarding" className="mt-6 inline-block"><Button>Start setup</Button></Link>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <h1 className="font-display text-3xl font-semibold tracking-tight text-ink">Allergens</h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-soft">
            Nine allergens cause most reactions. Introduce each one early and on purpose: one per day,
            a small amount, watched, then keep serving it two or three times a week.
            {" "}<SourceBadge source="LEAP" /> <SourceBadge source="AAP" />
          </p>
        </div>
        <div className="flex items-center gap-3">
          <p className="nums text-sm text-ink-soft"><span className="text-lg font-semibold text-ink">{cleared}</span> of 9 cleared</p>
          <PrintSummaryButton />
        </div>
      </header>

      <div className="h-1.5 w-full overflow-hidden rounded-full bg-bg-subtle">
        <div className="h-full rounded-full bg-sage transition-[width] duration-500" style={{ width: Math.round((cleared / 9) * 100) + "%" }} />
      </div>

      {next ? (
        <Card className={canIntroduce ? "border-amber/40" : ""}>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-ink-faint">{canIntroduce ? "Next to introduce, today" : "One at a time"}</p>
              <p className="mt-1 font-display text-xl font-semibold text-ink">
                {canIntroduce ? ALLERGEN_LABELS[next] : observing.length > 0 ? "Finish watching " + ALLERGEN_LABELS[observing[0].group].toLowerCase() : "One per day"}
              </p>
              <p className="mt-1 text-sm text-ink-soft">
                {canIntroduce
                  ? "Try " + HINT[next] + ". A small amount in the morning, then watch for about two hours."
                  : observing[0]?.daysLeft != null
                    ? observing[0].daysLeft + " day" + (observing[0].daysLeft === 1 ? "" : "s") + " left in the watching window."
                    : "New allergens start again tomorrow."}
              </p>
            </div>
            {canIntroduce && spotlight && (
              <Link href={"/recipes/" + spotlight}><Button variant="secondary" size="sm">See a recipe</Button></Link>
            )}
          </div>
        </Card>
      ) : (
        <Card className="border-sage/40 bg-sage-soft/50">
          <p className="font-semibold text-ink">Every allergen has been introduced.</p>
          <p className="mt-0.5 text-sm text-ink-soft">Keep serving them all regularly. Maintenance is what keeps tolerance.</p>
        </Card>
      )}

      {awaiting.length > 0 && (
        <Card className="border-amber/40 bg-amber-soft/40" role="status" aria-live="polite">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-amber-deep">Watching window finished</p>
              <p className="mt-1 font-semibold text-ink">How did {ALLERGEN_LABELS[awaiting[0].group].toLowerCase()} go?</p>
            </div>
            <div className="flex gap-2">
              <Button size="sm" onClick={() => app.resolveAllergen(awaiting[0].group, "cleared")}><Check className="h-3.5 w-3.5" aria-hidden />All clear</Button>
              <Button size="sm" variant="danger" onClick={() => { setReactGroup(awaiting[0].group); setReactNote(""); }}>There was a reaction</Button>
            </div>
          </div>
        </Card>
      )}

      {/* Status table */}
      <div className="card-flat overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-line bg-bg-subtle/60 text-left text-xs font-medium text-ink-faint">
              <th className="px-4 py-2.5 font-medium">Allergen</th>
              <th className="px-4 py-2.5 font-medium">Status</th>
              <th className="px-4 py-2.5 font-medium">First tried</th>
              <th className="px-4 py-2.5 text-right font-medium">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line" data-testid="allergen-table">
            {groups.map((g) => {
              const exposure = state.exposures.find((e) => e.group === g.group);
              const isNext = next === g.group && canIntroduce;
              return (
                <tr key={g.group} data-testid={"allergen-" + g.group} className={g.status === "reacted" ? "bg-berry-soft/40" : isNext ? "bg-amber-soft/40" : ""}>
                  <td className="px-4 py-3">
                    <p className="font-medium text-ink">{ALLERGEN_LABELS[g.group]}</p>
                    {g.status === "untried" && <p className="nums text-xs text-ink-faint">e.g. {HINT[g.group]}</p>}
                  </td>
                  <td className="px-4 py-3">
                    <span className={
                      "inline-flex rounded-full px-2 py-0.5 text-xs font-medium " +
                      (g.status === "cleared" ? "bg-sage-soft text-sage-deep"
                        : g.status === "observing" ? "bg-amber-soft text-amber-deep"
                        : g.status === "reacted" ? "bg-berry-soft text-berry"
                        : g.status === "avoided" ? "bg-bg-subtle text-ink-faint"
                        : "bg-bg-subtle text-ink-soft")
                    }>
                      {STATUS_LABEL[g.status]}{g.status === "observing" && g.daysLeft != null ? ", " + g.daysLeft + "d" : ""}
                    </span>
                    {exposure?.note && <p className="mt-1 text-xs text-berry">{exposure.note}</p>}
                  </td>
                  <td className="nums px-4 py-3 text-ink-soft">{exposure ? exposure.firstTriedDate : ", "}</td>
                  <td className="px-4 py-3 text-right">
                    {g.status === "untried" && (
                      <Button size="sm" variant={isNext ? "primary" : "secondary"} disabled={!isNext} onClick={() => setConfirmGroup(g.group)}>
                        {isNext ? "Mark first taste" : "Queued"}
                      </Button>
                    )}
                    {g.status === "observing" && (
                      <div className="flex justify-end gap-1.5">
                        <Button size="sm" variant="secondary" onClick={() => app.resolveAllergen(g.group, "cleared")}>All clear</Button>
                        <Button size="sm" variant="danger" onClick={() => { setReactGroup(g.group); setReactNote(""); }}>Reaction</Button>
                      </div>
                    )}
                    {g.status === "reacted" && <span className="text-xs font-medium text-berry">Blocked from every plan</span>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Two-week schedule */}
      <Card className={isPro ? "" : "relative overflow-hidden"}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold text-ink">Next two weeks</h2>
            <p className="mt-0.5 text-sm text-ink-soft">A new allergen every other day. Cleared ones stay in rotation.</p>
          </div>
          {!isPro && <span className="rounded-full bg-amber px-2.5 py-0.5 text-[11px] font-semibold text-white">Pro</span>}
        </div>
        <div className={"mt-4 grid gap-1.5 " + (isPro ? "" : "max-h-28 overflow-hidden")}>
          {schedule.map((d) => (
            <div key={d.date} className="flex flex-wrap items-center gap-2 rounded-lg border border-line bg-card-soft px-3 py-2 text-xs">
              <span className="w-24 font-medium text-ink-soft">
                {new Date(d.date + "T12:00:00").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}
              </span>
              {d.introduce ? (
                <span className="rounded-full bg-amber px-2.5 py-0.5 font-semibold text-white">introduce {ALLERGEN_LABELS[d.introduce].toLowerCase()}</span>
              ) : (
                <span className="rounded-full bg-bg-subtle px-2.5 py-0.5 text-ink-faint">watch or rest</span>
              )}
              {d.maintenance.length > 0 && (
                <span className="ml-auto text-ink-soft">keep serving {d.maintenance.map((g) => ALLERGEN_LABELS[g].toLowerCase()).join(", ")}</span>
              )}
            </div>
          ))}
        </div>
        {!isPro && <div className="pointer-events-none absolute inset-x-0 bottom-14 h-24 bg-gradient-to-t from-card to-transparent" aria-hidden />}
        {!isPro && (
          <div className="relative mt-3 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-ink-soft">Tracking is free. The full two-week schedule is part of Pro.</p>
            <Link href="/pricing"><Button size="sm" variant="secondary">Upgrade</Button></Link>
          </div>
        )}
      </Card>

      <div className="grid gap-4 sm:grid-cols-3">
        {[
          ["Early beats late", "Around six months, earlier for eczema-prone babies with pediatrician guidance."],
          ["One per day", "New allergens never share a day, so a reaction traces to one food."],
          ["Keep it coming", "Tolerance fades without maintenance. Cleared foods stay in rotation."],
        ].map(([t, b]) => (
          <div key={t} className="border-t border-line pt-3">
            <p className="text-sm font-semibold text-ink">{t}</p>
            <p className="mt-1 text-[13px] leading-relaxed text-ink-soft">{b}</p>
          </div>
        ))}
      </div>

      <p className="rounded-lg border border-berry/30 bg-berry-soft px-4 py-3 text-xs font-medium leading-relaxed text-berry">
        Suspected reaction: stop the food and call your pediatrician. Breathing trouble, swelling of lips or tongue,
        or widespread hives are emergencies. Call 911 (US) or 999 (UK). Never delay care for an app.
      </p>

      {reactGroup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="react-title" onClick={() => setReactGroup(null)}>
          <div className="card animate-pop w-full max-w-md p-6" onClick={(e) => e.stopPropagation()}>
            <p className="text-xs font-medium text-berry">Log a reaction</p>
            <h2 id="react-title" className="mt-1 font-display text-xl font-semibold text-ink">
              {ALLERGEN_LABELS[reactGroup]} did not agree with {profile.name}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-soft">
              This is saved to the allergen history and {ALLERGEN_LABELS[reactGroup].toLowerCase()} is blocked from every plan
              until you change it. Add a short note for the pediatrician.
            </p>
            <label className="mt-4 block">
              <span className="text-sm font-medium text-ink">What happened, and when?</span>
              <textarea
                value={reactNote}
                onChange={(e) => setReactNote(e.target.value)}
                rows={3}
                placeholder="e.g. Hives on cheeks about 20 minutes after, gone by evening"
                className="field mt-1.5 resize-none text-sm"
              />
            </label>
            <p className="mt-3 rounded-lg border border-berry/30 bg-berry-soft px-3 py-2 text-[12px] font-medium leading-relaxed text-berry">
              Breathing trouble, swelling of lips or tongue, or widespread hives are emergency symptoms.
              Call 911 or 999 now, not this app. Then call your pediatrician.
            </p>
            <div className="mt-5 flex gap-2">
              <Button variant="danger" className="flex-1" onClick={() => { app.resolveAllergen(reactGroup, "reacted", reactNote.trim() || undefined); setReactGroup(null); }}>
                Save reaction
              </Button>
              <Button variant="ghost" onClick={() => setReactGroup(null)}>Cancel</Button>
            </div>
          </div>
        </div>
      )}

      {confirmGroup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="confirm-title" onClick={() => setConfirmGroup(null)}>
          <div className="card animate-pop w-full max-w-md p-6" onClick={(e) => e.stopPropagation()}>
            <p className="text-xs font-medium text-amber-deep">First taste</p>
            <h2 id="confirm-title" className="mt-1 font-display text-xl font-semibold text-ink">
              First {ALLERGEN_LABELS[confirmGroup].toLowerCase()} taste
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-soft">
              Serve a small amount now, ideally not right before a nap. Watch for about two hours:
              hives, vomiting, swelling, breathing changes. Mild fussiness usually is not allergy.
            </p>
            <p className="mt-2 flex items-center gap-1.5 text-xs text-ink-faint">
              <SourceBadge source="AAP" />
              First tastes: half a teaspoon of purée, a quarter of an egg, a teaspoon of thinned nut butter.
            </p>
            <div className="mt-5 flex gap-2">
              <Button className="flex-1" onClick={() => { app.introduceAllergen(confirmGroup, isoDate()); setConfirmGroup(null); }}>
                Served, start watching
              </Button>
              <Button variant="ghost" onClick={() => setConfirmGroup(null)}>Cancel</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
