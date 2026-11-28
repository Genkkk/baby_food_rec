"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Button, Chip, Sheet } from "@/components/ui";
import { Pip } from "@/components/pip/pip";
import { FoodArt } from "@/components/food-art/food-art";
import { SourceBadge, type SourceKey } from "@/components/source-badge";
import { closePip, onPipEvent } from "@/lib/pip-bus";
import { useAgent, type AgentReply, type ChatMessage, type FoodFact } from "@/lib/use-agent";
import { slotLabel } from "@/lib/format";
import { foodIndex } from "@/data/foods";
import { MEAL_SLOT_LABELS, type MealSlot } from "@/lib/domain/types";

/**
 * PipChat: the agent sheet behind the centre button. v4: ink parent
 * bubbles, oat Pip bubbles, a suggestion rail and a pinned pill composer.
 *
 * Listens to the pip-bus (open / close / ask) so the shell, the FAB and nudge
 * actions never need to import it. All state and every action live in
 * useAgent(); this file is pure presentation: bubbles, chips, the typing
 * state, the safety confirmation row, the Undo card and the can-eat answer.
 */

const WELCOME_TITLE = "Hi, I'm Pip.";
const WELCOME = "Ask me anything about today's table: swap a meal, log how it went, or check a food.";

const VERDICT_CHIP: Record<FoodFact["verdict"], { label: string; tone: "mint" | "butter" | "peach" | "berry" }> = {
  yes: { label: "Yes", tone: "mint" },
  not_yet: { label: "Not yet", tone: "butter" },
  avoid: { label: "Avoid", tone: "peach" },
  never: { label: "Never", tone: "berry" },
};

