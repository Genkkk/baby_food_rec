"use client";

import { ArrowUpIcon, ArrowCounterClockwiseIcon, CheckCircleIcon, SparkleIcon, WarningCircleIcon, WifiSlashIcon } from "@phosphor-icons/react";
import { motion } from "motion/react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Badge, Button, Callout, Chip, Dish, IconButton, Sheet, cn, type BadgeTone } from "@/components/ds";
import { SourceBadge, type SourceKey } from "@/components/source-badge";
import { closePip, onPipEvent } from "@/lib/pip-bus";
import { useAgent, type AgentAction, type AgentReply, type ChatMessage, type FoodFact } from "@/lib/use-agent";
import { slotLabel } from "@/lib/format";
import { foodIndex } from "@/data/foods";
import { ALLERGEN_LABELS, MEAL_SLOT_LABELS, type MealSlot } from "@/lib/domain/types";

/**
 * PipChat: the Ask Pip assistant, one tall sheet opened from the shell's
 * "Ask Pip" button or any openPip()/askPip() call on the pip-bus. Pip is a
 * voice, not a mascot: a small sparkle avatar, plain bubbles, suggested
 * prompts as chips, a composer pinned at the bottom.
 *
 * All state and every action live in useAgent(); this file is presentation:
 * bubbles, the typing state, the confirmation step before anything touches
 * the allergen record, the applied-change row with Undo, the can-eat answer,
 * and honest error/offline states.
 */

const WELCOME_TITLE = "Hi, I'm Pip.";
const WELCOME = "Ask about today's table: swap a meal, log how it went, or check whether a food is safe yet.";
/** useAgent's network-failure reply (lib wording, matched to style it as an error). */
const ERROR_PREFIX = "I couldn't reach the planner";

const VERDICT: Record<FoodFact["verdict"], { label: string; tone: BadgeTone }> = {
  yes: { label: "Yes", tone: "brand" },
  not_yet: { label: "Not yet", tone: "warn" },
  avoid: { label: "Avoid", tone: "warn" },
  never: { label: "Never", tone: "danger" },
};

function shortFoodName(id: string): string {
  const f = foodIndex().get(id);
  const base = f?.name.split(/[,(]/)[0].trim();
  return base ? base.charAt(0).toUpperCase() + base.slice(1) : id;
}

function allergenName(group: keyof typeof ALLERGEN_LABELS): string {
  return ALLERGEN_LABELS[group].split(" (")[0].toLowerCase();
}

/** The sparkle avatar: Pip's only visual. */
export function PipAvatar({ size = 32, className }: { size?: number; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn("flex shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand", className)}
      style={{ width: size, height: size }}
    >
      <SparkleIcon size={Math.round(size * 0.5)} weight="fill" />
    </span>
  );
}

