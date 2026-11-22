"use client";

import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui";
import { SourceBadge } from "@/components/source-badge";
import { useApp } from "@/lib/app-state";
import { RECIPES } from "@/data/recipes";
import {
  canIntroduceNewToday,
  groupStates,
  nextToIntroduce,
  spotlightRecipeIdFor,
  type GroupState,
} from "@/lib/domain/allergens";
import { isoDate } from "@/lib/domain/stages";
import { ALLERGEN_GROUPS, ALLERGEN_LABELS, type AllergenGroup } from "@/lib/domain/types";
import { Egg, Sparkles } from "lucide-react";

const SHORT: Record<AllergenGroup, string> = {
  milk: "MI",
  egg: "EG",
  peanut: "PN",
  tree_nut: "TN",
  wheat: "WH",
  soy: "SO",
  sesame: "SE",
  fish: "FI",
  shellfish: "SH",
};

const STATE_COLOR: Record<GroupState["status"], { stroke: string; fill: string; text: string }> = {
  untried: { stroke: "rgba(244,255,248,0.18)", fill: "rgba(244,255,248,0.03)", text: "var(--color-text-low)" },
  observing: { stroke: "var(--color-apricot)", fill: "rgba(255,181,107,0.12)", text: "var(--color-apricot)" },
  cleared: { stroke: "var(--color-mint)", fill: "rgba(111,227,180,0.12)", text: "var(--color-mint)" },
  reacted: { stroke: "var(--color-berry)", fill: "rgba(255,107,157,0.14)", text: "var(--color-berry)" },
  avoided: { stroke: "rgba(244,255,248,0.10)", fill: "transparent", text: "var(--color-text-low)" },
};