function shortFoodName(id: string): string {
  const f = foodIndex().get(id);
  const base = f?.name.split(/[,(]/)[0].trim();
  return base ? base.charAt(0).toUpperCase() + base.slice(1) : id;
}

/** "Can she have X?" — one row per food: art, verdict, engine note; badges come from the answer action's sources. */
function FoodFacts({ facts, sources }: { facts: FoodFact[]; sources: SourceKey[] | undefined }) {
  if (facts.length === 0) return null;
  return (
    <ul className="flex flex-col divide-y divide-line overflow-hidden rounded-[20px] bg-paper shadow-card" aria-label="Food checks">
      {facts.map((f) => {
        const name = shortFoodName(f.foodId);
        const chip = VERDICT_CHIP[f.verdict] ?? VERDICT_CHIP.yes;
        const badges = sources ?? [];
        return (
          <li key={f.foodId} className="flex items-start gap-3 p-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-cream-deep">
              <FoodArt id={f.foodId} size={32} title={name} />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-display text-[15px] font-bold leading-tight text-cocoa">{name}</span>
                <Chip tone={chip.tone}>{chip.label}</Chip>
                {f.fromAgeMonths !== undefined ? (
                  <span className="text-[12px] font-semibold tabular-nums text-cocoa-faint">from {f.fromAgeMonths} months</span>
                ) : null}
              </div>
              <p className="mt-0.5 text-[13px] leading-relaxed text-cocoa-soft">{f.note}</p>
              {badges.length > 0 ? (
                <div className="mt-1 flex flex-wrap gap-1" aria-label="Sources">
                  {badges.map((s) => (
                    <SourceBadge key={s} source={s} />
                  ))}
                </div>
              ) : null}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/** Label for what Pip actually changed — used on the Undo card. */
function describeApplied(reply: AgentReply | undefined): string | null {
  if (!reply) return null;
  const slots = Object.keys(reply.changes ?? {}) as MealSlot[];
  const action = reply.actions[0];
  if (action?.type === "log") return "Logged " + slotLabel(action.slot).toLowerCase();
  if (action?.type === "pantry_add" || action?.type === "pantry_remove") return "Pantry updated";
  if (action?.type === "like" || action?.type === "dislike") return "Preference saved";
  if (action?.type === "reaction" || action?.type === "clear_allergen") return "Allergen updated";
  if (action?.type === "swap") return action.slot === "all" ? "Reworked the day" : "Swapped " + MEAL_SLOT_LABELS[action.slot].toLowerCase();
  if (action?.type === "reject") return "Swapped " + MEAL_SLOT_LABELS[action.slot].toLowerCase();
  if (action?.type === "prefer" || action?.type === "avoid") return "Updated " + action.slots.map((s) => MEAL_SLOT_LABELS[s].toLowerCase()).join(" and ");
  if (slots.length > 0) return "Swapped " + slots.map((s) => MEAL_SLOT_LABELS[s].toLowerCase()).join(" and ");
  return null;
}

function typingDots(): ReactNode {
  return (
    <span className="inline-flex items-center gap-1 py-1" aria-label="Pip is typing">
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="h-2 w-2 animate-bounce rounded-full bg-cocoa-soft motion-reduce:animate-none"
          style={{ animationDelay: (i * 150) + "ms" }}
        />
      ))}
    </span>
  );
}

function SuggestionChips({ chips, onPick, disabled }: { chips: string[]; onPick: (t: string) => void; disabled: boolean }) {
  if (chips.length === 0) return null;
  return (
    <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-0.5 [scrollbar-width:none]" aria-label="Suggestions">
      {chips.map((c) => (
        <button
          key={c}
          type="button"
          disabled={disabled}
          onClick={() => onPick(c)}
          className="inline-flex min-h-11 shrink-0 items-center whitespace-nowrap rounded-full bg-paper px-4 text-[14px] font-semibold text-cocoa ring-1 ring-line-strong transition-[background-color,transform] duration-150 ease-out hover:bg-peach-soft active:scale-[0.97] disabled:opacity-50"
        >
          {c}
        </button>
      ))}
    </div>
  );
}

export function PipChat() {
  const agent = useAgent();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const sendRef = useRef(agent.send);
  sendRef.current = agent.send;

  // Bus: open → show · close → hide · ask → show and send straight away.
  useEffect(
    () =>
      onPipEvent((kind, text) => {
        if (kind === "open") setOpen(true);
        else if (kind === "close") setOpen(false);
        else if (kind === "ask") {
          setOpen(true);
          if (text) void sendRef.current(text);
        }
      }),
    [],
  );

  // Keep the newest message in view.
  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [agent.messages, agent.sending, agent.pendingConfirmation, agent.lastApplied, open]);

  // Focus the input once the sheet is up (deferred so the portal exists).
  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => inputRef.current?.focus(), 60);
    return () => clearTimeout(t);
  }, [open]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text || agent.sending) return;
    setDraft("");
    void agent.send(text);
  };

  const close = () => setOpen(false);
  const messages = agent.messages;
  const lastPipIndex = messages.map((m) => m.role === "pip").lastIndexOf(true);
  const lastPip: ChatMessage | null = lastPipIndex >= 0 ? (messages[lastPipIndex] ?? null) : null;
  const lastReply = lastPip?.reply;
  const canEatAction = lastReply?.actions.find((a) => a.type === "answer" && a.topic === "can_eat") as
    | Extract<NonNullable<typeof lastReply>["actions"][number], { type: "answer" }>
    | undefined;
  const appliedLabel = agent.lastApplied?.label ?? describeApplied(lastReply);
  const showCard = appliedLabel !== null && !!lastPip && !agent.sending && (!lastReply || !lastReply.needsConfirmation || !agent.pendingConfirmation);
  const busy = agent.sending;

  const showSuggestions = !busy && !agent.pendingConfirmation && (messages.length === 0 || lastPipIndex === messages.length - 1);

  return (
    <Sheet
      open={open}
      onClose={close}
      title={
        <span className="inline-flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-butter">
            <Pip mood={busy ? "thinking" : "happy"} size={30} />
          </span>
          <span className="flex flex-col leading-none">
            <span>Pip</span>
            <span className="mt-1 font-body text-[12px] font-semibold tracking-normal text-mint-deep">
              {busy ? "Thinking…" : "Safety rules on"}
            </span>
          </span>
        </span>
      }
      footer={
        <div className="flex flex-col gap-2.5">
          {showSuggestions ? (
            <SuggestionChips chips={agent.suggestions.slice(0, 4)} onPick={(t) => void agent.send(t)} disabled={false} />
          ) : null}
          <form onSubmit={submit} className="flex items-center gap-2 rounded-full bg-paper p-1.5 pl-5 shadow-card ring-1 ring-line focus-within:ring-2 focus-within:ring-peach">
            <input
              ref={inputRef}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Ask Pip…"
              aria-label="Message Pip"
              autoComplete="off"
              enterKeyHint="send"
              className="h-11 min-w-0 flex-1 bg-transparent text-[16px] text-cocoa placeholder:text-cocoa-faint focus:outline-none focus-visible:outline-none"
            />
            <button
              type="submit"
              disabled={busy || draft.trim().length === 0}
              aria-label="Send"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-peach text-white transition-[transform,background-color] duration-150 ease-out hover:bg-peach-deep active:scale-90 disabled:bg-cocoa/15 disabled:text-cocoa-faint"
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M12 19V5M5.5 11.5L12 5l6.5 6.5" />
              </svg>
            </button>
          </form>
        </div>
      }
    >
      <div ref={listRef} role="log" aria-live="polite" className="flex max-h-[56dvh] min-h-[220px] flex-col gap-3 overflow-y-auto pb-2">
        {messages.length === 0 && !busy ? (
          <div className="flex flex-col items-start gap-3 pt-2">
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-butter">
              <Pip mood="wave" size={52} animated />
            </span>
            <p className="font-display text-[28px] font-extrabold leading-[1.05] tracking-[-0.02em] text-cocoa">{WELCOME_TITLE}</p>
            <p className="max-w-[34ch] text-[16px] leading-relaxed text-cocoa-soft">{WELCOME}</p>
          </div>
        ) : null}

        {messages.map((m, i) => {
          const isLast = i === messages.length - 1;
          const prevSame = i > 0 && messages[i - 1]?.role === m.role;
          const nextSame = messages[i + 1]?.role === m.role;
          if (m.role === "parent") {
            return (
              <div key={m.id} className={"flex justify-end animate-pop-in " + (prevSame ? "-mt-1.5" : "")}>
                <p className="max-w-[82%] rounded-[22px] rounded-br-[8px] bg-ink px-4 py-2.5 text-[15px] leading-relaxed text-cream">
                  {m.text}
                </p>
              </div>
            );
          }
          return (
            <div key={m.id} className={"flex items-end gap-2 animate-pop-in " + (prevSame ? "-mt-1.5" : "")}>
              <span aria-hidden className={"flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-butter " + (nextSame ? "invisible" : "")}>
                <Pip mood="happy" size={26} />
              </span>
              <div className="flex min-w-0 max-w-[86%] flex-col gap-2">
                <p className="rounded-[22px] rounded-bl-[8px] bg-cream-deep px-4 py-2.5 text-[15px] leading-relaxed text-cocoa">
                  {m.text}
                </p>

                {isLast && canEatAction?.facts ? (
                  <FoodFacts facts={canEatAction.facts} sources={canEatAction.sources} />
                ) : null}

                {isLast && showCard && appliedLabel ? (
                  <div
                    className="flex items-center justify-between gap-3 rounded-[20px] bg-mint-soft py-1.5 pl-3 pr-1.5"
                    aria-label="Result"
                  >
                    <p className="flex min-w-0 items-center gap-2 text-[14px] font-bold text-mint-deep">
                      <svg viewBox="0 0 16 16" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                        <path d="M3.5 8.5l3 3 6-7" />
                      </svg>
                      <span className="truncate">
                        Done: <span className="font-semibold text-cocoa">{appliedLabel}</span>
                      </span>
                    </p>
                    {agent.lastApplied ? (
                      <Button
                        size="sm"
                        variant="secondary"
                        className="h-11"
                        onClick={() => {
                          agent.lastApplied?.undo();
                          agent.clearApplied();
                        }}
                      >
                        Undo
                      </Button>
                    ) : null}
                  </div>
                ) : null}

                {isLast && agent.pendingConfirmation ? (
                  <div
                    role="alertdialog"
                    aria-label="Confirm"
                    className="flex flex-col gap-2.5 rounded-[20px] bg-berry-soft p-3.5 ring-1 ring-berry/40"
                  >
                    <p className="text-[15px] font-bold text-cocoa">All good to do that?</p>
                    <div className="flex gap-2">
                      <Button variant="berry" onClick={() => void agent.confirm(agent.pendingConfirmation!)}>
                        Yes, do it
                      </Button>
                      <Button variant="ghost" onClick={agent.dismissConfirmation}>
                        Not now
                      </Button>
                    </div>
                  </div>
                ) : null}
              </div>
            </div>
          );
        })}

        {busy ? (
          <div className="flex items-end gap-2" aria-hidden>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-butter">
              <Pip mood="thinking" size={26} />
            </span>
            <p className="rounded-[22px] rounded-bl-[8px] bg-cream-deep px-4 py-2.5">{typingDots()}</p>
          </div>
        ) : null}
      </div>
    </Sheet>
  );
}

export { closePip };
