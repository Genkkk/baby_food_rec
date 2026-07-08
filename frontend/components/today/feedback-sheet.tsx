"use client";

import { useEffect, useState } from "react";
import { Loader2, X } from "lucide-react";

import { api } from "@/lib/api";
import { useToast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import type { MealPick } from "@/lib/types";

/**
 * Per-meal feedback sheet (P5b Task 5).
 *
 * Responsive shape: a bottom sheet on mobile (`<md`, `items-end` + rounded top)
 * and a centered dialog on desktop (`md:items-center` + fully rounded). The
 * backdrop dims + blurs; Escape or a backdrop tap closes (unless a submit is in
 * flight). Body scroll is locked while open so the page behind stays still.
 *
 * Fields map 1:1 to `api.feedback`:
 *   - 吃了没？  → status: ate | partially | refused   (required — primary signal)
 *   - 爱不爱？ → rating: love | ok | dislike         (optional)
 *   - 备注     → note: string                        (optional)
 *
 * Submit calls `api.feedback`. On success the parent closes the sheet and marks
 * the meal「已记录」 + toasts `tried_new`. On error the sheet stays open and a
 * 「提交失败,重试」toast surfaces so nothing is silently lost.
 */

type Status = "ate" | "partially" | "refused";
type Rating = "love" | "ok" | "dislike";

const STATUS_OPTIONS: ReadonlyArray<{ value: Status; label: string; emoji: string }> = [
  { value: "ate", label: "吃了", emoji: "😋" },
  { value: "partially", label: "吃了一些", emoji: "🙂" },
  { value: "refused", label: "没吃", emoji: "😐" },
];

const RATING_OPTIONS: ReadonlyArray<{ value: Rating; label: string; emoji: string }> = [
  { value: "love", label: "爱吃", emoji: "❤️" },
  { value: "ok", label: "一般", emoji: "👍" },
  { value: "dislike", label: "不爱", emoji: "🙅" },
];

/** Shape returned by `api.feedback` that the parent consumes. */
export interface FeedbackResult {
  feedback_id: number;
  tried_new: string[];
  preferences_updated: boolean;
}

export function FeedbackSheet({
  pick,
  onClose,
  onSubmitted,
}: {
  pick: MealPick;
  onClose: () => void;
  onSubmitted: (result: FeedbackResult) => void;
}) {
  const { toast } = useToast();
  const [status, setStatus] = useState<Status | null>(null);
  const [rating, setRating] = useState<Rating | null>(null);
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Escape to close + body scroll lock while the sheet is mounted. Cleanup
  // restores the previous overflow so navigating away never leaves the page
  // stuck. Suppressed while a submit is in-flight so the user can't dismiss a
  // request that's still resolving.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !submitting) onClose();
    };
    window.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [onClose, submitting]);

  async function handleSubmit() {
    if (!status || submitting) return;
    setSubmitting(true);
    try {
      const res = await api.feedback({
        recipe_id: pick.recipe_id,
        status,
        rating: rating ?? undefined,
        note: note.trim() || undefined,
      });
      onSubmitted(res);
      onClose();
    } catch {
      toast("提交失败,重试", "error");
    } finally {
      setSubmitting(false);
    }
  }

  const closeable = !submitting;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${pick.name} 用餐反馈`}
      className="fixed inset-0 z-[90] flex items-end justify-center md:items-center"
    >
      {/* Backdrop — a click anywhere on it closes (when not submitting). It's a
          <button> for keyboard/AT access and covers the viewport behind the panel. */}
      <button
        type="button"
        aria-label="关闭反馈"
        tabIndex={-1}
        onClick={() => closeable && onClose()}
        className="absolute inset-0 animate-login-rise bg-black/45 backdrop-blur-[2px]"
      />

      {/* Panel — bottom sheet on mobile, centered dialog on desktop. */}
      <div
        className={cn(
          "animate-login-rise relative w-full max-w-md rounded-t-3xl bg-card p-5 shadow-2xl ring-1 ring-foreground/10",
          "md:rounded-3xl md:p-6",
        )}
      >
        {/* Mobile grab handle — a centered pill; hidden on desktop. */}
        <div
          aria-hidden="true"
          className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-border md:hidden"
        />

        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-col gap-0.5">
            <span className="text-xs font-semibold tracking-wide text-primary">
              用餐反馈
            </span>
            <h3 className="text-lg leading-snug font-bold tracking-tight text-foreground">
              {pick.name}
            </h3>
          </div>
          <button
            type="button"
            onClick={() => closeable && onClose()}
            disabled={!closeable}
            aria-label="关闭"
            className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <X className="size-5" strokeWidth={2.4} aria-hidden="true" />
          </button>
        </div>

        {/* Status group — required. */}
        <div className="mt-5" role="radiogroup" aria-label="吃了没">
          <p className="mb-2 text-sm font-semibold text-foreground">吃了没？</p>
          <div className="grid grid-cols-3 gap-2">
            {STATUS_OPTIONS.map((opt) => (
              <OptionTile
                key={opt.value}
                label={opt.label}
                emoji={opt.emoji}
                selected={status === opt.value}
                onClick={() => setStatus(opt.value)}
              />
            ))}
          </div>
        </div>

        {/* Rating group — optional but encouraged. */}
        <div className="mt-4" role="radiogroup" aria-label="爱不爱">
          <p className="mb-2 text-sm font-semibold text-foreground">爱不爱？</p>
          <div className="grid grid-cols-3 gap-2">
            {RATING_OPTIONS.map((opt) => (
              <OptionTile
                key={opt.value}
                label={opt.label}
                emoji={opt.emoji}
                selected={rating === opt.value}
                onClick={() => setRating(opt.value)}
              />
            ))}
          </div>
        </div>

        {/* Note — optional. */}
        <label className="mt-4 flex flex-col gap-1.5">
          <span className="text-sm font-semibold text-foreground">
            备注<span className="font-normal text-muted-foreground"> (选填)</span>
          </span>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={3}
            maxLength={200}
            placeholder="比如宝宝的反应、做法小贴士…"
            className="resize-none rounded-xl border border-input bg-background px-3 py-2 text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground/60 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40"
          />
        </label>

        {/* Submit — disabled until a status is chosen. ≥44px tap target. */}
        <button
          type="button"
          onClick={handleSubmit}
          disabled={!status || submitting}
          className={cn(
            "mt-5 inline-flex h-12 w-full items-center justify-center gap-1.5 rounded-2xl text-sm font-semibold transition-all",
            "bg-primary text-primary-foreground shadow-sm shadow-primary/30 hover:bg-primary/90 active:translate-y-px",
            "disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none",
          )}
        >
          {submitting && (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          )}
          {submitting ? "提交中…" : "提交"}
        </button>
      </div>
    </div>
  );
}

/**
 * Single-select pill. `role="radio"` + `aria-checked` reads as one-per-group to
 * assistive tech; the selected state lifts to the warm primary tint. Sized for
 * a comfortable ≥44px tap target.
 */
function OptionTile({
  label,
  emoji,
  selected,
  onClick,
}: {
  label: string;
  emoji: string;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onClick}
      className={cn(
        "inline-flex h-11 flex-col items-center justify-center gap-0.5 rounded-xl text-xs font-semibold transition-all active:translate-y-px",
        selected
          ? "bg-primary/12 text-primary ring-2 ring-primary/45"
          : "bg-muted/60 text-foreground/75 ring-1 ring-transparent hover:bg-muted hover:text-foreground",
      )}
    >
      <span className="text-base leading-none" aria-hidden="true">
        {emoji}
      </span>
      {label}
    </button>
  );
}