/** "Can she have X?": one row per food with art, verdict and the engine note (verbatim). */
function FoodFacts({ facts, sources }: { facts: FoodFact[]; sources: SourceKey[] | undefined }) {
  if (facts.length === 0) return null;
  return (
    <ul className="flex flex-col divide-y divide-hairline overflow-hidden rounded-panel bg-surface ring-1 ring-inset ring-hairline" aria-label="Food checks">
      {facts.map((f) => {
        const name = shortFoodName(f.foodId);
        const v = VERDICT[f.verdict] ?? VERDICT.yes;
        const badges = sources ?? [];
        return (
          <li key={f.foodId} className="flex items-start gap-3 p-3">
            <Dish foodId={f.foodId} size={44} title={name} />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="t-body-strong text-fg">{name}</span>
                <Badge tone={v.tone}>{v.label}</Badge>
                {f.fromAgeMonths !== undefined ? (
                  <span className="t-caption tabular text-fg-subtle">from {f.fromAgeMonths} months</span>
                ) : null}
              </div>
              <p className="t-footnote mt-1 text-fg-muted">{f.note}</p>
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

/** What Pip actually changed: the label on the applied-change row. */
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
  if (action?.type === "prefer" || action?.type === "avoid")
    return "Updated " + action.slots.map((s) => MEAL_SLOT_LABELS[s].toLowerCase()).join(" and ");
  if (slots.length > 0) return "Swapped " + slots.map((s) => MEAL_SLOT_LABELS[s].toLowerCase()).join(" and ");
  return null;
}

/** The question on the confirmation step, naming exactly what will change. */
function confirmQuestion(action: AgentAction): string {
  if (action.type === "reaction") return "Add " + allergenName(action.group) + " to the avoid list?";
  if (action.type === "clear_allergen") return "Mark " + allergenName(action.group) + " as cleared?";
  return "All good to do that?";
}

function TypingBubble() {
  return (
    <div className="flex items-end gap-2" role="status" aria-label="Pip is typing">
      <PipAvatar size={28} />
      <span className="inline-flex h-10 items-center gap-1 rounded-[20px] rounded-bl-md bg-sunken px-4" aria-hidden>
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className="h-1.5 w-1.5 rounded-full bg-fg-subtle motion-safe:animate-pulse"
            style={{ animationDelay: i * 180 + "ms" }}
          />
        ))}
      </span>
    </div>
  );
}

function useOnline(): boolean {
  const [online, setOnline] = useState(true);
  useEffect(() => {
    const sync = () => setOnline(navigator.onLine !== false);
    sync();
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
    };
  }, []);
  return online;
}

export function PipChat() {
  const agent = useAgent();
  const online = useOnline();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  /** Id of the Pip message whose change was undone (the row then says so). */
  const [undoneId, setUndoneId] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const sendRef = useRef(agent.send);
  sendRef.current = agent.send;

  // Bus: open shows, close hides, ask shows and sends straight away.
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
    if (!open) return;
    const t = window.setTimeout(() => endRef.current?.scrollIntoView?.({ block: "end", behavior: "smooth" }), 30);
    return () => window.clearTimeout(t);
  }, [agent.messages, agent.sending, agent.pendingConfirmation, agent.lastApplied, open]);

  const busy = agent.sending;
  const send = (text: string) => {
    const t = text.trim();
    if (!t || busy) return;
    void agent.send(t);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!draft.trim() || busy || !online) return;
    const text = draft;
    setDraft("");
    send(text);
  };

  const messages = agent.messages;
  const lastPipIndex = messages.map((m) => m.role === "pip").lastIndexOf(true);
  const lastPip: ChatMessage | null = lastPipIndex >= 0 ? (messages[lastPipIndex] ?? null) : null;
  const lastReply = lastPip?.reply;
  const canEatAction = lastReply?.actions.find((a) => a.type === "answer" && a.topic === "can_eat") as
    | Extract<NonNullable<typeof lastReply>["actions"][number], { type: "answer" }>
    | undefined;
  const appliedLabel = agent.lastApplied?.label ?? describeApplied(lastReply);
  const showApplied =
    appliedLabel !== null && !!lastPip && !busy && (!lastReply || !lastReply.needsConfirmation || !agent.pendingConfirmation);

  const empty = messages.length === 0 && !busy;
  const suggestions = agent.suggestions.slice(0, 4);
  const showRailSuggestions = !empty && !busy && !agent.pendingConfirmation && lastPipIndex === messages.length - 1;

  const lastParentText = (beforeIndex: number): string | null => {
    for (let i = beforeIndex - 1; i >= 0; i--) if (messages[i]?.role === "parent") return messages[i]!.text;
    return null;
  };

  return (
    <Sheet
      open={open}
      onClose={() => setOpen(false)}
      size="tall"
      ariaLabel="Ask Pip"
      title={
        <span className="flex items-center gap-3">
          <PipAvatar size={36} />
          <span className="flex min-w-0 flex-col">
            <span>Pip</span>
            <span className="t-footnote font-normal text-fg-subtle" aria-live="polite">
              {busy ? "Thinking" : "Safety rules always on"}
            </span>
          </span>
        </span>
      }
      footer={
        <div className="flex flex-col gap-2.5">
          {!online ? (
            <Callout tone="info" icon={<WifiSlashIcon size={20} weight="bold" aria-hidden />}>
              You&apos;re offline. Pip needs a connection to answer.
            </Callout>
          ) : null}
          {showRailSuggestions && suggestions.length > 0 ? (
            <div className="-mx-5 flex gap-2 overflow-x-auto px-5 py-1 [scrollbar-width:none] md:-mx-6 md:px-6" aria-label="Suggestions" role="group">
              {suggestions.map((c) => (
                <Chip key={c} onClick={() => send(c)}>
                  {c}
                </Chip>
              ))}
            </div>
          ) : null}
          <form
            onSubmit={submit}
            className="flex items-center gap-2 rounded-full bg-sunken p-1 pl-4 ring-1 ring-inset ring-transparent transition-shadow focus-within:ring-2 focus-within:ring-brand"
          >
            <input
              data-autofocus
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Ask Pip anything"
              aria-label="Message Pip"
              autoComplete="off"
              enterKeyHint="send"
              maxLength={500}
              className="h-11 min-w-0 flex-1 bg-transparent text-[16px] text-fg placeholder:text-fg-subtle focus:outline-none focus-visible:outline-none"
            />
            <IconButton type="submit" label="Send" variant="primary" disabled={busy || !online || draft.trim().length === 0}>
              <ArrowUpIcon size={20} weight="bold" aria-hidden />
            </IconButton>
          </form>
        </div>
      }
    >
      <div role="log" aria-live="polite" aria-label="Conversation with Pip" className="flex min-h-full flex-col gap-3 pb-2">
        {empty ? (
          <div className="flex flex-col items-start pt-2">
            <PipAvatar size={48} />
            <p className="t-title mt-4 text-fg">{WELCOME_TITLE}</p>
            <p className="t-callout mt-1.5 max-w-[36ch] text-fg-muted">{WELCOME}</p>
            {suggestions.length > 0 ? (
              <div className="mt-6 w-full">
                <p className="t-footnote mb-2.5 font-semibold text-fg-subtle">Try asking</p>
                <div className="flex flex-wrap gap-2" role="group" aria-label="Suggestions">
                  {suggestions.map((c) => (
                    <Chip key={c} onClick={() => send(c)}>
                      {c}
                    </Chip>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        ) : null}

        {messages.map((m, i) => {
          const isLast = i === messages.length - 1;
          const prevSame = i > 0 && messages[i - 1]?.role === m.role;
          const nextSame = messages[i + 1]?.role === m.role;
          if (m.role === "parent") {
            return (
              <motion.div
                key={m.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className={cn("flex justify-end", prevSame && "-mt-1.5")}
              >
                <p className="t-callout max-w-[82%] whitespace-pre-wrap break-words rounded-[20px] rounded-br-md bg-brand px-4 py-2.5 text-fg-inverse">
                  {m.text}
                </p>
              </motion.div>
            );
          }

          const isError = !m.reply && m.text.startsWith(ERROR_PREFIX);
          const retryText = isError && isLast ? lastParentText(i) : null;
          return (
            <motion.div
              key={m.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className={cn("flex items-end gap-2", prevSame && "-mt-1.5")}
            >
              <PipAvatar size={28} className={nextSame ? "invisible" : undefined} />
              <div className="flex min-w-0 max-w-[88%] flex-col gap-2">
                {isError ? (
                  <div role="alert" className="flex flex-col gap-2 rounded-[20px] rounded-bl-md bg-danger-soft px-4 py-2.5">
                    <p className="t-callout flex gap-2 text-fg">
                      <WarningCircleIcon size={18} weight="fill" className="mt-0.5 shrink-0 text-danger" aria-hidden />
                      <span>{m.text}</span>
                    </p>
                    {retryText ? (
                      <Button
                        variant="secondary"
                        size="sm"
                        className="self-start"
                        disabled={!online || busy}
                        icon={<ArrowCounterClockwiseIcon size={16} aria-hidden />}
                        onClick={() => send(retryText)}
                      >
                        Try again
                      </Button>
                    ) : null}
                  </div>
                ) : (
                  <p className="t-callout whitespace-pre-wrap break-words rounded-[20px] rounded-bl-md bg-sunken px-4 py-2.5 text-fg">
                    {m.text}
                  </p>
                )}

                {isLast && canEatAction?.facts ? <FoodFacts facts={canEatAction.facts} sources={canEatAction.sources} /> : null}

                {isLast && showApplied && appliedLabel ? (
                  <div
                    aria-label="Result"
                    className="flex min-h-12 items-center justify-between gap-3 rounded-[16px] bg-brand-soft py-1 pl-3 pr-1"
                  >
                    {undoneId === m.id ? (
                      <p className="t-footnote flex items-center gap-2 font-semibold text-fg-muted">
                        <ArrowCounterClockwiseIcon size={16} weight="bold" aria-hidden />
                        Undone
                      </p>
                    ) : (
                      <p className="t-footnote flex min-w-0 items-center gap-2 font-semibold text-brand-fg">
                        <CheckCircleIcon size={18} weight="fill" className="shrink-0 text-brand" aria-hidden />
                        <span className="truncate">Done: {appliedLabel}</span>
                      </p>
                    )}
                    {agent.lastApplied && undoneId !== m.id ? (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          agent.lastApplied?.undo();
                          agent.clearApplied();
                          setUndoneId(m.id);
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
                    className={cn(
                      "flex flex-col gap-3 rounded-[16px] p-3.5",
                      agent.pendingConfirmation.type === "reaction" ? "bg-danger-soft" : "bg-brand-soft",
                    )}
                  >
                    <p className="t-body-strong text-fg">{confirmQuestion(agent.pendingConfirmation)}</p>
                    <div className="flex flex-wrap gap-2">
                      <Button onClick={() => void agent.confirm(agent.pendingConfirmation!)}>Yes, do it</Button>
                      <Button variant="plain" onClick={agent.dismissConfirmation}>
                        Not now
                      </Button>
                    </div>
                  </div>
                ) : null}
              </div>
            </motion.div>
          );
        })}

        {busy ? <TypingBubble /> : null}
        <div ref={endRef} aria-hidden />
      </div>
    </Sheet>
  );
}

export { closePip };
