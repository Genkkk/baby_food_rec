"use client";

import { useEffect, useState } from "react";
import { Check, Loader2 } from "lucide-react";

/**
 * Live "agent terminal" — a looping simulation of the real pipeline:
 * rules screen → score → guardrail → plate. Shows the product's soul
 * (deterministic, cited, safe) without a single stock photo.
 */

interface Line {
  kind: "step" | "ok" | "warn" | "plan";
  text: string;
}

const SCRIPT: Line[] = [
  { kind: "step", text: "profile.load() → Luna · 8 months · stage 2 · no allergies" },
  { kind: "step", text: "safety.screen(57 recipes) → redlines: honey<12m · salt<12m · sugar<24m" },
  { kind: "ok", text: "51 passed · 6 blocked (age window) · 0 violations" },
  { kind: "step", text: "score() → iron ×2/day · variety · peanut due (day 4 of schedule)" },
  { kind: "plan", text: "BREAKFAST  Peanut butter oatmeal — first taste, 1 tsp thinned [LEAP]" },
  { kind: "plan", text: "LUNCH      Beef & broccoli purée — 1.8 mg iron [AAP]" },
  { kind: "plan", text: "SNACK      Avocado-banana smash — 3 min, no cook" },
  { kind: "plan", text: "DINNER     Golden lentil dahl — plant iron + vit C pairing" },
  { kind: "warn", text: "note: rice skipped today (arsenic rotation) [FDA]" },
  { kind: "ok", text: "guardrail.pass() → 0 unsafe escapes · plan ready in 38 ms" },
];

export function PlanTerminal() {
  const [visible, setVisible] = useState(0);

  useEffect(() => {
    const t = setInterval(() => {
      setVisible((v) => (v >= SCRIPT.length + 4 ? 0 : v + 1)); // +4 = hold, then loop
    }, 850);
    return () => clearInterval(t);
  }, []);

  return (
    <div className="panel-raised halo rounded-2xl overflow-hidden" aria-label="Live plan demo">
      {/* title bar */}
      <div className="flex items-center justify-between border-b border-line px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-berry/70" />
          <span className="h-2.5 w-2.5 rounded-full bg-apricot/70" />
          <span className="h-2.5 w-2.5 rounded-full bg-mint/70" />
        </div>
        <p className="hud text-text-low">tinytable · agent · live</p>
        <span className="hud flex items-center gap-1.5 text-mint">
          <span className="h-1.5 w-1.5 rounded-full bg-mint animate-pulse-soft" />
          RUNNING
        </span>
      </div>

      {/* terminal body */}
      <div className="min-h-[340px] space-y-2.5 px-5 py-5 font-mono text-[12.5px] leading-relaxed">
        {SCRIPT.slice(0, visible).map((line, i) => (
          <p
            key={i}
            className={
              "animate-rise " +
              (line.kind === "step"
                ? "text-text-mid"
                : line.kind === "ok"
                  ? "text-mint"
                  : line.kind === "warn"
                    ? "text-apricot"
                    : "text-text-hi")
            }
          >
            {line.kind === "plan" ? (
              <span className="flex gap-2">
                <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-lime" aria-hidden />
                <span>{line.text}</span>
              </span>
            ) : line.kind === "step" ? (
              <span>
                <span className="text-lime">$ </span>
                {line.text}
              </span>
            ) : (
              <span>{line.text}</span>
            )}
          </p>
        ))}
        {visible < SCRIPT.length && (
          <p className="flex items-center gap-2 text-text-low">
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
            <span className="caret" aria-hidden />
          </p>
        )}
      </div>
    </div>
  );
}
