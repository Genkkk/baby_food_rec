"use client";

/**
 * useAgent — the client side of Pip's chat. Sends a parent's sentence to
 * /api/agent, applies the returned actions to local state (each wrapped so
 * the UI can offer Undo), and exposes suggestions + confirmation flow.
 */

import { useCallback, useState } from "react";
import { useApp } from "@/lib/app-state";
import { localIsoDate } from "@/lib/domain/tracking";
import { foodsInRecipe } from "@/lib/domain/tracking";
import type { AgentAction, AgentReply, FoodFact } from "@/lib/domain/agent_intents";
import type { MealSlot } from "@/lib/domain/types";

export type { AgentAction, AgentReply, FoodFact };

export interface ChatMessage {
  id: string;
  role: "parent" | "pip";
  text: string;
  reply?: AgentReply;
  at: string;
}

export interface AppliedChange {
  label: string;
  undo: () => void;
}

export interface AgentController {
  messages: ChatMessage[];
  sending: boolean;
  suggestions: string[];
  pendingConfirmation: AgentAction | null;
  lastApplied: AppliedChange | null;
  send: (text: string) => Promise<void>;
  confirm: (action: AgentAction) => Promise<void>;
  dismissConfirmation: () => void;
  clearApplied: () => void;
  reset: () => void;
}

function makeId(): string {
  return "m" + Math.random().toString(36).slice(2, 10);
}

export function useAgent(): AgentController {
  const app = useApp();
  const { state } = app;
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [sending, setSending] = useState(false);
  const [suggestions, setSuggestions] = useState<string[]>([
    "What's for lunch?",
    "Swap dinner",
    "Can baby have strawberries?",
    "Log lunch: loved it",
  ]);
  const [pendingConfirmation, setPendingConfirmation] = useState<AgentAction | null>(null);
  const [lastApplied, setLastApplied] = useState<AppliedChange | null>(null);

  const applyActions = useCallback(
    (reply: AgentReply): void => {
      for (const action of reply.actions) {
        const applied = applyAction(app, action, state.plan?.date ?? localIsoDate());
        if (applied) setLastApplied(applied);
      }
      // Apply any swap changes the engine produced.
      if (reply.changes) {
        for (const [slot, pick] of Object.entries(reply.changes)) {
          if (pick) app.swapMealInPlan(slot as MealSlot, pick);
        }
      }
    },
    [app, state.plan],
  );

  const send = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (!trimmed || !state.profile) return;
      const mine: ChatMessage = { id: makeId(), role: "parent", text: trimmed, at: new Date().toISOString() };
      setMessages((m) => [...m, mine]);
      setSending(true);
      try {
        const res = await fetch("/api/agent", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text: trimmed,
            profile: state.profile,
            plan: state.plan,
            history: state.history,
            exposures: state.exposures,
            logs: state.logs,
            pantryFoodIds: state.pantryFoodIds,
          }),
        });
        if (!res.ok) throw new Error("agent_failed");
        const reply = (await res.json()) as AgentReply;
        setMessages((m) => [...m, { id: makeId(), role: "pip", text: reply.message, reply, at: new Date().toISOString() }]);
        setSuggestions(reply.suggestions.length > 0 ? reply.suggestions : ["What's for lunch?"]);
        if (reply.needsConfirmation) {
          setPendingConfirmation(reply.needsConfirmation);
        } else {
          applyActions(reply);
        }
      } catch {
        setMessages((m) => [
          ...m,
          {
            id: makeId(),
            role: "pip",
            text: "I couldn't reach the planner just now — check your connection and try again.",
            at: new Date().toISOString(),
          },
        ]);
      } finally {
        setSending(false);
      }
    },
    [state, applyActions],
  );

  const confirm = useCallback(
    async (action: AgentAction) => {
      const applied = applyAction(app, action, state.plan?.date ?? localIsoDate());
      if (applied) setLastApplied(applied);
      setPendingConfirmation(null);
      setMessages((m) => [
        ...m,
        {
          id: makeId(),
          role: "pip",
          text:
            action.type === "reaction"
              ? "Done — it's on the avoid list now, and every plan will skip it. The allergen map has the full history."
              : "Done — marked cleared. I'll keep it in rotation 2–3 times a week.",
          at: new Date().toISOString(),
        },
      ]);
    },
    [app, state.plan],
  );

  return {
    messages,
    sending,
    suggestions,
    pendingConfirmation,
    lastApplied,
    send,
    confirm,
    dismissConfirmation: () => setPendingConfirmation(null),
    clearApplied: () => setLastApplied(null),
    reset: () => {
      setMessages([]);
      setPendingConfirmation(null);
      setLastApplied(null);
    },
  };
}

