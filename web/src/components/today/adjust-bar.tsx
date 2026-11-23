"use client"; import { useRef, useState } from "react";
import { ArrowUp, Loader2 } from "lucide-react";
import { useApp } from "@/lib/app-state";
import { RECIPES } from "@/data/recipes";
import type { DayPlan, MealSlot, PlanPick } from "@/lib/domain/types"; const SUGGESTIONS = [
  "Swap dinner, something quicker",
  "Use up the salmon and broccoli",
  "No more beef today",
  "Start the whole day over",
]; interface AdjustResponse { intent: { kind: string; slot: MealSlot | null }; parsedBy: "llm" | "fallback"; changes: Partial<Record<MealSlot, PlanPick>>; message: string; refused: boolean; refusalReason?: string;
}

/**
 * Ask to adjust: the parent types, the model parses intent, the engine picks.
 * Every result is applied through the same plan state as a manual swap.
 */
export function AdjustBar() { const app = useApp(); const { state } = app; const [text, setText] = useState(""); const [busy, setBusy] = useState(false); const [reply, setReply] = useState<{ message: string; refused: boolean; changed: string[] } | null>(null); const inputRef = useRef<HTMLInputElement>(null); async function submit(e: React.FormEvent) { e.preventDefault(); const q = text.trim(); if (!q || !state.profile || !state.plan || busy) return; setBusy(true); setReply(null); try { const res = await fetch("/api/adjust", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: q, profile: state.profile, plan: state.plan as DayPlan, history: state.history, exposures: state.exposures,
        }),
      }); if (!res.ok) throw new Error("adjust_failed"); const data = (await res.json()) as AdjustResponse; for (const [slot, pick] of Object.entries(data.changes)) { if (pick) app.swapMealInPlan(slot as MealSlot, pick);
      } const changed = Object.keys(data.changes).map((s) => { const pick = data.changes[s as MealSlot]; const r = pick ? RECIPES.find((x) => x.id === pick.recipeId) : null; return r?.name ?? s;
      }); setReply({ message: data.message, refused: data.refused, changed }); setText("");
    } catch { setReply({ message: "That didn't go through. Check your connection and try once more.", refused: true, changed: [] });
    } finally { setBusy(false); inputRef.current?.focus();
    }
  } if (!state.plan || state.plan.date !== new Date().toISOString().slice(0, 10)) return null; return (
    <section className="rounded-xl border border-line bg-card p-4" aria-labelledby="adjust-heading">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="adjust-heading" className="font-semibold text-ink"> Ask to adjust today </h2>
        <span className="text-xs text-ink-faint">
          {reply ? (reply.refused ? "No change made" : reply.changed.length + " updated") : ""} </span> </div>
      <form onSubmit={submit} className="mt-3 flex items-center gap-2">
        <input ref={inputRef} value={text} onChange={(e) => setText(e.target.value)} placeholder="Type a change, like “swap lunch, no beef”…" aria-label="Describe a change to today's plan" autoComplete="off" maxLength={200} className="min-h-11 flex-1 rounded-lg border border-line bg-background px-3.5 text-sm text-ink placeholder:text-ink-faint focus:border-clay-deep focus:outline-none focus:ring-2 focus:ring-sage/30"
        />
        <button type="submit" disabled={busy || !text.trim()} aria-label="Send" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-clay text-white transition-[background-color,transform] hover:bg-clay-deep active:scale-95 disabled:opacity-40"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <ArrowUp className="h-4 w-4" aria-hidden />} </button> </form>
      {!text && !reply && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {SUGGESTIONS.map((s) => (
            <button key={s} type="button" onClick={() => { setText(s); inputRef.current?.focus(); }} className="rounded-full border border-line px-3 py-1.5 text-xs font-medium text-ink-soft transition-colors hover:border-clay hover:text-ink"
            >
              {s} </button>
          ))} </div>
      )}
      <div aria-live="polite">
        {reply && (
          <p className={"mt-3 rounded-lg px-3.5 py-2.5 text-sm leading-relaxed " + (reply.refused ? "bg-amber-soft text-amber-deep" : "bg-clay-soft text-clay")}>
            {reply.message} </p>
        )} </div>
      <p className="mt-2 text-xs text-ink-faint"> Changes go through the same safety screen as everything else. Nothing unsafe can be requested into the plan. </p> </section>
  );
}