function Orbit({ groups, focus }: { groups: GroupState[]; focus: AllergenGroup | null }) {
  const cx = 160;
  const cy = 160;
  const r = 112;
  return (
    <svg viewBox="0 0 320 320" className="mx-auto w-full max-w-[340px]" role="img" aria-label="Big-9 allergen orbit map">
      {/* orbit rings */}
      <circle cx={cx} cy={cy} r={r} fill="none" stroke="rgba(244,255,248,0.08)" strokeDasharray="2 6" />
      <circle cx={cx} cy={cy} r={r - 62} fill="none" stroke="rgba(244,255,248,0.05)" />
      {/* core */}
      <circle cx={cx} cy={cy} r={34} fill="rgba(200,245,92,0.06)" stroke="var(--color-lime)" strokeOpacity={0.5} />
      <text x={cx} y={cy - 4} textAnchor="middle" className="fill-lime" fontFamily="var(--font-mono)" fontSize="11" letterSpacing="2">BIG-9</text>
      <text x={cx} y={cy + 12} textAnchor="middle" fill="var(--color-text-low)" fontFamily="var(--font-mono)" fontSize="8" letterSpacing="1">
        SCHEDULE
      </text>
      {groups.map((g, i) => {
        const angle = (-90 + i * (360 / 9)) * (Math.PI / 180);
        const x = cx + r * Math.cos(angle);
        const y = cy + r * Math.sin(angle);
        const c = STATE_COLOR[g.status];
        const isFocus = focus === g.group;
        return (
          <g key={g.group}>
            <line x1={cx} y1={cy} x2={x} y2={y} stroke={c.stroke} strokeOpacity={isFocus ? 0.8 : 0.25} strokeWidth={1} />
            {g.status === "observing" && (
              <circle cx={x} cy={y} r={26} fill="none" stroke={c.stroke} strokeOpacity={0.4}>
                <animate attributeName="r" values="20;26" dur="2.2s" repeatCount="indefinite" />
                <animate attributeName="stroke-opacity" values="0.5;0" dur="2.2s" repeatCount="indefinite" />
              </circle>
            )}
            <circle
              cx={x}
              cy={y}
              r={19}
              fill={c.fill}
              stroke={c.stroke}
              strokeWidth={g.status === "untried" ? 1 : 1.5}
              strokeDasharray={g.status === "avoided" ? "3 3" : undefined}
            />
            <text
              x={x}
              y={y + 3.5}
              textAnchor="middle"
              fill={c.text}
              fontFamily="var(--font-mono)"
              fontSize="10"
              fontWeight="600"
              opacity={g.status === "avoided" ? 0.5 : 1}
            >
              {SHORT[g.group]}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export default function AllergensPage() {
  const app = useApp();
  const { state, hydrated } = app;
  const [confirmGroup, setConfirmGroup] = useState<AllergenGroup | null>(null);

  if (!hydrated) {
    return (
      <div className="flex justify-center pt-24">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-line border-t-lime" aria-label="Loading" />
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
  const done = groups.filter((g) => g.status !== "untried" && g.status !== "avoided").length;

  if (!profile) {
    return (
      <div className="mx-auto max-w-lg pt-20 text-center">
        <span className="inline-flex h-16 w-16 items-center justify-center rounded-2xl border border-apricot/30 bg-apricot/10">
          <Egg className="h-8 w-8 text-apricot" aria-hidden />
        </span>
        <h1 className="mt-7 font-display text-4xl tracking-tight text-text-hi">
          The scheduler needs a subject.
        </h1>
        <p className="mt-4 text-sm text-text-mid">
          Set up your baby to unlock the Big-9 introduction schedule — planned,
          paced and logged.
        </p>
        <Link href="/onboarding" className="mt-8 inline-block">
          <Button size="lg">Start setup</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-5">
        <div>
          <p className="hud text-text-low">Allergy program · always free — safety is never paywalled</p>
          <h1 className="mt-2 font-display text-4xl tracking-tight text-text-hi sm:text-5xl">
            The Big-9 <em className="text-apricot">schedule.</em>
          </h1>
        </div>
        <div className="flex gap-3">
          <div className="panel rounded-xl px-4 py-3 text-center">
            <p className="font-mono text-xl text-mint">{cleared}<span className="text-text-low">/9</span></p>
            <p className="hud mt-0.5 text-text-low">cleared</p>
          </div>
          <div className="panel rounded-xl px-4 py-3 text-center">
            <p className="font-mono text-xl text-text-hi">{done}<span className="text-text-low">/9</span></p>
            <p className="hud mt-0.5 text-text-low">started</p>
          </div>
        </div>
      </header>

      {/* Next-up banner */}
      {next ? (
        <div className="panel-raised rounded-2xl border-apricot/30 p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="hud text-apricot">
                {canIntroduce ? "Next window · today" : "Window closed — observing"}
              </p>
              <p className="mt-2 font-display text-2xl text-text-hi">
                {canIntroduce
                  ? ALLERGEN_LABELS[next]
                  : observing.length > 0
                    ? "Finish watching " + ALLERGEN_LABELS[observing[0].group].toLowerCase()
                    : "One per day"}
              </p>
              <p className="mt-1.5 text-sm text-text-mid">
                {canIntroduce
                  ? "Small amount in the morning, watch ~2 hours. If all is well, mark it and keep it in rotation."
                  : observing[0]?.daysLeft != null
                    ? observing[0].daysLeft + " day(s) left in the observation window."
                    : "New allergens resume tomorrow."}
              </p>
            </div>
            {canIntroduce && spotlight && (
              <Link href={"/recipes/" + spotlight}>
                <Button size="sm"><Sparkles className="h-4 w-4" aria-hidden /> Spotlight recipe</Button>
              </Link>
            )}
          </div>
        </div>
      ) : (
        <div className="panel-raised rounded-2xl border-mint/30 p-6">
          <p className="font-display text-2xl text-mint">
            Every non-avoided allergen has been introduced.
          </p>
          <p className="mt-1.5 text-sm text-text-mid">
            Keep serving them all regularly — maintenance is the whole game.{" "}
            <SourceBadge source="LEAP" />
          </p>
        </div>
      )}

      <div className="grid gap-8 lg:grid-cols-[340px_1fr]">
        {/* Orbit */}
        <div className="panel-raised rounded-2xl p-6">
          <p className="hud mb-4 text-text-low">Orbit map</p>
          <Orbit groups={groups} focus={next} />
          <div className="mt-5 grid grid-cols-2 gap-2 text-[10px]">
            {[
              ["bg-mint/40", "cleared"],
              ["bg-apricot/60", "observing"],
              ["bg-white/15", "untried"],
              ["bg-berry/60", "reacted"],
            ].map(([dot, label]) => (
              <span key={label} className="flex items-center gap-2 text-text-low">
                <span className={"h-2 w-2 rounded-full " + dot} aria-hidden />
                <span className="hud">{label}</span>
              </span>
            ))}
          </div>
        </div>

        {/* Status board */}
        <div className="space-y-2.5">
          {groups.map((g) => {
            const exposure = state.exposures.find((e) => e.group === g.group);
            return (
              <div
                key={g.group}
                className="panel flex flex-wrap items-center gap-x-5 gap-y-3 rounded-xl px-5 py-4"
                data-testid={"allergen-" + g.group}
              >
                <span className="font-mono text-[11px] font-semibold" style={{ color: STATE_COLOR[g.status].text }}>
                  {SHORT[g.group]}
                </span>
                <span className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-text-hi">{ALLERGEN_LABELS[g.group]}</p>
                  <p className="hud mt-0.5 text-text-low">
                    {g.status}
                    {g.status === "observing" && g.daysLeft != null ? " · " + g.daysLeft + "d left" : ""}
                    {g.status === "cleared" && exposure ? " · since " + exposure.firstTriedDate : ""}
                  </p>
                </span>

                {g.status === "untried" && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={!canIntroduce || next !== g.group}
                    onClick={() => setConfirmGroup(g.group)}
                  >
                    {next === g.group ? "Mark first taste" : "Queued"}
                  </Button>
                )}

                {g.status === "observing" && (
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" onClick={() => app.resolveAllergen(g.group, "cleared")}>
                      All clear
                    </Button>
                    <Button size="sm" variant="danger" onClick={() => app.resolveAllergen(g.group, "reacted")}>
                      Reaction
                    </Button>
                  </div>
                )}

                {g.status === "cleared" && (
                  <span className="hud rounded-md border border-mint/40 bg-mint/10 px-2.5 py-1.5 text-mint">
                    IN ROTATION
                  </span>
                )}

                {g.status === "reacted" && (
                  <span className="hud rounded-md border border-berry/40 bg-berry/10 px-2.5 py-1.5 text-berry">
                    BLOCKED EVERYWHERE
                  </span>
                )}

                {g.status === "avoided" && (
                  <span className="hud rounded-md border border-line px-2.5 py-1.5 text-text-low">
                    ON AVOID LIST
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Protocol explainer */}
      <section className="panel-raised rounded-2xl p-6">
        <p className="hud text-text-low">How the schedule works</p>
        <ol className="mt-4 grid gap-5 text-sm leading-relaxed text-text-mid sm:grid-cols-3">
          <li>
            <p className="font-mono text-xs text-lime">01 · EARLY BEATS LATE</p>
            <p className="mt-1.5">
              Around 6 months — earlier for high-eczema babies with pediatrician
              guidance — planned exposure prevents allergies.{" "}
              <SourceBadge source="LEAP" />
            </p>
          </li>
          <li>
            <p className="font-mono text-xs text-lime">02 · ONE PER DAY</p>
            <p className="mt-1.5">
              New allergens never share a day, so reactions are traceable to
              one food.
            </p>
          </li>
          <li>
            <p className="font-mono text-xs text-lime">03 · KEEP IT COMING</p>
            <p className="mt-1.5">
              Tolerance fades without maintenance — plans keep cleared
              allergens in rotation 2–3×/week.
            </p>
          </li>
        </ol>
        <p className="mt-5 rounded-xl border border-berry/30 bg-berry/5 px-4 py-3 text-xs font-semibold leading-relaxed text-berry">
          Suspected reaction: stop the food and call your pediatrician. For
          breathing trouble, swelling of lips/tongue, or widespread hives —
          emergency services immediately (911 US / 999 UK). Never delay care
          for an app.
        </p>
      </section>

      {/* Confirm modal */}
      {confirmGroup && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink-0/80 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          onClick={() => setConfirmGroup(null)}
        >
          <div
            className="panel-raised halo w-full max-w-md rounded-2xl p-7 animate-pop"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="hud text-apricot">First exposure protocol</p>
            <h2 className="mt-3 font-display text-3xl text-text-hi">
              First {ALLERGEN_LABELS[confirmGroup].toLowerCase()} taste
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-text-mid">
              Serve a small amount now (or earlier today), ideally not right
              before a nap. Watch for ~2 hours: hives, vomiting, swelling,
              breathing changes. Mild fussiness or a red bottom usually
              isn&apos;t allergy — note it and mention it at your next visit.
            </p>
            <p className="mt-3 flex items-center gap-2 text-xs text-text-low">
              <SourceBadge source="AAP" />
              Common first-taste portions: ½ tsp purée · ¼ egg · 1 tsp thinned nut butter.
            </p>
            <div className="mt-6 flex gap-2.5">
              <Button
                className="flex-1"
                onClick={() => {
                  app.introduceAllergen(confirmGroup, isoDate());
                  setConfirmGroup(null);
                }}
              >
                Served — start watching
              </Button>
              <Button variant="ghost" onClick={() => setConfirmGroup(null)}>Cancel</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