/** Apply one action; return an Undo wrapper when something changed. */
function applyAction(
  app: ReturnType<typeof useApp>,
  action: AgentAction,
  today: string,
): AppliedChange | null {
  switch (action.type) {
    case "log": {
      const before = app.logFor(today, action.slot);
      const log = app.logMeal({
        date: today,
        mealSlot: action.slot,
        recipeId: action.recipeId,
        foodIds: action.foodIds.length > 0 ? action.foodIds : foodsInRecipe(action.recipeId, []),
        amount: action.amount,
        reaction: false,
        note: action.note,
      });
      return {
        label: "Logged " + action.slot,
        undo: () => {
          if (before) app.updateLog(log.id, before);
          else app.removeLog(log.id);
        },
      };
    }
    case "reaction": {
      const before = app.state.exposures.find((e) => e.group === action.group);
      app.resolveAllergen(action.group, "reacted", action.note);
      if (!before) app.introduceAllergen(action.group, today);
      app.resolveAllergen(action.group, "reacted", action.note);
      const pick = { allergenAvoid: app.state.profile?.allergenAvoid ?? [] };
      void pick;
      // Add to the profile avoid list so recipes are blocked everywhere.
      if (app.state.profile && !app.state.profile.allergenAvoid.includes(action.group)) {
        app.updateProfile({ allergenAvoid: [...app.state.profile.allergenAvoid, action.group] });
      }
      return {
        label: action.group + " → avoid list",
        undo: () => {
          app.resolveAllergen(action.group, before?.status ?? "observing", before?.note);
          if (app.state.profile) {
            app.updateProfile({ allergenAvoid: app.state.profile.allergenAvoid.filter((g) => g !== action.group) });
          }
        },
      };
    }
    case "clear_allergen": {
      const before = app.state.exposures.find((e) => e.group === action.group);
      app.resolveAllergen(action.group, "cleared");
      return {
        label: action.group + " cleared",
        undo: () => app.resolveAllergen(action.group, before?.status ?? "observing"),
      };
    }
    case "pantry_add": {
      const before = [...app.state.pantryFoodIds];
      app.setPantry([...new Set([...before, ...action.foodIds])]);
      return { label: "Pantry updated", undo: () => app.setPantry(before) };
    }
    case "pantry_remove": {
      const before = [...app.state.pantryFoodIds];
      app.setPantry(before.filter((id) => !action.foodIds.includes(id)));
      return { label: "Pantry updated", undo: () => app.setPantry(before) };
    }
    case "like": {
      const p = app.state.profile;
      if (!p) return null;
      const before = [...p.likedFoodIds];
      app.updateProfile({ likedFoodIds: [...new Set([...before, ...action.foodIds])] });
      return { label: "Preference saved", undo: () => app.updateProfile({ likedFoodIds: before }) };
    }
    case "dislike": {
      const p = app.state.profile;
      if (!p) return null;
      const before = [...p.dislikedFoodIds];
      app.updateProfile({ dislikedFoodIds: [...new Set([...before, ...action.foodIds])] });
      return { label: "Preference saved", undo: () => app.updateProfile({ dislikedFoodIds: before }) };
    }
    default:
      return null;
  }
}
